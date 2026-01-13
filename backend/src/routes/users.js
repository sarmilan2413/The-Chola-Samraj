import express from 'express';
import { body, query } from 'express-validator';
import { executeQuery } from '../config/mysql.js';
import { authenticateToken, authorize, optionalAuth } from '../middleware/auth.js';
import { validateRequest, sanitizeInput, validatePagination } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';

const router = express.Router();

// Get user profile
router.get('/profile', authenticateToken, asyncHandler(async (req, res) => {
  const userResult = await executeQuery(
    'SELECT id, email, name, role, phone, address, reward_coins, created_at FROM users WHERE id = ?',
    [req.user.id]
  );

  if (!userResult.success || userResult.data.length === 0) {
    throw new CustomError('User not found', 404);
  }

  res.json({
    success: true,
    data: {
      user: userResult.data[0]
    }
  });
}));

// Update user profile
router.put('/profile', [
  authenticateToken,
  sanitizeInput,
  body('name').optional().trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('phone').optional().custom((value) => {
    if (!value || value.trim() === '') return true; // Allow empty phone
    // More flexible phone validation
    const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
    if (!phoneRegex.test(value.replace(/[\s\-\(\)]/g, ''))) {
      throw new Error('Please enter a valid phone number');
    }
    return true;
  }),
  body('address').optional().trim().isLength({ min: 5 }).withMessage('Address must be at least 5 characters'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { name, phone, address } = req.body;
  const userId = req.user.id;

  const updateFields = [];
  const updateValues = [];

  if (name) {
    updateFields.push('name = ?');
    updateValues.push(name);
  }
  if (phone) {
    updateFields.push('phone = ?');
    updateValues.push(phone);
  }
  if (address) {
    updateFields.push('address = ?');
    updateValues.push(address);
  }

  if (updateFields.length === 0) {
    throw new CustomError('No fields to update', 400);
  }

  updateValues.push(userId);

  const updateResult = await executeQuery(
    `UPDATE users SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    updateValues
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to update profile', 500);
  }

  // Get updated user data
  const userResult = await executeQuery(
    'SELECT id, email, name, role, phone, address, reward_coins, created_at FROM users WHERE id = ?',
    [userId]
  );

  res.json({
    success: true,
    message: 'Profile updated successfully',
    data: {
      user: userResult.data[0]
    }
  });
}));

// Get all users (Manager only)
router.get('/', [
  authenticateToken,
  authorize('manager'),
  validatePagination,
  query('role').optional().isIn(['customer', 'manager', 'delivery', 'staff']).withMessage('Invalid role'),
  query('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { role, is_active } = req.query;
  const { limit, offset } = req.pagination;

  let whereConditions = [];
  let queryParams = [];

  if (role) {
    whereConditions.push('role = ?');
    queryParams.push(role);
  }

  if (is_active !== undefined) {
    whereConditions.push('is_active = ?');
    queryParams.push(is_active === 'true');
  }

  const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

  // Get total count
  const countQuery = `SELECT COUNT(*) as total FROM users ${whereClause}`;
  const countResult = await executeQuery(countQuery, queryParams);
  const total = countResult.data[0].total;

  // Get users
  const usersQuery = `
    SELECT id, email, name, role, phone, address, reward_coins, is_active, created_at
    FROM users 
    ${whereClause}
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `;

  queryParams.push(limit, offset);
  const usersResult = await executeQuery(usersQuery, queryParams);

  res.json({
    success: true,
    data: {
      users: usersResult.data,
      pagination: {
        total,
        page: req.pagination.page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    }
  });
}));

// Enhanced user statistics (Manager only) - MUST come before /:id route
router.get('/stats', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const today = new Date().toISOString().split('T')[0];

  // Get comprehensive user statistics
  const statsQuery = `
    SELECT 
      COUNT(*) as totalUsers,
      COUNT(CASE WHEN is_active = true THEN 1 END) as activeUsers,
      COUNT(CASE WHEN DATE(created_at) = ? THEN 1 END) as newUsersToday,
      COUNT(CASE WHEN role = 'customer' THEN 1 END) as customers,
      COUNT(CASE WHEN role = 'manager' THEN 1 END) as managers,
      COUNT(CASE WHEN role = 'delivery' THEN 1 END) as delivery,
      COUNT(CASE WHEN role = 'staff' THEN 1 END) as staff
    FROM users
  `;

  const statsResult = await executeQuery(statsQuery, [today]);

  // Get recent registrations
  const recentRegistrationsQuery = `
    SELECT id, name, email, role, created_at as joinDate
    FROM users 
    ORDER BY created_at DESC 
    LIMIT 10
  `;

  const recentRegistrationsResult = await executeQuery(recentRegistrationsQuery);

  if (!statsResult.success || !recentRegistrationsResult.success) {
    throw new CustomError('Failed to fetch user statistics', 500);
  }

  const stats = statsResult.data[0];

  res.json({
    success: true,
    data: {
      totalUsers: parseInt(stats.totalUsers),
      activeUsers: parseInt(stats.activeUsers),
      newUsersToday: parseInt(stats.newUsersToday),
      usersByRole: {
        customer: parseInt(stats.customers),
        manager: parseInt(stats.managers),
        delivery: parseInt(stats.delivery),
        staff: parseInt(stats.staff)
      },
      recentRegistrations: recentRegistrationsResult.data,
      userActivity: [] // Placeholder for future implementation
    }
  });
}));

// Export users data (Manager only) - MUST come before /:id route
router.get('/export', [
  authenticateToken,
  authorize('manager'),
  query('format').optional().isIn(['csv', 'json']).withMessage('Invalid format'),
  validateRequest
], asyncHandler(async (req, res) => {
  const format = req.query.format || 'csv';

  // Get all users data
  const usersResult = await executeQuery(
    `SELECT id, email, name, role, phone, address, reward_coins, is_active, 
     created_at, updated_at 
     FROM users 
     ORDER BY created_at DESC`
  );

  if (!usersResult.success) {
    throw new CustomError('Failed to fetch users for export', 500);
  }

  const users = usersResult.data;

  if (format === 'json') {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="users_export.json"');
    res.json({
      exportDate: new Date().toISOString(),
      totalUsers: users.length,
      users: users
    });
  } else {
    // CSV format
    const csvHeader = 'ID,Name,Email,Role,Phone,Address,Reward Coins,Status,Join Date,Last Updated\n';
    const csvRows = users.map(user => {
      const row = [
        user.id,
        `"${user.name}"`,
        user.email,
        user.role,
        user.phone || '',
        `"${(user.address || '').replace(/"/g, '""')}"`,
        user.reward_coins || 0,
        user.is_active ? 'Active' : 'Inactive',
        new Date(user.created_at).toLocaleDateString(),
        new Date(user.updated_at).toLocaleDateString()
      ];
      return row.join(',');
    }).join('\n');

    const csvContent = csvHeader + csvRows;

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="users_export.csv"');
    res.send(csvContent);
  }
}));

// Bulk operations (Manager only) - MUST come before /:id route
router.post('/bulk', [
  authenticateToken,
  authorize('manager'),
  sanitizeInput,
  body('userIds').isArray({ min: 1 }).withMessage('At least one user ID required'),
  body('userIds.*').matches(/^[a-zA-Z0-9-]{1,36}$/).withMessage('Invalid user ID format'),
  body('action').isIn(['activate', 'deactivate', 'delete']).withMessage('Invalid action'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { userIds, action } = req.body;

  // Prevent managers from bulk deleting other managers
  if (action === 'delete') {
    const managerCheck = await executeQuery(
      `SELECT id FROM users WHERE id IN (${userIds.map(() => '?').join(',')}) AND role = 'manager' AND id != ?`,
      [...userIds, req.user.id]
    );

    if (managerCheck.success && managerCheck.data.length > 0) {
      throw new CustomError('Cannot delete other managers', 403);
    }
  }

  let query;
  let params;

  switch (action) {
    case 'activate':
      query = `UPDATE users SET is_active = true, updated_at = CURRENT_TIMESTAMP WHERE id IN (${userIds.map(() => '?').join(',')})`;
      params = userIds;
      break;
    case 'deactivate':
      query = `UPDATE users SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE id IN (${userIds.map(() => '?').join(',')})`;
      params = userIds;
      break;
    case 'delete':
      query = `UPDATE users SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE id IN (${userIds.map(() => '?').join(',')})`;
      params = userIds;
      break;
  }

  const result = await executeQuery(query, params);

  if (!result.success) {
    throw new CustomError(`Failed to ${action} users`, 500);
  }

  res.json({
    success: true,
    message: `Successfully ${action}d ${result.data.affectedRows} user(s)`,
    data: {
      affectedRows: result.data.affectedRows
    }
  });
}));

// Get single user (Manager only)
router.get('/:id', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  const userResult = await executeQuery(
    'SELECT id, email, name, role, phone, address, reward_coins, is_active, created_at FROM users WHERE id = ?',
    [id]
  );

  if (!userResult.success || userResult.data.length === 0) {
    throw new CustomError('User not found', 404);
  }

  res.json({
    success: true,
    data: {
      user: userResult.data[0]
    }
  });
}));

// Update user (Manager only)
router.put('/:id', [
  authenticateToken,
  authorize('manager'),
  sanitizeInput,
  body('name').optional().trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('email').optional().isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('phone').optional().custom((value) => {
    if (!value || value.trim() === '') return true; // Allow empty phone
    // More flexible phone validation
    const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
    if (!phoneRegex.test(value.replace(/[\s\-\(\)]/g, ''))) {
      throw new Error('Please enter a valid phone number');
    }
    return true;
  }),
  body('address').optional().trim().isLength({ min: 5 }).withMessage('Address must be at least 5 characters'),
  body('role').optional().isIn(['customer', 'manager', 'delivery', 'staff']).withMessage('Invalid role'),
  body('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
  body('reward_coins').optional().isInt({ min: 0 }).withMessage('Reward coins must be non-negative'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updateData = req.body;

  // Check if user exists
  const existingUser = await executeQuery(
    'SELECT id FROM users WHERE id = ?',
    [id]
  );

  if (!existingUser.success || existingUser.data.length === 0) {
    throw new CustomError('User not found', 404);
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
    throw new CustomError('Failed to update user', 500);
  }

  // Get updated user data
  const userResult = await executeQuery(
    'SELECT id, email, name, role, phone, address, reward_coins, is_active, created_at FROM users WHERE id = ?',
    [id]
  );

  res.json({
    success: true,
    message: 'User updated successfully',
    data: {
      user: userResult.data[0]
    }
  });
}));

// Create user (Manager only)
router.post('/', [
  authenticateToken,
  authorize('manager'),
  sanitizeInput,
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('role').isIn(['customer', 'manager', 'delivery', 'staff']).withMessage('Valid role required'),
  body('phone').optional().custom((value) => {
    if (!value || value.trim() === '') return true; // Allow empty phone
    // More flexible phone validation
    const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
    if (!phoneRegex.test(value.replace(/[\s\-\(\)]/g, ''))) {
      throw new Error('Please enter a valid phone number');
    }
    return true;
  }),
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

  // Generate UUID for new user
  const { randomUUID } = await import('crypto');
  const userId = randomUUID();

  // Create user
  const userResult = await executeQuery(
    `INSERT INTO users (id, email, password, name, role, phone, address, is_active) 
     VALUES (?, ?, ?, ?, ?, ?, ?, true)`,
    [userId, email, hashedPassword, name, role, phone, address]
  );

  if (!userResult.success) {
    throw new CustomError('Failed to create user', 500);
  }

  // Get created user data
  const newUser = await executeQuery(
    'SELECT id, email, name, role, phone, address, reward_coins, is_active, created_at FROM users WHERE id = ?',
    [userId]
  );

  res.status(201).json({
    success: true,
    message: 'User created successfully',
    data: {
      user: newUser.data[0]
    }
  });
}));

// Delete user (Manager only)
router.delete('/:id', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Check if user exists
  const existingUser = await executeQuery(
    'SELECT id, role FROM users WHERE id = ?',
    [id]
  );

  if (!existingUser.success || existingUser.data.length === 0) {
    throw new CustomError('User not found', 404);
  }

  // Prevent deleting other managers
  if (existingUser.data[0].role === 'manager' && existingUser.data[0].id !== req.user.id) {
    throw new CustomError('Cannot delete other managers', 403);
  }

  // Soft delete (set is_active to false)
  const deleteResult = await executeQuery(
    'UPDATE users SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [id]
  );

  if (!deleteResult.success) {
    throw new CustomError('Failed to delete user', 500);
  }

  res.json({
    success: true,
    message: 'User deleted successfully'
  });
}));

// Toggle user status (Manager only)
router.put('/:id/toggle-status', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Check if user exists
  const existingUser = await executeQuery(
    'SELECT id, is_active, role FROM users WHERE id = ?',
    [id]
  );

  if (!existingUser.success || existingUser.data.length === 0) {
    throw new CustomError('User not found', 404);
  }

  // Prevent toggling other managers
  if (existingUser.data[0].role === 'manager' && existingUser.data[0].id !== req.user.id) {
    throw new CustomError('Cannot modify other managers', 403);
  }

  const currentStatus = existingUser.data[0].is_active;
  const newStatus = !currentStatus;

  const updateResult = await executeQuery(
    'UPDATE users SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [newStatus, id]
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to toggle user status', 500);
  }

  res.json({
    success: true,
    message: `User ${newStatus ? 'activated' : 'deactivated'} successfully`,
    data: {
      is_active: newStatus
    }
  });
}));

// Deactivate user (Manager only)
router.patch('/:id/deactivate', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Check if user exists
  const existingUser = await executeQuery(
    'SELECT id, role FROM users WHERE id = ?',
    [id]
  );

  if (!existingUser.success || existingUser.data.length === 0) {
    throw new CustomError('User not found', 404);
  }

  // Prevent deactivating other managers
  if (existingUser.data[0].role === 'manager' && existingUser.data[0].id !== req.user.id) {
    throw new CustomError('Cannot deactivate other managers', 403);
  }

  const updateResult = await executeQuery(
    'UPDATE users SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [id]
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to deactivate user', 500);
  }

  res.json({
    success: true,
    message: 'User deactivated successfully'
  });
}));

// Get user statistics (Manager only)
router.get('/stats/overview', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  // Get user statistics
  const statsQuery = `
    SELECT 
      COUNT(*) as total_users,
      SUM(CASE WHEN role = 'customer' THEN 1 ELSE 0 END) as customers,
      SUM(CASE WHEN role = 'manager' THEN 1 ELSE 0 END) as managers,
      SUM(CASE WHEN role = 'delivery' THEN 1 ELSE 0 END) as delivery_staff,
      SUM(CASE WHEN role = 'staff' THEN 1 ELSE 0 END) as staff,
      SUM(CASE WHEN is_active = true THEN 1 ELSE 0 END) as active_users,
      SUM(CASE WHEN is_active = false THEN 1 ELSE 0 END) as inactive_users,
      AVG(reward_coins) as avg_reward_coins,
      SUM(reward_coins) as total_reward_coins
    FROM users
  `;

  const statsResult = await executeQuery(statsQuery);

  // Get recent users
  const recentUsersQuery = `
    SELECT id, name, email, role, created_at
    FROM users 
    ORDER BY created_at DESC
    LIMIT 10
  `;

  const recentUsersResult = await executeQuery(recentUsersQuery);

  res.json({
    success: true,
    data: {
      overview: statsResult.data[0],
      recentUsers: recentUsersResult.data
    }
  });
}));



export default router;