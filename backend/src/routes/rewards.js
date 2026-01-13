import express from 'express';
import { body, query, param } from 'express-validator';
import { executeQuery } from '../config/mysql.js';
import { authenticateToken, authorize, optionalAuth } from '../middleware/auth.js';
import { validateRequest, sanitizeInput } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';

const router = express.Router();

// ==================== REWARD CATEGORIES MANAGEMENT (Manager Only) ====================

// Get all reward categories
router.get('/categories', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const categoriesResult = await executeQuery(`
    SELECT 
      id,
      name,
      description,
      color,
      icon,
      is_active,
      created_at,
      updated_at
    FROM reward_categories 
    ORDER BY name ASC
  `);

  if (!categoriesResult.success) {
    throw new CustomError('Failed to fetch reward categories', 500);
  }

  res.json({
    success: true,
    data: {
      categories: categoriesResult.data,
      total: categoriesResult.data.length
    }
  });
}));

// Create new reward category
router.post('/categories', [
  authenticateToken,
  authorize('manager'),
  body('name').trim().isLength({ min: 1, max: 100 }).withMessage('Name is required and must be less than 100 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
  body('color').optional().matches(/^#[0-9A-F]{6}$/i).withMessage('Color must be a valid hex color'),
  body('icon').optional().trim().isLength({ max: 50 }).withMessage('Icon must be less than 50 characters'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { name, description, color = '#FFD700', icon = 'gift' } = req.body;

  const result = await executeQuery(`
    INSERT INTO reward_categories (name, description, color, icon)
    VALUES (?, ?, ?, ?)
  `, [name, description, color, icon]);

  if (!result.success) {
    throw new CustomError('Failed to create reward category', 500);
  }

  res.status(201).json({
    success: true,
    message: 'Reward category created successfully',
    data: { id: result.data.insertId }
  });
}));

// Update reward category
router.put('/categories/:id', [
  authenticateToken,
  authorize('manager'),
  param('id').isUUID().withMessage('Valid category ID required'),
  body('name').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Name must be less than 100 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
  body('color').optional().matches(/^#[0-9A-F]{6}$/i).withMessage('Color must be a valid hex color'),
  body('icon').optional().trim().isLength({ max: 50 }).withMessage('Icon must be less than 50 characters'),
  body('is_active').optional().isBoolean().withMessage('is_active must be a boolean'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = req.body;
  
  const setClause = Object.keys(updates).map(key => `${key} = ?`).join(', ');
  const values = Object.values(updates);
  values.push(id);

  const result = await executeQuery(`
    UPDATE reward_categories 
    SET ${setClause}, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `, values);

  if (!result.success || result.data.affectedRows === 0) {
    throw new CustomError('Reward category not found or update failed', 404);
  }

  res.json({
    success: true,
    message: 'Reward category updated successfully'
  });
}));

// Delete reward category
router.delete('/categories/:id', [
  authenticateToken,
  authorize('manager'),
  param('id').isUUID().withMessage('Valid category ID required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  const result = await executeQuery(`
    DELETE FROM reward_categories WHERE id = ?
  `, [id]);

  if (!result.success || result.data.affectedRows === 0) {
    throw new CustomError('Reward category not found', 404);
  }

  res.json({
    success: true,
    message: 'Reward category deleted successfully'
  });
}));

// ==================== REWARD ITEMS MANAGEMENT (Manager Only) ====================

// Get all reward items
router.get('/items', [
  authenticateToken,
  authorize('manager'),
  query('category_id').optional().isUUID().withMessage('Valid category ID required'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { category_id, page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;

  let whereClause = '';
  let params = [];

  if (category_id) {
    whereClause = 'WHERE ri.category_id = ?';
    params.push(category_id);
  }

  const itemsResult = await executeQuery(`
    SELECT 
      ri.id,
      ri.category_id,
      rc.name as category_name,
      rc.color as category_color,
      ri.name,
      ri.description,
      ri.cost_coins,
      ri.discount_type,
      ri.discount_value,
      ri.minimum_order,
      ri.maximum_discount,
      ri.valid_from,
      ri.valid_to,
      ri.usage_limit,
      ri.used_count,
      ri.is_active,
      ri.image_url,
      ri.created_at,
      ri.updated_at
    FROM reward_items ri
    JOIN reward_categories rc ON ri.category_id = rc.id
    ${whereClause}
    ORDER BY ri.created_at DESC
    LIMIT ? OFFSET ?
  `, [...params, parseInt(limit), parseInt(offset)]);

  const countResult = await executeQuery(`
    SELECT COUNT(*) as total
    FROM reward_items ri
    ${whereClause}
  `, params);

  if (!itemsResult.success || !countResult.success) {
    throw new CustomError('Failed to fetch reward items', 500);
  }

  res.json({
    success: true,
    data: {
      items: itemsResult.data,
      pagination: {
        total: countResult.data[0].total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(countResult.data[0].total / limit)
      }
    }
  });
}));

// Create new reward item
router.post('/items', [
  authenticateToken,
  authorize('manager'),
  body('category_id').isUUID().withMessage('Valid category ID required'),
  body('name').trim().isLength({ min: 1, max: 255 }).withMessage('Name is required and must be less than 255 characters'),
  body('description').optional().trim().isLength({ max: 1000 }).withMessage('Description must be less than 1000 characters'),
  body('cost_coins').isInt({ min: 1 }).withMessage('Cost coins must be a positive integer'),
  body('discount_type').isIn(['percentage', 'fixed', 'free_item']).withMessage('Invalid discount type'),
  body('discount_value').isFloat({ min: 0 }).withMessage('Discount value must be a positive number'),
  body('minimum_order').optional().isFloat({ min: 0 }).withMessage('Minimum order must be a positive number'),
  body('maximum_discount').optional().isFloat({ min: 0 }).withMessage('Maximum discount must be a positive number'),
  body('valid_from').optional().isISO8601().withMessage('Valid from must be a valid date'),
  body('valid_to').optional().isISO8601().withMessage('Valid to must be a valid date'),
  body('usage_limit').optional().isInt({ min: 1 }).withMessage('Usage limit must be a positive integer'),
  body('image_url').optional().isURL().withMessage('Image URL must be a valid URL'),
  validateRequest
], asyncHandler(async (req, res) => {
  const {
    category_id,
    name,
    description,
    cost_coins,
    discount_type,
    discount_value,
    minimum_order = 0,
    maximum_discount,
    valid_from,
    valid_to,
    usage_limit,
    image_url
  } = req.body;

  const result = await executeQuery(`
    INSERT INTO reward_items (
      category_id, name, description, cost_coins, discount_type, discount_value,
      minimum_order, maximum_discount, valid_from, valid_to, usage_limit, image_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    category_id, name, description, cost_coins, discount_type, discount_value,
    minimum_order, maximum_discount, valid_from, valid_to, usage_limit, image_url
  ]);

  if (!result.success) {
    throw new CustomError('Failed to create reward item', 500);
  }

  res.status(201).json({
    success: true,
    message: 'Reward item created successfully',
    data: { id: result.data.insertId }
  });
}));

// ==================== USER REWARD SYSTEM (Customer Access) ====================

// Get user's coin balance and transactions
router.get('/user/balance', [
  authenticateToken,
  authorize('customer', 'manager'), // Allow both customers and managers
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;

  // Get current coin balance
  const userResult = await executeQuery(`
    SELECT reward_coins FROM users WHERE id = ?
  `, [userId]);

  if (!userResult.success || userResult.data.length === 0) {
    throw new CustomError('User not found', 404);
  }

  // Get recent transactions
  const transactionsResult = await executeQuery(`
    SELECT 
      transaction_type,
      amount,
      source,
      description,
      created_at
    FROM coin_transactions
    WHERE user_id = ?
    ORDER BY created_at DESC
    LIMIT 20
  `, [userId]);

  res.json({
    success: true,
    data: {
      balance: userResult.data[0].reward_coins,
      transactions: transactionsResult.success ? transactionsResult.data : []
    }
  });
}));

// Get available reward items for user
router.get('/user/available', [
  authenticateToken,
  authorize('customer', 'manager'), // Allow both customers and managers
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;

  // Get user's coin balance
  const userResult = await executeQuery(`
    SELECT reward_coins FROM users WHERE id = ?
  `, [userId]);

  if (!userResult.success || userResult.data.length === 0) {
    throw new CustomError('User not found', 404);
  }

  const userCoins = userResult.data[0].reward_coins;

  // Get available reward items
  const itemsResult = await executeQuery(`
    SELECT 
      ri.id,
      ri.category_id,
      rc.name as category_name,
      rc.color as category_color,
      ri.name,
      ri.description,
      ri.cost_coins,
      ri.discount_type,
      ri.discount_value,
      ri.minimum_order,
      ri.maximum_discount,
      ri.image_url,
      CASE 
        WHEN ri.usage_limit IS NOT NULL AND ri.used_count >= ri.usage_limit THEN false
        WHEN ri.valid_to IS NOT NULL AND ri.valid_to < NOW() THEN false
        WHEN ri.valid_from IS NOT NULL AND ri.valid_from > NOW() THEN false
        ELSE true
      END as is_available,
      CASE 
        WHEN ? >= ri.cost_coins THEN true
        ELSE false
      END as can_afford
    FROM reward_items ri
    JOIN reward_categories rc ON ri.category_id = rc.id
    WHERE ri.is_active = true
    ORDER BY ri.cost_coins ASC
  `, [userCoins]);

  if (!itemsResult.success) {
    throw new CustomError('Failed to fetch available rewards', 500);
  }

  res.json({
    success: true,
    data: {
      user_coins: userCoins,
      items: itemsResult.data
    }
  });
}));

// Redeem reward item
router.post('/user/redeem', [
  authenticateToken,
  authorize('customer', 'manager'), // Allow both customers and managers
  body('reward_item_id').isUUID().withMessage('Valid reward item ID required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { reward_item_id } = req.body;

  // Start transaction
  const connection = await executeQuery('START TRANSACTION');

  try {
    // Get user's current coin balance
    const userResult = await executeQuery(`
      SELECT reward_coins FROM users WHERE id = ?
    `, [userId]);

    if (!userResult.success || userResult.data.length === 0) {
      throw new CustomError('User not found', 404);
    }

    const currentCoins = userResult.data[0].reward_coins;

    // Get reward item details
    const itemResult = await executeQuery(`
      SELECT 
        cost_coins, name, discount_type, discount_value, 
        minimum_order, maximum_discount, usage_limit, used_count,
        valid_from, valid_to
      FROM reward_items 
      WHERE id = ? AND is_active = true
    `, [reward_item_id]);

    if (!itemResult.success || itemResult.data.length === 0) {
      throw new CustomError('Reward item not found or inactive', 404);
    }

    const item = itemResult.data[0];

    // Validate redemption
    if (currentCoins < item.cost_coins) {
      throw new CustomError('Insufficient coins', 400);
    }

    if (item.usage_limit && item.used_count >= item.usage_limit) {
      throw new CustomError('Reward item usage limit reached', 400);
    }

    if (item.valid_to && new Date(item.valid_to) < new Date()) {
      throw new CustomError('Reward item has expired', 400);
    }

    if (item.valid_from && new Date(item.valid_from) > new Date()) {
      throw new CustomError('Reward item is not yet available', 400);
    }

    // Deduct coins from user
    const newCoinBalance = currentCoins - item.cost_coins;
    await executeQuery(`
      UPDATE users SET reward_coins = ? WHERE id = ?
    `, [newCoinBalance, userId]);

    // Record coin transaction
    await executeQuery(`
      INSERT INTO coin_transactions (user_id, transaction_type, amount, source, description)
      VALUES (?, 'spent', ?, 'reward', ?)
    `, [userId, item.cost_coins, `Redeemed: ${item.name}`]);

    // Create reward redemption record
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30 days expiry

    await executeQuery(`
      INSERT INTO reward_redemptions (user_id, item_id, coins_used, redemption_type, status, expires_at, description)
      VALUES (?, ?, ?, 'discount', 'pending', ?, ?)
    `, [userId, reward_item_id, item.cost_coins, expiresAt, `Redeemed: ${item.name}`]);

    // Update usage count
    await executeQuery(`
      UPDATE reward_items SET used_count = used_count + 1 WHERE id = ?
    `, [reward_item_id]);

    await executeQuery('COMMIT');

    res.json({
      success: true,
      message: 'Reward redeemed successfully',
      data: {
        new_balance: newCoinBalance,
        reward_name: item.name,
        coins_spent: item.cost_coins
      }
    });

  } catch (error) {
    await executeQuery('ROLLBACK');
    throw error;
  }
}));

// Get user's redeemed rewards
router.get('/user/redeemed', [
  authenticateToken,
  authorize('customer', 'manager'), // Allow both customers and managers
  query('status').optional().isIn(['active', 'used', 'expired', 'cancelled']).withMessage('Invalid status'),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { status } = req.query;

  let whereClause = 'WHERE rr.user_id = ?';
  let params = [userId];

  if (status) {
    whereClause += ' AND rr.status = ?';
    params.push(status);
  }

  const rewardsResult = await executeQuery(`
    SELECT 
      rr.id,
      rr.item_id as reward_item_id,
      ri.name as reward_name,
      ri.description,
      ri.discount_type,
      ri.discount_value,
      ri.minimum_order,
      ri.maximum_discount,
      rr.coins_used as coins_spent,
      rr.status,
      rr.expires_at,
      rr.applied_at as used_at,
      rr.created_at
    FROM reward_redemptions rr
    LEFT JOIN reward_items ri ON rr.item_id = ri.id
    ${whereClause}
    ORDER BY rr.created_at DESC
  `, params);

  if (!rewardsResult.success) {
    throw new CustomError('Failed to fetch redeemed rewards', 500);
  }

  res.json({
    success: true,
    data: {
      rewards: rewardsResult.data
    }
  });
}));

// ==================== PROMO CODE SYSTEM ====================

// Validate promo code
router.post('/promo/validate', [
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
      valid_to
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

  // Calculate discount
  let discount = 0;
  if (promo.discount_type === 'percentage') {
    discount = (order_total * promo.discount_value) / 100;
  } else if (promo.discount_type === 'fixed') {
    discount = promo.discount_value;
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
      final_total: order_total - discount
    }
  });
}));

// Apply promo code to order
router.post('/promo/apply', [
  authenticateToken,
  body('promo_code').trim().isLength({ min: 1 }).withMessage('Promo code is required'),
  body('order_id').isUUID().withMessage('Valid order ID required'),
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
        id, customer_id, total, type, status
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

    // Get promo code details
    const promoResult = await executeQuery(`
      SELECT 
        id, discount_type, discount_value, minimum_order, maximum_discount,
        usage_limit, used_count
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

    // Calculate discount
    let discount = 0;
    if (promo.discount_type === 'percentage') {
      discount = (order.total * promo.discount_value) / 100;
    } else if (promo.discount_type === 'fixed') {
      discount = promo.discount_value;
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
        promo_title: promo.title
      }
    });

  } catch (error) {
    await executeQuery('ROLLBACK');
    throw error;
  }
}));

// ==================== COIN EARNING SYSTEM ====================

// Award coins for order completion
router.post('/coins/award', [
  authenticateToken,
  authorize('manager'),
  body('user_id').isUUID().withMessage('Valid user ID required'),
  body('order_id').isUUID().withMessage('Valid order ID required'),
  body('amount').isInt({ min: 1 }).withMessage('Amount must be a positive integer'),
  body('source').isIn(['order', 'review', 'referral', 'bonus']).withMessage('Invalid source'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { user_id, order_id, amount, source, description } = req.body;

  // Start transaction
  await executeQuery('START TRANSACTION');

  try {
    // Update user's coin balance
    await executeQuery(`
      UPDATE users SET reward_coins = reward_coins + ? WHERE id = ?
    `, [amount, user_id]);

    // Record coin transaction
    await executeQuery(`
      INSERT INTO coin_transactions (user_id, transaction_type, amount, source, source_id, description, order_id)
      VALUES (?, 'earned', ?, ?, ?, ?, ?)
    `, [user_id, amount, source, order_id, description, order_id]);

    // Update order with coins earned
    await executeQuery(`
      UPDATE orders SET coins_earned = ? WHERE id = ?
    `, [amount, order_id]);

    await executeQuery('COMMIT');

    res.json({
      success: true,
      message: 'Coins awarded successfully',
      data: { amount, user_id, order_id }
    });

  } catch (error) {
    await executeQuery('ROLLBACK');
    throw error;
  }
}));

export default router;