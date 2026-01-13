# 🎉 Enhanced Reward and Coins System

## Overview

The Enhanced Reward and Coins System is a comprehensive gamification platform that encourages customer engagement through a multi-tiered reward system, milestone tracking, daily check-ins, and various earning opportunities.

## ✨ Key Features

### 🏆 Tier System
- **Bronze** (Level 1): Basic rewards, 0% discount
- **Silver** (Level 2): 5% discount, free delivery
- **Gold** (Level 3): 10% discount, free delivery, priority support
- **Platinum** (Level 4): 15% discount, free delivery, priority support, exclusive offers

### 💰 Coin Earning System
- **Order Completion**: 1 coin per LKR 20 spent (5x better than before)
- **Feedback Submission**: 10+ coins (base + bonuses for detailed feedback and photos)
- **Daily Check-in**: 5+ coins (with streak bonuses)
- **Referrals**: 100 coins for referrer, 50 coins for referred user
- **Milestones**: Bonus coins for achieving spending/order/review milestones
- **Weekend Bonus**: 20% extra coins on weekends
- **Tier Bonuses**: Higher tiers earn bonus coins

### 🎯 Milestone System
- **Spending Milestones**: LKR 1,000, 5,000, 10,000
- **Order Milestones**: 5, 25, 50 orders
- **Review Milestones**: 1, 10 reviews
- **Streak Milestones**: 7, 30 day check-in streaks
- **Referral Milestones**: Coming soon

### 📅 Daily Check-in System
- Earn coins daily
- Build streaks for bonus rewards
- 7-day streak: +10 coins
- 30-day streak: +50 coins

### 🔔 Smart Notifications
- Real-time coin earning notifications
- Milestone achievement alerts
- Tier upgrade celebrations
- Reward expiration reminders

## 🚀 Quick Start

### 1. Database Setup
```bash
# Run the enhanced reward system setup
node backend/setup_enhanced_rewards.js
```

### 2. Test the System
```bash
# Run comprehensive tests
node backend/test_enhanced_rewards.js
```

### 3. Start the Server
```bash
# Start the backend server
npm run dev
```

## 📊 Database Schema

### Core Tables
- `user_reward_tiers`: User tier information and benefits
- `reward_milestones`: Available milestones and rewards
- `user_milestones`: User progress on milestones
- `user_checkins`: Daily check-in tracking
- `user_referrals`: Referral system
- `coin_earning_rules`: Configurable earning rules
- `coin_expirations`: Coin expiration tracking
- `reward_notifications`: Smart notifications

## 🎮 Frontend Components

### EnhancedRewardDashboard
- Comprehensive reward overview
- Tier information and benefits
- Milestone progress tracking
- Daily check-in interface
- Transaction history

### CoinEarningWidget
- Real-time coin balance
- Earning opportunities
- Quick actions (check-in, view rewards)
- Celebration animations

### MilestoneProgress
- Visual milestone tracking
- Progress bars and achievements
- One-click reward claiming
- Milestone statistics

## 🔧 API Endpoints

### Enhanced Rewards API (`/api/enhanced-rewards`)

#### Daily Check-in
- `POST /checkin` - Process daily check-in
- `GET /checkin/status` - Get check-in status

#### Reward Summary
- `GET /summary` - Get comprehensive reward summary

#### Milestones
- `GET /milestones` - Get user milestones
- `POST /milestones/:id/claim` - Claim milestone reward

#### Referrals
- `POST /referral/generate` - Generate referral code
- `POST /referral/process` - Process referral

#### Notifications
- `GET /notifications` - Get reward notifications
- `PUT /notifications/:id/read` - Mark notification as read
- `PUT /notifications/read-all` - Mark all as read

#### Tier System
- `GET /tier` - Get user tier information

## 🎯 Usage Examples

### Daily Check-in
```javascript
// Frontend
const response = await fetch('/api/enhanced-rewards/checkin', {
  method: 'POST',
  headers: { 'Authorization': `Bearer ${token}` }
});
const data = await response.json();
// Returns: { coinsEarned: 5, streakCount: 7 }
```

### Get Reward Summary
```javascript
// Frontend
const response = await fetch('/api/enhanced-rewards/summary', {
  headers: { 'Authorization': `Bearer ${token}` }
});
const data = await response.json();
// Returns: { tier, balance, transactions, milestones, currentStreak }
```

### Claim Milestone
```javascript
// Frontend
const response = await fetch(`/api/enhanced-rewards/milestones/${milestoneId}/claim`, {
  method: 'POST',
  headers: { 'Authorization': `Bearer ${token}` }
});
const data = await response.json();
// Returns: { coinsEarned: 100, milestoneName: "First LKR 1000 Spent" }
```

## 🔄 Integration Points

### Order System Integration
- Automatic coin calculation on order creation
- Coin awarding on order completion
- Tier-based bonus multipliers
- Weekend and delivery bonuses

### Feedback System Integration
- Enhanced coin rewards for detailed feedback
- Photo upload bonuses
- High rating bonuses
- Review milestone tracking

### Notification System
- Real-time reward notifications
- Milestone achievement alerts
- Tier upgrade celebrations
- Streak reminders

## 📈 Analytics and Reporting

### Manager Dashboard
- Total coins distributed
- User engagement metrics
- Milestone completion rates
- Tier distribution
- Referral statistics

### Customer Insights
- Personal spending patterns
- Milestone progress
- Tier benefits utilization
- Coin earning history

## 🛠️ Configuration

### Coin Earning Rules
```javascript
// Backend configuration
const coinRules = {
  baseOrderRate: 20, // LKR per coin
  feedbackBase: 10,  // Base coins for feedback
  checkinBase: 5,    // Base coins for check-in
  referralReward: 100, // Referrer reward
  weekendMultiplier: 1.2, // 20% weekend bonus
  tierBonuses: [0, 0.05, 0.10, 0.15] // Tier bonus percentages
};
```

### Milestone Configuration
```javascript
// Milestone definitions
const milestones = [
  { type: 'spending', value: 1000, coins: 50 },
  { type: 'spending', value: 5000, coins: 250, bonus: 5 },
  { type: 'orders', value: 5, coins: 25 },
  { type: 'streak', value: 7, coins: 100 }
];
```

## 🎨 UI/UX Features

### Visual Elements
- Gradient backgrounds for different tiers
- Animated coin earning celebrations
- Progress bars for milestones
- Streak counters with flame icons
- Crown and trophy icons for achievements

### Responsive Design
- Mobile-first approach
- Touch-friendly interactions
- Optimized for all screen sizes
- Smooth animations and transitions

## 🔒 Security Features

### Data Protection
- Encrypted sensitive data
- Secure API endpoints
- User authentication required
- Rate limiting on check-ins

### Fraud Prevention
- Daily check-in limits
- Referral validation
- Milestone verification
- Transaction logging

## 🚀 Future Enhancements

### Planned Features
- [ ] Social sharing of achievements
- [ ] Seasonal events and special rewards
- [ ] Loyalty program integration
- [ ] Advanced analytics dashboard
- [ ] Mobile app push notifications
- [ ] Gamification leaderboards
- [ ] Custom reward categories
- [ ] Partner merchant rewards

### Technical Improvements
- [ ] Real-time WebSocket updates
- [ ] Advanced caching strategies
- [ ] Machine learning recommendations
- [ ] A/B testing framework
- [ ] Performance optimizations

## 📞 Support

For technical support or feature requests, please contact the development team or create an issue in the project repository.

---

**Happy Rewarding! 🎉**

*Built with ❤️ for the Royal Restaurant System*




