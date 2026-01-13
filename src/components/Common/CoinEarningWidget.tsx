import React, { useState, useEffect } from 'react';
import { 
  Coins, 
  TrendingUp, 
  Gift, 
  Star, 
  Zap, 
  Trophy,
  CheckCircle,
  XCircle,
  Clock,
  Sparkles
} from 'lucide-react';

interface CoinEarningWidgetProps {
  userCoins: number;
  onUpdateCoins: (coins: number) => void;
  showAnimations?: boolean;
  size?: 'small' | 'medium' | 'large';
}

interface EarningOpportunity {
  id: string;
  title: string;
  description: string;
  coins: number;
  type: 'order' | 'review' | 'checkin' | 'referral' | 'milestone';
  completed: boolean;
  action?: () => void;
}

export const CoinEarningWidget: React.FC<CoinEarningWidgetProps> = ({ 
  userCoins, 
  onUpdateCoins, 
  showAnimations = true,
  size = 'medium'
}) => {
  const [earningOpportunities, setEarningOpportunities] = useState<EarningOpportunity[]>([]);
  const [showCelebration, setShowCelebration] = useState(false);
  const [lastCoinCount, setLastCoinCount] = useState(userCoins);

  const sizeClasses = {
    small: 'p-3',
    medium: 'p-4',
    large: 'p-6'
  };

  const iconSizes = {
    small: 'w-4 h-4',
    medium: 'w-5 h-5',
    large: 'w-6 h-6'
  };

  useEffect(() => {
    fetchEarningOpportunities();
  }, []);

  useEffect(() => {
    if (userCoins > lastCoinCount && showAnimations) {
      setShowCelebration(true);
      setTimeout(() => setShowCelebration(false), 3000);
    }
    setLastCoinCount(userCoins);
  }, [userCoins, lastCoinCount, showAnimations]);

  const fetchEarningOpportunities = async () => {
    try {
      const token = localStorage.getItem('token');
      
      // Fetch user's reward summary to get current status
      const response = await fetch('http://localhost:5000/api/enhanced-rewards/summary', {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        const data = await response.json();
        const summary = data.data;
        
        // Create earning opportunities based on current status
        const opportunities: EarningOpportunity[] = [
          {
            id: 'daily-checkin',
            title: 'Daily Check-in',
            description: 'Check in daily to earn coins and build your streak',
            coins: 5,
            type: 'checkin',
            completed: false, // This would be determined by checkin status
            action: () => handleDailyCheckin()
          },
          {
            id: 'place-order',
            title: 'Place an Order',
            description: 'Earn 1 coin for every LKR 20 spent',
            coins: 0, // Dynamic based on order amount
            type: 'order',
            completed: false
          },
          {
            id: 'submit-review',
            title: 'Submit a Review',
            description: 'Earn 10+ coins for detailed feedback with photos',
            coins: 10,
            type: 'review',
            completed: false
          },
          {
            id: 'refer-friend',
            title: 'Refer a Friend',
            description: 'Earn 100 coins when your friend joins',
            coins: 100,
            type: 'referral',
            completed: false,
            action: () => handleReferral()
          }
        ];

        setEarningOpportunities(opportunities);
      }
    } catch (error) {
      console.error('Failed to fetch earning opportunities:', error);
    } finally {
    }
  };

  const handleDailyCheckin = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/enhanced-rewards/checkin', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        const data = await response.json();
        onUpdateCoins(userCoins + data.data.coinsEarned);
        alert(`Check-in successful! You earned ${data.data.coinsEarned} coins!`);
        fetchEarningOpportunities();
      } else {
        const errorData = await response.json();
        alert(errorData.message || 'Check-in failed');
      }
    } catch (error) {
      alert('Check-in failed. Please try again.');
    }
  };

  const handleReferral = () => {
    // This would open a referral modal or navigate to referral page
    alert('Referral feature coming soon!');
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'order': return <Gift className={iconSizes[size]} />;
      case 'review': return <Star className={iconSizes[size]} />;
      case 'checkin': return <Clock className={iconSizes[size]} />;
      case 'referral': return <Trophy className={iconSizes[size]} />;
      case 'milestone': return <Trophy className={iconSizes[size]} />;
      default: return <Coins className={iconSizes[size]} />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'order': return 'text-blue-600 bg-blue-100';
      case 'review': return 'text-yellow-600 bg-yellow-100';
      case 'checkin': return 'text-green-600 bg-green-100';
      case 'referral': return 'text-purple-600 bg-purple-100';
      case 'milestone': return 'text-orange-600 bg-orange-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };


  return (
    <div className={`bg-white rounded-lg shadow-sm border border-gray-200 ${sizeClasses[size]} relative`}>
      {/* Celebration Animation */}
      {showCelebration && (
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
            <div className="animate-bounce">
              <Sparkles className="w-8 h-8 text-yellow-500" />
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2">
          <Coins className={`${iconSizes[size]} text-yellow-500`} />
          <span className={`font-bold ${size === 'large' ? 'text-xl' : size === 'medium' ? 'text-lg' : 'text-base'}`}>
            {userCoins} Coins
          </span>
        </div>
        <TrendingUp className={`${iconSizes[size]} text-green-500`} />
      </div>

      {/* Earning Opportunities */}
      <div className="space-y-3">
        <h4 className={`font-semibold text-gray-700 ${size === 'large' ? 'text-lg' : 'text-sm'}`}>
          Earning Opportunities
        </h4>
        
        {earningOpportunities.map((opportunity) => (
          <div 
            key={opportunity.id} 
            className={`flex items-center justify-between p-3 rounded-lg border ${
              opportunity.completed 
                ? 'bg-green-50 border-green-200' 
                : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
            }`}
          >
            <div className="flex items-center space-x-3">
              <div className={`p-2 rounded-full ${getTypeColor(opportunity.type)}`}>
                {getTypeIcon(opportunity.type)}
              </div>
              <div>
                <p className={`font-medium text-gray-900 ${size === 'large' ? 'text-base' : 'text-sm'}`}>
                  {opportunity.title}
                </p>
                <p className={`text-gray-600 ${size === 'large' ? 'text-sm' : 'text-xs'}`}>
                  {opportunity.description}
                </p>
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              {opportunity.completed ? (
                <CheckCircle className="w-5 h-5 text-green-500" />
              ) : (
                <>
                  <span className={`font-bold text-yellow-600 ${size === 'large' ? 'text-lg' : 'text-sm'}`}>
                    +{opportunity.coins}
                  </span>
                  {opportunity.action && (
                    <button
                      onClick={opportunity.action}
                      className="px-3 py-1 bg-blue-500 text-white text-xs rounded-full hover:bg-blue-600 transition-colors"
                    >
                      Go
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="mt-4 pt-4 border-t border-gray-200">
        <div className="flex space-x-2">
          <button
            onClick={handleDailyCheckin}
            className="flex-1 bg-gradient-to-r from-blue-500 to-purple-600 text-white py-2 px-3 rounded-lg text-sm font-medium hover:from-blue-600 hover:to-purple-700 transition-all duration-200 flex items-center justify-center space-x-1"
          >
            <Zap className="w-4 h-4" />
            <span>Check In</span>
          </button>
          <button
            onClick={() => window.location.href = '/rewards'}
            className="flex-1 bg-gradient-to-r from-yellow-500 to-orange-500 text-white py-2 px-3 rounded-lg text-sm font-medium hover:from-yellow-600 hover:to-orange-600 transition-all duration-200 flex items-center justify-center space-x-1"
          >
            <Gift className="w-4 h-4" />
            <span>Rewards</span>
          </button>
        </div>
      </div>
    </div>
  );
};




