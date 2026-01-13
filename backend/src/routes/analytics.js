import express from 'express';
import { body, query } from 'express-validator';
import { executeQuery } from '../config/mysql.js';
import { authenticateToken, authorize, optionalAuth } from '../middleware/auth.js';
import { validateRequest, sanitizeInput, validatePagination } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';

const router = express.Router();

// Get analytics dashboard data (Manager only)
router.get('/dashboard', [
  authenticateToken,
  authorize('manager'),
  query('start_date').optional().isISO8601().withMessage('Valid start date required'),
  query('end_date').optional().isISO8601().withMessage('Valid end date required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { start_date, end_date } = req.query;

  let dateFilter = '';
  let queryParams = [];

  if (start_date && end_date) {
    dateFilter = 'WHERE DATE(created_at) BETWEEN ? AND ?';
    queryParams = [start_date, end_date];
  }

  // Get order statistics
  const orderStatsQuery = `
    SELECT 
      COUNT(*) as total_orders,
      SUM(total) as total_revenue,
      AVG(total) as avg_order_value,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_orders,
      SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_orders,
      SUM(CASE WHEN type = 'delivery' THEN 1 ELSE 0 END) as delivery_orders,
      SUM(CASE WHEN type = 'takeout' THEN 1 ELSE 0 END) as takeout_orders,
      SUM(CASE WHEN type = 'dine-in' THEN 1 ELSE 0 END) as dine_in_orders
    FROM orders 
    ${dateFilter}
  `;

  const orderStatsResult = await executeQuery(orderStatsQuery, queryParams);

  // Get reservation statistics
  const reservationStatsQuery = `
    SELECT 
      COUNT(*) as total_reservations,
      SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) as confirmed_reservations,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_reservations,
      SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_reservations,
      AVG(guests) as avg_guests_per_reservation
    FROM reservations 
    ${dateFilter}
  `;

  const reservationStatsResult = await executeQuery(reservationStatsQuery, queryParams);

  // Get review statistics
  const reviewStatsQuery = `
    SELECT 
      COUNT(*) as total_reviews,
      AVG(rating) as avg_rating,
      SUM(CASE WHEN rating >= 4 THEN 1 ELSE 0 END) as positive_reviews,
      SUM(CASE WHEN rating <= 2 THEN 1 ELSE 0 END) as negative_reviews
    FROM reviews 
    ${dateFilter}
  `;

  const reviewStatsResult = await executeQuery(reviewStatsQuery, queryParams);

  // Get user statistics
  const userStatsQuery = `
    SELECT 
      COUNT(*) as total_users,
      SUM(CASE WHEN role = 'customer' THEN 1 ELSE 0 END) as customers,
      SUM(CASE WHEN role = 'delivery' THEN 1 ELSE 0 END) as delivery_staff,
      SUM(CASE WHEN is_active = true THEN 1 ELSE 0 END) as active_users
    FROM users
  `;

  const userStatsResult = await executeQuery(userStatsQuery);

  // Get daily revenue for the period
  const dailyRevenueQuery = `
    SELECT 
      DATE(created_at) as date,
      COUNT(*) as orders_count,
      SUM(total) as daily_revenue
    FROM orders 
    ${dateFilter}
    GROUP BY DATE(created_at)
    ORDER BY DATE(created_at) ASC
  `;

  const dailyRevenueResult = await executeQuery(dailyRevenueQuery, queryParams);

  // Get top menu items
  const topMenuItemsQuery = `
    SELECT 
      mi.name,
      mi.id,
      COUNT(oi.id) as order_count,
      SUM(oi.quantity) as total_quantity,
      SUM(oi.price * oi.quantity) as total_revenue
    FROM order_items oi
    JOIN menu_items mi ON oi.menu_item_id = mi.id
    JOIN orders o ON oi.order_id = o.id
    ${dateFilter.replace('created_at', 'o.created_at')}
    GROUP BY mi.id, mi.name
    ORDER BY order_count DESC
    LIMIT 10
  `;

  const topMenuItemsResult = await executeQuery(topMenuItemsQuery, queryParams);

  res.json({
    success: true,
    data: {
      orders: orderStatsResult.data[0],
      reservations: reservationStatsResult.data[0],
      reviews: reviewStatsResult.data[0],
      users: userStatsResult.data[0],
      dailyRevenue: dailyRevenueResult.data,
      topMenuItems: topMenuItemsResult.data
    }
  });
}));

// Get sales analytics
router.get('/sales', [
  authenticateToken,
  authorize('manager'),
  query('start_date').isISO8601().withMessage('Valid start date required'),
  query('end_date').isISO8601().withMessage('Valid end date required'),
  query('group_by').optional().isIn(['day', 'week', 'month']).withMessage('Invalid group_by value'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { start_date, end_date, group_by = 'day' } = req.query;

  let dateFormat;
  switch (group_by) {
    case 'week':
      dateFormat = '%Y-%u';
      break;
    case 'month':
      dateFormat = '%Y-%m';
      break;
    default:
      dateFormat = '%Y-%m-%d';
  }

  const salesQuery = `
    SELECT 
      DATE_FORMAT(created_at, '${dateFormat}') as period,
      COUNT(*) as orders_count,
      SUM(total) as revenue,
      AVG(total) as avg_order_value,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_orders,
      SUM(CASE WHEN type = 'delivery' THEN 1 ELSE 0 END) as delivery_orders,
      SUM(CASE WHEN type = 'takeout' THEN 1 ELSE 0 END) as takeout_orders,
      SUM(CASE WHEN type = 'dine-in' THEN 1 ELSE 0 END) as dine_in_orders
    FROM orders 
    WHERE DATE(created_at) BETWEEN ? AND ?
    GROUP BY DATE_FORMAT(created_at, '${dateFormat}')
    ORDER BY period ASC
  `;

  const salesResult = await executeQuery(salesQuery, [start_date, end_date]);

  res.json({
    success: true,
    data: {
      sales: salesResult.data,
      period: {
        start_date,
        end_date,
        group_by
      }
    }
  });
}));

// Get customer analytics
router.get('/customers', [
  authenticateToken,
  authorize('manager'),
  validatePagination,
  query('start_date').optional().isISO8601().withMessage('Valid start date required'),
  query('end_date').optional().isISO8601().withMessage('Valid end date required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { start_date, end_date } = req.query;
  const { limit, offset } = req.pagination;

  let dateFilter = '';
  let queryParams = [];

  if (start_date && end_date) {
    dateFilter = 'AND DATE(o.created_at) BETWEEN ? AND ?';
    queryParams = [start_date, end_date];
  }

  // Get customer analytics
  const customerQuery = `
    SELECT 
      u.id,
      u.name,
      u.email,
      u.created_at as registration_date,
      COUNT(o.id) as total_orders,
      SUM(o.total) as total_spent,
      AVG(o.total) as avg_order_value,
      MAX(o.created_at) as last_order_date,
      u.reward_coins
    FROM users u
    LEFT JOIN orders o ON u.id = o.customer_id ${dateFilter}
    WHERE u.role = 'customer'
    GROUP BY u.id, u.name, u.email, u.created_at, u.reward_coins
    ORDER BY total_spent DESC
    LIMIT ? OFFSET ?
  `;

  queryParams.push(limit, offset);
  const customerResult = await executeQuery(customerQuery, queryParams);

  // Get total count
  const countQuery = `
    SELECT COUNT(DISTINCT u.id) as total
    FROM users u
    LEFT JOIN orders o ON u.id = o.customer_id ${dateFilter}
    WHERE u.role = 'customer'
  `;

  const countResult = await executeQuery(countQuery, queryParams.slice(0, -2));
  const total = countResult.data[0].total;

  res.json({
    success: true,
    data: {
      customers: customerResult.data,
      pagination: {
        total,
        page: req.pagination.page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    }
  });
}));

// Get menu analytics
router.get('/menu', [
  authenticateToken,
  authorize('manager'),
  query('start_date').optional().isISO8601().withMessage('Valid start date required'),
  query('end_date').optional().isISO8601().withMessage('Valid end date required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { start_date, end_date } = req.query;

  let dateFilter = '';
  let queryParams = [];

  if (start_date && end_date) {
    dateFilter = 'AND DATE(o.created_at) BETWEEN ? AND ?';
    queryParams = [start_date, end_date];
  }

  // Get menu item analytics
  const menuQuery = `
    SELECT 
      mi.id,
      mi.name,
      mi.category_id,
      c.name as category_name,
      mi.price,
      COUNT(oi.id) as order_count,
      SUM(oi.quantity) as total_quantity_sold,
      SUM(oi.price * oi.quantity) as total_revenue,
      AVG(oi.quantity) as avg_quantity_per_order,
      mi.is_available,
      mi.is_featured
    FROM menu_items mi
    LEFT JOIN categories c ON mi.category_id = c.id
    LEFT JOIN order_items oi ON mi.id = oi.menu_item_id
    LEFT JOIN orders o ON oi.order_id = o.id ${dateFilter}
    GROUP BY mi.id, mi.name, mi.category_id, c.name, mi.price, mi.is_available, mi.is_featured
    ORDER BY total_revenue DESC
  `;

  const menuResult = await executeQuery(menuQuery, queryParams);

  // Get category analytics
  const categoryQuery = `
    SELECT 
      c.id,
      c.name,
      COUNT(mi.id) as total_items,
      SUM(CASE WHEN mi.is_available = true THEN 1 ELSE 0 END) as available_items,
      COUNT(oi.id) as total_orders,
      SUM(oi.price * oi.quantity) as total_revenue
    FROM categories c
    LEFT JOIN menu_items mi ON c.id = mi.category_id
    LEFT JOIN order_items oi ON mi.id = oi.menu_item_id
    LEFT JOIN orders o ON oi.order_id = o.id ${dateFilter}
    GROUP BY c.id, c.name
    ORDER BY total_revenue DESC
  `;

  const categoryResult = await executeQuery(categoryQuery, queryParams);

  res.json({
    success: true,
    data: {
      menuItems: menuResult.data,
      categories: categoryResult.data
    }
  });
}));

// Track analytics event
router.post('/track', [
  optionalAuth,
  sanitizeInput,
  body('event_type').notEmpty().withMessage('Event type is required'),
  body('data').optional().isObject().withMessage('Data must be an object'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { event_type, data } = req.body;
  const userId = req.user?.id || null;
  const ipAddress = req.ip;
  const userAgent = req.get('User-Agent');

  const trackResult = await executeQuery(
    'INSERT INTO analytics (event_type, user_id, data, ip_address, user_agent) VALUES (?, ?, ?, ?, ?)',
    [event_type, userId, JSON.stringify(data || {}), ipAddress, userAgent]
  );

  if (!trackResult.success) {
    throw new CustomError('Failed to track analytics event', 500);
  }

  res.json({
    success: true,
    message: 'Analytics event tracked successfully'
  });
}));

export default router;