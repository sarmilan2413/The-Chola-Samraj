import express from 'express';
import { body, query, param } from 'express-validator';
import { executeQuery } from '../config/mysql.js';
import { authenticateToken, authorize, optionalAuth } from '../middleware/auth.js';
import { validateRequest, sanitizeInput } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';
import RewardService from '../services/rewardService.js';

const router = express.Router();

// ==================== DAILY CHECK-IN SYSTEM ====================

// Process daily check-in
router.post('/checkin', [
  authenticateToken,
  authorize('customer'),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;
  
  const result = await RewardService.processDailyCheckin(userId);
  
  if (!result.success) {
    throw new CustomError(result.message, 400);
  }

  res.json({
    success: true,
    message: 'Check-in successful!',
    data: {
      coinsEarned: result.coinsEarned,
      streakCount: result.streakCount
    }
  });
}));

// Get check-in status
router.get('/checkin/status', [
  authenticateToken,
  authorize('customer'),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const today = new Date().toISOString().split('T')[0];
  
  // Check if already checked in today
  const checkinResult = await executeQuery(`
    SELECT id, coins_earned, streak_count 
    FROM user_checkins 
    WHERE user_id = ? AND checkin_date = ?
  `, [userId, today]);

  const hasCheckedIn = checkinResult.success && checkinResult.data.length > 0;
  
  // Get current streak
  const streakResult = await executeQuery(`
    SELECT MAX(streak_count) as current_streak 
    FROM user_checkins 
    WHERE user_id = ?
  `, [userId]);

  res.json({
    success: true,
    data: {
      hasCheckedIn,
      currentStreak: streakResult.success && streakResult.data.length > 0 ? streakResult.data[0].current_streak : 0,
      todayCheckin: hasCheckedIn ? checkinResult.data[0] : null
    }
  });
}));

// ==================== REWARD SUMMARY ====================

// Get user's comprehensive reward summary
router.get('/summary', [
  authenticateToken,
  authorize('customer', 'manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;
  
  const summary = await RewardService.getUserRewardSummary(userId);
  
  if (!summary) {
    throw new CustomError('Failed to get reward summary', 500);
  }

  res.json({
    success: true,
    data: summary
  });
}));

// ==================== MILESTONES ====================

// Get user's milestones
router.get('/milestones', [
  authenticateToken,
  authorize('customer', 'manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;
  
  const milestonesResult = await executeQuery(`
    SELECT 
      m.id,
      m.milestone_type,
      m.milestone_name,
      m.milestone_value,
      m.reward_coins,
      m.reward_bonus_percentage,
      um.current_progress,
      um.is_achieved,
      um.achieved_at,
      um.reward_claimed
    FROM reward_milestones m
    LEFT JOIN user_milestones um ON m.id = um.milestone_id AND um.user_id = ?
    WHERE m.is_active = true
    ORDER BY m.milestone_type, m.milestone_value ASC
  `, [userId]);

  if (!milestonesResult.success) {
    throw new CustomError('Failed to fetch milestones', 500);
  }

  res.json({
    success: true,
    data: {
      milestones: milestonesResult.data
    }
  });
}));

// Claim milestone reward
router.post('/milestones/:milestoneId/claim', [
  authenticateToken,
  authorize('customer'),
  param('milestoneId').isUUID().withMessage('Valid milestone ID required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { milestoneId } = req.params;

  // Check if milestone exists and is achieved
  const milestoneResult = await executeQuery(`
    SELECT 
      m.id,
      m.milestone_name,
      m.reward_coins,
      um.is_achieved,
      um.reward_claimed
    FROM reward_milestones m
    LEFT JOIN user_milestones um ON m.id = um.milestone_id AND um.user_id = ?
    WHERE m.id = ?
  `, [userId, milestoneId]);

  if (!milestoneResult.success || milestoneResult.data.length === 0) {
    throw new CustomError('Milestone not found', 404);
  }

  const milestone = milestoneResult.data[0];

  if (!milestone.is_achieved) {
    throw new CustomError('Milestone not yet achieved', 400);
  }

  if (milestone.reward_claimed) {
    throw new CustomError('Milestone reward already claimed', 400);
  }

  // Start transaction
  await executeQuery('START TRANSACTION');

  try {
    // Update user's coin balance
    await executeQuery(`
      UPDATE users SET reward_coins = reward_coins + ? WHERE id = ?
    `, [milestone.reward_coins, userId]);

    // Record coin transaction
    const transactionId = require('crypto').randomUUID();
    await executeQuery(`
      INSERT INTO coin_transactions (id, user_id, transaction_type, amount, source, description)
      VALUES (?, ?, 'earned', ?, 'milestone', ?)
    `, [transactionId, userId, milestone.reward_coins, `Milestone reward: ${milestone.milestone_name}`]);

    // Mark reward as claimed
    await executeQuery(`
      UPDATE user_milestones 
      SET reward_claimed = true, updated_at = CURRENT_TIMESTAMP 
      WHERE user_id = ? AND milestone_id = ?
    `, [userId, milestoneId]);

    // Create notification
    await RewardService.createRewardNotification(userId, 'milestone_achieved', 
      'Milestone Reward Claimed!', 
      `You claimed ${milestone.reward_coins} coins for: ${milestone.milestone_name}`, 
      milestone.reward_coins);

    await executeQuery('COMMIT');

    res.json({
      success: true,
      message: 'Milestone reward claimed successfully',
      data: {
        coinsEarned: milestone.reward_coins,
        milestoneName: milestone.milestone_name
      }
    });

  } catch (error) {
    await executeQuery('ROLLBACK');
    throw error;
  }
}));

// ==================== REFERRAL SYSTEM ====================

// Generate referral code
router.post('/referral/generate', [
  authenticateToken,
  authorize('customer'),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;
  
  // Generate unique referral code
  const referralCode = `REF${userId.slice(-6).toUpperCase()}${Math.random().toString(36).substr(2, 4).toUpperCase()}`;
  
  res.json({
    success: true,
    data: {
      referralCode
    }
  });
}));

// Process referral
router.post('/referral/process', [
  authenticateToken,
  authorize('customer'),
  body('referralCode').trim().isLength({ min: 1 }).withMessage('Referral code is required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { referralCode } = req.body;

  // Extract referrer ID from referral code
  const referrerId = referralCode.replace('REF', '').slice(0, -4);
  
  if (referrerId === userId) {
    throw new CustomError('Cannot refer yourself', 400);
  }

  // Check if referrer exists
  const referrerResult = await executeQuery(`
    SELECT id, name FROM users WHERE id = ?
  `, [referrerId]);

  if (!referrerResult.success || referrerResult.data.length === 0) {
    throw new CustomError('Invalid referral code', 400);
  }

  // Check if user has already been referred
  const existingReferral = await executeQuery(`
    SELECT id FROM user_referrals 
    WHERE referred_id = ?
  `, [userId]);

  if (existingReferral.success && existingReferral.data.length > 0) {
    throw new CustomError('You have already used a referral code', 400);
  }

  // Start transaction
  await executeQuery('START TRANSACTION');

  try {
    // Create referral record
    const referralId = require('crypto').randomUUID();
    await executeQuery(`
      INSERT INTO user_referrals (id, referrer_id, referred_id, referral_code, status, referrer_reward, referred_reward)
      VALUES (?, ?, ?, ?, 'completed', 100, 50)
    `, [referralId, referrerId, userId, referralCode]);

    // Award coins to both users
    await executeQuery(`
      UPDATE users SET reward_coins = reward_coins + 100 WHERE id = ?
    `, [referrerId]);
    
    await executeQuery(`
      UPDATE users SET reward_coins = reward_coins + 50 WHERE id = ?
    `, [userId]);

    // Record transactions
    const referrerTransactionId = require('crypto').randomUUID();
    const referredTransactionId = require('crypto').randomUUID();
    
    await executeQuery(`
      INSERT INTO coin_transactions (id, user_id, transaction_type, amount, source, description)
      VALUES (?, ?, 'earned', 100, 'referral', ?)
    `, [referrerTransactionId, referrerId, 'Referral bonus - new user joined']);

    await executeQuery(`
      INSERT INTO coin_transactions (id, user_id, transaction_type, amount, source, description)
      VALUES (?, ?, 'earned', 50, 'referral', ?)
    `, [referredTransactionId, userId, 'Welcome bonus - referred by friend']);

    // Create notifications
    await RewardService.createRewardNotification(referrerId, 'coin_earned', 
      'Referral Bonus!', 
      'You earned 100 coins for referring a new user!', 
      100);

    await RewardService.createRewardNotification(userId, 'coin_earned', 
      'Welcome Bonus!', 
      'You earned 50 coins for joining with a referral code!', 
      50);

    await executeQuery('COMMIT');

    res.json({
      success: true,
      message: 'Referral processed successfully',
      data: {
        referrerReward: 100,
        referredReward: 50
      }
    });

  } catch (error) {
    await executeQuery('ROLLBACK');
    throw error;
  }
}));

// ==================== REWARD NOTIFICATIONS ====================

// Get reward notifications
router.get('/notifications', [
  authenticateToken,
  authorize('customer', 'manager'),
  query('unread_only').optional().isBoolean().withMessage('unread_only must be boolean'),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { unread_only } = req.query;

  let whereClause = 'WHERE user_id = ?';
  let params = [userId];

  if (unread_only === 'true') {
    whereClause += ' AND is_read = false';
  }

  const notificationsResult = await executeQuery(`
    SELECT 
      id,
      notification_type,
      title,
      message,
      coin_amount,
      is_read,
      created_at
    FROM reward_notifications 
    ${whereClause}
    ORDER BY created_at DESC
    LIMIT 50
  `, params);

  if (!notificationsResult.success) {
    throw new CustomError('Failed to fetch notifications', 500);
  }

  res.json({
    success: true,
    data: {
      notifications: notificationsResult.data
    }
  });
}));

// Mark notification as read
router.put('/notifications/:notificationId/read', [
  authenticateToken,
  authorize('customer', 'manager'),
  param('notificationId').isUUID().withMessage('Valid notification ID required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { notificationId } = req.params;

  const result = await executeQuery(`
    UPDATE reward_notifications 
    SET is_read = true 
    WHERE id = ? AND user_id = ?
  `, [notificationId, userId]);

  if (!result.success || result.data.affectedRows === 0) {
    throw new CustomError('Notification not found', 404);
  }

  res.json({
    success: true,
    message: 'Notification marked as read'
  });
}));

// Mark all notifications as read
router.put('/notifications/read-all', [
  authenticateToken,
  authorize('customer', 'manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;

  await executeQuery(`
    UPDATE reward_notifications 
    SET is_read = true 
    WHERE user_id = ? AND is_read = false
  `, [userId]);

  res.json({
    success: true,
    message: 'All notifications marked as read'
  });
}));

// ==================== TIER SYSTEM ====================

// Get user's tier information
router.get('/tier', [
  authenticateToken,
  authorize('customer', 'manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const tierResult = await executeQuery(`
    SELECT 
      tier_name,
      tier_level,
      total_spent,
      total_orders,
      tier_benefits,
      achieved_at
    FROM user_reward_tiers 
    WHERE user_id = ? 
    ORDER BY tier_level DESC 
    LIMIT 1
  `, [userId]);

  if (!tierResult.success) {
    throw new CustomError('Failed to fetch tier information', 500);
  }

  const tier = tierResult.data.length > 0 ? tierResult.data[0] : null;

  // Get next tier requirements
  const nextTierResult = await executeQuery(`
    SELECT tier_name, tier_level, tier_benefits
    FROM user_reward_tiers 
    WHERE tier_level > ? 
    ORDER BY tier_level ASC 
    LIMIT 1
  `, [tier ? tier.tier_level : 0]);

  res.json({
    success: true,
    data: {
      currentTier: tier,
      nextTier: nextTierResult.success && nextTierResult.data.length > 0 ? nextTierResult.data[0] : null
    }
  });
}));

export default router;




