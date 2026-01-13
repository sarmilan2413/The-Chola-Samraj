-- =====================================================
-- NOTIFICATION SETTINGS SYSTEM
-- =====================================================

-- Create notification settings table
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
);

-- Create global notification settings table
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
);

-- Insert default global notification settings
INSERT INTO global_notification_settings (id, notification_type, email_enabled, push_enabled, sms_enabled, in_app_enabled, email_template, push_template, sms_template, in_app_template) VALUES
(UUID(), 'order_received', TRUE, TRUE, FALSE, TRUE, 
 'Your order #{order_id} has been received and is being prepared. Estimated time: {estimated_time} minutes.', 
 'Order #{order_id} received! Preparing your delicious meal...', 
 'Order #{order_id} received. ETA: {estimated_time} min.', 
 'Your order has been received and is being prepared.'),

(UUID(), 'order_preparing', TRUE, TRUE, FALSE, TRUE, 
 'Your order #{order_id} is now being prepared by our chefs. It will be ready in approximately {estimated_time} minutes.', 
 'Chefs are preparing your order #{order_id}...', 
 'Order #{order_id} being prepared. ETA: {estimated_time} min.', 
 'Your order is being prepared by our chefs.'),

(UUID(), 'order_ready', TRUE, TRUE, TRUE, TRUE, 
 'Your order #{order_id} is ready for pickup/delivery! Please come to the restaurant or wait for delivery.', 
 'Order #{order_id} is ready! 🍽️', 
 'Order #{order_id} is ready for pickup!', 
 'Your order is ready for pickup/delivery!'),

(UUID(), 'order_delivered', TRUE, TRUE, FALSE, TRUE, 
 'Your order #{order_id} has been delivered. Thank you for choosing us! Please rate your experience.', 
 'Order #{order_id} delivered! Enjoy your meal!', 
 'Order #{order_id} delivered successfully.', 
 'Your order has been delivered. Enjoy your meal!'),

(UUID(), 'order_cancelled', TRUE, TRUE, TRUE, TRUE, 
 'Your order #{order_id} has been cancelled. Refund will be processed within 3-5 business days.', 
 'Order #{order_id} cancelled. Refund processing...', 
 'Order #{order_id} cancelled. Refund in 3-5 days.', 
 'Your order has been cancelled. Refund will be processed.'),

(UUID(), 'reservation_confirmed', TRUE, TRUE, FALSE, TRUE, 
 'Your reservation for {guests} guests on {date} at {time} has been confirmed. Table #{table_number}.', 
 'Reservation confirmed for {date} at {time}', 
 'Reservation confirmed: {date} at {time}', 
 'Your reservation has been confirmed.'),

(UUID(), 'reservation_reminder', TRUE, TRUE, TRUE, TRUE, 
 'Reminder: You have a reservation for {guests} guests tomorrow at {time}. We look forward to seeing you!', 
 'Reservation reminder: Tomorrow at {time}', 
 'Reservation reminder: Tomorrow at {time}', 
 'Reminder: You have a reservation tomorrow.'),

(UUID(), 'reservation_cancelled', TRUE, TRUE, FALSE, TRUE, 
 'Your reservation for {date} at {time} has been cancelled. We hope to see you soon!', 
 'Reservation cancelled for {date}', 
 'Reservation cancelled for {date}', 
 'Your reservation has been cancelled.'),

(UUID(), 'promotion_available', TRUE, TRUE, FALSE, TRUE, 
 'New promotion available: {promotion_title}. {promotion_description} Valid until {valid_until}.', 
 'New promotion: {promotion_title}', 
 'New promotion: {promotion_title}', 
 'New promotion available: {promotion_title}'),

(UUID(), 'reward_earned', TRUE, TRUE, FALSE, TRUE, 
 'Congratulations! You earned {points} points for your recent order. Total points: {total_points}.', 
 'You earned {points} points!', 
 'Earned {points} points. Total: {total_points}', 
 'You earned {points} points for your order!'),

(UUID(), 'reward_expiring', TRUE, TRUE, TRUE, TRUE, 
 'Your {points} points are expiring on {expiry_date}. Use them before they expire!', 
 'Points expiring soon: {points}', 
 'Points expiring: {points} on {expiry_date}', 
 'Your points are expiring soon!'),

(UUID(), 'feedback_request', TRUE, TRUE, FALSE, TRUE, 
 'How was your recent order #{order_id}? We would love to hear your feedback!', 
 'Rate your order #{order_id}', 
 'Rate your order #{order_id}', 
 'Please rate your recent order.'),

(UUID(), 'review_reminder', TRUE, TRUE, FALSE, TRUE, 
 'Don\'t forget to leave a review for your recent visit. Your feedback helps us improve!', 
 'Leave a review for your visit', 
 'Please leave a review', 
 'Please leave a review for your visit.'),

(UUID(), 'system_maintenance', TRUE, TRUE, FALSE, TRUE, 
 'Scheduled maintenance on {date} from {start_time} to {end_time}. Some features may be unavailable.', 
 'Scheduled maintenance: {date}', 
 'Maintenance: {date} {start_time}-{end_time}', 
 'Scheduled maintenance on {date}.'),

(UUID(), 'system_update', TRUE, TRUE, FALSE, TRUE, 
 'New features and improvements are now available! Check out what\'s new in the app.', 
 'App updated with new features!', 
 'App updated with new features', 'New features available!'),

(UUID(), 'general_announcement', TRUE, TRUE, FALSE, TRUE, 
 '{announcement_title}: {announcement_content}', 
 '{announcement_title}', 
 '{announcement_title}', 
 '{announcement_content}');

-- Create notification preferences table for user-specific settings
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
);

-- Create notification delivery log table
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
);

-- Create indexes for better performance
CREATE INDEX idx_notification_settings_user_type ON notification_settings(user_id, notification_type);
CREATE INDEX idx_global_notification_settings_type ON global_notification_settings(notification_type);
CREATE INDEX idx_user_notification_preferences_user ON user_notification_preferences(user_id);
CREATE INDEX idx_notification_delivery_log_notification ON notification_delivery_log(notification_id);
CREATE INDEX idx_notification_delivery_log_user ON notification_delivery_log(user_id);
CREATE INDEX idx_notification_delivery_log_status ON notification_delivery_log(delivery_status);

