import express from 'express';
import { body, query, param } from 'express-validator';
import { executeQuery } from '../config/mysql.js';
import { authenticateToken, authorize, optionalAuth } from '../middleware/auth.js';
import { validateRequest, sanitizeInput, validatePagination } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';

const router = express.Router();

// ==================== ENHANCED PROMOTIONS MANAGEMENT ====================

// Get all promotions with enhanced filtering
router.get('/', [
  optionalAuth,
  validatePagination,
  query('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
  query('valid_now').optional().isBoolean().withMessage('valid_now must be boolean'),
  query('order_type').optional().isIn(['delivery', 'takeout', 'dine-in']).withMessage('Invalid order type'),
  query('is_featured').optional().isBoolean().withMessage('is_featured must be boolean'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { is_active, valid_now, order_type, is_featured } = req.query;
  const { limit, offset } = req.pagination;

  let whereConditions = [];
  let queryParams = [];

  if (is_active !== undefined) {
    whereConditions.push('is_active = ?');
    queryParams.push(is_active === 'true');
  }

  if (valid_now === 'true') {
    whereConditions.push('valid_from <= NOW() AND valid_to >= NOW()');
  }

  if (order_type) {
    whereConditions.push('(order_type IS NULL OR order_type = ?)');
    queryParams.push(order_type);
  }

  if (is_featured !== undefined) {
    whereConditions.push('is_featured = ?');
    queryParams.push(is_featured === 'true');
  }

  const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

  // Get total count
  const countQuery = `SELECT COUNT(*) as total FROM promotions ${whereClause}`;
  const countResult = await executeQuery(countQuery, queryParams);
  const total = countResult.data[0].total;

  // Get promotions with usage statistics
  const promotionsQuery = `
    SELECT 
      p.*,
      COALESCE(pcu.usage_count, 0) as actual_usage_count,
      CASE 
        WHEN p.usage_limit IS NOT NULL AND COALESCE(pcu.usage_count, 0) >= p.usage_limit THEN 'limit_reached'
        WHEN p.valid_to IS NOT NULL AND p.valid_to < NOW() THEN 'expired'
        WHEN p.valid_from IS NOT NULL AND p.valid_from > NOW() THEN 'not_started'
        WHEN p.is_active = false THEN 'inactive'
        ELSE 'active'
      END as status
    FROM promotions p
    LEFT JOIN (
      SELECT promotion_id, COUNT(*) as usage_count
      FROM promo_code_usage
      GROUP BY promotion_id
    ) pcu ON p.id = pcu.promotion_id
    ${whereClause}
    ORDER BY p.is_featured DESC, p.created_at DESC
    LIMIT ? OFFSET ?
  `;

  queryParams.push(limit, offset);
  const promotionsResult = await executeQuery(promotionsQuery, queryParams);

  res.json({
    success: true,
    data: {
      promotions: promotionsResult.data,
      pagination: {
        total,
        page: Math.floor(offset / limit) + 1,
        limit,
        pages: Math.ceil(total / limit)
      }
    }
  });
}));

// Create new promotion with enhanced features
router.post('/', [
  authenticateToken,
  authorize('manager'),
  body('title').trim().isLength({ min: 1, max: 255 }).withMessage('Title is required and must be less than 255 characters'),
  body('description').optional().trim().isLength({ max: 1000 }).withMessage('Description must be less than 1000 characters'),
  body('discount_type').isIn(['percentage', 'fixed', 'buy_one_get_one']).withMessage('Invalid discount type'),
  body('discount_value').isFloat({ min: 0 }).withMessage('Discount value must be a positive number'),
  body('valid_from').optional().isISO8601().withMessage('Valid from must be a valid date'),
  body('valid_to').optional().isISO8601().withMessage('Valid to must be a valid date'),
  body('minimum_order').optional().isFloat({ min: 0 }).withMessage('Minimum order must be a positive number'),
  body('maximum_discount').optional().isFloat({ min: 0 }).withMessage('Maximum discount must be a positive number'),
  body('usage_limit').optional().isInt({ min: 1 }).withMessage('Usage limit must be a positive integer'),
  body('promo_code').optional().trim().isLength({ min: 3, max: 50 }).withMessage('Promo code must be between 3 and 50 characters'),
  body('order_type').optional().isIn(['delivery', 'takeout', 'dine-in']).withMessage('Invalid order type'),
  body('is_featured').optional().isBoolean().withMessage('is_featured must be boolean'),
  body('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
  validateRequest
], asyncHandler(async (req, res) => {
  const {
    title,
    description,
    discount_type,
    discount_value,
    valid_from,
    valid_to,
    minimum_order = 0,
    maximum_discount,
    usage_limit,
    promo_code,
    order_type,
    is_featured = false,
    is_active = true
  } = req.body;

  // Validate date range if both dates provided
  if (valid_from && valid_to) {
    const startDate = new Date(valid_from);
    const endDate = new Date(valid_to);
    
    if (endDate <= startDate) {
      throw new CustomError('End date must be after start date', 400);
    }
  }

  // Check if promo code is unique (if provided)
  if (promo_code) {
    const existingPromo = await executeQuery(`
      SELECT id FROM promotions WHERE promo_code = ?
    `, [promo_code.toUpperCase()]);

    if (existingPromo.success && existingPromo.data.length > 0) {
      throw new CustomError('Promo code already exists', 400);
    }
  }

  const result = await executeQuery(`
    INSERT INTO promotions (
      title, description, discount_type, discount_value, valid_from, valid_to,
      minimum_order, maximum_discount, usage_limit, promo_code, order_type,
      is_featured, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    title, description, discount_type, discount_value, valid_from, valid_to,
    minimum_order, maximum_discount, usage_limit, promo_code?.toUpperCase(), order_type,
    is_featured, is_active
  ]);

  if (!result.success) {
    throw new CustomError('Failed to create promotion', 500);
  }

  res.status(201).json({
    success: true,
    message: 'Promotion created successfully',
    data: { id: result.data.insertId }
  });
}));

// Update promotion
router.put('/:id', [
  authenticateToken,
  authorize('manager'),
  param('id').isUUID().withMessage('Valid promotion ID required'),
  body('title').optional().trim().isLength({ min: 1, max: 255 }).withMessage('Title must be less than 255 characters'),
  body('description').optional().trim().isLength({ max: 1000 }).withMessage('Description must be less than 1000 characters'),
  body('discount_type').optional().isIn(['percentage', 'fixed', 'buy_one_get_one']).withMessage('Invalid discount type'),
  body('discount_value').optional().isFloat({ min: 0 }).withMessage('Discount value must be a positive number'),
  body('valid_from').optional().isISO8601().withMessage('Valid from must be a valid date'),
  body('valid_to').optional().isISO8601().withMessage('Valid to must be a valid date'),
  body('minimum_order').optional().isFloat({ min: 0 }).withMessage('Minimum order must be a positive number'),
  body('maximum_discount').optional().isFloat({ min: 0 }).withMessage('Maximum discount must be a positive number'),
  body('usage_limit').optional().isInt({ min: 1 }).withMessage('Usage limit must be a positive integer'),
  body('promo_code').optional().trim().isLength({ min: 3, max: 50 }).withMessage('Promo code must be between 3 and 50 characters'),
  body('order_type').optional().isIn(['delivery', 'takeout', 'dine-in']).withMessage('Invalid order type'),
  body('is_featured').optional().isBoolean().withMessage('is_featured must be boolean'),
  body('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  // Check if promo code is unique (if being updated)
  if (updates.promo_code) {
    const existingPromo = await executeQuery(`
      SELECT id FROM promotions WHERE promo_code = ? AND id != ?
    `, [updates.promo_code.toUpperCase(), id]);

    if (existingPromo.success && existingPromo.data.length > 0) {
      throw new CustomError('Promo code already exists', 400);
    }
    updates.promo_code = updates.promo_code.toUpperCase();
  }

  const setClause = Object.keys(updates).map(key => `${key} = ?`).join(', ');
  const values = Object.values(updates);
  values.push(id);

  const result = await executeQuery(`
    UPDATE promotions 
    SET ${setClause}, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `, values);

  if (!result.success || result.data.affectedRows === 0) {
    throw new CustomError('Promotion not found or update failed', 404);
  }

  res.json({
    success: true,
    message: 'Promotion updated successfully'
  });
}));

// Delete promotion
router.delete('/:id', [
  authenticateToken,
  authorize('manager'),
  param('id').isUUID().withMessage('Valid promotion ID required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  const result = await executeQuery(`
    DELETE FROM promotions WHERE id = ?
  `, [id]);

  if (!result.success || result.data.affectedRows === 0) {
    throw new CustomError('Promotion not found', 404);
  }

  res.json({
    success: true,
    message: 'Promotion deleted successfully'
  });
}));

// ==================== PROMO CODE VALIDATION ====================

// Validate promo code for order
router.post('/validate', [
  body('promo_code').trim().isLength({ min: 1 }).withMessage('Promo code is required'),
  body('order_total').isFloat({ min: 0 }).withMessage('Order total must be a positive number'),
  body('order_type').optional().isIn(['delivery', 'takeout', 'dine-in']).withMessage('Invalid order type'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { promo_code, order_total, order_type } = req.body;

  const promoResult = await executeQuery(`
    SELECT 
      id,
      title,
      description,
      discount_type,
      discount_value,
      minimum_order,
      maximum_discount,
      usage_limit,
      used_count,
      valid_from,
      valid_to,
      order_type as promo_order_type
    FROM promotions 
    WHERE promo_code = ? AND is_active = true
  `, [promo_code.toUpperCase()]);

  if (!promoResult.success || promoResult.data.length === 0) {
    throw new CustomError('Invalid or inactive promo code', 400);
  }

  const promo = promoResult.data[0];

  // Validate promo code
  const now = new Date();
  
  if (promo.valid_from && new Date(promo.valid_from) > now) {
    throw new CustomError('Promo code is not yet active', 400);
  }

  if (promo.valid_to && new Date(promo.valid_to) < now) {
    throw new CustomError('Promo code has expired', 400);
  }

  if (promo.usage_limit && promo.used_count >= promo.usage_limit) {
    throw new CustomError('Promo code usage limit reached', 400);
  }

  if (order_total < promo.minimum_order) {
    throw new CustomError(`Minimum order amount of LKR ${promo.minimum_order} required`, 400);
  }

  // Check order type compatibility
  if (promo.promo_order_type && order_type && promo.promo_order_type !== order_type) {
    throw new CustomError(`This promo code is only valid for ${promo.promo_order_type} orders`, 400);
  }

  // Calculate discount
  let discount = 0;
  if (promo.discount_type === 'percentage') {
    discount = (order_total * promo.discount_value) / 100;
  } else if (promo.discount_type === 'fixed') {
    discount = promo.discount_value;
  } else if (promo.discount_type === 'buy_one_get_one') {
    // For BOGO, calculate based on cheapest item (simplified)
    discount = order_total * 0.5; // 50% off for BOGO
  }

  // Apply maximum discount limit
  if (promo.maximum_discount && discount > promo.maximum_discount) {
    discount = promo.maximum_discount;
  }

  res.json({
    success: true,
    data: {
      promo_id: promo.id,
      promo_title: promo.title,
      promo_description: promo.description,
      discount_amount: discount,
      discount_type: promo.discount_type,
      discount_value: promo.discount_value,
      final_total: order_total - discount,
      savings: discount
    }
  });
}));

// Apply promo code to order
router.post('/apply', [
  authenticateToken,
  body('promo_code').trim().isLength({ min: 1 }).withMessage('Promo code is required'),
  body('order_id').isLength({ min: 1 }).withMessage('Valid order ID required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { promo_code, order_id } = req.body;

  // Start transaction
  await executeQuery('START TRANSACTION');

  try {
    // Get order details
    const orderResult = await executeQuery(`
      SELECT 
        id, customer_id, total, type, status, promo_code_id
      FROM orders 
      WHERE id = ? AND customer_id = ?
    `, [order_id, userId]);

    if (!orderResult.success || orderResult.data.length === 0) {
      throw new CustomError('Order not found', 404);
    }

    const order = orderResult.data[0];

    if (order.status !== 'pending') {
      throw new CustomError('Promo code can only be applied to pending orders', 400);
    }

    if (order.promo_code_id) {
      throw new CustomError('Order already has a promo code applied', 400);
    }

    // Get promo code details
    const promoResult = await executeQuery(`
      SELECT 
        id, discount_type, discount_value, minimum_order, maximum_discount,
        usage_limit, used_count, order_type as promo_order_type
      FROM promotions 
      WHERE promo_code = ? AND is_active = true
    `, [promo_code.toUpperCase()]);

    if (!promoResult.success || promoResult.data.length === 0) {
      throw new CustomError('Invalid promo code', 400);
    }

    const promo = promoResult.data[0];

    // Validate promo code
    if (order.total < promo.minimum_order) {
      throw new CustomError(`Minimum order amount of LKR ${promo.minimum_order} required`, 400);
    }

    if (promo.usage_limit && promo.used_count >= promo.usage_limit) {
      throw new CustomError('Promo code usage limit reached', 400);
    }

    // Check order type compatibility
    if (promo.promo_order_type && promo.promo_order_type !== order.type) {
      throw new CustomError(`This promo code is only valid for ${promo.promo_order_type} orders`, 400);
    }

    // Calculate discount
    let discount = 0;
    if (promo.discount_type === 'percentage') {
      discount = (order.total * promo.discount_value) / 100;
    } else if (promo.discount_type === 'fixed') {
      discount = promo.discount_value;
    } else if (promo.discount_type === 'buy_one_get_one') {
      discount = order.total * 0.5; // 50% off for BOGO
    }

    // Apply maximum discount limit
    if (promo.maximum_discount && discount > promo.maximum_discount) {
      discount = promo.maximum_discount;
    }

    // Update order with promo code
    const newTotal = order.total - discount;
    await executeQuery(`
      UPDATE orders 
      SET promo_code_id = ?, discount = ?, total = ?
      WHERE id = ?
    `, [promo.id, discount, newTotal, order_id]);

    // Record promo code usage
    await executeQuery(`
      INSERT INTO promo_code_usage (promotion_id, user_id, order_id, discount_applied)
      VALUES (?, ?, ?, ?)
    `, [promo.id, userId, order_id, discount]);

    // Update promo usage count
    await executeQuery(`
      UPDATE promotions SET used_count = used_count + 1 WHERE id = ?
    `, [promo.id]);

    await executeQuery('COMMIT');

    res.json({
      success: true,
      message: 'Promo code applied successfully',
      data: {
        discount_amount: discount,
        new_total: newTotal,
        promo_title: promo.title,
        savings: discount
      }
    });

  } catch (error) {
    await executeQuery('ROLLBACK');
    throw error;
  }
}));

// ==================== PUBLIC PROMOTIONS ====================

// Get public promotions (for customers)
router.get('/public/offers', [
  query('featured').optional().isBoolean().withMessage('featured must be boolean'),
  query('order_type').optional().isIn(['delivery', 'takeout', 'dine-in']).withMessage('Invalid order type'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { featured, order_type } = req.query;

  let whereConditions = ['is_active = true', 'valid_from <= NOW()', 'valid_to >= NOW()'];
  let queryParams = [];

  if (featured === 'true') {
    whereConditions.push('is_featured = true');
  }

  if (order_type) {
    whereConditions.push('(order_type IS NULL OR order_type = ?)');
    queryParams.push(order_type);
  }

  const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

  const promotionsResult = await executeQuery(`
    SELECT 
      id,
      title,
      description,
      discount_type,
      discount_value,
      minimum_order,
      maximum_discount,
      promo_code,
      order_type,
      is_featured,
      valid_from,
      valid_to
    FROM promotions 
    ${whereClause}
    ORDER BY is_featured DESC, created_at DESC
  `, queryParams);

  res.json({
    success: true,
    data: {
      offers: promotionsResult.data
    }
  });
}));

// Get promotion analytics (Manager only)
router.get('/analytics/:id', [
  authenticateToken,
  authorize('manager'),
  param('id').isUUID().withMessage('Valid promotion ID required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Get promotion details
  const promoResult = await executeQuery(`
    SELECT * FROM promotions WHERE id = ?
  `, [id]);

  if (!promoResult.success || promoResult.data.length === 0) {
    throw new CustomError('Promotion not found', 404);
  }

  // Get usage statistics
  const usageResult = await executeQuery(`
    SELECT 
      COUNT(*) as total_usage,
      SUM(discount_applied) as total_discount_given,
      AVG(discount_applied) as average_discount,
      MIN(used_at) as first_used,
      MAX(used_at) as last_used
    FROM promo_code_usage 
    WHERE promotion_id = ?
  `, [id]);

  // Get usage by date
  const dailyUsageResult = await executeQuery(`
    SELECT 
      DATE(used_at) as usage_date,
      COUNT(*) as daily_usage,
      SUM(discount_applied) as daily_discount
    FROM promo_code_usage 
    WHERE promotion_id = ?
    GROUP BY DATE(used_at)
    ORDER BY usage_date DESC
    LIMIT 30
  `, [id]);

  res.json({
    success: true,
    data: {
      promotion: promoResult.data[0],
      usage_stats: usageResult.data[0],
      daily_usage: dailyUsageResult.data
    }
  });
}));

export default router;