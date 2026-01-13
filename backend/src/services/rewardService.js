import { executeQuery, executeTransaction } from '../config/mysql.js';
import { randomUUID } from 'crypto';

class RewardService {
  // Calculate coins earned based on order total and user tier
  static async calculateOrderCoins(userId, orderTotal, orderType = 'dine_in') {
    try {
      // Get user's current tier
      const tierResult = await executeQuery(`
        SELECT tier_level, tier_benefits 
        FROM user_reward_tiers 
        WHERE user_id = ? 
        ORDER BY tier_level DESC 
        LIMIT 1
      `, [userId]);

      const userTier = tierResult.success && tierResult.data.length > 0 
        ? tierResult.data[0] 
        : { tier_level: 1, tier_benefits: '{"discount_percentage": 0}' };

      const tierBenefits = JSON.parse(userTier.tier_benefits || '{}');
      const bonusMultiplier = 1 + (tierBenefits.bonus_percentage || 0) / 100;

      // Base coins (1 per LKR 20)
      let baseCoins = Math.floor(orderTotal / 20);

      // Apply tier bonus
      baseCoins = Math.floor(baseCoins * bonusMultiplier);

      // Weekend bonus
      const isWeekend = [0, 6].includes(new Date().getDay());
      if (isWeekend) {
        baseCoins = Math.floor(baseCoins * 1.2); // 20% weekend bonus
      }

      // High value order bonus
      if (orderTotal >= 500) {
        baseCoins += 25;
      }

      // Order type bonus
      if (orderType === 'delivery') {
        baseCoins += 5; // Delivery bonus
      }

      return Math.max(1, baseCoins); // Minimum 1 coin
    } catch (error) {
      console.error('Error calculating order coins:', error);
      return Math.floor(orderTotal / 20); // Fallback to basic calculation
    }
  }

  // Award coins for order completion
  static async awardOrderCoins(userId, orderId, orderTotal, orderType = 'dine_in') {
    try {
      const coinsEarned = await this.calculateOrderCoins(userId, orderTotal, orderType);
      
      // Start transaction
      await executeQuery('START TRANSACTION');

      // Update user's coin balance
      await executeQuery(`
        UPDATE users SET reward_coins = reward_coins + ? WHERE id = ?
      `, [coinsEarned, userId]);

      // Record coin transaction
      const transactionId = randomUUID();
      await executeQuery(`
        INSERT INTO coin_transactions (id, user_id, transaction_type, amount, source, source_id, order_id, description)
        VALUES (?, ?, 'earned', ?, 'order', ?, ?, ?)
      `, [transactionId, userId, coinsEarned, orderId, orderId, `Order completion - ${orderType}`]);

      // Update order with coins earned
      await executeQuery(`
        UPDATE orders SET coins_earned = ? WHERE id = ?
      `, [coinsEarned, orderId]);

      // Check for milestones
      await this.checkAndAwardMilestones(userId, 'spending', orderTotal);
      await this.checkAndAwardMilestones(userId, 'orders', 1);

      // Update user tier
      await this.updateUserTier(userId);

      // Create notification
      await this.createRewardNotification(userId, 'coin_earned', 
        'Coins Earned!', 
        `You earned ${coinsEarned} coins for your order!`, 
        coinsEarned);

      await executeQuery('COMMIT');

      return { success: true, coinsEarned };
    } catch (error) {
      await executeQuery('ROLLBACK');
      console.error('Error awarding order coins:', error);
      throw error;
    }
  }

  // Award coins for feedback submission
  static async awardFeedbackCoins(userId, orderId, rating, hasImages = false, commentLength = 0) {
    try {
      let coinsEarned = 10; // Base coins for feedback
      
      if (commentLength > 50) coinsEarned += 5; // Detailed feedback bonus
      if (hasImages) coinsEarned += 15; // Image bonus
      if (rating >= 4) coinsEarned += 10; // High rating bonus

      // Start transaction
      await executeQuery('START TRANSACTION');

      // Update user's coin balance
      await executeQuery(`
        UPDATE users SET reward_coins = reward_coins + ? WHERE id = ?
      `, [coinsEarned, userId]);

      // Record coin transaction
      const transactionId = randomUUID();
      await executeQuery(`
        INSERT INTO coin_transactions (id, user_id, transaction_type, amount, source, source_id, order_id, description)
        VALUES (?, ?, 'earned', ?, 'review', ?, ?, ?)
      `, [transactionId, userId, coinsEarned, orderId, orderId, 'Feedback submission']);

      // Check for review milestones
      await this.checkAndAwardMilestones(userId, 'reviews', 1);

      // Create notification
      await this.createRewardNotification(userId, 'coin_earned', 
        'Feedback Rewarded!', 
        `You earned ${coinsEarned} coins for your feedback!`, 
        coinsEarned);

      await executeQuery('COMMIT');

      return { success: true, coinsEarned };
    } catch (error) {
      await executeQuery('ROLLBACK');
      console.error('Error awarding feedback coins:', error);
      throw error;
    }
  }

  // Daily check-in system
  static async processDailyCheckin(userId) {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      // Check if already checked in today
      const existingCheckin = await executeQuery(`
        SELECT id FROM user_checkins WHERE user_id = ? AND checkin_date = ?
      `, [userId, today]);

      if (existingCheckin.success && existingCheckin.data.length > 0) {
        return { success: false, message: 'Already checked in today' };
      }

      // Calculate streak
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      const yesterdayCheckin = await executeQuery(`
        SELECT streak_count FROM user_checkins 
        WHERE user_id = ? AND checkin_date = ?
        ORDER BY created_at DESC LIMIT 1
      `, [userId, yesterdayStr]);

      const currentStreak = yesterdayCheckin.success && yesterdayCheckin.data.length > 0 
        ? yesterdayCheckin.data[0].streak_count + 1 
        : 1;

      // Calculate coins (base + streak bonus)
      let coinsEarned = 5;
      if (currentStreak >= 7) coinsEarned += 10; // 7-day streak bonus
      if (currentStreak >= 30) coinsEarned += 50; // 30-day streak bonus

      // Start transaction
      await executeQuery('START TRANSACTION');

      // Update user's coin balance
      await executeQuery(`
        UPDATE users SET reward_coins = reward_coins + ? WHERE id = ?
      `, [coinsEarned, userId]);

      // Record check-in
      const checkinId = randomUUID();
      await executeQuery(`
        INSERT INTO user_checkins (id, user_id, checkin_date, coins_earned, streak_count)
        VALUES (?, ?, ?, ?, ?)
      `, [checkinId, userId, today, coinsEarned, currentStreak]);

      // Record coin transaction
      const transactionId = randomUUID();
      await executeQuery(`
        INSERT INTO coin_transactions (id, user_id, transaction_type, amount, source, description)
        VALUES (?, ?, 'earned', ?, 'checkin', ?)
      `, [transactionId, userId, coinsEarned, `Daily check-in (${currentStreak} day streak)`]);

      // Check for streak milestones
      await this.checkAndAwardMilestones(userId, 'streak', currentStreak);

      // Create notification
      await this.createRewardNotification(userId, 'coin_earned', 
        'Daily Check-in!', 
        `You earned ${coinsEarned} coins! ${currentStreak} day streak!`, 
        coinsEarned);

      await executeQuery('COMMIT');

      return { success: true, coinsEarned, streakCount: currentStreak };
    } catch (error) {
      await executeQuery('ROLLBACK');
      console.error('Error processing daily check-in:', error);
      throw error;
    }
  }

  // Check and award milestones
  static async checkAndAwardMilestones(userId, milestoneType, progressValue) {
    try {
      // Get active milestones for this type
      const milestonesResult = await executeQuery(`
        SELECT * FROM reward_milestones 
        WHERE milestone_type = ? AND is_active = true
        ORDER BY milestone_value ASC
      `, [milestoneType]);

      if (!milestonesResult.success) return;

      for (const milestone of milestonesResult.data) {
        // Check if user has already achieved this milestone
        const existingMilestone = await executeQuery(`
          SELECT id, is_achieved FROM user_milestones 
          WHERE user_id = ? AND milestone_id = ?
        `, [userId, milestone.id]);

        if (existingMilestone.success && existingMilestone.data.length > 0) {
          const userMilestone = existingMilestone.data[0];
          if (userMilestone.is_achieved) continue; // Already achieved
        }

        // Check if milestone is achieved
        let isAchieved = false;
        if (milestoneType === 'spending') {
          const spendingResult = await executeQuery(`
            SELECT COALESCE(SUM(total), 0) as total_spent 
            FROM orders 
            WHERE customer_id = ? AND status IN ('completed', 'delivered')
          `, [userId]);
          isAchieved = spendingResult.success && spendingResult.data[0].total_spent >= milestone.milestone_value;
        } else if (milestoneType === 'orders') {
          const ordersResult = await executeQuery(`
            SELECT COUNT(*) as order_count 
            FROM orders 
            WHERE customer_id = ? AND status IN ('completed', 'delivered')
          `, [userId]);
          isAchieved = ordersResult.success && ordersResult.data[0].order_count >= milestone.milestone_value;
        } else if (milestoneType === 'reviews') {
          const reviewsResult = await executeQuery(`
            SELECT COUNT(*) as review_count 
            FROM feedback 
            WHERE customer_id = ? AND status = 'approved'
          `, [userId]);
          isAchieved = reviewsResult.success && reviewsResult.data[0].review_count >= milestone.milestone_value;
        } else if (milestoneType === 'streak') {
          const streakResult = await executeQuery(`
            SELECT MAX(streak_count) as max_streak 
            FROM user_checkins 
            WHERE user_id = ?
          `, [userId]);
          isAchieved = streakResult.success && streakResult.data[0].max_streak >= milestone.milestone_value;
        }

        if (isAchieved) {
          // Award milestone
          await this.awardMilestone(userId, milestone);
        } else {
          // Update progress
          await this.updateMilestoneProgress(userId, milestone.id, progressValue);
        }
      }
    } catch (error) {
      console.error('Error checking milestones:', error);
    }
  }

  // Award milestone
  static async awardMilestone(userId, milestone) {
    try {
      // Start transaction
      await executeQuery('START TRANSACTION');

      // Update user's coin balance
      await executeQuery(`
        UPDATE users SET reward_coins = reward_coins + ? WHERE id = ?
      `, [milestone.reward_coins, userId]);

      // Record coin transaction
      const transactionId = randomUUID();
      await executeQuery(`
        INSERT INTO coin_transactions (id, user_id, transaction_type, amount, source, description)
        VALUES (?, ?, 'earned', ?, 'milestone', ?)
      `, [transactionId, userId, milestone.reward_coins, `Milestone: ${milestone.milestone_name}`]);

      // Update or create user milestone
      const userMilestoneId = randomUUID();
      await executeQuery(`
        INSERT INTO user_milestones (id, user_id, milestone_id, current_progress, is_achieved, achieved_at, reward_claimed)
        VALUES (?, ?, ?, ?, true, NOW(), true)
        ON DUPLICATE KEY UPDATE 
        is_achieved = true, 
        achieved_at = NOW(), 
        reward_claimed = true,
        updated_at = CURRENT_TIMESTAMP
      `, [userMilestoneId, userId, milestone.id, milestone.milestone_value]);

      // Create notification
      await this.createRewardNotification(userId, 'milestone_achieved', 
        'Milestone Achieved!', 
        `Congratulations! You achieved: ${milestone.milestone_name}`, 
        milestone.reward_coins);

      await executeQuery('COMMIT');
    } catch (error) {
      await executeQuery('ROLLBACK');
      console.error('Error awarding milestone:', error);
    }
  }

  // Update milestone progress
  static async updateMilestoneProgress(userId, milestoneId, progressValue) {
    try {
      const userMilestoneId = randomUUID();
      await executeQuery(`
        INSERT INTO user_milestones (id, user_id, milestone_id, current_progress, is_achieved)
        VALUES (?, ?, ?, ?, false)
        ON DUPLICATE KEY UPDATE 
        current_progress = current_progress + ?,
        updated_at = CURRENT_TIMESTAMP
      `, [userMilestoneId, userId, milestoneId, progressValue, progressValue]);
    } catch (error) {
      console.error('Error updating milestone progress:', error);
    }
  }

  // Update user tier based on spending and activity
  static async updateUserTier(userId) {
    try {
      // Get user's total spending and orders
      const statsResult = await executeQuery(`
        SELECT 
          COALESCE(SUM(total), 0) as total_spent,
          COUNT(*) as total_orders
        FROM orders 
        WHERE customer_id = ? AND status IN ('completed', 'delivered')
      `, [userId]);

      if (!statsResult.success || statsResult.data.length === 0) return;

      const { total_spent, total_orders } = statsResult.data[0];

      // Determine new tier
      let newTierLevel = 1;
      let newTierName = 'Bronze';

      if (total_spent >= 10000 || total_orders >= 50) {
        newTierLevel = 4;
        newTierName = 'Platinum';
      } else if (total_spent >= 5000 || total_orders >= 25) {
        newTierLevel = 3;
        newTierName = 'Gold';
      } else if (total_spent >= 2000 || total_orders >= 10) {
        newTierLevel = 2;
        newTierName = 'Silver';
      }

      // Check if user already has this tier
      const existingTier = await executeQuery(`
        SELECT tier_level FROM user_reward_tiers 
        WHERE user_id = ? AND tier_level = ?
      `, [userId, newTierLevel]);

      if (existingTier.success && existingTier.data.length > 0) return; // Already has this tier

      // Get tier benefits
      const tierBenefits = {
        discount_percentage: newTierLevel * 5,
        free_delivery: newTierLevel >= 2,
        priority_support: newTierLevel >= 3,
        exclusive_offers: newTierLevel >= 4,
        bonus_percentage: newTierLevel * 2
      };

      // Create new tier record
      const tierId = randomUUID();
      await executeQuery(`
        INSERT INTO user_reward_tiers (id, user_id, tier_name, tier_level, total_spent, total_orders, tier_benefits)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [tierId, userId, newTierName, newTierLevel, total_spent, total_orders, JSON.stringify(tierBenefits)]);

      // Create tier upgrade notification
      await this.createRewardNotification(userId, 'tier_upgraded', 
        'Tier Upgraded!', 
        `Congratulations! You've been upgraded to ${newTierName} tier!`, 
        0);

    } catch (error) {
      console.error('Error updating user tier:', error);
    }
  }

  // Create reward notification
  static async createRewardNotification(userId, type, title, message, coinAmount = 0) {
    try {
      const notificationId = randomUUID();
      await executeQuery(`
        INSERT INTO reward_notifications (id, user_id, notification_type, title, message, coin_amount)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [notificationId, userId, type, title, message, coinAmount]);
    } catch (error) {
      console.error('Error creating reward notification:', error);
    }
  }

  // Get user's reward summary
  static async getUserRewardSummary(userId) {
    try {
      // Get user's current tier
      const tierResult = await executeQuery(`
        SELECT tier_name, tier_level, tier_benefits 
        FROM user_reward_tiers 
        WHERE user_id = ? 
        ORDER BY tier_level DESC 
        LIMIT 1
      `, [userId]);

      // Get user's coin balance
      const balanceResult = await executeQuery(`
        SELECT reward_coins FROM users WHERE id = ?
      `, [userId]);

      // Get recent transactions
      const transactionsResult = await executeQuery(`
        SELECT transaction_type, amount, source, description, created_at
        FROM coin_transactions 
        WHERE user_id = ? 
        ORDER BY created_at DESC 
        LIMIT 10
      `, [userId]);

      // Get active milestones
      const milestonesResult = await executeQuery(`
        SELECT m.milestone_name, m.milestone_value, um.current_progress, um.is_achieved
        FROM reward_milestones m
        LEFT JOIN user_milestones um ON m.id = um.milestone_id AND um.user_id = ?
        WHERE m.is_active = true
        ORDER BY m.milestone_value ASC
      `, [userId]);

      // Get check-in streak
      const streakResult = await executeQuery(`
        SELECT MAX(streak_count) as current_streak 
        FROM user_checkins 
        WHERE user_id = ?
      `, [userId]);

      return {
        tier: tierResult.success && tierResult.data.length > 0 ? tierResult.data[0] : null,
        balance: balanceResult.success && balanceResult.data.length > 0 ? balanceResult.data[0].reward_coins : 0,
        transactions: transactionsResult.success ? transactionsResult.data : [],
        milestones: milestonesResult.success ? milestonesResult.data : [],
        currentStreak: streakResult.success && streakResult.data.length > 0 ? streakResult.data[0].current_streak : 0
      };
    } catch (error) {
      console.error('Error getting user reward summary:', error);
      return null;
    }
  }
}

export default RewardService;




