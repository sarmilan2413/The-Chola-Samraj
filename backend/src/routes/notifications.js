import express from 'express';
import { param, query } from 'express-validator';
import { executeQuery } from '../config/mysql.js';
import { authenticateToken } from '../middleware/auth.js';
import { validateRequest, validatePagination } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';
import { createNotification, shouldSendNotification, getNotificationTemplate } from '../utils/notificationHelper.js';

const router = express.Router();

// Get user notifications
router.get('/', [
  authenticateToken,
  validatePagination,
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;

  const notificationsResult = await executeQuery(
    `SELECT id, user_id, title, message, type, is_read, order_id, created_at 
     FROM notifications 
     WHERE user_id = ? 
     ORDER BY created_at DESC 
     LIMIT ? OFFSET ?`,
    [userId, parseInt(limit), parseInt(offset)]
  );

  const unreadCountResult = await executeQuery(
    'SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = false',
    [userId]
  );

  res.json({
    success: true,
    data: {
      notifications: notificationsResult.success ? notificationsResult.data : [],
      unreadCount: unreadCountResult.success ? unreadCountResult.data[0].count : 0,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: notificationsResult.success ? notificationsResult.data.length : 0
      }
    }
  });
}));

// Mark notification as read
router.put('/:notificationId/read', [
  authenticateToken,
  param('notificationId').isUUID().withMessage('Valid notification ID required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  const userId = req.user.id;

  const updateResult = await executeQuery(
    'UPDATE notifications SET is_read = true WHERE id = ? AND user_id = ?',
    [notificationId, userId]
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to update notification', 500);
  }

  res.json({
    success: true,
    message: 'Notification marked as read'
  });
}));

// Mark all notifications as read
router.put('/mark-all-read', [
  authenticateToken,
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const updateResult = await executeQuery(
    'UPDATE notifications SET is_read = true WHERE user_id = ? AND is_read = false',
    [userId]
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to update notifications', 500);
  }

  res.json({
    success: true,
    message: 'All notifications marked as read'
  });
}));

// Create notification (internal use)
router.post('/create', [
  authenticateToken,
  validateRequest
], asyncHandler(async (req, res) => {
  const { userId, type, variables = {}, deliveryMethods = ['in_app'] } = req.body;

  try {
    const result = await createNotification(userId, type, variables, deliveryMethods);
    
    res.status(201).json({
      success: true,
      message: 'Notification created successfully',
      data: {
        notificationId: result.notificationId,
        deliveryLogs: result.deliveryLogs,
        template: result.template
      }
    });
  } catch (error) {
    throw new CustomError('Failed to create notification: ' + error.message, 500);
  }
}));

export default router;