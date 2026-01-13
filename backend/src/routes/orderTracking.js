import express from 'express';
import { param, query } from 'express-validator';
import { executeQuery } from '../config/mysql.js';
import { authenticateToken, authorize } from '../middleware/auth.js';
import { validateRequest, validatePagination } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';

const router = express.Router();

// Get guest order tracking (no authentication required)
router.get('/guest/:orderId', [
  param('orderId').isLength({ min: 1 }).withMessage('Valid order ID required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { orderId } = req.params;

  // Check if order exists (guest orders have customer_id = null)
  const orderCheck = await executeQuery(
    'SELECT id, customer_id, customer_name, status, total, type, created_at FROM orders WHERE id = ? AND customer_id IS NULL',
    [orderId]
  );

  if (!orderCheck.success || orderCheck.data.length === 0) {
    throw new CustomError('Guest order not found', 404);
  }

  const order = orderCheck.data[0];

  // Get order tracking history
  const trackingResult = await executeQuery(
    `SELECT ot.*, o.status as current_status, o.total, o.type, o.created_at as order_date
     FROM order_tracking ot
     JOIN orders o ON ot.order_id = o.id
     WHERE ot.order_id = ?
     ORDER BY ot.created_at ASC`,
    [orderId]
  );

  // Get order items
  const itemsResult = await executeQuery(
    `SELECT id, menu_item_id, menu_item_name, price, quantity, notes
     FROM order_items 
     WHERE order_id = ?
     ORDER BY created_at ASC`,
    [orderId]
  );

  res.json({
    success: true,
    data: {
      order: order,
      tracking: trackingResult.success ? trackingResult.data : [],
      items: itemsResult.success ? itemsResult.data : [],
      currentStatus: order.status || 'pending'
    }
  });
}));

// Get order tracking for a specific order
router.get('/:orderId', [
  authenticateToken,
  param('orderId').isLength({ min: 1 }).withMessage('Valid order ID required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  const userId = req.user.id;
  const userRole = req.user.role;

  // Check if order exists and user has access
  let orderCheck;
  if (['manager', 'staff'].includes(userRole)) {
    // Managers and staff can access any order
    orderCheck = await executeQuery(
      'SELECT id, customer_id, status FROM orders WHERE id = ?',
      [orderId]
    );
  } else {
    // Customers can only access their own orders
    orderCheck = await executeQuery(
      'SELECT id, customer_id, status FROM orders WHERE id = ? AND customer_id = ?',
      [orderId, userId]
    );
  }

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

  // Get order items
  const itemsResult = await executeQuery(
    `SELECT id, menu_item_id, menu_item_name, price, quantity, notes
     FROM order_items 
     WHERE order_id = ?
     ORDER BY created_at ASC`,
    [orderId]
  );

  res.json({
    success: true,
    data: {
      orderId,
      tracking: trackingResult.success ? trackingResult.data : [],
      items: itemsResult.success ? itemsResult.data : [],
      currentStatus: orderCheck.data[0].status || 'pending'
    }
  });
}));

// Get customer's order history with tracking
router.get('/customer/orders', [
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
     (SELECT COUNT(*) FROM feedback WHERE order_id = o.id AND status = 'approved') as feedback_count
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

  // Get order items and feedback images for each order
  const ordersWithItems = [];
  if (ordersResult.success) {
    for (const order of ordersResult.data) {
      const itemsResult = await executeQuery(
        `SELECT id, menu_item_id, menu_item_name, price, quantity, notes
         FROM order_items 
         WHERE order_id = ?
         ORDER BY created_at ASC`,
        [order.id]
      );

      // Get feedback images for this order
      const feedbackImagesResult = await executeQuery(
        `SELECT fi.image_url 
         FROM feedback_images fi
         JOIN feedback f ON fi.feedback_id = f.id
         WHERE f.order_id = ?
         ORDER BY fi.uploaded_at ASC`,
        [order.id]
      );
      
      ordersWithItems.push({
        ...order,
        items: itemsResult.success ? itemsResult.data : [],
        feedback_images: feedbackImagesResult.success ? feedbackImagesResult.data.map(img => img.image_url) : []
      });
    }
  }

  res.json({
    success: true,
    data: {
      orders: ordersWithItems,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: countResult.success ? countResult.data[0].total : 0,
        pages: Math.ceil((countResult.success ? countResult.data[0].total : 0) / limit)
      }
    }
  });
}));

// Get all orders for manager/staff (with tracking info)
router.get('/manager/orders', [
  authenticateToken,
  authorize('manager', 'staff'),
  validatePagination,
  validateRequest
], asyncHandler(async (req, res) => {
  const { page = 1, limit = 10 } = req.query;
  const offset = (page - 1) * limit;

  const ordersResult = await executeQuery(
    `SELECT o.*, 
     (SELECT status FROM order_tracking WHERE order_id = o.id ORDER BY created_at DESC LIMIT 1) as current_status,
     (SELECT status_message FROM order_tracking WHERE order_id = o.id ORDER BY created_at DESC LIMIT 1) as status_message,
     (SELECT COUNT(*) FROM feedback WHERE order_id = o.id AND status = 'approved') as feedback_count
     FROM orders o
     ORDER BY o.created_at DESC
     LIMIT ? OFFSET ?`,
    [parseInt(limit), parseInt(offset)]
  );

  const countResult = await executeQuery(
    'SELECT COUNT(*) as total FROM orders'
  );

  // Get order items and feedback images for each order
  const ordersWithItems = [];
  if (ordersResult.success) {
    for (const order of ordersResult.data) {
      const itemsResult = await executeQuery(
        `SELECT id, menu_item_id, menu_item_name, price, quantity, notes
         FROM order_items 
         WHERE order_id = ?
         ORDER BY created_at ASC`,
        [order.id]
      );

      // Get feedback images for this order
      const feedbackImagesResult = await executeQuery(
        `SELECT fi.image_url 
         FROM feedback_images fi
         JOIN feedback f ON fi.feedback_id = f.id
         WHERE f.order_id = ?
         ORDER BY fi.uploaded_at ASC`,
        [order.id]
      );
      
      ordersWithItems.push({
        ...order,
        items: itemsResult.success ? itemsResult.data : [],
        feedback_images: feedbackImagesResult.success ? feedbackImagesResult.data.map(img => img.image_url) : []
      });
    }
  }

  res.json({
    success: true,
    data: {
      orders: ordersWithItems,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: countResult.success ? countResult.data[0].total : 0,
        pages: Math.ceil((countResult.success ? countResult.data[0].total : 0) / limit)
      }
    }
  });
}));

// Update order status (Manager/Staff only)
router.patch('/:orderId/status', [
  authenticateToken,
  param('orderId').isLength({ min: 1 }).withMessage('Valid order ID required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  const { status, statusMessage } = req.body;
  const userId = req.user.id;
  const userRole = req.user.role;

  // Check if user has permission to update order status
  if (!['manager', 'staff', 'delivery'].includes(userRole)) {
    throw new CustomError('Insufficient permissions', 403);
  }

  // Check if order exists
  const existingOrder = await executeQuery(
    'SELECT id, customer_id, status FROM orders WHERE id = ?',
    [orderId]
  );

  if (!existingOrder.success || existingOrder.data.length === 0) {
    throw new CustomError('Order not found', 404);
  }

  const order = existingOrder.data[0];

  // Update order status
  const updateResult = await executeQuery(
    'UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [status, orderId]
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to update order status', 500);
  }

  // Create order tracking entry
  const { randomUUID } = await import('crypto');
  const trackingId = randomUUID();
  
  const statusMessages = {
    'pending': 'Your order has been received and is being processed',
    'confirmed': 'Your order has been confirmed and will be prepared soon',
    'preparing': 'Your order is being prepared with care',
    'ready': 'Your order is ready for pickup/delivery',
    'out-for-delivery': 'Your order is out for delivery',
    'delivered': 'Your order has been delivered',
    'completed': 'Your order has been completed',
    'cancelled': 'Your order has been cancelled'
  };

  const message = statusMessage || statusMessages[status] || `Your order #${orderId.slice(-8)} status has been updated to ${status}`;
  
  await executeQuery(
    'INSERT INTO order_tracking (id, order_id, status, status_message) VALUES (?, ?, ?, ?)',
    [trackingId, orderId, status, message]
  );

  // Create notification for customer
  const { randomUUID: notificationUUID } = await import('crypto');
  const notificationId = notificationUUID();
  
  await executeQuery(
    'INSERT INTO notifications (id, user_id, title, message, type, order_id) VALUES (?, ?, ?, ?, ?, ?)',
    [notificationId, order.customer_id, 'Order Status Updated', message, 'order', orderId]
  );

  // Create feedback request notification when order is completed
  if (status === 'completed' || status === 'delivered') {
    const { randomUUID: feedbackNotificationUUID } = await import('crypto');
    const feedbackNotificationId = feedbackNotificationUUID();
    
    await executeQuery(
      'INSERT INTO notifications (id, user_id, title, message, type, order_id) VALUES (?, ?, ?, ?, ?, ?)',
      [
        feedbackNotificationId, 
        order.customer_id, 
        'Share Your Experience', 
        `How was your order #${orderId.slice(-8)}? Share your feedback and earn reward coins!`, 
        'feedback_request',
        orderId
      ]
    );
  }

  res.json({
    success: true,
    message: 'Order status updated successfully',
    data: {
      orderId,
      newStatus: status,
      trackingId
    }
  });
}));

// Get order statistics for customer
router.get('/customer/stats', [
  authenticateToken,
  validateRequest
], asyncHandler(async (req, res) => {
  const customerId = req.user.id;

  const statsResult = await executeQuery(
    `SELECT 
      COUNT(*) as total_orders,
      COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_orders,
      COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_orders,
      COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled_orders,
      SUM(CASE WHEN status = 'completed' THEN total ELSE 0 END) as total_spent,
      AVG(CASE WHEN status = 'completed' THEN total ELSE NULL END) as average_order_value
     FROM orders 
     WHERE customer_id = ?`,
    [customerId]
  );

  const recentOrdersResult = await executeQuery(
    `SELECT id, status, total, created_at
     FROM orders 
     WHERE customer_id = ?
     ORDER BY created_at DESC
     LIMIT 5`,
    [customerId]
  );

  res.json({
    success: true,
    data: {
      stats: statsResult.success ? statsResult.data[0] : {},
      recentOrders: recentOrdersResult.success ? recentOrdersResult.data : []
    }
  });
}));

export default router;