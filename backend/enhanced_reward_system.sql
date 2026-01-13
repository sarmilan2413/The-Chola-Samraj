-- =====================================================
-- ENHANCED REWARD AND COINS SYSTEM
-- =====================================================

-- Add user reward tiers table
CREATE TABLE IF NOT EXISTS user_reward_tiers (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    tier_name VARCHAR(50) NOT NULL,
    tier_level INT NOT NULL DEFAULT 1,
    total_spent DECIMAL(10,2) DEFAULT 0,
    total_orders INT DEFAULT 0,
    coins_earned_lifetime INT DEFAULT 0,
    coins_redeemed_lifetime INT DEFAULT 0,
    tier_benefits JSON,
    achieved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_tier (user_id, tier_level)
);

-- Add reward milestones table
CREATE TABLE IF NOT EXISTS reward_milestones (
    id VARCHAR(36) PRIMARY KEY,
    milestone_type ENUM('spending', 'orders', 'reviews', 'referrals', 'streak') NOT NULL,
    milestone_name VARCHAR(100) NOT NULL,
    milestone_value DECIMAL(10,2) NOT NULL,
    reward_coins INT NOT NULL,
    reward_bonus_percentage DECIMAL(5,2) DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add user milestones tracking
CREATE TABLE IF NOT EXISTS user_milestones (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    milestone_id VARCHAR(36) NOT NULL,
    current_progress DECIMAL(10,2) DEFAULT 0,
    is_achieved BOOLEAN DEFAULT FALSE,
    achieved_at TIMESTAMP NULL,
    reward_claimed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (milestone_id) REFERENCES reward_milestones(id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_milestone (user_id, milestone_id)
);

-- Add daily check-in system
CREATE TABLE IF NOT EXISTS user_checkins (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    checkin_date DATE NOT NULL,
    coins_earned INT DEFAULT 0,
    streak_count INT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_daily_checkin (user_id, checkin_date)
);

-- Add referral system
CREATE TABLE IF NOT EXISTS user_referrals (
    id VARCHAR(36) PRIMARY KEY,
    referrer_id VARCHAR(36) NOT NULL,
    referred_id VARCHAR(36) NOT NULL,
    referral_code VARCHAR(20) NOT NULL,
    status ENUM('pending', 'completed', 'expired') DEFAULT 'pending',
    referrer_reward INT DEFAULT 0,
    referred_reward INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    FOREIGN KEY (referrer_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (referred_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_referral (referrer_id, referred_id)
);

-- Add coin earning rules
CREATE TABLE IF NOT EXISTS coin_earning_rules (
    id VARCHAR(36) PRIMARY KEY,
    rule_name VARCHAR(100) NOT NULL,
    rule_type ENUM('order_amount', 'order_count', 'review', 'checkin', 'referral', 'special') NOT NULL,
    condition_value DECIMAL(10,2) NOT NULL,
    coin_reward INT NOT NULL,
    bonus_multiplier DECIMAL(3,2) DEFAULT 1.0,
    is_active BOOLEAN DEFAULT TRUE,
    valid_from TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    valid_to TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add coin expiration tracking
CREATE TABLE IF NOT EXISTS coin_expirations (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    transaction_id VARCHAR(36) NOT NULL,
    coins_amount INT NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    is_expired BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (transaction_id) REFERENCES coin_transactions(id) ON DELETE CASCADE
);

-- Add reward notifications
CREATE TABLE IF NOT EXISTS reward_notifications (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    notification_type ENUM('coin_earned', 'milestone_achieved', 'tier_upgraded', 'reward_expiring', 'special_offer') NOT NULL,
    title VARCHAR(100) NOT NULL,
    message TEXT NOT NULL,
    coin_amount INT DEFAULT 0,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Insert default reward tiers
INSERT IGNORE INTO user_reward_tiers (id, user_id, tier_name, tier_level, tier_benefits) VALUES
('tier-bronze', 'system', 'Bronze', 1, '{"discount_percentage": 0, "free_delivery": false, "priority_support": false}'),
('tier-silver', 'system', 'Silver', 2, '{"discount_percentage": 5, "free_delivery": true, "priority_support": false}'),
('tier-gold', 'system', 'Gold', 3, '{"discount_percentage": 10, "free_delivery": true, "priority_support": true}'),
('tier-platinum', 'system', 'Platinum', 4, '{"discount_percentage": 15, "free_delivery": true, "priority_support": true, "exclusive_offers": true}');

-- Insert default milestones
INSERT IGNORE INTO reward_milestones (id, milestone_type, milestone_name, milestone_value, reward_coins, reward_bonus_percentage) VALUES
('milestone-1', 'spending', 'First LKR 1000 Spent', 1000, 50, 0),
('milestone-2', 'spending', 'LKR 5000 Spent', 5000, 250, 5),
('milestone-3', 'spending', 'LKR 10000 Spent', 10000, 500, 10),
('milestone-4', 'orders', 'First 5 Orders', 5, 25, 0),
('milestone-5', 'orders', '25 Orders Completed', 25, 100, 5),
('milestone-6', 'orders', '50 Orders Completed', 50, 200, 10),
('milestone-7', 'reviews', 'First Review', 1, 10, 0),
('milestone-8', 'reviews', '10 Reviews Submitted', 10, 50, 0),
('milestone-9', 'streak', '7 Day Check-in Streak', 7, 100, 0),
('milestone-10', 'streak', '30 Day Check-in Streak', 30, 500, 15);

-- Insert default coin earning rules
INSERT IGNORE INTO coin_earning_rules (id, rule_name, rule_type, condition_value, coin_reward, bonus_multiplier) VALUES
('rule-1', 'Base Order Reward', 'order_amount', 20, 1, 1.0),
('rule-2', 'Review Submission', 'review', 1, 10, 1.0),
('rule-3', 'Daily Check-in', 'checkin', 1, 5, 1.0),
('rule-4', 'Referral Bonus', 'referral', 1, 100, 1.0),
('rule-5', 'High Value Order Bonus', 'order_amount', 500, 25, 1.0),
('rule-6', 'Weekend Bonus', 'special', 1, 0, 1.5);

-- Add indexes for better performance
CREATE INDEX idx_user_tiers_user_id ON user_reward_tiers(user_id);
CREATE INDEX idx_user_milestones_user_id ON user_milestones(user_id);
CREATE INDEX idx_user_checkins_user_date ON user_checkins(user_id, checkin_date);
CREATE INDEX idx_coin_transactions_user_id ON coin_transactions(user_id);
CREATE INDEX idx_coin_transactions_created_at ON coin_transactions(created_at);
CREATE INDEX idx_reward_notifications_user_id ON reward_notifications(user_id);
CREATE INDEX idx_coin_expirations_user_id ON coin_expirations(user_id);
CREATE INDEX idx_coin_expirations_expires_at ON coin_expirations(expires_at);




