import express from 'express';
import { body, query, param } from 'express-validator';
import { executeQuery, executeTransaction } from '../config/mysql.js';
import { authenticateToken, authorize, optionalAuth } from '../middleware/auth.js';
import { validateRequest, sanitizeInput, validatePagination } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Configure multer for image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../uploads/feedback'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'feedback-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Get order tracking for customer
router.get('/tracking/:orderId', [
  authenticateToken,
  param('orderId').isLength({ min: 1 }).withMessage('Valid order ID required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  const customerId = req.user.id;

  // Verify order belongs to customer
  const orderCheck = await executeQuery(
    'SELECT id FROM orders WHERE id = ? AND customer_id = ?',
    [orderId, customerId]
  );

  if (!orderCheck.success || orderCheck.data.length === 0) {
    throw new CustomError('Order not found or access denied', 404);
  }

  // Get order tracking history
  const trackingResult = await executeQuery(
    `SELECT ot.*, o.status as current_status, o.total, o.type, o.created_at as order_date
     FROM order_tracking ot
     JOIN orders o ON ot.order_id = o.id
     WHERE ot.order_id = ?
     ORDER BY ot.created_at ASC`,
    [orderId]
  );

  res.json({
    success: true,
    data: {
      orderId,
      tracking: trackingResult.success ? trackingResult.data : [],
      currentStatus: orderCheck.data[0].status || 'pending'
    }
  });
}));

// Get customer's order history with tracking
router.get('/my-orders', [
  authenticateToken,
  validatePagination,
  validateRequest
], asyncHandler(async (req, res) => {
  const customerId = req.user.id;
  const { page = 1, limit = 10 } = req.query;
  const offset = (page - 1) * limit;

  const ordersResult = await executeQuery(
    `SELECT o.*, 
     (SELECT status FROM order_tracking WHERE order_id = o.id ORDER BY created_at DESC LIMIT 1) as current_status,
     (SELECT status_message FROM order_tracking WHERE order_id = o.id ORDER BY created_at DESC LIMIT 1) as status_message,
     (SELECT COUNT(*) FROM feedback WHERE order_id = o.id) as feedback_count
     FROM orders o
     WHERE o.customer_id = ?
     ORDER BY o.created_at DESC
     LIMIT ? OFFSET ?`,
    [customerId, parseInt(limit), parseInt(offset)]
  );

  const countResult = await executeQuery(
    'SELECT COUNT(*) as total FROM orders WHERE customer_id = ?',
    [customerId]
  );

  res.json({
    success: true,
    data: {
      orders: ordersResult.success ? ordersResult.data : [],
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: countResult.success ? countResult.data[0].total : 0,
        pages: Math.ceil((countResult.success ? countResult.data[0].total : 0) / limit)
      }
    }
  });
}));

// Submit feedback
router.post('/submit', [
  authenticateToken,
  upload.array('images', 5), // Allow up to 5 images
  sanitizeInput,
  body('orderId').isLength({ min: 1 }).withMessage('Valid order ID required'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment').optional().isLength({ max: 1000 }).withMessage('Comment too long'),
  body('feedbackType').optional().isIn(['food_quality', 'service', 'delivery', 'overall']).withMessage('Invalid feedback type'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { orderId, rating, comment, feedbackType = 'overall' } = req.body;
  const customerId = req.user.id;
  const images = req.files || [];

  // Verify order belongs to customer and is completed
  const orderCheck = await executeQuery(
    'SELECT id, status FROM orders WHERE id = ? AND customer_id = ?',
    [orderId, customerId]
  );

  if (!orderCheck.success || orderCheck.data.length === 0) {
    throw new CustomError('Order not found or access denied', 404);
  }

  if (!['completed', 'delivered'].includes(orderCheck.data[0].status)) {
    throw new CustomError('Feedback can only be submitted for completed or delivered orders', 400);
  }

  // Check if feedback already exists
  const existingFeedback = await executeQuery(
    'SELECT id, status FROM feedback WHERE order_id = ? AND customer_id = ?',
    [orderId, customerId]
  );

  let feedbackId;
  let isNewFeedback = false;

  if (existingFeedback.success && existingFeedback.data.length > 0) {
    const feedback = existingFeedback.data[0];
    if (feedback.status === 'approved') {
      throw new CustomError('Feedback already submitted and approved for this order', 400);
    }
    // Update existing feedback entry
    feedbackId = feedback.id;
  } else {
    // Create new feedback entry
    const { randomUUID } = await import('crypto');
    feedbackId = randomUUID();
    isNewFeedback = true;
  }

  // Use enhanced reward service to calculate coins
  const RewardService = (await import('../services/rewardService.js')).default;
  const rewardResult = await RewardService.awardFeedbackCoins(customerId, orderId, rating, images.length > 0, comment ? comment.length : 0);
  const coinsToAward = rewardResult.coinsEarned;

  // Create or update feedback using transaction
  const queries = [];

  if (isNewFeedback) {
    queries.push({
      query: `INSERT INTO feedback (id, order_id, customer_id, rating, comment, feedback_type, coins_awarded, status) 
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [feedbackId, orderId, customerId, rating, comment || null, feedbackType, coinsToAward, 'approved']
    });
  } else {
    queries.push({
      query: `UPDATE feedback SET rating = ?, comment = ?, feedback_type = ?, coins_awarded = ?, status = 'approved', updated_at = CURRENT_TIMESTAMP
              WHERE id = ?`,
      params: [rating, comment || null, feedbackType, coinsToAward, feedbackId]
    });
  }

  // Handle images - clear existing images if updating feedback
  if (!isNewFeedback) {
    queries.push({
      query: 'DELETE FROM feedback_images WHERE feedback_id = ?',
      params: [feedbackId]
    });
  }

  // Add image records if any
  if (images.length > 0) {
    const { randomUUID } = await import('crypto');
    images.forEach(image => {
      const imageId = randomUUID();
      queries.push({
        query: `INSERT INTO feedback_images (id, feedback_id, image_url, image_name, image_size) 
                VALUES (?, ?, ?, ?, ?)`,
        params: [imageId, feedbackId, `/uploads/feedback/${image.filename}`, image.originalname, image.size]
      });
    });
  }

  // Add reward record
  queries.push({
    query: `INSERT INTO feedback_rewards (feedback_id, customer_id, coins_awarded, reward_type) 
            VALUES (?, ?, ?, ?)`,
    params: [feedbackId, customerId, coinsToAward, 'feedback_submission']
  });

  // Update user's coin balance
  queries.push({
    query: 'UPDATE users SET reward_coins = reward_coins + ? WHERE id = ?',
    params: [coinsToAward, customerId]
  });

  const transactionResult = await executeTransaction(queries);

  if (!transactionResult.success) {
    throw new CustomError('Failed to submit feedback', 500);
  }

  // Create notification for feedback submission
  const { randomUUID: notificationUUID } = await import('crypto');
  const feedbackNotificationId = notificationUUID();
  await executeQuery(
    'INSERT INTO notifications (id, user_id, title, message, type, order_id) VALUES (?, ?, ?, ?, ?, ?)',
    [feedbackNotificationId, customerId, 'Feedback Submitted', `Thank you for your feedback! You earned ${coinsToAward} coins.`, 'success', orderId]
  );

  res.status(201).json({
    success: true,
    message: 'Feedback submitted successfully',
    data: {
      feedbackId,
      coinsAwarded: coinsToAward,
      imagesUploaded: images.length
    }
  });
}));

// Get feedback for manager
router.get('/manager/all', [
  authenticateToken,
  authorize('manager', 'admin'),
  validatePagination,
  validateRequest
], asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, status = 'all' } = req.query;
  const offset = (page - 1) * limit;

  let whereClause = '';
  let params = [parseInt(limit), parseInt(offset)];

  if (status !== 'all') {
    whereClause = 'WHERE f.status = ?';
    params = [status, parseInt(limit), parseInt(offset)];
  }

  const feedbackResult = await executeQuery(
    `SELECT f.*, u.name as customer_name, u.email as customer_email,
     o.total, o.type as order_type, o.created_at as order_date,
     (SELECT COUNT(*) FROM feedback_images WHERE feedback_id = f.id) as image_count
     FROM feedback f
     JOIN users u ON f.customer_id = u.id
     JOIN orders o ON f.order_id = o.id
     ${whereClause}
     ORDER BY f.created_at DESC
     LIMIT ? OFFSET ?`,
    params
  );

  const countResult = await executeQuery(
    `SELECT COUNT(*) as total FROM feedback f ${whereClause}`,
    status !== 'all' ? [status] : []
  );

  res.json({
    success: true,
    data: {
      feedback: feedbackResult.success ? feedbackResult.data : [],
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: countResult.success ? countResult.data[0].total : 0,
        pages: Math.ceil((countResult.success ? countResult.data[0].total : 0) / limit)
      }
    }
  });
}));

// Get feedback images
router.get('/images/:feedbackId', [
  authenticateToken,
  param('feedbackId').isUUID().withMessage('Valid feedback ID required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { feedbackId } = req.params;

  const imagesResult = await executeQuery(
    'SELECT * FROM feedback_images WHERE feedback_id = ? ORDER BY uploaded_at ASC',
    [feedbackId]
  );

  res.json({
    success: true,
    data: {
      images: imagesResult.success ? imagesResult.data : []
    }
  });
}));

// Manager respond to feedback
router.put('/manager/respond/:feedbackId', [
  authenticateToken,
  authorize('manager', 'admin'),
  param('feedbackId').isUUID().withMessage('Valid feedback ID required'),
  body('status').isIn(['approved', 'rejected']).withMessage('Valid status required'),
  body('managerResponse').optional().isLength({ max: 500 }).withMessage('Response too long'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { feedbackId } = req.params;
  const { status, managerResponse } = req.body;

  const updateResult = await executeQuery(
    'UPDATE feedback SET status = ?, manager_response = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [status, managerResponse || null, feedbackId]
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to update feedback', 500);
  }

  res.json({
    success: true,
    message: 'Feedback response updated successfully'
  });
}));

// Get feedback statistics for manager
router.get('/manager/stats', [
  authenticateToken,
  authorize('manager', 'admin'),
  validateRequest
], asyncHandler(async (req, res) => {
  const statsResult = await executeQuery(`
    SELECT 
      COUNT(*) as total_feedback,
      AVG(rating) as average_rating,
      COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_count,
      COUNT(CASE WHEN status = 'approved' THEN 1 END) as approved_count,
      COUNT(CASE WHEN status = 'rejected' THEN 1 END) as rejected_count,
      COUNT(CASE WHEN rating >= 4 THEN 1 END) as positive_feedback,
      COUNT(CASE WHEN rating <= 2 THEN 1 END) as negative_feedback,
      SUM(coins_awarded) as total_coins_awarded
    FROM feedback
  `);

  const recentStatsResult = await executeQuery(`
    SELECT 
      DATE(created_at) as date,
      COUNT(*) as feedback_count,
      AVG(rating) as avg_rating
    FROM feedback 
    WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
    GROUP BY DATE(created_at)
    ORDER BY date DESC
    LIMIT 30
  `);

  res.json({
    success: true,
    data: {
      overall: statsResult.success ? statsResult.data[0] : {},
      recent: recentStatsResult.success ? recentStatsResult.data : []
    }
  });
}));

// Get public approved feedback (for guest and customer sites)
router.get('/public/approved', [
  validatePagination,
  validateRequest
], asyncHandler(async (req, res) => {
  const { page = 1, limit = 10 } = req.query;
  const offset = (page - 1) * limit;

  const feedbackResult = await executeQuery(
    `SELECT f.id, f.order_id, f.rating, f.comment, f.feedback_type, f.created_at,
     u.name as customer_name,
     o.type as order_type, o.created_at as order_date,
     (SELECT COUNT(*) FROM feedback_images WHERE feedback_id = f.id) as image_count
     FROM feedback f
     JOIN users u ON f.customer_id = u.id
     JOIN orders o ON f.order_id = o.id
     WHERE f.status = 'approved'
     ORDER BY f.created_at DESC
     LIMIT ? OFFSET ?`,
    [parseInt(limit), parseInt(offset)]
  );

  const countResult = await executeQuery(
    'SELECT COUNT(*) as total FROM feedback WHERE status = ?',
    ['approved']
  );

  // Get feedback images for each feedback
  const feedbackWithImages = [];
  if (feedbackResult.success) {
    for (const feedback of feedbackResult.data) {
      const imagesResult = await executeQuery(
        `SELECT image_url, image_name 
         FROM feedback_images 
         WHERE feedback_id = ?
         ORDER BY uploaded_at ASC`,
        [feedback.id]
      );
      
      feedbackWithImages.push({
        ...feedback,
        images: imagesResult.success ? imagesResult.data : []
      });
    }
  }

  res.json({
    success: true,
    data: {
      feedback: feedbackWithImages,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: countResult.success ? countResult.data[0].total : 0,
        pages: Math.ceil((countResult.success ? countResult.data[0].total : 0) / limit)
      }
    }
  });
}));

// Get public feedback statistics (for guest and customer sites)
router.get('/public/stats', asyncHandler(async (req, res) => {
  const statsResult = await executeQuery(`
    SELECT 
      COUNT(*) as total_feedback,
      AVG(rating) as average_rating,
      COUNT(CASE WHEN rating >= 4 THEN 1 END) as positive_feedback,
      COUNT(CASE WHEN rating <= 2 THEN 1 END) as negative_feedback
    FROM feedback
    WHERE status = 'approved'
  `);

  res.json({
    success: true,
    data: statsResult.success ? statsResult.data[0] : {
      total_feedback: 0,
      average_rating: 0,
      positive_feedback: 0,
      negative_feedback: 0
    }
  });
}));

// Get feedback for specific menu item (for guest and customer pages)
router.get('/menu-item/:menuItemId', [
  param('menuItemId').notEmpty().withMessage('Menu item ID required'),
  validatePagination,
  validateRequest
], asyncHandler(async (req, res) => {
  const { menuItemId } = req.params;
  const { page = 1, limit = 10 } = req.query;
  const offset = (page - 1) * limit;

  const feedbackResult = await executeQuery(
    `SELECT f.id, f.rating, f.comment, f.feedback_type, f.created_at,
     u.name as customer_name,
     o.type as order_type, o.created_at as order_date,
     (SELECT COUNT(*) FROM feedback_images WHERE feedback_id = f.id) as image_count
     FROM feedback f
     JOIN users u ON f.customer_id = u.id
     JOIN orders o ON f.order_id = o.id
     JOIN order_items oi ON o.id = oi.order_id
     WHERE f.status = 'approved' AND oi.menu_item_id = ?
     ORDER BY f.created_at DESC
     LIMIT ? OFFSET ?`,
    [menuItemId, parseInt(limit), parseInt(offset)]
  );

  const countResult = await executeQuery(
    `SELECT COUNT(*) as total 
     FROM feedback f
     JOIN orders o ON f.order_id = o.id
     JOIN order_items oi ON o.id = oi.order_id
     WHERE f.status = 'approved' AND oi.menu_item_id = ?`,
    [menuItemId]
  );

  // Get feedback images for each feedback
  const feedbackWithImages = [];
  if (feedbackResult.success) {
    for (const feedback of feedbackResult.data) {
      const imagesResult = await executeQuery(
        `SELECT image_url, image_name 
         FROM feedback_images 
         WHERE feedback_id = ?
         ORDER BY uploaded_at ASC`,
        [feedback.id]
      );
      
      feedbackWithImages.push({
        ...feedback,
        images: imagesResult.success ? imagesResult.data : []
      });
    }
  }

  res.json({
    success: true,
    data: {
      feedback: feedbackWithImages,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: countResult.success ? countResult.data[0].total : 0,
        pages: Math.ceil((countResult.success ? countResult.data[0].total : 0) / limit)
      }
    }
  });
}));

export default router;