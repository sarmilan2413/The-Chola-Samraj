import express from 'express';
import { body, param, query } from 'express-validator';
import { executeQuery } from '../config/mysql.js';
import { authenticateToken, authorize } from '../middleware/auth.js';
import { validateRequest, sanitizeInput } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';

const router = express.Router();

// Get user notification preferences
router.get('/preferences', [
  authenticateToken,
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const preferencesResult = await executeQuery(
    'SELECT * FROM user_notification_preferences WHERE user_id = ?',
    [userId]
  );

  if (!preferencesResult.success) {
    throw new CustomError('Failed to fetch notification preferences', 500);
  }

  let preferences = preferencesResult.data[0];

  // If no preferences exist, create default ones
  if (!preferences) {
    const { randomUUID } = await import('crypto');
    const preferencesId = randomUUID();

    const createResult = await executeQuery(
      `INSERT INTO user_notification_preferences (
        id, user_id, email_notifications, push_notifications, sms_notifications,
        quiet_hours_start, quiet_hours_end, quiet_hours_enabled,
        marketing_emails, order_updates, reservation_updates,
        promotion_notifications, reward_notifications, feedback_requests, system_notifications
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [preferencesId, userId, true, true, false, '22:00:00', '08:00:00', true, true, true, true, true, true, true, true]
    );

    if (!createResult.success) {
      throw new CustomError('Failed to create default preferences', 500);
    }

    // Fetch the created preferences
    const newPreferencesResult = await executeQuery(
      'SELECT * FROM user_notification_preferences WHERE user_id = ?',
      [userId]
    );

    preferences = newPreferencesResult.data[0];
  }

  res.json({
    success: true,
    data: { preferences }
  });
}));

// Update user notification preferences
router.put('/preferences', [
  authenticateToken,
  sanitizeInput,
  body('email_notifications').optional().isBoolean(),
  body('push_notifications').optional().isBoolean(),
  body('sms_notifications').optional().isBoolean(),
  body('quiet_hours_start').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  body('quiet_hours_end').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  body('quiet_hours_enabled').optional().isBoolean(),
  body('marketing_emails').optional().isBoolean(),
  body('order_updates').optional().isBoolean(),
  body('reservation_updates').optional().isBoolean(),
  body('promotion_notifications').optional().isBoolean(),
  body('reward_notifications').optional().isBoolean(),
  body('feedback_requests').optional().isBoolean(),
  body('system_notifications').optional().isBoolean(),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const updates = req.body;

  // Check if preferences exist
  const existingResult = await executeQuery(
    'SELECT id FROM user_notification_preferences WHERE user_id = ?',
    [userId]
  );

  if (!existingResult.success || existingResult.data.length === 0) {
    // Create new preferences
    const { randomUUID } = await import('crypto');
    const preferencesId = randomUUID();

    const createResult = await executeQuery(
      `INSERT INTO user_notification_preferences (
        id, user_id, email_notifications, push_notifications, sms_notifications,
        quiet_hours_start, quiet_hours_end, quiet_hours_enabled,
        marketing_emails, order_updates, reservation_updates,
        promotion_notifications, reward_notifications, feedback_requests, system_notifications
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        preferencesId, userId,
        updates.email_notifications ?? true,
        updates.push_notifications ?? true,
        updates.sms_notifications ?? false,
        updates.quiet_hours_start ?? '22:00:00',
        updates.quiet_hours_end ?? '08:00:00',
        updates.quiet_hours_enabled ?? true,
        updates.marketing_emails ?? true,
        updates.order_updates ?? true,
        updates.reservation_updates ?? true,
        updates.promotion_notifications ?? true,
        updates.reward_notifications ?? true,
        updates.feedback_requests ?? true,
        updates.system_notifications ?? true
      ]
    );

    if (!createResult.success) {
      throw new CustomError('Failed to create notification preferences', 500);
    }
  } else {
    // Update existing preferences
    const setClause = Object.keys(updates)
      .map(key => `${key} = ?`)
      .join(', ');

    const values = Object.values(updates);
    values.push(userId);

    const updateResult = await executeQuery(
      `UPDATE user_notification_preferences SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?`,
      values
    );

    if (!updateResult.success) {
      throw new CustomError('Failed to update notification preferences', 500);
    }
  }

  // Fetch updated preferences
  const updatedResult = await executeQuery(
    'SELECT * FROM user_notification_preferences WHERE user_id = ?',
    [userId]
  );

  res.json({
    success: true,
    message: 'Notification preferences updated successfully',
    data: { preferences: updatedResult.data[0] }
  });
}));

// Get global notification settings (Manager only)
router.get('/global', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const settingsResult = await executeQuery(
    'SELECT * FROM global_notification_settings ORDER BY notification_type'
  );

  if (!settingsResult.success) {
    throw new CustomError('Failed to fetch global notification settings', 500);
  }

  res.json({
    success: true,
    data: { settings: settingsResult.data }
  });
}));

// Update global notification setting (Manager only)
router.put('/global/:type', [
  authenticateToken,
  authorize('manager'),
  sanitizeInput,
  param('type').isIn([
    'order_received', 'order_preparing', 'order_ready', 'order_delivered', 'order_cancelled',
    'reservation_confirmed', 'reservation_reminder', 'reservation_cancelled',
    'promotion_available', 'reward_earned', 'reward_expiring',
    'feedback_request', 'review_reminder',
    'system_maintenance', 'system_update',
    'general_announcement'
  ]),
  body('email_enabled').optional().isBoolean(),
  body('push_enabled').optional().isBoolean(),
  body('sms_enabled').optional().isBoolean(),
  body('in_app_enabled').optional().isBoolean(),
  body('email_template').optional().isString().isLength({ max: 1000 }),
  body('push_template').optional().isString().isLength({ max: 200 }),
  body('sms_template').optional().isString().isLength({ max: 160 }),
  body('in_app_template').optional().isString().isLength({ max: 500 }),
  body('is_active').optional().isBoolean(),
  validateRequest
], asyncHandler(async (req, res) => {
  const { type } = req.params;
  const updates = req.body;

  const setClause = Object.keys(updates)
    .map(key => `${key} = ?`)
    .join(', ');

  const values = Object.values(updates);
  values.push(type);

  const updateResult = await executeQuery(
    `UPDATE global_notification_settings SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE notification_type = ?`,
    values
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to update global notification setting', 500);
  }

  // Fetch updated setting
  const updatedResult = await executeQuery(
    'SELECT * FROM global_notification_settings WHERE notification_type = ?',
    [type]
  );

  res.json({
    success: true,
    message: 'Global notification setting updated successfully',
    data: { setting: updatedResult.data[0] }
  });
}));

// Get user-specific notification settings for a type
router.get('/user/:type', [
  authenticateToken,
  param('type').isIn([
    'order_received', 'order_preparing', 'order_ready', 'order_delivered', 'order_cancelled',
    'reservation_confirmed', 'reservation_reminder', 'reservation_cancelled',
    'promotion_available', 'reward_earned', 'reward_expiring',
    'feedback_request', 'review_reminder',
    'system_maintenance', 'system_update',
    'general_announcement'
  ]),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { type } = req.params;

  const settingResult = await executeQuery(
    'SELECT * FROM notification_settings WHERE user_id = ? AND notification_type = ?',
    [userId, type]
  );

  if (!settingResult.success) {
    throw new CustomError('Failed to fetch notification setting', 500);
  }

  let setting = settingResult.data[0];

  // If no user-specific setting exists, return global default
  if (!setting) {
    const globalResult = await executeQuery(
      'SELECT * FROM global_notification_settings WHERE notification_type = ?',
      [type]
    );

    if (!globalResult.success || globalResult.data.length === 0) {
      throw new CustomError('Notification type not found', 404);
    }

    setting = globalResult.data[0];
    setting.is_global = true;
  } else {
    setting.is_global = false;
  }

  res.json({
    success: true,
    data: { setting }
  });
}));

// Update user-specific notification setting
router.put('/user/:type', [
  authenticateToken,
  sanitizeInput,
  param('type').isIn([
    'order_received', 'order_preparing', 'order_ready', 'order_delivered', 'order_cancelled',
    'reservation_confirmed', 'reservation_reminder', 'reservation_cancelled',
    'promotion_available', 'reward_earned', 'reward_expiring',
    'feedback_request', 'review_reminder',
    'system_maintenance', 'system_update',
    'general_announcement'
  ]),
  body('email_enabled').isBoolean(),
  body('push_enabled').isBoolean(),
  body('sms_enabled').isBoolean(),
  body('in_app_enabled').isBoolean(),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { type } = req.params;
  const { email_enabled, push_enabled, sms_enabled, in_app_enabled } = req.body;

  // Check if user setting exists
  const existingResult = await executeQuery(
    'SELECT id FROM notification_settings WHERE user_id = ? AND notification_type = ?',
    [userId, type]
  );

  if (!existingResult.success || existingResult.data.length === 0) {
    // Create new user setting
    const { randomUUID } = await import('crypto');
    const settingId = randomUUID();

    const createResult = await executeQuery(
      'INSERT INTO notification_settings (id, user_id, notification_type, email_enabled, push_enabled, sms_enabled, in_app_enabled) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [settingId, userId, type, email_enabled, push_enabled, sms_enabled, in_app_enabled]
    );

    if (!createResult.success) {
      throw new CustomError('Failed to create notification setting', 500);
    }
  } else {
    // Update existing setting
    const updateResult = await executeQuery(
      'UPDATE notification_settings SET email_enabled = ?, push_enabled = ?, sms_enabled = ?, in_app_enabled = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND notification_type = ?',
      [email_enabled, push_enabled, sms_enabled, in_app_enabled, userId, type]
    );

    if (!updateResult.success) {
      throw new CustomError('Failed to update notification setting', 500);
    }
  }

  // Fetch updated setting
  const updatedResult = await executeQuery(
    'SELECT * FROM notification_settings WHERE user_id = ? AND notification_type = ?',
    [userId, type]
  );

  res.json({
    success: true,
    message: 'Notification setting updated successfully',
    data: { setting: updatedResult.data[0] }
  });
}));

// Get notification delivery status
router.get('/delivery/:notificationId', [
  authenticateToken,
  param('notificationId').isUUID(),
  validateRequest
], asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  const userId = req.user.id;

  const deliveryResult = await executeQuery(
    `SELECT ndl.*, n.title, n.message, n.type 
     FROM notification_delivery_log ndl
     JOIN notifications n ON ndl.notification_id = n.id
     WHERE ndl.notification_id = ? AND ndl.user_id = ?
     ORDER BY ndl.created_at DESC`,
    [notificationId, userId]
  );

  if (!deliveryResult.success) {
    throw new CustomError('Failed to fetch delivery status', 500);
  }

  res.json({
    success: true,
    data: { deliveryLogs: deliveryResult.data }
  });
}));

// Test notification (Manager only)
router.post('/test', [
  authenticateToken,
  authorize('manager'),
  sanitizeInput,
  body('type').isIn([
    'order_received', 'order_preparing', 'order_ready', 'order_delivered', 'order_cancelled',
    'reservation_confirmed', 'reservation_reminder', 'reservation_cancelled',
    'promotion_available', 'reward_earned', 'reward_expiring',
    'feedback_request', 'review_reminder',
    'system_maintenance', 'system_update',
    'general_announcement'
  ]),
  body('user_id').optional().isUUID(),
  body('test_data').optional().isObject(),
  validateRequest
], asyncHandler(async (req, res) => {
  const { type, user_id, test_data = {} } = req.body;
  const targetUserId = user_id || req.user.id;

  // Get global template for this notification type
  const globalResult = await executeQuery(
    'SELECT * FROM global_notification_settings WHERE notification_type = ?',
    [type]
  );

  if (!globalResult.success || globalResult.data.length === 0) {
    throw new CustomError('Notification type not found', 404);
  }

  const globalSetting = globalResult.data[0];

  // Create test notification
  const { randomUUID } = await import('crypto');
  const notificationId = randomUUID();

  // Replace template variables with test data
  const title = globalSetting.push_template || globalSetting.email_template || 'Test Notification';
  const message = globalSetting.in_app_template || globalSetting.email_template || 'This is a test notification';

  const createResult = await executeQuery(
    'INSERT INTO notifications (id, user_id, title, message, type) VALUES (?, ?, ?, ?, ?)',
    [notificationId, targetUserId, title, message, type]
  );

  if (!createResult.success) {
    throw new CustomError('Failed to create test notification', 500);
  }

  res.json({
    success: true,
    message: 'Test notification sent successfully',
    data: { notificationId }
  });
}));

export default router;

