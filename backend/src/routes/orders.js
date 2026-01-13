import express from 'express';
import { body, query, param } from 'express-validator';
import { executeQuery, executeTransaction } from '../config/mysql.js';
import { authenticateToken, authorize, optionalAuth } from '../middleware/auth.js';
import { validateRequest, sanitizeInput, validatePagination } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';
import { OrderValidator } from '../utils/orderValidator.js';
import { randomUUID } from 'crypto';

const router = express.Router();

// Guest order creation endpoint (no authentication required)
router.post('/guest', [
  sanitizeInput,
  body('customer_name').trim().isLength({ min: 2, max: 100 }).withMessage('Customer name is required'),
  body('customer_phone').trim().isLength({ min: 10, max: 20 }).withMessage('Valid phone number required'),
  body('customer_email').optional().isEmail().normalizeEmail().withMessage('Valid email required'),
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('type').isIn(['delivery', 'takeout', 'dine-in']).withMessage('Valid order type required'),
  body('payment_method').isIn(['cash', 'card', 'wallet']).withMessage('Valid payment method required'),
  body('delivery_address').optional().trim().isLength({ max: 500 }).withMessage('Delivery address too long'),
  body('table_number').optional().isInt({ min: 1, max: 50 }).withMessage('Valid table number required'),
  body('special_instructions').optional().trim().isLength({ max: 500 }).withMessage('Special instructions too long'),
  validateRequest
], asyncHandler(async (req, res) => {
  const {
    customer_name,
    customer_phone,
    customer_email,
    items,
    type,
    payment_method,
    delivery_address,
    table_number,
    special_instructions,
    discount = 0
  } = req.body;

  // Basic validation
  if (!items || items.length === 0) {
    throw new CustomError('At least one item is required', 400);
  }

  if (type === 'delivery' && !delivery_address) {
    throw new CustomError('Delivery address is required for delivery orders', 400);
  }

  // Generate order ID and customer ID
  const orderId = randomUUID();
  const customerId = null; // Guest orders don't have a customer_id

  // Calculate total and validate items
  let total = 0;
  const orderItems = [];
  
  for (const item of items) {
    const menuResult = await executeQuery(
      'SELECT id, name, price FROM menu_items WHERE id = ? AND is_available = 1',
      [item.menu_item_id]
    );
    
    if (!menuResult.success || menuResult.data.length === 0) {
      throw new CustomError(`Menu item ${item.menu_item_id} not found or not available`, 400);
    }
    
    const menuItem = menuResult.data[0];
    const itemTotal = menuItem.price * item.quantity;
    total += itemTotal;
    
    orderItems.push({
      id: randomUUID(),
      order_id: orderId,
      menu_item_id: menuItem.id,
      menu_item_name: menuItem.name,
      price: menuItem.price,
      quantity: item.quantity
    });
  }

  // Execute transaction
  const transactionResult = await executeTransaction(async (connection) => {
    // Create order
    await connection.execute(
      `INSERT INTO orders (id, customer_id, customer_name, customer_phone, customer_email, total, type, payment_method, payment_status, delivery_address, table_number, special_instructions, discount, status, created_at) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, 'pending', CURRENT_TIMESTAMP)`,
      [orderId, customerId, customer_name, customer_phone, customer_email || null, total, type, payment_method, delivery_address || null, table_number || null, special_instructions || null, discount]
    );

    // Add order items
    for (const item of orderItems) {
      const itemId = randomUUID();
      await connection.execute(
        `INSERT INTO order_items (id, order_id, menu_item_id, menu_item_name, price, quantity, notes, created_at) 
         VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [itemId, orderId, item.menu_item_id, item.menu_item_name, item.price, item.quantity, null]
      );
    }
    
    return { orderId, total };
  });
  if (!transactionResult.success) {
    throw new CustomError('Failed to create order', 500);
  }

  // Create initial order tracking entry
  const trackingId = randomUUID();
  await executeQuery(
    'INSERT INTO order_tracking (id, order_id, status, status_message, created_at) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)',
    [trackingId, orderId, 'pending', 'Order received and is being processed']
  );

  res.status(201).json({
    success: true,
    message: 'Order created successfully',
    data: {
      order: {
        id: orderId,
        customer_id: customerId,
        customer_name,
        customer_phone,
        customer_email,
        total,
        type,
        payment_method,
        delivery_address,
        table_number,
        special_instructions,
        discount,
        status: 'pending',
        created_at: new Date().toISOString()
      },
      coinsEarned: 0 // Guests don't earn coins
    }
  });
}));

// Create new order - Simplified version (authenticated users)
router.post('/', [
  authenticateToken,
  sanitizeInput
], asyncHandler(async (req, res) => {
  const {
    items,
    type,
    payment_method,
    payment_status = 'pending',
    delivery_address,
    table_number,
    special_instructions,
    discount = 0,
    promo_code
  } = req.body;

  const customer_id = req.user.id;
  const customer_name = req.user.name;

  // Basic validation
  if (!items || items.length === 0) {
    throw new CustomError('At least one item is required', 400);
  }

  if (!type || !payment_method) {
    throw new CustomError('Order type and payment method are required', 400);
  }

  if (type === 'delivery' && !delivery_address) {
    throw new CustomError('Delivery address is required for delivery orders', 400);
  }

  // Generate order ID first
  const orderId = randomUUID();

  // Calculate total and validate items
  let total = 0;
  const orderItems = [];
  
  for (const item of items) {
    const menuResult = await executeQuery(
      'SELECT id, name, price FROM menu_items WHERE id = ? AND is_available = 1',
      [item.menu_item_id]
    );
    
    if (!menuResult.success || menuResult.data.length === 0) {
      throw new CustomError(`Menu item ${item.menu_item_id} not found or not available`, 400);
    }
    
    const menuItem = menuResult.data[0];
    const itemTotal = menuItem.price * item.quantity;
    total += itemTotal;
    
    orderItems.push({
      id: randomUUID(),
      order_id: orderId,
      menu_item_id: menuItem.id,
      menu_item_name: menuItem.name,
      price: menuItem.price,
      quantity: item.quantity
    });
  }

  // Create order using transaction
  const transactionResult = await executeTransaction(async (connection) => {
    // Create order
    await connection.execute(
      `INSERT INTO orders (id, customer_id, customer_name, total, type, payment_method, payment_status, delivery_address, table_number, special_instructions, discount, status, created_at) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', CURRENT_TIMESTAMP)`,
      [orderId, customer_id, customer_name, total, type, payment_method, payment_status, delivery_address || null, table_number || null, special_instructions || null, discount]
    );

    // Add order items
    for (const item of orderItems) {
      const itemId = randomUUID();
      await connection.execute(
        `INSERT INTO order_items (id, order_id, menu_item_id, menu_item_name, price, quantity, notes, created_at) 
         VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [itemId, orderId, item.menu_item_id, item.menu_item_name, item.price, item.quantity, null]
      );
    }
    
    return { orderId, total };
  });
  if (!transactionResult.success) {
    throw new CustomError('Failed to create order', 500);
  }

  // Create initial order tracking entry
  const trackingId = randomUUID();
  await executeQuery(
    'INSERT INTO order_tracking (id, order_id, status, status_message, created_at) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)',
    [trackingId, orderId, 'pending', 'Order received and is being processed']
  );

  // Create notification for order received
  const notificationId = randomUUID();
  await executeQuery(
    'INSERT INTO notifications (id, user_id, title, message, type, order_id) VALUES (?, ?, ?, ?, ?, ?)',
    [notificationId, customer_id, 'Order Received', `Your order #${orderId.slice(-8)} has been received and is being processed`, 'order', orderId]
  );

  // Create initial feedback entry with default images when order is received
  const feedbackId = randomUUID();
  
  // Create feedback entry with default rating and comment
  await executeQuery(
    'INSERT INTO feedback (id, order_id, customer_id, rating, comment, feedback_type, status, coins_awarded) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [feedbackId, orderId, customer_id, 5, 'Order received successfully! Looking forward to the delicious food.', 'overall', 'pending', 0]
  );

  // Add default feedback images (placeholder images for order received)
  const defaultImages = [
    {
      name: 'order-received-icon.png',
      url: '/uploads/feedback/default/order-received-icon.png',
      size: 1024
    },
    {
      name: 'food-preparation-icon.png', 
      url: '/uploads/feedback/default/food-preparation-icon.png',
      size: 1024
    }
  ];

  for (const image of defaultImages) {
    const imageId = randomUUID();
    await executeQuery(
      'INSERT INTO feedback_images (id, feedback_id, image_url, image_name, image_size) VALUES (?, ?, ?, ?, ?)',
      [imageId, feedbackId, image.url, image.name, image.size]
    );
  }

  // Create feedback notification
  const feedbackNotificationId = randomUUID();
  await executeQuery(
    'INSERT INTO notifications (id, user_id, title, message, type, order_id) VALUES (?, ?, ?, ?, ?, ?)',
    [feedbackNotificationId, customer_id, 'Feedback Ready', `Your order #${orderId.slice(-8)} feedback is ready! You can add photos and comments to earn more coins!`, 'feedback_request', orderId]
  );

  // Calculate coins earned using enhanced reward service
  const RewardService = (await import('../services/rewardService.js')).default;
  const coinsEarned = await RewardService.calculateOrderCoins(customer_id, total, type);

  res.status(201).json({
    success: true,
    message: 'Order created successfully',
    data: {
      order: {
        id: orderId,
        customer_id,
        customer_name,
        total,
        type,
        payment_method,
        payment_status,
        delivery_address,
        table_number,
        special_instructions,
        discount,
        status: 'pending',
        created_at: new Date().toISOString()
      },
      coinsEarned
    }
  });
}));

// Complete order and award coins
router.post('/:id/complete', [
  authenticateToken,
  authorize('manager'),
  param('id').isUUID().withMessage('Valid order ID required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id: orderId } = req.params;

  // Get order details
  const orderResult = await executeQuery(`
    SELECT id, customer_id, total, type, status 
    FROM orders 
    WHERE id = ?
  `, [orderId]);

  if (!orderResult.success || orderResult.data.length === 0) {
    throw new CustomError('Order not found', 404);
  }

  const order = orderResult.data[0];

  if (order.status !== 'pending' && order.status !== 'confirmed') {
    throw new CustomError('Order cannot be completed in current status', 400);
  }

  // Start transaction
  await executeQuery('START TRANSACTION');

  try {
    // Update order status
    await executeQuery(`
      UPDATE orders SET status = 'completed', updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `, [orderId]);

    // Award coins using enhanced reward service
    const RewardService = (await import('../services/rewardService.js')).default;
    const rewardResult = await RewardService.awardOrderCoins(order.customer_id, orderId, order.total, order.type);

    // Create order completion notification
    const notificationId = randomUUID();
    await executeQuery(`
      INSERT INTO notifications (id, user_id, title, message, type, order_id) 
      VALUES (?, ?, ?, ?, ?, ?)
    `, [notificationId, order.customer_id, 'Order Completed!', 
        `Your order #${orderId.slice(-8)} has been completed! You earned ${rewardResult.coinsEarned} coins!`, 
        'order', orderId]);

    await executeQuery('COMMIT');

    res.json({
      success: true,
      message: 'Order completed successfully',
      data: {
        orderId,
        coinsEarned: rewardResult.coinsEarned
      }
    });

  } catch (error) {
    await executeQuery('ROLLBACK');
    throw error;
  }
}));

// Get customer's own orders
router.get('/my-orders', [
  authenticateToken,
  authorize('customer'),
  validatePagination,
  query('status').optional().isIn(['pending', 'confirmed', 'preparing', 'ready', 'out-for-delivery', 'delivered', 'completed', 'cancelled']).withMessage('Invalid status'),
  validateRequest
], asyncHandler(async (req, res) => {
  const customerId = req.user.id;
  const { status } = req.query;
  const { limit, offset } = req.pagination;

  let whereConditions = ['o.customer_id = ?'];
  let queryParams = [customerId];

  if (status) {
    whereConditions.push('o.status = ?');
    queryParams.push(status);
  }

  const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

  // Get total count
  const countQuery = `SELECT COUNT(*) as total FROM orders o ${whereClause}`;
  const countResult = await executeQuery(countQuery, queryParams);
  const total = countResult.data[0].total;

  // Get orders
  const ordersQuery = `
    SELECT o.*
     FROM orders o
     ${whereClause}
     ORDER BY o.created_at DESC
     LIMIT ? OFFSET ?
  `;

  queryParams.push(limit, offset);
  const ordersResult = await executeQuery(ordersQuery, queryParams);

  // Get order items for each order
  const ordersWithItems = [];
  if (ordersResult.success) {
    for (const order of ordersResult.data) {
      const itemsQuery = `
        SELECT id, menu_item_id, menu_item_name, price, quantity, notes
        FROM order_items 
        WHERE order_id = ?
        ORDER BY created_at ASC
      `;
      const itemsResult = await executeQuery(itemsQuery, [order.id]);
      
      ordersWithItems.push({
        ...order,
        items: itemsResult.success ? itemsResult.data : []
      });
    }
  }

  res.json({
    success: true,
    data: {
      orders: ordersWithItems,
      pagination: {
        total,
        page: req.pagination.page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    }
  });
}));

// Get all orders (manager/staff only)
router.get('/', [
  authenticateToken,
  authorize('manager', 'staff'),
  validatePagination,
  query('status').optional().isIn(['pending', 'confirmed', 'preparing', 'ready', 'out-for-delivery', 'delivered', 'completed', 'cancelled']).withMessage('Invalid status'),
  query('type').optional().isIn(['delivery', 'takeout', 'dine-in']).withMessage('Invalid type'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { status, type } = req.query;
  const { limit, offset } = req.pagination;

  let whereConditions = [];
  let queryParams = [];

  if (status) {
    whereConditions.push('o.status = ?');
    queryParams.push(status);
  }

  if (type) {
    whereConditions.push('o.type = ?');
    queryParams.push(type);
  }

  const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

  // Get total count
  const countQuery = `SELECT COUNT(*) as total FROM orders o ${whereClause}`;
  const countResult = await executeQuery(countQuery, queryParams);
  const total = countResult.data[0].total;

  // Get orders
  const ordersQuery = `
    SELECT o.*
     FROM orders o
     ${whereClause}
     ORDER BY o.created_at DESC
     LIMIT ? OFFSET ?
  `;

  queryParams.push(limit, offset);
  const ordersResult = await executeQuery(ordersQuery, queryParams);

  // Get order items for each order
  const ordersWithItems = [];
  if (ordersResult.success) {
    for (const order of ordersResult.data) {
      const itemsQuery = `
        SELECT id, menu_item_id, menu_item_name, price, quantity, notes
        FROM order_items 
        WHERE order_id = ?
        ORDER BY created_at ASC
      `;
      const itemsResult = await executeQuery(itemsQuery, [order.id]);
      
      ordersWithItems.push({
        ...order,
        items: itemsResult.success ? itemsResult.data : []
      });
    }
  }

  res.json({
    success: true,
    data: {
      orders: ordersWithItems,
      pagination: {
        total,
        page: req.pagination.page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    }
  });
}));

// Get single order
router.get('/:id', [
  authenticateToken,
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const userRole = req.user.role;

  let whereClause = 'WHERE o.id = ?';
  let queryParams = [id];

  // Customers can only see their own orders
  if (userRole === 'customer') {
    whereClause += ' AND o.customer_id = ?';
    queryParams.push(userId);
  }

  const orderQuery = `
    SELECT o.*
     FROM orders o
     ${whereClause}
  `;

  const orderResult = await executeQuery(orderQuery, queryParams);

  if (!orderResult.success || orderResult.data.length === 0) {
    throw new CustomError('Order not found', 404);
  }

  const order = orderResult.data[0];

  // Get order items
  const itemsQuery = `
    SELECT id, menu_item_id, menu_item_name, price, quantity, notes
    FROM order_items 
    WHERE order_id = ?
    ORDER BY created_at ASC
  `;
  const itemsResult = await executeQuery(itemsQuery, [order.id]);

  res.json({
    success: true,
    data: {
      order: {
        ...order,
        items: itemsResult.success ? itemsResult.data : []
      }
    }
  });
}));

// Update order status
router.patch('/:id/status', [
  authenticateToken,
  authorize('manager', 'staff'),
  body('status').isIn(['pending', 'confirmed', 'preparing', 'ready', 'out-for-delivery', 'delivered', 'completed', 'cancelled']).withMessage('Invalid status'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  // Check if order exists
  const orderCheck = await executeQuery('SELECT id, customer_id, status FROM orders WHERE id = ?', [id]);
  if (!orderCheck.success || orderCheck.data.length === 0) {
    throw new CustomError('Order not found', 404);
  }

  const order = orderCheck.data[0];

  // Update order status
  await executeQuery(
    'UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [status, id]
  );

  // Add tracking entry
  const { randomUUID } = await import('crypto');
  const trackingId = randomUUID();
  
  const statusMessages = {
    'pending': 'Order received and is being processed',
    'confirmed': 'Order confirmed and will be prepared soon',
    'preparing': 'Your order is being prepared in the kitchen',
    'ready': 'Order is ready for pickup/delivery',
    'out-for-delivery': 'Order is out for delivery',
    'delivered': 'Order has been delivered',
    'completed': 'Order completed successfully',
    'cancelled': 'Order has been cancelled'
  };

  await executeQuery(
    'INSERT INTO order_tracking (id, order_id, status, status_message, created_at) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)',
    [trackingId, id, status, statusMessages[status] || 'Status updated']
  );

  // Create notification for status update
  const notificationId = randomUUID();
  await executeQuery(
    'INSERT INTO notifications (id, user_id, title, message, type, order_id) VALUES (?, ?, ?, ?, ?, ?)',
    [notificationId, order.customer_id, 'Order Status Update', `Your order #${id.slice(-8)} status has been updated to ${status}`, 'order_update', id]
  );

  // Create feedback request notification for completed/delivered orders
  if (status === 'completed' || status === 'delivered') {
    const feedbackNotificationId = randomUUID();
    await executeQuery(
      'INSERT INTO notifications (id, user_id, title, message, type, order_id) VALUES (?, ?, ?, ?, ?, ?)',
      [feedbackNotificationId, order.customer_id, 'Feedback Request', `Your order #${id.slice(-8)} is ready for feedback! Share your experience and earn coins!`, 'feedback_request', id]
    );
  }

  res.json({
    success: true,
    message: 'Order status updated successfully',
    data: {
      orderId: id,
      status,
      updatedAt: new Date().toISOString()
    }
  });
}));

export default router;