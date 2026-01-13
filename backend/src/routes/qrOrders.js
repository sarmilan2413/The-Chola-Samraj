import express from 'express';
import { body, query, param } from 'express-validator';
import { executeQuery, executeTransaction } from '../config/mysql.js';
import { authenticateToken, authorize, optionalAuth } from '../middleware/auth.js';
import { validateRequest, sanitizeInput } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';
import QRCode from 'qrcode';
import crypto from 'crypto';

const router = express.Router();

// Generate QR code for a table
router.get('/generate/:tableNumber', [
  param('tableNumber').isInt({ min: 1 }).withMessage('Table number must be a positive integer'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { tableNumber } = req.params;
  
  // Check if table exists
  const tableResult = await executeQuery(
    'SELECT * FROM restaurant_tables WHERE table_number = ?',
    [tableNumber]
  );
  
  if (!tableResult.success || tableResult.data.length === 0) {
    throw new CustomError('Table not found', 404);
  }
  
  const table = tableResult.data[0];
  
  // Check if QR code already exists
  const existingQrResult = await executeQuery(
    'SELECT * FROM qr_codes WHERE table_number = ? AND qr_type = "table"',
    [tableNumber]
  );
  
  let qrCode;
  if (existingQrResult.success && existingQrResult.data.length > 0) {
    qrCode = existingQrResult.data[0];
  } else {
    // Generate new QR code
    const qrId = `qr-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const qrCodeString = `CHOLA-TABLE-${tableNumber}-${new Date().getFullYear()}`;
    const qrUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/qr-order?table=${tableNumber}&code=${qrCodeString}`;
    
    // Generate QR code image
    const qrCodeDataURL = await QRCode.toDataURL(qrUrl, {
      width: 300,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      }
    });
    
    // Insert QR code into database
    const insertResult = await executeQuery(
      `INSERT INTO qr_codes (id, table_number, qr_code, qr_type, is_active) 
       VALUES (?, ?, ?, 'table', TRUE)`,
      [qrId, tableNumber, qrCodeString]
    );
    
    if (!insertResult.success) {
      throw new CustomError('Failed to create QR code', 500);
    }
    
    qrCode = {
      id: qrId,
      table_number: tableNumber,
      qr_code: qrCodeString,
      qr_type: 'table',
      is_active: true,
      qr_url: qrUrl,
      qr_image: qrCodeDataURL
    };
  }
  
  res.json({
    success: true,
    data: {
      qr_code: qrCode,
      table: table,
      qr_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/qr-order?table=${tableNumber}&code=${qrCode.qr_code}`,
      qr_image: qrCode.qr_image || await QRCode.toDataURL(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/qr-order?table=${tableNumber}&code=${qrCode.qr_code}`, {
        width: 300,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      })
    }
  });
}));

// Get QR code for a table
router.get('/table/:tableNumber', [
  param('tableNumber').isInt({ min: 1 }).withMessage('Table number must be a positive integer'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { tableNumber } = req.params;
  
  const result = await executeQuery(
    `SELECT qc.*, rt.capacity, rt.location, rt.description 
     FROM qr_codes qc 
     LEFT JOIN restaurant_tables rt ON qc.table_number = rt.table_number 
     WHERE qc.table_number = ? AND qc.qr_type = 'table' AND qc.is_active = TRUE`,
    [tableNumber]
  );
  
  if (!result.success || result.data.length === 0) {
    throw new CustomError('QR code not found for this table', 404);
  }
  
  const qrCode = result.data[0];
  const qrUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/qr-order?table=${tableNumber}&code=${qrCode.qr_code}`;
  
  res.json({
    success: true,
    data: {
      ...qrCode,
      qr_url: qrUrl
    }
  });
}));

// Create QR order session
router.post('/session', [
  body('table_number').isInt({ min: 1 }).withMessage('Table number is required'),
  body('qr_code').notEmpty().withMessage('QR code is required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { table_number, qr_code } = req.body;
  
  // Verify QR code
  const qrResult = await executeQuery(
    'SELECT * FROM qr_codes WHERE table_number = ? AND qr_code = ? AND is_active = TRUE',
    [table_number, qr_code]
  );
  
  if (!qrResult.success || qrResult.data.length === 0) {
    throw new CustomError('Invalid QR code', 400);
  }
  
  // Generate session token
  const sessionToken = crypto.randomBytes(32).toString('hex');
  const sessionId = `qrs-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours
  
  // Create session
  const sessionResult = await executeQuery(
    `INSERT INTO qr_sessions (id, qr_code_id, table_number, session_token, is_active, expires_at) 
     VALUES (?, ?, ?, ?, TRUE, ?)`,
    [sessionId, qrResult.data[0].id, table_number, sessionToken, expiresAt]
  );
  
  if (!sessionResult.success) {
    throw new CustomError('Failed to create session', 500);
  }
  
  res.json({
    success: true,
    data: {
      session_id: sessionId,
      session_token: sessionToken,
      table_number: table_number,
      expires_at: expiresAt
    }
  });
}));

// Create QR order
router.post('/create', [
  body('session_token').notEmpty().withMessage('Session token is required'),
  body('customer_name').optional().isString().withMessage('Customer name must be a string'),
  body('customer_phone').optional().isString().withMessage('Customer phone must be a string'),
  body('customer_email').optional().isEmail().withMessage('Valid email is required'),
  body('order_type').optional().isIn(['dine_in', 'takeaway', 'delivery']).withMessage('Invalid order type'),
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.menu_item_id').notEmpty().withMessage('Menu item ID is required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('items.*.special_instructions').optional().isString(),
  body('special_instructions').optional().isString(),
  body('promo_code').optional().isString(),
  validateRequest
], asyncHandler(async (req, res) => {
  const { 
    session_token, 
    customer_name, 
    customer_phone, 
    customer_email, 
    order_type = 'dine_in',
    items,
    special_instructions,
    promo_code
  } = req.body;
  
  // Verify session
  const sessionResult = await executeQuery(
    `SELECT qs.*, qc.qr_code 
     FROM qr_sessions qs 
     LEFT JOIN qr_codes qc ON qs.qr_code_id = qc.id 
     WHERE qs.session_token = ? AND qs.is_active = TRUE AND qs.expires_at > NOW()`,
    [session_token]
  );
  
  if (!sessionResult.success || sessionResult.data.length === 0) {
    throw new CustomError('Invalid or expired session', 400);
  }
  
  const session = sessionResult.data[0];
  
  // Validate menu items
  const menuItemIds = items.map(item => item.menu_item_id);
  const menuResult = await executeQuery(
    `SELECT id, name, price, is_available FROM menu_items WHERE id IN (${menuItemIds.map(() => '?').join(',')})`,
    menuItemIds
  );
  
  if (!menuResult.success || menuResult.data.length !== menuItemIds.length) {
    throw new CustomError('Invalid menu items', 400);
  }
  
  const menuItems = menuResult.data;
  
  // Check if all items are available
  const unavailableItems = menuItems.filter(item => !item.is_available);
  if (unavailableItems.length > 0) {
    throw new CustomError(`Items not available: ${unavailableItems.map(item => item.name).join(', ')}`, 400);
  }
  
  // Calculate total
  let total = 0;
  const orderItems = items.map(item => {
    const menuItem = menuItems.find(mi => mi.id === item.menu_item_id);
    const itemTotal = menuItem.price * item.quantity;
    total += itemTotal;
    
    return {
      menu_item_id: item.menu_item_id,
      quantity: item.quantity,
      unit_price: menuItem.price,
      total_price: itemTotal,
      special_instructions: item.special_instructions || null
    };
  });
  
  // Apply promo code discount if provided
  let discount = 0;
  let promoCodeId = null;
  if (promo_code) {
    const promoResult = await executeQuery(
      `SELECT * FROM promotions 
       WHERE promo_code = ? AND is_active = TRUE 
       AND valid_from <= NOW() AND valid_to >= NOW() 
       AND (usage_limit IS NULL OR used_count < usage_limit)`,
      [promo_code.toUpperCase()]
    );
    
    if (promoResult.success && promoResult.data.length > 0) {
      const promo = promoResult.data[0];
      promoCodeId = promo.id;
      
      if (promo.discount_type === 'percentage') {
        discount = Math.min(total * (promo.discount_value / 100), promo.maximum_discount || total);
      } else if (promo.discount_type === 'fixed') {
        discount = Math.min(promo.discount_value, total);
      }
    }
  }
  
  const finalTotal = total - discount;
  const coinsEarned = Math.floor(finalTotal / 10); // 1 coin per LKR 10
  
  // Create order using transaction
  const orderId = `qro-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  
  console.log('Creating QR order with ID:', orderId);
  console.log('Session data:', session);
  console.log('Order items:', orderItems);
  console.log('Final total:', finalTotal);
  
  const transactionResult = await executeTransaction(async (connection) => {
    try {
      console.log('Step 1: Creating QR order...');
      // Create QR order
      await connection.execute(
        `INSERT INTO qr_orders (
          id, qr_code_id, table_number, customer_name, customer_phone, customer_email,
          order_type, total, status, payment_method, payment_status, special_instructions,
          discount, coins_earned, promo_code_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending', 'pending', ?, ?, ?, ?)`,
        [
          orderId, session.qr_code_id, session.table_number, customer_name, customer_phone, customer_email,
          order_type, finalTotal, special_instructions, discount, coinsEarned, promoCodeId
        ]
      );
      console.log('Step 1: QR order created successfully');
    } catch (error) {
      console.error('Error creating QR order:', error);
      throw error;
    }
    
    // Create order items
    for (const item of orderItems) {
      const itemId = `qroi-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      await connection.execute(
        `INSERT INTO qr_order_items (id, qr_order_id, menu_item_id, quantity, unit_price, total_price, special_instructions) 
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [itemId, orderId, item.menu_item_id, item.quantity, item.unit_price, item.total_price, item.special_instructions]
      );
    }
    
    // Create initial tracking entry
    const trackingId = `qrot-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    await connection.execute(
      `INSERT INTO qr_order_tracking (id, qr_order_id, status, notes) 
       VALUES (?, ?, 'pending', 'Order received via QR code')`,
      [trackingId, orderId]
    );
    
    // Update promo code usage if applied
    if (promoCodeId) {
      await connection.execute(
        'UPDATE promotions SET used_count = used_count + 1 WHERE id = ?',
        [promoCodeId]
      );
    }
    
    // Skip analytics for now to avoid transaction issues
    // Analytics can be updated separately
  });
  
  if (!transactionResult.success) {
    throw new CustomError('Failed to create order', 500);
  }
  
  res.json({
    success: true,
    data: {
      order_id: orderId,
      table_number: session.table_number,
      total: finalTotal,
      discount: discount,
      coins_earned: coinsEarned,
      status: 'pending',
      items: orderItems.length
    }
  });
}));

// Get QR orders for a table
router.get('/table/:tableNumber/orders', [
  param('tableNumber').isInt({ min: 1 }).withMessage('Table number must be a positive integer'),
  query('status').optional().isIn(['pending', 'confirmed', 'preparing', 'ready', 'served', 'cancelled']),
  validateRequest
], asyncHandler(async (req, res) => {
  const { tableNumber } = req.params;
  const { status } = req.query;
  
  let whereClause = 'WHERE qo.table_number = ?';
  let queryParams = [tableNumber];
  
  if (status) {
    whereClause += ' AND qo.status = ?';
    queryParams.push(status);
  }
  
  const result = await executeQuery(
    `SELECT 
      qo.*,
      COUNT(qoi.id) as item_count,
      GROUP_CONCAT(mi.name SEPARATOR ', ') as items
     FROM qr_orders qo
     LEFT JOIN qr_order_items qoi ON qo.id = qoi.qr_order_id
     LEFT JOIN menu_items mi ON qoi.menu_item_id = mi.id
     ${whereClause}
     GROUP BY qo.id
     ORDER BY qo.created_at DESC`,
    queryParams
  );
  
  if (!result.success) {
    throw new CustomError('Failed to fetch orders', 500);
  }
  
  res.json({
    success: true,
    data: {
      orders: result.data,
      count: result.data.length
    }
  });
}));

// Get QR order details
router.get('/:orderId', [
  param('orderId').isLength({ min: 1 }).withMessage('Valid order ID is required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  
  // Get order details
  const orderResult = await executeQuery(
    `SELECT qo.*, qc.qr_code 
     FROM qr_orders qo
     LEFT JOIN qr_codes qc ON qo.qr_code_id = qc.id
     WHERE qo.id = ?`,
    [orderId]
  );
  
  if (!orderResult.success || orderResult.data.length === 0) {
    throw new CustomError('Order not found', 404);
  }
  
  // Get order items
  const itemsResult = await executeQuery(
    `SELECT qoi.*, mi.name, mi.description, mi.image_url
     FROM qr_order_items qoi
     LEFT JOIN menu_items mi ON qoi.menu_item_id = mi.id
     WHERE qoi.qr_order_id = ?`,
    [orderId]
  );
  
  // Get order tracking
  const trackingResult = await executeQuery(
    `SELECT qot.*, u.name as updated_by_name
     FROM qr_order_tracking qot
     LEFT JOIN users u ON qot.updated_by = u.id
     WHERE qot.qr_order_id = ?
     ORDER BY qot.created_at ASC`,
    [orderId]
  );
  
  res.json({
    success: true,
    data: {
      order: orderResult.data[0],
      items: itemsResult.success ? itemsResult.data : [],
      tracking: trackingResult.success ? trackingResult.data : []
    }
  });
}));

// Update QR order status (Staff/Manager only)
router.put('/:orderId/status', [
  authenticateToken,
  authorize(['staff', 'manager', 'admin']),
  param('orderId').isLength({ min: 1 }).withMessage('Valid order ID is required'),
  body('status').isIn(['pending', 'confirmed', 'preparing', 'ready', 'served', 'cancelled']).withMessage('Invalid status'),
  body('notes').optional().isString(),
  validateRequest
], asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  const { status, notes } = req.body;
  const userId = req.user.id;
  
  // Check if order exists
  const orderResult = await executeQuery(
    'SELECT * FROM qr_orders WHERE id = ?',
    [orderId]
  );
  
  if (!orderResult.success || orderResult.data.length === 0) {
    throw new CustomError('Order not found', 404);
  }
  
  // Update order status
  const updateResult = await executeQuery(
    'UPDATE qr_orders SET status = ?, updated_at = NOW() WHERE id = ?',
    [status, orderId]
  );
  
  if (!updateResult.success) {
    throw new CustomError('Failed to update order status', 500);
  }
  
  // Add tracking entry
  const trackingId = `qrot-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const trackingResult = await executeQuery(
    `INSERT INTO qr_order_tracking (id, qr_order_id, status, notes, updated_by) 
     VALUES (?, ?, ?, ?, ?)`,
    [trackingId, orderId, status, notes || `Status updated to ${status}`, userId]
  );
  
  res.json({
    success: true,
    data: {
      order_id: orderId,
      status: status,
      updated_at: new Date()
    }
  });
}));

// Get QR analytics
router.get('/analytics/summary', [
  authenticateToken,
  authorize(['manager', 'admin']),
  query('table_number').optional().isInt({ min: 1 }),
  query('date_from').optional().isISO8601(),
  query('date_to').optional().isISO8601(),
  validateRequest
], asyncHandler(async (req, res) => {
  const { table_number, date_from, date_to } = req.query;
  
  let whereClause = '';
  let queryParams = [];
  
  if (table_number) {
    whereClause += ' WHERE qa.table_number = ?';
    queryParams.push(table_number);
  }
  
  if (date_from) {
    whereClause += whereClause ? ' AND qa.created_at >= ?' : ' WHERE qa.created_at >= ?';
    queryParams.push(date_from);
  }
  
  if (date_to) {
    whereClause += whereClause ? ' AND qa.created_at <= ?' : ' WHERE qa.created_at <= ?';
    queryParams.push(date_to);
  }
  
  const result = await executeQuery(
    `SELECT 
      qa.*,
      rt.capacity,
      rt.location
     FROM qr_analytics qa
     LEFT JOIN restaurant_tables rt ON qa.table_number = rt.table_number
     ${whereClause}
     ORDER BY qa.total_revenue DESC`,
    queryParams
  );
  
  if (!result.success) {
    throw new CustomError('Failed to fetch analytics', 500);
  }
  
  // Calculate totals
  const totals = result.data.reduce((acc, item) => {
    acc.total_scans += item.scan_count;
    acc.total_orders += item.order_count;
    acc.total_revenue += parseFloat(item.total_revenue);
    return acc;
  }, { total_scans: 0, total_orders: 0, total_revenue: 0 });
  
  res.json({
    success: true,
    data: {
      analytics: result.data,
      totals: totals,
      count: result.data.length
    }
  });
}));

export default router;
