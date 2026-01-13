import express from 'express';
import bcrypt from 'bcryptjs';
import { body } from 'express-validator';
import { executeQuery, executeTransaction } from '../config/mysql.js';
import { generateToken, authenticateToken } from '../middleware/auth.js';
import { validateRequest, sanitizeInput } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';

const router = express.Router();

// Register new user
router.post('/register', [
  sanitizeInput,
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('phone').optional().isMobilePhone().withMessage('Valid phone number required'),
  body('role').optional().isIn(['customer', 'delivery']).withMessage('Invalid role'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { email, password, name, phone, role = 'customer', address } = req.body;

  // Check if user already exists
  const existingUser = await executeQuery(
    'SELECT id FROM users WHERE email = ?',
    [email]
  );

  if (existingUser.success && existingUser.data.length > 0) {
    throw new CustomError('User already exists with this email', 409);
  }

  // Hash password
  const saltRounds = 12;
  const hashedPassword = await bcrypt.hash(password, saltRounds);

  // Generate UUID for new user
  const { randomUUID } = await import('crypto');
  const userId = randomUUID();

  // Create user
  const userResult = await executeQuery(
    `INSERT INTO users (id, email, password, name, phone, role, address, reward_coins) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, email, hashedPassword, name, phone, role, address, 0]
  );

  if (!userResult.success) {
    throw new CustomError('Failed to create user', 500);
  }

  // Generate JWT token
  const token = generateToken(userId);

  // Get user data without password
  const newUser = await executeQuery(
    'SELECT id, email, name, role, phone, address, reward_coins, created_at FROM users WHERE id = ?',
    [userId]
  );

  res.status(201).json({
    success: true,
    message: 'User registered successfully',
    data: {
      user: newUser.data[0],
      token
    }
  });
}));

// Login user
router.post('/login', [
  sanitizeInput,
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Find user
  const userResult = await executeQuery(
    'SELECT * FROM users WHERE email = ?',
    [email]
  );

  if (!userResult.success || userResult.data.length === 0) {
    throw new CustomError('Invalid email or password', 401);
  }

  const user = userResult.data[0];

  // Check if user is active
  if (!user.is_active) {
    throw new CustomError('Account is deactivated', 401);
  }

  // Verify password
  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw new CustomError('Invalid email or password', 401);
  }

  // Generate JWT token
  const token = generateToken(user.id);

  // Remove password from response
  const { password: _, ...userWithoutPassword } = user;

  res.json({
    success: true,
    message: 'Login successful',
    data: {
      user: userWithoutPassword,
      token
    }
  });
}));

// Get current user profile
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
  body('phone').optional().isMobilePhone().withMessage('Valid phone number required'),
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

// Change password
router.put('/change-password', [
  authenticateToken,
  sanitizeInput,
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user.id;

  // Get current password
  const userResult = await executeQuery(
    'SELECT password FROM users WHERE id = ?',
    [userId]
  );

  if (!userResult.success || userResult.data.length === 0) {
    throw new CustomError('User not found', 404);
  }

  const user = userResult.data[0];

  // Verify current password
  const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
  if (!isCurrentPasswordValid) {
    throw new CustomError('Current password is incorrect', 400);
  }

  // Hash new password
  const saltRounds = 12;
  const hashedNewPassword = await bcrypt.hash(newPassword, saltRounds);

  // Update password
  const updateResult = await executeQuery(
    'UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [hashedNewPassword, userId]
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to update password', 500);
  }

  res.json({
    success: true,
    message: 'Password changed successfully'
  });
}));

// Refresh token
router.post('/refresh', authenticateToken, asyncHandler(async (req, res) => {
  const newToken = generateToken(req.user.id);

  res.json({
    success: true,
    message: 'Token refreshed successfully',
    data: {
      token: newToken
    }
  });
}));

export default router;