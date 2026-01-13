import express from 'express';
import { body, query } from 'express-validator';
import { executeQuery } from '../config/mysql.js';
import { authenticateToken, authorize, optionalAuth } from '../middleware/auth.js';
import { validateRequest, sanitizeInput, validatePagination } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';

const router = express.Router();

// Get all promotions
router.get('/', [
  optionalAuth,
  validatePagination,
  query('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
  query('valid_now').optional().isBoolean().withMessage('valid_now must be boolean'),
  query('order_type').optional().isIn(['delivery', 'takeout', 'dine-in']).withMessage('Invalid order type'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { is_active, valid_now, order_type } = req.query;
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

  // Filter by order type if specified
  if (order_type) {
    whereConditions.push('(order_type IS NULL OR order_type = ?)');
    queryParams.push(order_type);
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
    ORDER BY p.created_at DESC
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
        page: req.pagination.page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    }
  });
}));

// Get single promotion
router.get('/:id', [
  optionalAuth,
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  const promotionResult = await executeQuery(
    'SELECT * FROM promotions WHERE id = ?',
    [id]
  );

  if (!promotionResult.success || promotionResult.data.length === 0) {
    throw new CustomError('Promotion not found', 404);
  }

  res.json({
    success: true,
    data: {
      promotion: promotionResult.data[0]
    }
  });
}));

// Create new promotion (Manager only)
router.post('/', [
  authenticateToken,
  authorize('manager'),
  sanitizeInput,
  body('title').trim().isLength({ min: 2 }).withMessage('Title must be at least 2 characters'),
  body('description').optional().trim().isLength({ max: 1000 }).withMessage('Description must be less than 1000 characters'),
  body('discount_type').isIn(['percentage', 'fixed', 'buy_one_get_one']).withMessage('Valid discount type required'),
  body('discount_value').isFloat({ min: 0 }).withMessage('Discount value must be non-negative'),
  body('valid_from').isISO8601().withMessage('Valid start date required'),
  body('valid_to').isISO8601().withMessage('Valid end date required'),
  body('minimum_order').optional().isFloat({ min: 0 }).withMessage('Minimum order must be non-negative'),
  body('maximum_discount').optional().isFloat({ min: 0 }).withMessage('Maximum discount must be non-negative'),
  body('usage_limit').optional().isInt({ min: 1 }).withMessage('Usage limit must be positive'),
  body('promo_code').optional().trim().isLength({ min: 3, max: 20 }).withMessage('Promo code must be between 3 and 20 characters'),
  validateRequest
], asyncHandler(async (req, res) => {
  const {
    title,
    description,
    discount_type,
    discount_value,
    valid_from,
    valid_to,
    is_active = true,
    minimum_order,
    maximum_discount,
    usage_limit,
    promo_code
  } = req.body;

  // Validate date range
  const startDate = new Date(valid_from);
  const endDate = new Date(valid_to);
  
  if (endDate <= startDate) {
    throw new CustomError('End date must be after start date', 400);
  }

  // Check if promo code is unique (if provided)
  if (promo_code) {
    const existingPromo = await executeQuery(
      'SELECT id FROM promotions WHERE promo_code = ?',
      [promo_code]
    );

    if (existingPromo.success && existingPromo.data.length > 0) {
      throw new CustomError('Promo code already exists', 409);
    }
  }

  // Create promotion
  const promotionResult = await executeQuery(
    `INSERT INTO promotions (
      title, description, discount_type, discount_value, valid_from, valid_to,
      is_active, minimum_order, maximum_discount, usage_limit, promo_code
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      title, description, discount_type, discount_value, valid_from, valid_to,
      is_active, minimum_order, maximum_discount, usage_limit, promo_code
    ]
  );

  if (!promotionResult.success) {
    throw new CustomError('Failed to create promotion', 500);
  }

  const promotionId = promotionResult.data.insertId;

  // Get created promotion data
  const newPromotion = await executeQuery(
    'SELECT * FROM promotions WHERE id = ?',
    [promotionId]
  );

  res.status(201).json({
    success: true,
    message: 'Promotion created successfully',
    data: {
      promotion: newPromotion.data[0]
    }
  });
}));

// Update promotion (Manager only)
router.put('/:id', [
  authenticateToken,
  authorize('manager'),
  sanitizeInput,
  body('title').optional().trim().isLength({ min: 2 }).withMessage('Title must be at least 2 characters'),
  body('description').optional().trim().isLength({ max: 1000 }).withMessage('Description must be less than 1000 characters'),
  body('discount_type').optional().isIn(['percentage', 'fixed', 'buy_one_get_one']).withMessage('Valid discount type required'),
  body('discount_value').optional().isFloat({ min: 0 }).withMessage('Discount value must be non-negative'),
  body('valid_from').optional().isISO8601().withMessage('Valid start date required'),
  body('valid_to').optional().isISO8601().withMessage('Valid end date required'),
  body('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
  body('minimum_order').optional().isFloat({ min: 0 }).withMessage('Minimum order must be non-negative'),
  body('maximum_discount').optional().isFloat({ min: 0 }).withMessage('Maximum discount must be non-negative'),
  body('usage_limit').optional().isInt({ min: 1 }).withMessage('Usage limit must be positive'),
  body('promo_code').optional().trim().isLength({ min: 3, max: 20 }).withMessage('Promo code must be between 3 and 20 characters'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updateData = req.body;

  // Check if promotion exists
  const existingPromotion = await executeQuery(
    'SELECT id FROM promotions WHERE id = ?',
    [id]
  );

  if (!existingPromotion.success || existingPromotion.data.length === 0) {
    throw new CustomError('Promotion not found', 404);
  }

  // Validate date range if both dates are provided
  if (updateData.valid_from && updateData.valid_to) {
    const startDate = new Date(updateData.valid_from);
    const endDate = new Date(updateData.valid_to);
    
    if (endDate <= startDate) {
      throw new CustomError('End date must be after start date', 400);
    }
  }

  // Check if promo code is unique (if provided)
  if (updateData.promo_code) {
    const existingPromo = await executeQuery(
      'SELECT id FROM promotions WHERE promo_code = ? AND id != ?',
      [updateData.promo_code, id]
    );

    if (existingPromo.success && existingPromo.data.length > 0) {
      throw new CustomError('Promo code already exists', 409);
    }
  }

  // Build update query
  const updateFields = [];
  const updateValues = [];

  Object.keys(updateData).forEach(key => {
    if (updateData[key] !== undefined) {
      updateFields.push(`${key} = ?`);
      updateValues.push(updateData[key]);
    }
  });

  if (updateFields.length === 0) {
    throw new CustomError('No fields to update', 400);
  }

  updateFields.push('updated_at = CURRENT_TIMESTAMP');
  updateValues.push(id);

  const updateResult = await executeQuery(
    `UPDATE promotions SET ${updateFields.join(', ')} WHERE id = ?`,
    updateValues
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to update promotion', 500);
  }

  // Get updated promotion data
  const promotionResult = await executeQuery(
    'SELECT * FROM promotions WHERE id = ?',
    [id]
  );

  res.json({
    success: true,
    message: 'Promotion updated successfully',
    data: {
      promotion: promotionResult.data[0]
    }
  });
}));

// Delete promotion (Manager only)
router.delete('/:id', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Check if promotion exists
  const existingPromotion = await executeQuery(
    'SELECT id FROM promotions WHERE id = ?',
    [id]
  );

  if (!existingPromotion.success || existingPromotion.data.length === 0) {
    throw new CustomError('Promotion not found', 404);
  }

  // Soft delete (set is_active to false)
  const deleteResult = await executeQuery(
    'UPDATE promotions SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [id]
  );

  if (!deleteResult.success) {
    throw new CustomError('Failed to delete promotion', 500);
  }

  res.json({
    success: true,
    message: 'Promotion deleted successfully'
  });
}));

// Toggle promotion status (Manager only)
router.put('/:id/toggle-status', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Check if promotion exists
  const existingPromotion = await executeQuery(
    'SELECT id, is_active FROM promotions WHERE id = ?',
    [id]
  );

  if (!existingPromotion.success || existingPromotion.data.length === 0) {
    throw new CustomError('Promotion not found', 404);
  }

  const currentStatus = existingPromotion.data[0].is_active;
  const newStatus = !currentStatus;

  const updateResult = await executeQuery(
    'UPDATE promotions SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [newStatus, id]
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to toggle promotion status', 500);
  }

  res.json({
    success: true,
    message: `Promotion ${newStatus ? 'activated' : 'deactivated'} successfully`,
    data: {
      is_active: newStatus
    }
  });
}));

// Validate promo code
router.post('/validate', [
  sanitizeInput,
  body('promo_code').trim().notEmpty().withMessage('Promo code is required'),
  body('order_total').isFloat({ min: 0 }).withMessage('Order total must be non-negative'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { promo_code, order_total } = req.body;

  const promotionResult = await executeQuery(
    'SELECT * FROM promotions WHERE promo_code = ? AND is_active = true AND valid_from <= NOW() AND valid_to >= NOW()',
    [promo_code]
  );

  if (!promotionResult.success || promotionResult.data.length === 0) {
    throw new CustomError('Invalid or expired promo code', 400);
  }

  const promotion = promotionResult.data[0];

  // Check minimum order requirement
  if (promotion.minimum_order && order_total < promotion.minimum_order) {
    throw new CustomError(`Minimum order amount of ${promotion.minimum_order} required`, 400);
  }

  // Check usage limit
  if (promotion.usage_limit && promotion.used_count >= promotion.usage_limit) {
    throw new CustomError('Promo code usage limit exceeded', 400);
  }

  // Calculate discount
  let discount = 0;
  if (promotion.discount_type === 'percentage') {
    discount = Math.min(order_total * (promotion.discount_value / 100), promotion.maximum_discount || Infinity);
  } else if (promotion.discount_type === 'fixed') {
    discount = Math.min(promotion.discount_value, order_total);
  }

  res.json({
    success: true,
    data: {
      promotion: {
        id: promotion.id,
        title: promotion.title,
        description: promotion.description,
        discount_type: promotion.discount_type,
        discount_value: promotion.discount_value,
        discount_amount: discount,
        minimum_order: promotion.minimum_order
      }
    }
  });
}));

// Get promotion statistics (Manager only)
router.get('/stats/overview', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  // Get promotion statistics
  const statsQuery = `
    SELECT 
      COUNT(*) as total_promotions,
      SUM(CASE WHEN is_active = true THEN 1 ELSE 0 END) as active_promotions,
      SUM(CASE WHEN valid_from <= NOW() AND valid_to >= NOW() THEN 1 ELSE 0 END) as currently_valid,
      SUM(used_count) as total_usage,
      SUM(CASE WHEN discount_type = 'percentage' THEN 1 ELSE 0 END) as percentage_promotions,
      SUM(CASE WHEN discount_type = 'fixed' THEN 1 ELSE 0 END) as fixed_promotions
    FROM promotions
  `;

  const statsResult = await executeQuery(statsQuery);

  // Get top performing promotions
  const topPromotionsQuery = `
    SELECT 
      title,
      promo_code,
      used_count,
      discount_type,
      discount_value,
      created_at
    FROM promotions
    WHERE used_count > 0
    ORDER BY used_count DESC
    LIMIT 10
  `;

  const topPromotionsResult = await executeQuery(topPromotionsQuery);

  res.json({
    success: true,
    data: {
      overview: statsResult.data[0],
      topPromotions: topPromotionsResult.data
    }
  });
}));

// ==================== GUEST & CUSTOMER OFFERS ENDPOINTS ====================

// Get offers for guest users (public access)
router.get('/public/offers', [
  validatePagination,
  query('featured').optional().isBoolean().withMessage('featured must be boolean'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { featured } = req.query;
  const { limit, offset } = req.pagination;

  let whereConditions = [
    'is_active = true',
    'valid_from <= NOW()',
    'valid_to >= NOW()'
  ];
  let queryParams = [];

  if (featured === 'true') {
    whereConditions.push('(usage_limit IS NULL OR used_count < usage_limit)');
  }

  const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

  // Get total count
  const countQuery = `SELECT COUNT(*) as total FROM promotions ${whereClause}`;
  const countResult = await executeQuery(countQuery, queryParams);
  const total = countResult.data[0].total;

  // Get promotions with formatted data for frontend
  const promotionsQuery = `
    SELECT 
      id,
      title,
      description,
      discount_type,
      discount_value,
      valid_from,
      valid_to,
      minimum_order,
      maximum_discount,
      usage_limit,
      used_count,
      promo_code,
      created_at,
      CASE 
        WHEN usage_limit IS NULL THEN 'unlimited'
        WHEN used_count >= usage_limit THEN 'fully_used'
        WHEN usage_limit - used_count <= 5 THEN 'limited'
        ELSE 'available'
      END as availability_status,
      CASE 
        WHEN usage_limit IS NULL THEN NULL
        ELSE usage_limit - used_count
      END as remaining_uses
    FROM promotions 
    ${whereClause}
    ORDER BY 
      CASE WHEN promo_code IS NOT NULL THEN 0 ELSE 1 END,
      created_at DESC
    LIMIT ? OFFSET ?
  `;

  queryParams.push(limit, offset);
  const promotionsResult = await executeQuery(promotionsQuery, queryParams);

  // Format promotions for frontend
  const formattedPromotions = promotionsResult.data.map(promo => ({
    id: promo.id,
    title: promo.title,
    description: promo.description,
    discount_type: promo.discount_type,
    discount_value: parseFloat(promo.discount_value),
    valid_from: promo.valid_from,
    valid_to: promo.valid_to,
    minimum_order: promo.minimum_order ? parseFloat(promo.minimum_order) : null,
    maximum_discount: promo.maximum_discount ? parseFloat(promo.maximum_discount) : null,
    usage_limit: promo.usage_limit,
    used_count: promo.used_count || 0,
    promo_code: promo.promo_code,
    availability_status: promo.availability_status,
    remaining_uses: promo.remaining_uses,
    created_at: promo.created_at,
    // Frontend-friendly fields
    discount_display: formatDiscountDisplay(promo.discount_type, promo.discount_value),
    time_remaining: calculateTimeRemaining(promo.valid_to),
    is_expired: new Date(promo.valid_to) < new Date(),
    can_use: promo.availability_status !== 'fully_used' && new Date(promo.valid_to) > new Date()
  }));

  res.json({
    success: true,
    data: {
      offers: formattedPromotions,
      pagination: {
        total,
        page: req.pagination.page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    }
  });
}));

// Get offers for authenticated customers
router.get('/customer/offers', [
  authenticateToken,
  authorize('customer'),
  validatePagination,
  query('featured').optional().isBoolean().withMessage('featured must be boolean'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { featured } = req.query;
  const { limit, offset } = req.pagination;
  const userId = req.user.userId;

  let whereConditions = [
    'is_active = true',
    'valid_from <= NOW()',
    'valid_to >= NOW()'
  ];
  let queryParams = [];

  if (featured === 'true') {
    whereConditions.push('(usage_limit IS NULL OR used_count < usage_limit)');
  }

  const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

  // Get total count
  const countQuery = `SELECT COUNT(*) as total FROM promotions ${whereClause}`;
  const countResult = await executeQuery(countQuery, queryParams);
  const total = countResult.data[0].total;

  // Get promotions with customer-specific data
  const promotionsQuery = `
    SELECT 
      p.id,
      p.title,
      p.description,
      p.discount_type,
      p.discount_value,
      p.valid_from,
      p.valid_to,
      p.minimum_order,
      p.maximum_discount,
      p.usage_limit,
      p.used_count,
      p.promo_code,
      p.created_at,
      CASE 
        WHEN p.usage_limit IS NULL THEN 'unlimited'
        WHEN p.used_count >= p.usage_limit THEN 'fully_used'
        WHEN p.usage_limit - p.used_count <= 5 THEN 'limited'
        ELSE 'available'
      END as availability_status,
      CASE 
        WHEN p.usage_limit IS NULL THEN NULL
        ELSE p.usage_limit - p.used_count
      END as remaining_uses
    FROM promotions p
    ${whereClause}
    ORDER BY 
      CASE WHEN p.promo_code IS NOT NULL THEN 0 ELSE 1 END,
      p.created_at DESC
    LIMIT ? OFFSET ?
  `;

  queryParams.push(limit, offset);
  const promotionsResult = await executeQuery(promotionsQuery, queryParams);

  // Get user's coin balance for context
  const userResult = await executeQuery(
    'SELECT reward_coins FROM users WHERE id = ?',
    [userId]
  );
  const userCoins = (userResult.success && userResult.data && userResult.data.length > 0) 
    ? userResult.data[0].reward_coins || 0 
    : 0;

  // Format promotions for customer frontend
  const formattedPromotions = promotionsResult.data.map(promo => ({
    id: promo.id,
    title: promo.title,
    description: promo.description,
    discount_type: promo.discount_type,
    discount_value: parseFloat(promo.discount_value),
    valid_from: promo.valid_from,
    valid_to: promo.valid_to,
    minimum_order: promo.minimum_order ? parseFloat(promo.minimum_order) : null,
    maximum_discount: promo.maximum_discount ? parseFloat(promo.maximum_discount) : null,
    usage_limit: promo.usage_limit,
    used_count: promo.used_count || 0,
    promo_code: promo.promo_code,
    availability_status: promo.availability_status,
    remaining_uses: promo.remaining_uses,
    created_at: promo.created_at,
    // Customer-specific fields
    discount_display: formatDiscountDisplay(promo.discount_type, promo.discount_value),
    time_remaining: calculateTimeRemaining(promo.valid_to),
    is_expired: new Date(promo.valid_to) < new Date(),
    can_use: promo.availability_status !== 'fully_used' && new Date(promo.valid_to) > new Date(),
    can_claim: promo.promo_code && promo.availability_status !== 'fully_used' && new Date(promo.valid_to) > new Date(),
    user_coins: userCoins
  }));

  res.json({
    success: true,
    data: {
      offers: formattedPromotions,
      user_coins: userCoins,
      pagination: {
        total,
        page: req.pagination.page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    }
  });
}));

// Validate and apply promo code for customers
router.post('/customer/validate-code', [
  authenticateToken,
  authorize('customer'),
  sanitizeInput,
  body('promo_code').trim().isLength({ min: 1 }).withMessage('Promo code is required'),
  body('order_total').isFloat({ min: 0 }).withMessage('Order total must be non-negative'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { promo_code, order_total } = req.body;
  const userId = req.user.userId;

  // Find the promotion
  const promotionResult = await executeQuery(
    `SELECT * FROM promotions 
     WHERE promo_code = ? 
     AND is_active = true 
     AND valid_from <= NOW() 
     AND valid_to >= NOW()`,
    [promo_code]
  );

  if (!promotionResult.success || promotionResult.data.length === 0) {
    throw new CustomError('Invalid or expired promo code', 400);
  }

  const promotion = promotionResult.data[0];

  // Check usage limit
  if (promotion.usage_limit && promotion.used_count >= promotion.usage_limit) {
    throw new CustomError('This promo code has reached its usage limit', 400);
  }

  // Check minimum order requirement
  if (promotion.minimum_order && order_total < promotion.minimum_order) {
    throw new CustomError(`Minimum order of LKR ${promotion.minimum_order} required for this promo code`, 400);
  }

  // Calculate discount amount
  let discountAmount = 0;
  switch (promotion.discount_type) {
    case 'percentage':
      discountAmount = (order_total * promotion.discount_value) / 100;
      if (promotion.maximum_discount && discountAmount > promotion.maximum_discount) {
        discountAmount = promotion.maximum_discount;
      }
      break;
    case 'fixed':
      discountAmount = promotion.discount_value;
      break;
    case 'buy_one_get_one':
      // For BOGO, we'll return the discount value as the amount to deduct
      discountAmount = promotion.discount_value;
      break;
  }

  // Ensure discount doesn't exceed order total
  if (discountAmount > order_total) {
    discountAmount = order_total;
  }

  res.json({
    success: true,
    data: {
      promotion: {
        id: promotion.id,
        title: promotion.title,
        description: promotion.description,
        discount_type: promotion.discount_type,
        discount_value: promotion.discount_value,
        promo_code: promotion.promo_code,
        minimum_order: promotion.minimum_order,
        maximum_discount: promotion.maximum_discount
      },
      discount_amount: discountAmount,
      final_amount: order_total - discountAmount,
      validation_message: `Promo code applied! You save LKR ${discountAmount.toFixed(2)}`
    }
  });
}));

// Helper functions
function formatDiscountDisplay(discountType, discountValue) {
  switch (discountType) {
    case 'percentage':
      return `${discountValue}% OFF`;
    case 'fixed':
      return `LKR ${discountValue} OFF`;
    case 'buy_one_get_one':
      return 'BUY 1 GET 1 FREE';
    default:
      return 'SPECIAL OFFER';
  }
}

function calculateTimeRemaining(endDate) {
  const now = new Date().getTime();
  const end = new Date(endDate).getTime();
  const difference = end - now;

  if (difference <= 0) return 'Expired';

  const days = Math.floor(difference / (1000 * 60 * 60 * 24));
  const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export default router;