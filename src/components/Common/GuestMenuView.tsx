import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { SearchFilter } from './SearchFilter';
import { MenuItemFeedback } from './MenuItemFeedback';
import { MenuItem } from '../../types';
import { Plus, Minus, ShoppingCart, Clock, Star, User, LogIn, Phone, Mail, MapPin, CreditCard, CheckCircle, X } from 'lucide-react';

interface FilterOptions {
  category?: string;
  priceRange?: { min: number; max: number };
  sortBy?: string;
}

interface GuestMenuViewProps {
  onShowLogin?: () => void;
  onShowRegister?: () => void;
  userCoins?: number;
  onUpdateCoins?: (newCoins: number) => void;
  onNavigateToOrders?: () => void;
  onOrderSuccess?: (orderId: string) => void;
}

export const GuestMenuView: React.FC<GuestMenuViewProps> = ({ 
  onShowLogin, 
  onShowRegister,
  userCoins = 0,
  onUpdateCoins,
  onNavigateToOrders,
  onOrderSuccess
}) => {
  const { menuItems, addToCart, cart } = useApp();
  const { user } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [quantities, setQuantities] = useState<{ [key: string]: number }>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [showCheckout, setShowCheckout] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [orderType, setOrderType] = useState<'dine-in' | 'takeout' | 'delivery'>('dine-in');
  const [customerInfo, setCustomerInfo] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    email: user?.email || '',
    deliveryAddress: '',
    tableNumber: '',
    specialInstructions: '',
    paymentMethod: 'cash' as 'cash' | 'card' | 'wallet'
  });
  const [filters, setFilters] = useState<FilterOptions>({});

  const categories = ['All', ...Array.from(new Set(menuItems.map(item => item.category)))];
  
  const filteredItems = menuItems.filter(item => {
    // Category filter
    if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
    
    // Search filter
    if (searchQuery && !item.name.toLowerCase().includes(searchQuery.toLowerCase()) && 
        !item.description.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    
    // Additional filters
    if (filters.category && filters.category !== 'All' && item.category !== filters.category) return false;
    if (filters.priceRange && (item.price < filters.priceRange.min || item.price > filters.priceRange.max)) return false;
    
    return true;
  }).sort((a, b) => {
    if (filters.sortBy === 'price-asc') return a.price - b.price;
    if (filters.sortBy === 'price-desc') return b.price - a.price;
    if (filters.sortBy === 'name-asc') return a.name.localeCompare(b.name);
    if (filters.sortBy === 'name-desc') return b.name.localeCompare(b.name);
    return 0;
  });

  const handleQuantityChange = (itemId: string, change: number) => {
    setQuantities(prev => ({
      ...prev,
      [itemId]: Math.max(0, (prev[itemId] || 0) + change)
    }));
  };

  const handleAddToCart = (item: MenuItem) => {
    if (!user) {
      // Show login prompt for guests
      if (onShowLogin) {
        onShowLogin();
      }
      return;
    }
    
    const quantity = quantities[item.id] || 1;
    addToCart(item, quantity);
    setQuantities(prev => ({ ...prev, [item.id]: 0 }));
  };

  const getTotalPrice = () => {
    return cart.items.reduce((total, item) => total + (item.price * item.quantity), 0);
  };

  const getCoinsEarned = () => {
    // Earn 1 coin per 100 LKR spent
    return Math.floor(getTotalPrice() / 100);
  };

  const handleOrderNow = () => {
    if (!user) {
      if (onShowLogin) {
        onShowLogin();
      }
      return;
    }
    setShowCheckout(true);
  };

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    try {
      console.log('🛒 Placing guest order with cart:', cart);
      console.log('📋 Order type:', orderType);
      console.log('👤 Customer info:', customerInfo);

      const orderData = {
        customer_name: customerInfo.name,
        customer_phone: customerInfo.phone,
        customer_email: customerInfo.email,
        items: cart.items.map(item => ({
          menu_item_id: item.id,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          notes: item.notes
        })),
        type: orderType,
        payment_method: customerInfo.paymentMethod,
        delivery_address: orderType === 'delivery' ? customerInfo.deliveryAddress : undefined,
        table_number: orderType === 'dine-in' ? parseInt(customerInfo.tableNumber) : undefined,
        special_instructions: customerInfo.specialInstructions
      };

      console.log('📤 Sending guest order data:', orderData);

      const response = await fetch('http://localhost:5000/api/orders/guest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(orderData)
      });

      console.log('📡 Response status:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Guest order placement failed:', errorText);
        throw new Error(`Failed to place order: ${errorText}`);
      }

      const result = await response.json();
      console.log('✅ Guest order placed successfully:', result);
      
      // Update coins if order was successful
      if (onUpdateCoins && result.success) {
        const coinsEarned = getCoinsEarned();
        onUpdateCoins(userCoins + coinsEarned);
      }

      setSuccess(`Order placed successfully! Order ID: ${result.data.order.id}`);
      setShowCheckout(false);
      
      // Clear cart after successful order
      // Note: Cart clearing should be handled by the parent component

      // Navigate to order tracking after successful order
      if (onOrderSuccess) {
        onOrderSuccess(result.data.order.id);
      }
    } catch (err) {
      console.error('❌ Guest order placement error:', err);
      setError(err instanceof Error ? err.message : 'Failed to place order');
    } finally {
    }
  };

  return (
    <div className="min-h-screen relative p-4 sm:p-6 lg:p-8">
      {/* Subtle Background Image */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-10"
        style={{
          backgroundImage: `url('https://images.pexels.com/photos/1624487/pexels-photo-1624487.jpeg')`,
        }}
      ></div>
      
      <div className="relative z-10 max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-chola-dark-gray mb-4">
            Our Royal Menu
          </h1>
          <p className="text-chola-dark-gray/70 text-sm sm:text-base">
            Discover our authentic Sri Lankan cuisine
          </p>
          
          {/* Guest Notice */}
          {!user && (
            <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg p-4 max-w-2xl mx-auto">
              <div className="flex items-center justify-center space-x-2 text-amber-800">
                <User className="w-5 h-5" />
                <span className="text-sm font-medium">
                  You're browsing as a guest. 
                  <button 
                    onClick={onShowLogin}
                    className="text-amber-600 hover:text-amber-700 underline ml-1"
                    aria-label="Sign in to your account"
                    title="Sign in"
                  >
                    Sign in
                  </button>
                  {' '}or{' '}
                  <button 
                    onClick={onShowRegister}
                    className="text-amber-600 hover:text-amber-700 underline"
                    aria-label="Register for an account"
                    title="Register"
                  >
                    register
                  </button>
                  {' '}to place orders and earn rewards!
                </span>
              </div>
            </div>
          )}

          {/* Order Tracking Button - Only show for authenticated users */}
          {user && (
            <div className="mt-4 flex justify-center">
              <button
                onClick={() => {
                  if (onNavigateToOrders) {
                    onNavigateToOrders();
                  }
                }}
                className="bg-gradient-to-r from-blue-500 to-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:from-blue-600 hover:to-blue-700 transition-all duration-300 shadow-lg hover:shadow-xl flex items-center gap-2"
                aria-label="Track my orders"
                title="Track my orders"
              >
                <Clock className="w-5 h-5" />
                Track My Orders
              </button>
            </div>
          )}

        </div>

        {/* Search and Filter */}
        <SearchFilter
          onSearch={setSearchQuery}
          onFilter={setFilters}
          placeholder="Search menu items..."
          filterOptions={{
            categories: categories.filter(cat => cat !== 'All'),
            priceRanges: [
              { label: 'LKR 0 - LKR 300', min: 0, max: 300 },
              { label: 'LKR 300 - LKR 500', min: 300, max: 500 },
              { label: 'LKR 500+', min: 500, max: 1000 },
            ],
          }}
        />

        {/* Category Filter */}
        <div className="flex flex-wrap gap-2 sm:gap-3">
          {categories.map(category => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-colors duration-200 ${
                selectedCategory === category
                  ? 'bg-chola-red text-white shadow-lg'
                  : 'bg-chola-white text-chola-dark-gray hover:bg-chola-light-gray border border-chola-light-gray'
              }`}
              aria-label={`Filter by ${category} category`}
              title={`Filter by ${category}`}
            >
              {category}
            </button>
          ))}
        </div>

        {/* Shopping Cart Summary */}
        {cart.items.length > 0 && (
          <div className="bg-chola-white rounded-xl p-4 sm:p-6 border border-chola-golden shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <ShoppingCart className="text-chola-orange-start" size={20} />
                <span className="font-medium text-chola-dark-gray text-sm sm:text-base">
                  {cart.items.length} items in cart
                </span>
              </div>
              <div className="text-lg sm:text-xl font-bold text-chola-dark-gray">
                LKR {cart.total.toFixed(2)}
              </div>
            </div>
            
            {user ? (
              <button 
                onClick={handleOrderNow}
                className="w-full mt-4 bg-chola-golden hover:bg-chola-bright-yellow text-white py-3 rounded-lg font-bold transition-colors duration-200 shadow-md hover:shadow-lg"
                aria-label="Proceed to checkout"
                title="Proceed to checkout"
              >
                Proceed to Checkout
              </button>
            ) : (
              <div className="mt-4 flex space-x-2">
                <button 
                  onClick={onShowLogin}
                  className="flex-1 bg-chola-golden hover:bg-chola-bright-yellow text-white py-3 rounded-lg font-bold transition-colors duration-200 shadow-md hover:shadow-lg flex items-center justify-center space-x-2"
                  aria-label="Sign in to place order"
                  title="Sign in to order"
                >
                  <LogIn size={16} />
                  <span>Sign In to Order</span>
                </button>
                <button 
                  onClick={onShowRegister}
                  className="flex-1 bg-chola-red hover:bg-red-700 text-white py-3 rounded-lg font-bold transition-colors duration-200 shadow-md hover:shadow-lg"
                  aria-label="Register to place order"
                  title="Register now"
                >
                  Register Now
                </button>
              </div>
            )}
          </div>
        )}

        {/* Menu Items Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
        {filteredItems.map(item => (
          <div key={item.id} className="bg-chola-white rounded-xl shadow-sm border border-chola-light-gray overflow-hidden hover:shadow-lg transition-shadow duration-200">
              <div className="relative">
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-full h-40 sm:h-48 object-cover"
                />
                {!item.available && (
                  <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
                    <span className="text-white font-medium">Unavailable</span>
                  </div>
                )}
              </div>
              
              <div className="p-3 sm:p-4 space-y-3">
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="text-base sm:text-lg font-semibold text-chola-dark-gray line-clamp-1">
                      {item.name}
                    </h3>
                    <span className="text-base sm:text-lg font-bold text-chola-orange-start">
                      LKR {item.price}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-chola-dark-gray/70 line-clamp-2">
                    {item.description}
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs text-chola-dark-gray/70">
                  <div className="flex items-center space-x-1">
                    <Clock size={12} />
                    <span>{item.preparationTime} mins</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <Star size={12} />
                    <span>4.5 (12)</span>
                  </div>
                </div>

                {/* Menu Item Feedback */}
                <div className="mt-3">
                  <MenuItemFeedback 
                    menuItemId={item.id}
                    menuItemName={item.name}
                    maxItems={2}
                    showTitle={false}
                    className="text-xs"
                  />
                </div>

                {item.available && (
                  <div className="flex items-center justify-between pt-3 border-t border-chola-light-gray">
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleQuantityChange(item.id, -1)}
                        className="w-7 sm:w-8 h-7 sm:h-8 rounded-full bg-chola-light-gray flex items-center justify-center hover:bg-chola-golden hover:text-white transition-colors duration-200"
                        disabled={(quantities[item.id] || 0) <= 0}
                        title="Decrease quantity"
                        aria-label={`Decrease quantity of ${item.name}`}
                      >
                        <Minus size={14} />
                      </button>
                      <span className="w-6 sm:w-8 text-center font-medium text-sm">
                        {quantities[item.id] || 1}
                      </span>
                      <button
                        onClick={() => handleQuantityChange(item.id, 1)}
                        className="w-7 sm:w-8 h-7 sm:h-8 rounded-full bg-chola-light-gray flex items-center justify-center hover:bg-chola-golden hover:text-white transition-colors duration-200"
                        title="Increase quantity"
                        aria-label={`Increase quantity of ${item.name}`}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    
                    <button
                      onClick={() => handleAddToCart(item)}
                      className="bg-chola-golden hover:bg-chola-bright-yellow text-white px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors duration-200 flex items-center space-x-1 shadow-md hover:shadow-lg"
                      title={user ? 'Add to cart' : 'View details'}
                      aria-label={`${user ? 'Add' : 'View'} ${item.name}`}
                    >
                      <ShoppingCart size={14} />
                      <span className="hidden sm:inline">
                        {user ? 'Add to Cart' : 'View Details'}
                      </span>
                      <span className="sm:hidden">
                        {user ? 'Add' : 'View'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        
        {filteredItems.length === 0 && (
          <div className="bg-chola-white rounded-xl p-8 sm:p-12 text-center shadow-lg">
            <p className="text-chola-dark-gray text-base sm:text-lg mb-2">
              No items found matching your criteria
            </p>
            <p className="text-chola-dark-gray/70 text-sm sm:text-base">
              Try adjusting your search or filters
            </p>
          </div>
        )}
      </div>

      {/* Checkout Modal */}
      {showCheckout && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-amber-900">Complete Your Order</h2>
                <button
                  onClick={() => setShowCheckout(false)}
                  className="text-gray-500 hover:text-gray-700"
                  title="Close checkout"
                  aria-label="Close checkout modal"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Coins Display */}
              {userCoins > 0 && (
                <div className="bg-gradient-to-r from-yellow-400 to-yellow-600 text-amber-900 rounded-full px-6 py-3 inline-flex items-center gap-2 shadow-lg mb-6">
                  <Star className="w-5 h-5" />
                  <span className="font-bold">{userCoins} Coins</span>
                  <span className="text-sm">(+{getCoinsEarned()} from this order)</span>
                </div>
              )}

              <form onSubmit={handleOrderSubmit} className="space-y-6">
                {/* Order Type Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Order Type</label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {[
                      { type: 'dine-in', label: 'Dine In', icon: '🍽️', desc: 'Enjoy at our restaurant' },
                      { type: 'takeout', label: 'Takeout', icon: '🥡', desc: 'Pick up your order' },
                      { type: 'delivery', label: 'Delivery', icon: '🚚', desc: 'Delivered to your door' }
                    ].map((option) => (
                      <button
                        key={option.type}
                        type="button"
                        onClick={() => setOrderType(option.type as any)}
                        className={`p-4 rounded-lg border-2 transition-all ${
                          orderType === option.type
                            ? 'border-yellow-500 bg-yellow-50 text-amber-900'
                            : 'border-gray-300 hover:border-yellow-400 text-gray-700'
                        }`}
                        aria-label={`Select ${option.label} order type`}
                        title={`Select ${option.label}`}
                      >
                        <div className="text-2xl mb-2">{option.icon}</div>
                        <div className="font-bold">{option.label}</div>
                        <div className="text-sm">{option.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Customer Information */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="guest-name" className="block text-sm font-medium text-gray-700 mb-2">
                      <User className="w-4 h-4 inline mr-1" />
                      Full Name
                    </label>
                    <input
                      id="guest-name"
                      type="text"
                      value={customerInfo.name}
                      onChange={(e) => setCustomerInfo(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="guest-phone" className="block text-sm font-medium text-gray-700 mb-2">
                      <Phone className="w-4 h-4 inline mr-1" />
                      Phone Number
                    </label>
                    <input
                      id="guest-phone"
                      type="tel"
                      value={customerInfo.phone}
                      onChange={(e) => setCustomerInfo(prev => ({ ...prev, phone: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="guest-email" className="block text-sm font-medium text-gray-700 mb-2">
                    <Mail className="w-4 h-4 inline mr-1" />
                    Email Address
                  </label>
                  <input
                    id="guest-email"
                    type="email"
                    value={customerInfo.email}
                    onChange={(e) => setCustomerInfo(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
                    required
                  />
                </div>

                {/* Order-specific fields */}
                {orderType === 'delivery' && (
                  <div>
                    <label htmlFor="guest-delivery-address" className="block text-sm font-medium text-gray-700 mb-2">
                      <MapPin className="w-4 h-4 inline mr-1" />
                      Delivery Address
                    </label>
                    <textarea
                      id="guest-delivery-address"
                      value={customerInfo.deliveryAddress}
                      onChange={(e) => setCustomerInfo(prev => ({ ...prev, deliveryAddress: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
                      rows={3}
                      placeholder="Enter your delivery address"
                      required
                    />
                  </div>
                )}

                {orderType === 'dine-in' && (
                  <div>
                  <label htmlFor="guest-table-number" className="block text-sm font-medium text-gray-700 mb-2">
                    Table Number
                  </label>
                    <input
                      id="guest-table-number"
                      type="number"
                      value={customerInfo.tableNumber}
                      onChange={(e) => setCustomerInfo(prev => ({ ...prev, tableNumber: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
                      placeholder="Enter table number"
                    />
                  </div>
                )}

                {/* Payment Method */}
                <div>
                  <label htmlFor="guest-payment-method" className="block text-sm font-medium text-gray-700 mb-2">
                    <CreditCard className="w-4 h-4 inline mr-1" />
                    Payment Method
                  </label>
                  <select
                    id="guest-payment-method"
                    value={customerInfo.paymentMethod}
                    onChange={(e) => setCustomerInfo(prev => ({ ...prev, paymentMethod: e.target.value as any }))}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
                  >
                    <option value="cash">Cash</option>
                    <option value="card">Credit/Debit Card</option>
                    <option value="wallet">Digital Wallet</option>
                  </select>
                </div>

                {/* Special Instructions */}
                <div>
                  <label htmlFor="guest-special-instructions" className="block text-sm font-medium text-gray-700 mb-2">
                    Special Instructions
                  </label>
                  <textarea
                    id="guest-special-instructions"
                    value={customerInfo.specialInstructions}
                    onChange={(e) => setCustomerInfo(prev => ({ ...prev, specialInstructions: e.target.value }))}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
                    rows={3}
                    placeholder="Any special requests or instructions..."
                  />
                </div>

                {/* Order Summary */}
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-bold text-amber-900 mb-2">Order Summary</h4>
                  <div className="space-y-1 text-sm">
                    {cart.items.map(item => (
                      <div key={item.id} className="flex justify-between">
                        <span>{item.name} x{item.quantity}</span>
                        <span>LKR {item.price * item.quantity}</span>
                      </div>
                    ))}
                  </div>
                  <div className="border-t pt-2 mt-2">
                    <div className="flex justify-between font-bold">
                      <span>Total:</span>
                      <span>LKR {getTotalPrice()}</span>
                    </div>
                    {userCoins > 0 && (
                      <div className="flex justify-between text-sm text-yellow-600">
                        <span>Coins Earned:</span>
                        <span>+{getCoinsEarned()} coins</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Error and Success Messages */}
                {error && (
                  <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
                    {error}
                  </div>
                )}

                {success && (
                  <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold">🎉 {success}</p>
                        <p className="text-sm mt-1">Your order has been received and is being processed!</p>
                      </div>
                      {user && onNavigateToOrders && (
                        <button
                          onClick={() => {
                            onNavigateToOrders();
                            setSuccess(null); // Clear success message
                          }}
                          className="ml-4 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                          aria-label="Track order"
                          title="Track order"
                        >
                          <Clock className="w-4 h-4" />
                          Track Order
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Submit Button */}
                <button
                  type="submit"
                  className="w-full bg-gradient-to-r from-yellow-500 to-yellow-600 text-white py-3 rounded-lg font-bold hover:from-yellow-600 hover:to-yellow-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <CheckCircle className="w-5 h-5" />
                  Place Order
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};