import express from 'express';
import { body, query } from 'express-validator';
import { executeQuery } from '../config/mysql.js';
import { authenticateToken, authorize, optionalAuth } from '../middleware/auth.js';
import { validateRequest, sanitizeInput, validatePagination } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';

const router = express.Router();

// Create new review
router.post('/', [
  authenticateToken,
  sanitizeInput,
  body('order_id').optional().isLength({ min: 1 }).withMessage('Valid order ID required'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment').optional().trim().isLength({ max: 1000 }).withMessage('Comment must be less than 1000 characters'),
  body('type').isIn(['food', 'service', 'overall']).withMessage('Valid review type required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { order_id, rating, comment, type } = req.body;
  const customer_id = req.user.id;
  const customer_name = req.user.name;

  // Verify order exists and belongs to user (if order_id provided)
  if (order_id) {
    const orderResult = await executeQuery(
      'SELECT id FROM orders WHERE id = ? AND customer_id = ?',
      [order_id, customer_id]
    );

    if (!orderResult.success || orderResult.data.length === 0) {
      throw new CustomError('Order not found', 404);
    }
  }

  // Create review
  const reviewResult = await executeQuery(
    `INSERT INTO reviews (
      customer_id, customer_name, order_id, rating, comment, type, is_verified
    ) VALUES (?, ?, ?, ?, ?, ?, true)`,
    [customer_id, customer_name, order_id, rating, comment, type]
  );

  if (!reviewResult.success) {
    throw new CustomError('Failed to create review', 500);
  }

  const reviewId = reviewResult.data.insertId;

  // Get complete review data
  const reviewData = await executeQuery(
    'SELECT * FROM reviews WHERE id = ?',
    [reviewId]
  );

  res.status(201).json({
    success: true,
    message: 'Review created successfully',
    data: {
      review: reviewData.data[0]
    }
  });
}));

// Get all reviews
router.get('/', [
  optionalAuth,
  validatePagination,
  query('type').optional().isIn(['food', 'service', 'overall']).withMessage('Invalid review type'),
  query('rating').optional().isInt({ min: 1, max: 5 }).withMessage('Invalid rating'),
  query('verified').optional().isBoolean().withMessage('Verified must be boolean'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { type, rating, verified } = req.query;
  const { limit, offset } = req.pagination;

  let whereConditions = [];
  let queryParams = [];

  if (type) {
    whereConditions.push('type = ?');
    queryParams.push(type);
  }

  if (rating) {
    whereConditions.push('rating = ?');
    queryParams.push(parseInt(rating));
  }

  if (verified !== undefined) {
    whereConditions.push('is_verified = ?');
    queryParams.push(verified === 'true');
  }

  const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

  // Get total count
  const countQuery = `SELECT COUNT(*) as total FROM reviews ${whereClause}`;
  const countResult = await executeQuery(countQuery, queryParams);
  const total = countResult.data[0].total;

  // Get reviews
  const reviewsQuery = `
    SELECT * FROM reviews 
    ${whereClause}
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `;

  queryParams.push(limit, offset);
  const reviewsResult = await executeQuery(reviewsQuery, queryParams);

  res.json({
    success: true,
    data: {
      reviews: reviewsResult.data,
      pagination: {
        total,
        page: req.pagination.page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    }
  });
}));

// Get single review
router.get('/:id', [
  optionalAuth,
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  const reviewResult = await executeQuery(
    'SELECT * FROM reviews WHERE id = ?',
    [id]
  );

  if (!reviewResult.success || reviewResult.data.length === 0) {
    throw new CustomError('Review not found', 404);
  }

  res.json({
    success: true,
    data: {
      review: reviewResult.data[0]
    }
  });
}));

// Update review (Manager only - for responses)
router.patch('/:id/response', [
  authenticateToken,
  authorize('manager'),
  sanitizeInput,
  body('manager_response').trim().isLength({ min: 1, max: 500 }).withMessage('Response must be between 1 and 500 characters'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { manager_response } = req.body;

  // Check if review exists
  const existingReview = await executeQuery(
    'SELECT id FROM reviews WHERE id = ?',
    [id]
  );

  if (!existingReview.success || existingReview.data.length === 0) {
    throw new CustomError('Review not found', 404);
  }

  // Update review with manager response
  const updateResult = await executeQuery(
    'UPDATE reviews SET manager_response = ?, response_date = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [manager_response, id]
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to update review', 500);
  }

  res.json({
    success: true,
    message: 'Review response added successfully'
  });
}));

// Get review statistics
router.get('/stats/overview', [
  optionalAuth,
  query('start_date').optional().isISO8601().withMessage('Valid start date required'),
  query('end_date').optional().isISO8601().withMessage('Valid end date required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { start_date, end_date } = req.query;

  let dateFilter = '';
  let queryParams = [];

  if (start_date && end_date) {
    dateFilter = 'WHERE created_at BETWEEN ? AND ?';
    queryParams = [start_date, end_date];
  }

  // Get review statistics
  const statsQuery = `
    SELECT 
      COUNT(*) as total_reviews,
      AVG(rating) as average_rating,
      SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) as five_star,
      SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END) as four_star,
      SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) as three_star,
      SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END) as two_star,
      SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) as one_star,
      SUM(CASE WHEN type = 'food' THEN 1 ELSE 0 END) as food_reviews,
      SUM(CASE WHEN type = 'service' THEN 1 ELSE 0 END) as service_reviews,
      SUM(CASE WHEN type = 'overall' THEN 1 ELSE 0 END) as overall_reviews,
      SUM(CASE WHEN manager_response IS NOT NULL THEN 1 ELSE 0 END) as responded_reviews
    FROM reviews 
    ${dateFilter}
  `;

  const statsResult = await executeQuery(statsQuery, queryParams);

  // Get recent reviews
  const recentReviewsQuery = `
    SELECT id, customer_name, rating, comment, type, created_at, manager_response
    FROM reviews 
    ${dateFilter}
    ORDER BY created_at DESC
    LIMIT 10
  `;

  const recentReviewsResult = await executeQuery(recentReviewsQuery, queryParams);

  res.json({
    success: true,
    data: {
      overview: statsResult.data[0],
      recentReviews: recentReviewsResult.data
    }
  });
}));

// Get user's reviews
router.get('/my-reviews', [
  authenticateToken,
  validatePagination,
  validateRequest
], asyncHandler(async (req, res) => {
  const { limit, offset } = req.pagination;
  const customer_id = req.user.id;

  // Get total count
  const countQuery = 'SELECT COUNT(*) as total FROM reviews WHERE customer_id = ?';
  const countResult = await executeQuery(countQuery, [customer_id]);
  const total = countResult.data[0].total;

  // Get user's reviews
  const reviewsQuery = `
    SELECT * FROM reviews 
    WHERE customer_id = ?
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `;

  const reviewsResult = await executeQuery(reviewsQuery, [customer_id, limit, offset]);

  res.json({
    success: true,
    data: {
      reviews: reviewsResult.data,
      pagination: {
        total,
        page: req.pagination.page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    }
  });
}));

export default router;