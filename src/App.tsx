import React, { useState } from 'react';
import { useAuth } from './context/AuthContext';
import { Chatbot } from './components/Common/Chatbot';
import GuestWebsite from './components/Guest/GuestWebsite';
import { GuestReservation } from './components/Guest/GuestReservation';
import { AuthModal } from './components/Auth/AuthModal';
import { Header } from './components/Layout/Header';
import { Navigation } from './components/Layout/Navigation';
import { CustomerDashboard } from './components/Customer/CustomerDashboard';
import { MenuView } from './components/Customer/MenuView';
import { ReservationSystem } from './components/Customer/ReservationSystem';
import { ReviewSystem } from './components/Customer/ReviewSystem';
import OrderTracking from './components/Customer/OrderTracking';
import { ManagerDashboard } from './components/Manager/ManagerDashboard';
import { MenuManagement } from './components/Manager/MenuManagement';
import { StaffManagement } from './components/Manager/StaffManagement';
import { Settings } from './components/Manager/Settings';
import { DeliveryDashboard } from './components/Delivery/DeliveryDashboard';
import { OrderManagement } from './components/Orders/OrderManagement';
import ManagerOrderTracking from './components/Manager/ManagerOrderTracking';
import QRCodeManagement from './components/Manager/QRCodeManagement';
import { ResponsiveDashboard } from './components/Manager/ResponsiveDashboard';
import { UserManagement } from './components/Manager/UserManagement';
import { PromotionsManagement } from './components/Manager/PromotionsManagement';
import EnhancedRewardManagement from './components/Manager/EnhancedRewardManagement';
import { ReservationManagement } from './components/Manager/ReservationManagement';
import FeedbackManagement from './components/Manager/FeedbackManagement';
import CustomerWebsite from './components/Customer/CustomerWebsite';
import RewardHistory from './components/Customer/RewardHistory';
import { MenuDebug } from './components/Debug/MenuDebug';

function App() {
  const { isAuthenticated, user, logout, setUser } = useAuth();
  const [activeView, setActiveView] = useState('dashboard');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [showChatbot, setShowChatbot] = useState(false);

  if (!isAuthenticated || !user) {
    return (
      <>
        <GuestWebsite 
          onShowLogin={() => {
            setAuthMode('login');
            setShowAuthModal(true);
          }}
          onShowRegister={() => {
            setAuthMode('register');
            setShowAuthModal(true);
          }}
        />
        <AuthModal
          isOpen={showAuthModal}
          onClose={() => setShowAuthModal(false)}
          initialMode={authMode}
        />
        <Chatbot isOpen={showChatbot} onToggle={() => setShowChatbot(!showChatbot)} />
      </>
    );
  }

  // Customer gets website experience
  if (user.role === 'customer') {
    return (
      <>
        <CustomerWebsite 
          onLogout={logout}
          userCoins={user.rewardCoins || 0}
          onUpdateCoins={(newCoins) => {
            if (user) {
              const updatedUser = { ...user, rewardCoins: newCoins };
              setUser(updatedUser);
              localStorage.setItem('user', JSON.stringify(updatedUser));
            }
          }}
        />
        <Chatbot isOpen={showChatbot} onToggle={() => setShowChatbot(!showChatbot)} />
      </>
    );
  }
  const getPageTitle = () => {
    switch (activeView) {
      case 'dashboard':
        return user.role === 'customer' ? 'Welcome' : 
               user.role === 'manager' ? 'Manager Dashboard' : 
               'Delivery Dashboard';
      case 'menu':
        return user.role === 'customer' ? 'Our Menu' : 'Menu Management';
      case 'orders':
        return user.role === 'customer' ? 'My Orders' : 'Order Management';
      case 'reservations':
        return user.role === 'customer' ? 'Reservations' : 'Reservation Management';
      case 'reviews':
        return 'Reviews & Feedback';
      case 'users':
        return 'User Management';
      case 'promotions':
        return 'Promotions & Offers';
      case 'rewards':
        return user.role === 'customer' ? 'My Rewards' : 'Reward Management';
      case 'feedback':
        return 'Feedback Management';
      case 'deliveries':
        return 'My Deliveries';
      case 'staff':
        return 'Staff Management';
      case 'analytics':
        return 'Analytics';
      case 'settings':
        return 'Settings';
      case 'schedule':
        return 'Delivery Schedule';
      case 'qr-codes':
        return 'QR Code Management';
      default:
        return 'Dashboard';
    }
  };

  const renderMainContent = () => {
    switch (activeView) {
      case 'dashboard':
        if (user.role === 'manager') return (
          <div>
            <ManagerDashboard />
            <MenuDebug />
          </div>
        );
        if (user.role === 'delivery') return <DeliveryDashboard />;
        break;
      case 'menu':
        if (user.role === 'manager') return <MenuManagement />;
        break;
      case 'orders':
        if (user.role === 'customer') return <OrderTracking />;
        if (user.role === 'manager') return <ManagerOrderTracking />;
        return <OrderManagement />;
      case 'reservations':
        if (user.role === 'customer') return <ReservationSystem />;
        if (user.role === 'manager') return <ReservationManagement />;
        break;
      case 'users':
        return <UserManagement />;
      case 'promotions':
        return <PromotionsManagement />;
      case 'rewards':
        if (user.role === 'customer') return <RewardHistory userCoins={user.rewardCoins || 0} onUpdateCoins={(coins) => {
          if (user) {
            const updatedUser = { ...user, rewardCoins: coins };
            setUser(updatedUser);
            localStorage.setItem('user', JSON.stringify(updatedUser));
          }
        }} />;
        if (user.role === 'manager') return <EnhancedRewardManagement />;
        break;
      case 'feedback':
        return <FeedbackManagement />;
      case 'deliveries':
        return <OrderManagement />;
      case 'qr-codes':
        return <QRCodeManagement />;
      case 'analytics':
        return <ResponsiveDashboard />;
      case 'staff':
        return <StaffManagement />;
      case 'settings':
        return <Settings />;
      default:
        return (
          <div className="bg-white rounded-xl p-8 shadow-sm border border-gray-100 text-center">
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              {getPageTitle()}
            </h2>
            <p className="text-gray-600">This feature is coming soon!</p>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-chola-lightgold via-white to-orange-50 flex">
      {/* Sidebar Navigation */}
      <div className="w-64 flex-shrink-0">
        <Navigation activeView={activeView} setActiveView={setActiveView} />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col">
        <Header 
          title={getPageTitle()} 
          showCart={false} 
        />
        
        <main className="flex-1 p-6">
          {renderMainContent()}
        </main>
        
        {/* Chatbot */}
        <Chatbot isOpen={showChatbot} onToggle={() => setShowChatbot(!showChatbot)} />
      </div>
    </div>
  );
}

export default App;