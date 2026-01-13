import { executeQuery } from './src/config/mysql.js';
import { randomUUID } from 'crypto';

async function setupNotificationSettings() {
  try {
    console.log('🚀 Setting up notification settings...');

    // Create notification_settings table
    console.log('📝 Creating notification_settings table...');
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS notification_settings (
        id VARCHAR(36) PRIMARY KEY,
        user_id VARCHAR(36),
        notification_type ENUM(
          'order_received', 'order_preparing', 'order_ready', 'order_delivered', 'order_cancelled',
          'reservation_confirmed', 'reservation_reminder', 'reservation_cancelled',
          'promotion_available', 'reward_earned', 'reward_expiring',
          'feedback_request', 'review_reminder',
          'system_maintenance', 'system_update',
          'general_announcement'
        ) NOT NULL,
        email_enabled BOOLEAN DEFAULT TRUE,
        push_enabled BOOLEAN DEFAULT TRUE,
        sms_enabled BOOLEAN DEFAULT FALSE,
        in_app_enabled BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE KEY unique_user_notification (user_id, notification_type)
      )
    `);

    // Create global_notification_settings table
    console.log('📝 Creating global_notification_settings table...');
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS global_notification_settings (
        id VARCHAR(36) PRIMARY KEY,
        notification_type ENUM(
          'order_received', 'order_preparing', 'order_ready', 'order_delivered', 'order_cancelled',
          'reservation_confirmed', 'reservation_reminder', 'reservation_cancelled',
          'promotion_available', 'reward_earned', 'reward_expiring',
          'feedback_request', 'review_reminder',
          'system_maintenance', 'system_update',
          'general_announcement'
        ) NOT NULL,
        email_enabled BOOLEAN DEFAULT TRUE,
        push_enabled BOOLEAN DEFAULT TRUE,
        sms_enabled BOOLEAN DEFAULT FALSE,
        in_app_enabled BOOLEAN DEFAULT TRUE,
        email_template TEXT,
        push_template TEXT,
        sms_template TEXT,
        in_app_template TEXT,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_global_notification (notification_type)
      )
    `);

    // Create user_notification_preferences table
    console.log('📝 Creating user_notification_preferences table...');
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS user_notification_preferences (
        id VARCHAR(36) PRIMARY KEY,
        user_id VARCHAR(36) NOT NULL,
        email_notifications BOOLEAN DEFAULT TRUE,
        push_notifications BOOLEAN DEFAULT TRUE,
        sms_notifications BOOLEAN DEFAULT FALSE,
        quiet_hours_start TIME DEFAULT '22:00:00',
        quiet_hours_end TIME DEFAULT '08:00:00',
        quiet_hours_enabled BOOLEAN DEFAULT TRUE,
        marketing_emails BOOLEAN DEFAULT TRUE,
        order_updates BOOLEAN DEFAULT TRUE,
        reservation_updates BOOLEAN DEFAULT TRUE,
        promotion_notifications BOOLEAN DEFAULT TRUE,
        reward_notifications BOOLEAN DEFAULT TRUE,
        feedback_requests BOOLEAN DEFAULT TRUE,
        system_notifications BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE KEY unique_user_preferences (user_id)
      )
    `);

    // Create notification_delivery_log table
    console.log('📝 Creating notification_delivery_log table...');
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS notification_delivery_log (
        id VARCHAR(36) PRIMARY KEY,
        notification_id VARCHAR(36) NOT NULL,
        user_id VARCHAR(36) NOT NULL,
        delivery_method ENUM('email', 'push', 'sms', 'in_app') NOT NULL,
        delivery_status ENUM('pending', 'sent', 'delivered', 'failed', 'bounced') DEFAULT 'pending',
        delivery_attempts INT DEFAULT 0,
        error_message TEXT,
        delivered_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (notification_id) REFERENCES notifications(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    // Insert default global notification settings
    console.log('📝 Inserting default notification templates...');
    const notificationTypes = [
      {
        type: 'order_received',
        email: 'Your order #{order_id} has been received and is being prepared. Estimated time: {estimated_time} minutes.',
        push: 'Order #{order_id} received! Preparing your delicious meal...',
        sms: 'Order #{order_id} received. ETA: {estimated_time} min.',
        in_app: 'Your order has been received and is being prepared.'
      },
      {
        type: 'order_preparing',
        email: 'Your order #{order_id} is now being prepared by our chefs. It will be ready in approximately {estimated_time} minutes.',
        push: 'Chefs are preparing your order #{order_id}...',
        sms: 'Order #{order_id} being prepared. ETA: {estimated_time} min.',
        in_app: 'Your order is being prepared by our chefs.'
      },
      {
        type: 'order_ready',
        email: 'Your order #{order_id} is ready for pickup/delivery! Please come to the restaurant or wait for delivery.',
        push: 'Order #{order_id} is ready! 🍽️',
        sms: 'Order #{order_id} is ready for pickup!',
        in_app: 'Your order is ready for pickup/delivery!'
      },
      {
        type: 'order_delivered',
        email: 'Your order #{order_id} has been delivered. Thank you for choosing us! Please rate your experience.',
        push: 'Order #{order_id} delivered! Enjoy your meal!',
        sms: 'Order #{order_id} delivered successfully.',
        in_app: 'Your order has been delivered. Enjoy your meal!'
      },
      {
        type: 'order_cancelled',
        email: 'Your order #{order_id} has been cancelled. Refund will be processed within 3-5 business days.',
        push: 'Order #{order_id} cancelled. Refund processing...',
        sms: 'Order #{order_id} cancelled. Refund in 3-5 days.',
        in_app: 'Your order has been cancelled. Refund will be processed.'
      },
      {
        type: 'reservation_confirmed',
        email: 'Your reservation for {guests} guests on {date} at {time} has been confirmed. Table #{table_number}.',
        push: 'Reservation confirmed for {date} at {time}',
        sms: 'Reservation confirmed: {date} at {time}',
        in_app: 'Your reservation has been confirmed.'
      },
      {
        type: 'reservation_reminder',
        email: 'Reminder: You have a reservation for {guests} guests tomorrow at {time}. We look forward to seeing you!',
        push: 'Reservation reminder: Tomorrow at {time}',
        sms: 'Reservation reminder: Tomorrow at {time}',
        in_app: 'Reminder: You have a reservation tomorrow.'
      },
      {
        type: 'reservation_cancelled',
        email: 'Your reservation for {date} at {time} has been cancelled. We hope to see you soon!',
        push: 'Reservation cancelled for {date}',
        sms: 'Reservation cancelled for {date}',
        in_app: 'Your reservation has been cancelled.'
      },
      {
        type: 'promotion_available',
        email: 'New promotion available: {promotion_title}. {promotion_description} Valid until {valid_until}.',
        push: 'New promotion: {promotion_title}',
        sms: 'New promotion: {promotion_title}',
        in_app: 'New promotion available: {promotion_title}'
      },
      {
        type: 'reward_earned',
        email: 'Congratulations! You earned {points} points for your recent order. Total points: {total_points}.',
        push: 'You earned {points} points!',
        sms: 'Earned {points} points. Total: {total_points}',
        in_app: 'You earned {points} points for your order!'
      },
      {
        type: 'reward_expiring',
        email: 'Your {points} points are expiring on {expiry_date}. Use them before they expire!',
        push: 'Points expiring soon: {points}',
        sms: 'Points expiring: {points} on {expiry_date}',
        in_app: 'Your points are expiring soon!'
      },
      {
        type: 'feedback_request',
        email: 'How was your recent order #{order_id}? We would love to hear your feedback!',
        push: 'Rate your order #{order_id}',
        sms: 'Rate your order #{order_id}',
        in_app: 'Please rate your recent order.'
      },
      {
        type: 'review_reminder',
        email: 'Don\'t forget to leave a review for your recent visit. Your feedback helps us improve!',
        push: 'Leave a review for your visit',
        sms: 'Please leave a review',
        in_app: 'Please leave a review for your visit.'
      },
      {
        type: 'system_maintenance',
        email: 'Scheduled maintenance on {date} from {start_time} to {end_time}. Some features may be unavailable.',
        push: 'Scheduled maintenance: {date}',
        sms: 'Maintenance: {date} {start_time}-{end_time}',
        in_app: 'Scheduled maintenance on {date}.'
      },
      {
        type: 'system_update',
        email: 'New features and improvements are now available! Check out what\'s new in the app.',
        push: 'App updated with new features!',
        sms: 'App updated with new features',
        in_app: 'New features available!'
      },
      {
        type: 'general_announcement',
        email: '{announcement_title}: {announcement_content}',
        push: '{announcement_title}',
        sms: '{announcement_title}',
        in_app: '{announcement_content}'
      }
    ];

    for (const notification of notificationTypes) {
      const id = randomUUID();
      await executeQuery(`
        INSERT IGNORE INTO global_notification_settings 
        (id, notification_type, email_enabled, push_enabled, sms_enabled, in_app_enabled, 
         email_template, push_template, sms_template, in_app_template) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        id, notification.type, true, true, false, true,
        notification.email, notification.push, notification.sms, notification.in_app
      ]);
    }

    // Create indexes
    console.log('📝 Creating indexes...');
    await executeQuery('CREATE INDEX IF NOT EXISTS idx_notification_settings_user_type ON notification_settings(user_id, notification_type)');
    await executeQuery('CREATE INDEX IF NOT EXISTS idx_global_notification_settings_type ON global_notification_settings(notification_type)');
    await executeQuery('CREATE INDEX IF NOT EXISTS idx_user_notification_preferences_user ON user_notification_preferences(user_id)');
    await executeQuery('CREATE INDEX IF NOT EXISTS idx_notification_delivery_log_notification ON notification_delivery_log(notification_id)');
    await executeQuery('CREATE INDEX IF NOT EXISTS idx_notification_delivery_log_user ON notification_delivery_log(user_id)');
    await executeQuery('CREATE INDEX IF NOT EXISTS idx_notification_delivery_log_status ON notification_delivery_log(delivery_status)');

    // Verify the setup
    console.log('\n🔍 Verifying notification settings setup...');

    const settingsResult = await executeQuery('SELECT COUNT(*) as count FROM notification_settings');
    console.log(`✅ notification_settings table: ${settingsResult.data[0].count} records`);

    const globalResult = await executeQuery('SELECT COUNT(*) as count FROM global_notification_settings');
    console.log(`✅ global_notification_settings table: ${globalResult.data[0].count} records`);

    const preferencesResult = await executeQuery('SELECT COUNT(*) as count FROM user_notification_preferences');
    console.log(`✅ user_notification_preferences table: ${preferencesResult.data[0].count} records`);

    const deliveryResult = await executeQuery('SELECT COUNT(*) as count FROM notification_delivery_log');
    console.log(`✅ notification_delivery_log table: ${deliveryResult.data[0].count} records`);

    console.log('\n🎉 Notification settings setup completed successfully!');
    console.log('\n📋 What was created:');
    console.log('   • notification_settings table - User-specific notification settings');
    console.log('   • global_notification_settings table - Global notification templates');
    console.log('   • user_notification_preferences table - User notification preferences');
    console.log('   • notification_delivery_log table - Notification delivery tracking');
    console.log('   • Default notification templates for all notification types');
    console.log('   • Database indexes for optimal performance');

  } catch (error) {
    console.error('❌ Error setting up notification settings:', error);
    process.exit(1);
  }
}

// Run the setup
setupNotificationSettings();

