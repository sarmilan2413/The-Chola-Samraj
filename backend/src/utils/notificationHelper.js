import { executeQuery } from '../config/mysql.js';
import { randomUUID } from 'crypto';

/**
 * Check if a user should receive a notification based on their preferences
 */
export async function shouldSendNotification(userId, notificationType, deliveryMethod = 'in_app') {
  try {
    // Get user's notification preferences
    const preferencesResult = await executeQuery(
      'SELECT * FROM user_notification_preferences WHERE user_id = ?',
      [userId]
    );

    if (!preferencesResult.success || preferencesResult.data.length === 0) {
      // No preferences found, use defaults
      return true;
    }

    const preferences = preferencesResult.data[0];

    // Check if user has disabled all notifications
    if (!preferences.email_notifications && !preferences.push_notifications && 
        !preferences.sms_notifications && !preferences.in_app_enabled) {
      return false;
    }

    // Check quiet hours
    if (preferences.quiet_hours_enabled) {
      const now = new Date();
      const currentTime = now.toTimeString().slice(0, 5); // HH:MM format
      
      const startTime = preferences.quiet_hours_start;
      const endTime = preferences.quiet_hours_end;
      
      // Handle quiet hours that cross midnight
      if (startTime > endTime) {
        // Quiet hours cross midnight (e.g., 22:00 to 08:00)
        if (currentTime >= startTime || currentTime <= endTime) {
          // Only allow critical notifications during quiet hours
          const criticalTypes = ['order_ready', 'order_cancelled', 'reservation_cancelled'];
          if (!criticalTypes.includes(notificationType)) {
            return false;
          }
        }
      } else {
        // Normal quiet hours (e.g., 22:00 to 08:00)
        if (currentTime >= startTime && currentTime <= endTime) {
          const criticalTypes = ['order_ready', 'order_cancelled', 'reservation_cancelled'];
          if (!criticalTypes.includes(notificationType)) {
            return false;
          }
        }
      }
    }

    // Check specific notification type preferences
    switch (notificationType) {
      case 'order_received':
      case 'order_preparing':
      case 'order_ready':
      case 'order_delivered':
      case 'order_cancelled':
        if (!preferences.order_updates) return false;
        break;
      
      case 'reservation_confirmed':
      case 'reservation_reminder':
      case 'reservation_cancelled':
        if (!preferences.reservation_updates) return false;
        break;
      
      case 'promotion_available':
        if (!preferences.promotion_notifications) return false;
        break;
      
      case 'reward_earned':
      case 'reward_expiring':
        if (!preferences.reward_notifications) return false;
        break;
      
      case 'feedback_request':
      case 'review_reminder':
        if (!preferences.feedback_requests) return false;
        break;
      
      case 'system_maintenance':
      case 'system_update':
      case 'general_announcement':
        if (!preferences.system_notifications) return false;
        break;
    }

    // Check delivery method preference
    switch (deliveryMethod) {
      case 'email':
        return preferences.email_notifications;
      case 'push':
        return preferences.push_notifications;
      case 'sms':
        return preferences.sms_notifications;
      case 'in_app':
        return preferences.in_app_enabled;
      default:
        return true;
    }

  } catch (error) {
    console.error('Error checking notification preferences:', error);
    return true; // Default to sending notification if there's an error
  }
}

/**
 * Get notification template for a specific type and delivery method
 */
export async function getNotificationTemplate(notificationType, deliveryMethod = 'in_app', variables = {}) {
  try {
    // Get global template
    const templateResult = await executeQuery(
      'SELECT * FROM global_notification_settings WHERE notification_type = ? AND is_active = true',
      [notificationType]
    );

    if (!templateResult.success || templateResult.data.length === 0) {
      throw new Error(`No template found for notification type: ${notificationType}`);
    }

    const template = templateResult.data[0];
    let templateText = '';

    switch (deliveryMethod) {
      case 'email':
        templateText = template.email_template;
        break;
      case 'push':
        templateText = template.push_template;
        break;
      case 'sms':
        templateText = template.sms_template;
        break;
      case 'in_app':
        templateText = template.in_app_template;
        break;
      default:
        templateText = template.in_app_template;
    }

    // Replace template variables
    let processedTemplate = templateText;
    Object.keys(variables).forEach(key => {
      const regex = new RegExp(`{${key}}`, 'g');
      processedTemplate = processedTemplate.replace(regex, variables[key]);
    });

    return {
      title: template.push_template || template.email_template || 'Notification',
      message: processedTemplate,
      type: notificationType
    };

  } catch (error) {
    console.error('Error getting notification template:', error);
    return {
      title: 'Notification',
      message: 'You have a new notification',
      type: notificationType
    };
  }
}

/**
 * Create and send a notification with proper settings integration
 */
export async function createNotification(userId, notificationType, variables = {}, deliveryMethods = ['in_app']) {
  try {
    const notificationId = randomUUID();
    
    // Get template
    const template = await getNotificationTemplate(notificationType, 'in_app', variables);
    
    // Create notification record
    const createResult = await executeQuery(
      'INSERT INTO notifications (id, user_id, title, message, type) VALUES (?, ?, ?, ?, ?)',
      [notificationId, userId, template.title, template.message, notificationType]
    );

    if (!createResult.success) {
      throw new Error('Failed to create notification');
    }

    // Create delivery log entries for each method
    const deliveryLogs = [];
    for (const method of deliveryMethods) {
      const shouldSend = await shouldSendNotification(userId, notificationType, method);
      
      if (shouldSend) {
        const deliveryLogId = randomUUID();
        const deliveryResult = await executeQuery(
          'INSERT INTO notification_delivery_log (id, notification_id, user_id, delivery_method, delivery_status) VALUES (?, ?, ?, ?, ?)',
          [deliveryLogId, notificationId, userId, method, 'pending']
        );

        if (deliveryResult.success) {
          deliveryLogs.push({
            id: deliveryLogId,
            method,
            status: 'pending'
          });
        }
      }
    }

    return {
      notificationId,
      deliveryLogs,
      template
    };

  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
}

/**
 * Update delivery status for a notification
 */
export async function updateDeliveryStatus(deliveryLogId, status, errorMessage = null) {
  try {
    const updateResult = await executeQuery(
      'UPDATE notification_delivery_log SET delivery_status = ?, error_message = ?, delivered_at = ? WHERE id = ?',
      [status, errorMessage, status === 'delivered' ? new Date() : null, deliveryLogId]
    );

    return updateResult.success;
  } catch (error) {
    console.error('Error updating delivery status:', error);
    return false;
  }
}

/**
 * Get user's notification preferences
 */
export async function getUserNotificationPreferences(userId) {
  try {
    const result = await executeQuery(
      'SELECT * FROM user_notification_preferences WHERE user_id = ?',
      [userId]
    );

    if (result.success && result.data.length > 0) {
      return result.data[0];
    }

    // Return default preferences if none found
    return {
      email_notifications: true,
      push_notifications: true,
      sms_notifications: false,
      quiet_hours_enabled: true,
      quiet_hours_start: '22:00:00',
      quiet_hours_end: '08:00:00',
      marketing_emails: true,
      order_updates: true,
      reservation_updates: true,
      promotion_notifications: true,
      reward_notifications: true,
      feedback_requests: true,
      system_notifications: true
    };
  } catch (error) {
    console.error('Error getting user notification preferences:', error);
    return null;
  }
}

/**
 * Get global notification settings
 */
export async function getGlobalNotificationSettings() {
  try {
    const result = await executeQuery(
      'SELECT * FROM global_notification_settings ORDER BY notification_type'
    );

    return result.success ? result.data : [];
  } catch (error) {
    console.error('Error getting global notification settings:', error);
    return [];
  }
}

