import { executeQuery } from './src/config/mysql.js';
import { randomUUID } from 'crypto';

async function setupEnhancedRewards() {
  console.log('🚀 Setting up Enhanced Reward System...');

  try {
    // 1. Create enhanced reward tables
    console.log('📊 Creating enhanced reward tables...');
    
    const createTablesSQL = `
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
    `;

    await executeQuery(createTablesSQL);

    // 2. Insert default data
    console.log('🎯 Inserting default reward data...');

    // Insert default milestones
    const milestones = [
      { type: 'spending', name: 'First LKR 1000 Spent', value: 1000, coins: 50 },
      { type: 'spending', name: 'LKR 5000 Spent', value: 5000, coins: 250, bonus: 5 },
      { type: 'spending', name: 'LKR 10000 Spent', value: 10000, coins: 500, bonus: 10 },
      { type: 'orders', name: 'First 5 Orders', value: 5, coins: 25 },
      { type: 'orders', name: '25 Orders Completed', value: 25, coins: 100, bonus: 5 },
      { type: 'orders', name: '50 Orders Completed', value: 50, coins: 200, bonus: 10 },
      { type: 'reviews', name: 'First Review', value: 1, coins: 10 },
      { type: 'reviews', name: '10 Reviews Submitted', value: 10, coins: 50 },
      { type: 'streak', name: '7 Day Check-in Streak', value: 7, coins: 100 },
      { type: 'streak', name: '30 Day Check-in Streak', value: 30, coins: 500, bonus: 15 }
    ];

    for (const milestone of milestones) {
      const id = randomUUID();
      await executeQuery(`
        INSERT IGNORE INTO reward_milestones (id, milestone_type, milestone_name, milestone_value, reward_coins, reward_bonus_percentage)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [id, milestone.type, milestone.name, milestone.value, milestone.coins, milestone.bonus || 0]);
    }

    // Insert default coin earning rules
    const rules = [
      { name: 'Base Order Reward', type: 'order_amount', value: 20, reward: 1, multiplier: 1.0 },
      { name: 'Review Submission', type: 'review', value: 1, reward: 10, multiplier: 1.0 },
      { name: 'Daily Check-in', type: 'checkin', value: 1, reward: 5, multiplier: 1.0 },
      { name: 'Referral Bonus', type: 'referral', value: 1, reward: 100, multiplier: 1.0 },
      { name: 'High Value Order Bonus', type: 'order_amount', value: 500, reward: 25, multiplier: 1.0 },
      { name: 'Weekend Bonus', type: 'special', value: 1, reward: 0, multiplier: 1.5 }
    ];

    for (const rule of rules) {
      const id = randomUUID();
      await executeQuery(`
        INSERT IGNORE INTO coin_earning_rules (id, rule_name, rule_type, condition_value, coin_reward, bonus_multiplier)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [id, rule.name, rule.type, rule.value, rule.reward, rule.multiplier]);
    }

    // 3. Create indexes for better performance
    console.log('⚡ Creating performance indexes...');
    
    const indexesSQL = `
      CREATE INDEX IF NOT EXISTS idx_user_tiers_user_id ON user_reward_tiers(user_id);
      CREATE INDEX IF NOT EXISTS idx_user_milestones_user_id ON user_milestones(user_id);
      CREATE INDEX IF NOT EXISTS idx_user_checkins_user_date ON user_checkins(user_id, checkin_date);
      CREATE INDEX IF NOT EXISTS idx_coin_transactions_user_id ON coin_transactions(user_id);
      CREATE INDEX IF NOT EXISTS idx_coin_transactions_created_at ON coin_transactions(created_at);
      CREATE INDEX IF NOT EXISTS idx_reward_notifications_user_id ON reward_notifications(user_id);
      CREATE INDEX IF NOT EXISTS idx_coin_expirations_user_id ON coin_expirations(user_id);
      CREATE INDEX IF NOT EXISTS idx_coin_expirations_expires_at ON coin_expirations(expires_at);
    `;

    await executeQuery(indexesSQL);

    // 4. Initialize existing users with basic tier
    console.log('👥 Initializing existing users...');
    
    const usersResult = await executeQuery('SELECT id FROM users WHERE role = "customer"');
    if (usersResult.success) {
      for (const user of usersResult.data) {
        // Check if user already has a tier
        const existingTier = await executeQuery(`
          SELECT id FROM user_reward_tiers WHERE user_id = ?
        `, [user.id]);

        if (!existingTier.success || existingTier.data.length === 0) {
          // Create bronze tier for existing user
          const tierId = randomUUID();
          await executeQuery(`
            INSERT INTO user_reward_tiers (id, user_id, tier_name, tier_level, tier_benefits)
            VALUES (?, ?, 'Bronze', 1, ?)
          `, [tierId, user.id, JSON.stringify({
            discount_percentage: 0,
            free_delivery: false,
            priority_support: false,
            bonus_percentage: 0
          })]);
        }
      }
    }

    console.log('✅ Enhanced Reward System setup completed successfully!');
    console.log('🎉 Features enabled:');
    console.log('   • Tier-based reward system (Bronze, Silver, Gold, Platinum)');
    console.log('   • Milestone tracking and rewards');
    console.log('   • Daily check-in system with streaks');
    console.log('   • Referral system');
    console.log('   • Enhanced coin earning rules');
    console.log('   • Reward notifications');
    console.log('   • Coin expiration tracking');

  } catch (error) {
    console.error('❌ Error setting up enhanced reward system:', error);
    throw error;
  }
}

// Run setup if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  setupEnhancedRewards()
    .then(() => {
      console.log('🎊 Setup completed! You can now use the enhanced reward system.');
      process.exit(0);
    })
    .catch((error) => {
      console.error('💥 Setup failed:', error);
      process.exit(1);
    });
}

export default setupEnhancedRewards;




