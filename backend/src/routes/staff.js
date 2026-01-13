import express from 'express';
import { body, query } from 'express-validator';
import { executeQuery } from '../config/mysql.js';
import { authenticateToken, authorize, optionalAuth } from '../middleware/auth.js';
import { validateRequest, sanitizeInput, validatePagination } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';

const router = express.Router();

// Get all staff members (Manager only)
router.get('/', [
  authenticateToken,
  authorize('manager'),
  validatePagination,
  query('role').optional().isIn(['delivery', 'staff']).withMessage('Invalid role'),
  query('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { role, is_active } = req.query;
  const { limit, offset } = req.pagination;

  let whereConditions = ['role IN ("delivery", "staff")'];
  let queryParams = [];

  if (role) {
    whereConditions.push('role = ?');
    queryParams.push(role);
  }

  if (is_active !== undefined) {
    whereConditions.push('is_active = ?');
    queryParams.push(is_active === 'true');
  }

  const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

  // Get total count
  const countQuery = `SELECT COUNT(*) as total FROM users ${whereClause}`;
  const countResult = await executeQuery(countQuery, queryParams);
  const total = countResult.data[0].total;

  // Get staff members
  const staffQuery = `
    SELECT id, email, name, role, phone, address, is_active, created_at
    FROM users 
    ${whereClause}
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `;

  queryParams.push(limit, offset);
  const staffResult = await executeQuery(staffQuery, queryParams);

  res.json({
    success: true,
    data: {
      staff: staffResult.data,
      pagination: {
        total,
        page: req.pagination.page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    }
  });
}));

// Create new staff member (Manager only)
router.post('/', [
  authenticateToken,
  authorize('manager'),
  sanitizeInput,
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('role').isIn(['delivery', 'staff']).withMessage('Valid role required'),
  body('phone').optional().isMobilePhone().withMessage('Valid phone number required'),
  body('address').optional().trim().isLength({ min: 5 }).withMessage('Address must be at least 5 characters'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { email, password, name, role, phone, address } = req.body;

  // Check if user already exists
  const existingUser = await executeQuery(
    'SELECT id FROM users WHERE email = ?',
    [email]
  );

  if (existingUser.success && existingUser.data.length > 0) {
    throw new CustomError('User already exists with this email', 409);
  }

  // Hash password
  const bcrypt = await import('bcryptjs');
  const saltRounds = 12;
  const hashedPassword = await bcrypt.default.hash(password, saltRounds);

  // Generate UUID for new staff member
  const { randomUUID } = await import('crypto');
  const staffId = randomUUID();

  // Create staff member
  const staffResult = await executeQuery(
    `INSERT INTO users (id, email, password, name, role, phone, address, is_active) 
     VALUES (?, ?, ?, ?, ?, ?, ?, true)`,
    [staffId, email, hashedPassword, name, role, phone, address]
  );

  if (!staffResult.success) {
    throw new CustomError('Failed to create staff member', 500);
  }

  // Get created staff member data
  const newStaff = await executeQuery(
    'SELECT id, email, name, role, phone, address, is_active, created_at FROM users WHERE id = ?',
    [staffId]
  );

  res.status(201).json({
    success: true,
    message: 'Staff member created successfully',
    data: {
      staff: newStaff.data[0]
    }
  });
}));

// Get single staff member (Manager only)
router.get('/:id', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  const staffResult = await executeQuery(
    'SELECT id, email, name, role, phone, address, is_active, created_at FROM users WHERE id = ? AND role IN ("delivery", "staff")',
    [id]
  );

  if (!staffResult.success || staffResult.data.length === 0) {
    throw new CustomError('Staff member not found', 404);
  }

  res.json({
    success: true,
    data: {
      staff: staffResult.data[0]
    }
  });
}));

// Update staff member (Manager only)
router.put('/:id', [
  authenticateToken,
  authorize('manager'),
  sanitizeInput,
  body('name').optional().trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('phone').optional().isMobilePhone().withMessage('Valid phone number required'),
  body('address').optional().trim().isLength({ min: 5 }).withMessage('Address must be at least 5 characters'),
  body('role').optional().isIn(['delivery', 'staff']).withMessage('Invalid role'),
  body('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updateData = req.body;

  // Check if staff member exists
  const existingStaff = await executeQuery(
    'SELECT id FROM users WHERE id = ? AND role IN ("delivery", "staff")',
    [id]
  );

  if (!existingStaff.success || existingStaff.data.length === 0) {
    throw new CustomError('Staff member not found', 404);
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
    `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
    updateValues
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to update staff member', 500);
  }

  // Get updated staff member data
  const staffResult = await executeQuery(
    'SELECT id, email, name, role, phone, address, is_active, created_at FROM users WHERE id = ?',
    [id]
  );

  res.json({
    success: true,
    message: 'Staff member updated successfully',
    data: {
      staff: staffResult.data[0]
    }
  });
}));

// Delete staff member (Manager only)
router.delete('/:id', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Check if staff member exists
  const existingStaff = await executeQuery(
    'SELECT id FROM users WHERE id = ? AND role IN ("delivery", "staff")',
    [id]
  );

  if (!existingStaff.success || existingStaff.data.length === 0) {
    throw new CustomError('Staff member not found', 404);
  }

  // Soft delete (set is_active to false)
  const deleteResult = await executeQuery(
    'UPDATE users SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [id]
  );

  if (!deleteResult.success) {
    throw new CustomError('Failed to delete staff member', 500);
  }

  res.json({
    success: true,
    message: 'Staff member deleted successfully'
  });
}));

// Toggle staff member status (Manager only)
router.put('/:id/toggle-status', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Check if staff member exists
  const existingStaff = await executeQuery(
    'SELECT id, is_active FROM users WHERE id = ? AND role IN ("delivery", "staff")',
    [id]
  );

  if (!existingStaff.success || existingStaff.data.length === 0) {
    throw new CustomError('Staff member not found', 404);
  }

  const currentStatus = existingStaff.data[0].is_active;
  const newStatus = !currentStatus;

  const updateResult = await executeQuery(
    'UPDATE users SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [newStatus, id]
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to toggle staff status', 500);
  }

  res.json({
    success: true,
    message: `Staff member ${newStatus ? 'activated' : 'deactivated'} successfully`,
    data: {
      is_active: newStatus
    }
  });
}));

// Get delivery staff performance
router.get('/delivery/performance', [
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

  const performanceQuery = `
    SELECT 
      u.id,
      u.name,
      u.phone,
      COUNT(o.id) as total_deliveries,
      SUM(o.total) as total_revenue_delivered,
      AVG(o.total) as avg_order_value,
      SUM(CASE WHEN o.status = 'delivered' THEN 1 ELSE 0 END) as successful_deliveries,
      SUM(CASE WHEN o.status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_deliveries,
      MAX(o.created_at) as last_delivery_date
    FROM users u
    LEFT JOIN orders o ON u.id = o.delivery_staff_id ${dateFilter}
    WHERE u.role = 'delivery' AND u.is_active = true
    GROUP BY u.id, u.name, u.phone
    ORDER BY total_deliveries DESC
  `;

  const performanceResult = await executeQuery(performanceQuery, queryParams);

  res.json({
    success: true,
    data: {
      deliveryPerformance: performanceResult.data
    }
  });
}));

// Get staff statistics
router.get('/stats/overview', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  // Get staff statistics
  const statsQuery = `
    SELECT 
      COUNT(*) as total_staff,
      SUM(CASE WHEN role = 'delivery' THEN 1 ELSE 0 END) as delivery_staff,
      SUM(CASE WHEN role = 'staff' THEN 1 ELSE 0 END) as restaurant_staff,
      SUM(CASE WHEN is_active = true THEN 1 ELSE 0 END) as active_staff,
      SUM(CASE WHEN is_active = false THEN 1 ELSE 0 END) as inactive_staff
    FROM users
    WHERE role IN ('delivery', 'staff')
  `;

  const statsResult = await executeQuery(statsQuery);

  // Get recent staff activity
  const recentActivityQuery = `
    SELECT 
      u.name,
      u.role,
      COUNT(o.id) as recent_orders,
      MAX(o.created_at) as last_activity
    FROM users u
    LEFT JOIN orders o ON u.id = o.delivery_staff_id AND o.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
    WHERE u.role IN ('delivery', 'staff') AND u.is_active = true
    GROUP BY u.id, u.name, u.role
    ORDER BY last_activity DESC
    LIMIT 10
  `;

  const recentActivityResult = await executeQuery(recentActivityQuery);

  res.json({
    success: true,
    data: {
      overview: statsResult.data[0],
      recentActivity: recentActivityResult.data
    }
  });
}));

export default router;