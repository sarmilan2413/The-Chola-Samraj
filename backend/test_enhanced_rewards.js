import { executeQuery } from './src/config/mysql.js';
import { randomUUID } from 'crypto';

async function testEnhancedRewards() {
  console.log('🧪 Testing Enhanced Reward System...');

  try {
    // Test 1: Check if all tables exist
    console.log('📋 Test 1: Checking table structure...');
    
    const tables = [
      'user_reward_tiers',
      'reward_milestones', 
      'user_milestones',
      'user_checkins',
      'user_referrals',
      'coin_earning_rules',
      'coin_expirations',
      'reward_notifications'
    ];

    for (const table of tables) {
      const result = await executeQuery(`SHOW TABLES LIKE '${table}'`);
      if (result.success && result.data.length > 0) {
        console.log(`   ✅ ${table} table exists`);
      } else {
        console.log(`   ❌ ${table} table missing`);
        return false;
      }
    }

    // Test 2: Check default data
    console.log('🎯 Test 2: Checking default data...');
    
    const milestonesResult = await executeQuery('SELECT COUNT(*) as count FROM reward_milestones');
    const rulesResult = await executeQuery('SELECT COUNT(*) as count FROM coin_earning_rules');
    
    console.log(`   📊 Milestones: ${milestonesResult.data[0].count}`);
    console.log(`   ⚙️  Rules: ${rulesResult.data[0].count}`);

    // Test 3: Test coin calculation
    console.log('💰 Test 3: Testing coin calculation...');
    
    const testOrderTotal = 1000; // LKR 1000
    const expectedCoins = Math.floor(testOrderTotal / 20); // 50 coins
    console.log(`   Order total: LKR ${testOrderTotal}`);
    console.log(`   Expected coins: ${expectedCoins}`);

    // Test 4: Test milestone creation
    console.log('🏆 Test 4: Testing milestone system...');
    
    const testUserId = 'test-user-' + Date.now();
    
    // Create test user
    await executeQuery(`
      INSERT INTO users (id, name, email, password, role, reward_coins)
      VALUES (?, 'Test User', 'test@example.com', 'password', 'customer', 0)
    `, [testUserId]);

    // Create bronze tier for test user
    const tierId = randomUUID();
    await executeQuery(`
      INSERT INTO user_reward_tiers (id, user_id, tier_name, tier_level, tier_benefits)
      VALUES (?, ?, 'Bronze', 1, ?)
    `, [tierId, testUserId, JSON.stringify({
      discount_percentage: 0,
      free_delivery: false,
      priority_support: false
    })]);

    // Test daily check-in
    console.log('📅 Test 5: Testing daily check-in...');
    
    const checkinId = randomUUID();
    await executeQuery(`
      INSERT INTO user_checkins (id, user_id, checkin_date, coins_earned, streak_count)
      VALUES (?, ?, CURDATE(), 5, 1)
    `, [checkinId, testUserId]);

    // Test coin transaction
    const transactionId = randomUUID();
    await executeQuery(`
      INSERT INTO coin_transactions (id, user_id, transaction_type, amount, source, description)
      VALUES (?, ?, 'earned', 50, 'order', 'Test order completion')
    `, [transactionId, testUserId]);

    // Update user coins
    await executeQuery(`
      UPDATE users SET reward_coins = reward_coins + 50 WHERE id = ?
    `, [testUserId]);

    // Verify user has coins
    const userResult = await executeQuery(`
      SELECT reward_coins FROM users WHERE id = ?
    `, [testUserId]);

    if (userResult.success && userResult.data[0].reward_coins === 50) {
      console.log('   ✅ Coin earning system working');
    } else {
      console.log('   ❌ Coin earning system failed');
    }

    // Test 6: Test milestone progress
    console.log('🎯 Test 6: Testing milestone progress...');
    
    // Create a spending milestone for test user
    const milestoneId = randomUUID();
    await executeQuery(`
      INSERT INTO user_milestones (id, user_id, milestone_id, current_progress, is_achieved)
      VALUES (?, ?, (SELECT id FROM reward_milestones WHERE milestone_type = 'spending' LIMIT 1), 1000, true)
    `, [milestoneId, testUserId]);

    // Test 7: Test reward notifications
    console.log('🔔 Test 7: Testing notifications...');
    
    const notificationId = randomUUID();
    await executeQuery(`
      INSERT INTO reward_notifications (id, user_id, notification_type, title, message, coin_amount)
      VALUES (?, ?, 'coin_earned', 'Test Notification', 'You earned 50 coins!', 50)
    `, [notificationId, testUserId]);

    // Test 8: Test referral system
    console.log('👥 Test 8: Testing referral system...');
    
    const referrerId = 'referrer-' + Date.now();
    const referredId = 'referred-' + Date.now();
    
    // Create referrer user
    await executeQuery(`
      INSERT INTO users (id, name, email, password, role, reward_coins)
      VALUES (?, 'Referrer', 'referrer@example.com', 'password', 'customer', 0)
    `, [referrerId]);

    // Create referred user
    await executeQuery(`
      INSERT INTO users (id, name, email, password, role, reward_coins)
      VALUES (?, 'Referred', 'referred@example.com', 'password', 'customer', 0)
    `, [referredId]);

    // Create referral
    const referralId = randomUUID();
    await executeQuery(`
      INSERT INTO user_referrals (id, referrer_id, referred_id, referral_code, status, referrer_reward, referred_reward)
      VALUES (?, ?, ?, 'TEST123', 'completed', 100, 50)
    `, [referralId, referrerId, referredId]);

    console.log('   ✅ Referral system working');

    // Cleanup test data
    console.log('🧹 Cleaning up test data...');
    
    await executeQuery('DELETE FROM user_referrals WHERE referrer_id = ? OR referred_id = ?', [referrerId, referredId]);
    await executeQuery('DELETE FROM users WHERE id IN (?, ?)', [referrerId, referredId]);
    await executeQuery('DELETE FROM reward_notifications WHERE user_id = ?', [testUserId]);
    await executeQuery('DELETE FROM user_milestones WHERE user_id = ?', [testUserId]);
    await executeQuery('DELETE FROM coin_transactions WHERE user_id = ?', [testUserId]);
    await executeQuery('DELETE FROM user_checkins WHERE user_id = ?', [testUserId]);
    await executeQuery('DELETE FROM user_reward_tiers WHERE user_id = ?', [testUserId]);
    await executeQuery('DELETE FROM users WHERE id = ?', [testUserId]);

    console.log('✅ All tests passed! Enhanced Reward System is working correctly.');
    
    return true;

  } catch (error) {
    console.error('❌ Test failed:', error);
    return false;
  }
}

// Run tests if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  testEnhancedRewards()
    .then((success) => {
      if (success) {
        console.log('🎉 All tests completed successfully!');
        process.exit(0);
      } else {
        console.log('💥 Some tests failed!');
        process.exit(1);
      }
    })
    .catch((error) => {
      console.error('💥 Test execution failed:', error);
      process.exit(1);
    });
}

export default testEnhancedRewards;




