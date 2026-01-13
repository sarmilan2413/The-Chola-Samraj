import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

// Generate unique ID
export const generateId = () => {
  return uuidv4();
};

// Generate random string
export const generateRandomString = (length = 32) => {
  return crypto.randomBytes(length).toString('hex');
};

// Format currency
export const formatCurrency = (amount, currency = 'LKR') => {
  return new Intl.NumberFormat('en-LK', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2
  }).format(amount);
};

// Format date
export const formatDate = (date, options = {}) => {
  const defaultOptions = {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  };
  
  return new Intl.DateTimeFormat('en-US', { ...defaultOptions, ...options }).format(new Date(date));
};

// Format time
export const formatTime = (time) => {
  const [hours, minutes] = time.split(':');
  const date = new Date();
  date.setHours(parseInt(hours), parseInt(minutes));
  
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
};

// Calculate distance between two coordinates (Haversine formula)
export const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c; // Distance in kilometers
};

// Validate email format
export const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Validate phone number (Sri Lankan format)
export const isValidPhone = (phone) => {
  const phoneRegex = /^(\+94|0)[0-9]{9}$/;
  return phoneRegex.test(phone.replace(/\s/g, ''));
};

// Sanitize string
export const sanitizeString = (str) => {
  if (typeof str !== 'string') return str;
  return str
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim();
};

// Generate order number
export const generateOrderNumber = () => {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substr(2, 5);
  return `CHOLA-${timestamp}-${random}`.toUpperCase();
};

// Generate reservation number
export const generateReservationNumber = () => {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substr(2, 5);
  return `RES-${timestamp}-${random}`.toUpperCase();
};

// Calculate estimated delivery time
export const calculateDeliveryTime = (preparationTime, distance) => {
  const baseTime = preparationTime || 30; // minutes
  const travelTime = Math.ceil(distance * 2); // 2 minutes per km
  return baseTime + travelTime;
};

// Generate QR code data
export const generateQRCodeData = (type, id, additionalData = {}) => {
  const baseData = {
    type,
    id,
    timestamp: Date.now(),
    ...additionalData
  };
  
  return JSON.stringify(baseData);
};

// Parse QR code data
export const parseQRCodeData = (qrData) => {
  try {
    return JSON.parse(qrData);
  } catch (error) {
    console.error('Error parsing QR code data:', error);
    return null;
  }
};

// Calculate reward coins
export const calculateRewardCoins = (orderTotal) => {
  return Math.floor(orderTotal / 20); // 1 coin per LKR 20
};

// Validate Sri Lankan NIC
export const isValidNIC = (nic) => {
  const nicRegex = /^[0-9]{9}[vVxX]?$|^[0-9]{12}$/;
  return nicRegex.test(nic);
};

// Get age from NIC
export const getAgeFromNIC = (nic) => {
  if (!isValidNIC(nic)) return null;
  
  let year, dayOfYear;
  
  if (nic.length === 10) {
    year = 1900 + parseInt(nic.substr(0, 2));
    dayOfYear = parseInt(nic.substr(2, 3));
  } else {
    year = parseInt(nic.substr(0, 4));
    dayOfYear = parseInt(nic.substr(4, 3));
  }
  
  const birthDate = new Date(year, 0, dayOfYear);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  
  if (today.getMonth() < birthDate.getMonth() || 
      (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate())) {
    age--;
  }
  
  return age;
};

// Generate table QR code
export const generateTableQRCode = (tableNumber) => {
  return generateQRCodeData('table', tableNumber, {
    restaurant: 'CHOLA',
    action: 'view_menu'
  });
};

// Generate order tracking QR code
export const generateOrderTrackingQRCode = (orderId) => {
  return generateQRCodeData('order', orderId, {
    restaurant: 'CHOLA',
    action: 'track_order'
  });
};

// Format order status for display
export const formatOrderStatus = (status) => {
  const statusMap = {
    'pending': 'Pending',
    'confirmed': 'Confirmed',
    'preparing': 'Preparing',
    'ready': 'Ready',
    'out-for-delivery': 'Out for Delivery',
    'delivered': 'Delivered',
    'completed': 'Completed',
    'cancelled': 'Cancelled'
  };
  
  return statusMap[status] || status;
};

// Format reservation status for display
export const formatReservationStatus = (status) => {
  const statusMap = {
    'pending': 'Pending',
    'confirmed': 'Confirmed',
    'seated': 'Seated',
    'completed': 'Completed',
    'cancelled': 'Cancelled',
    'no-show': 'No Show'
  };
  
  return statusMap[status] || status;
};

// Get status color for UI
export const getStatusColor = (status, type = 'order') => {
  const colors = {
    order: {
      'pending': 'yellow',
      'confirmed': 'blue',
      'preparing': 'orange',
      'ready': 'green',
      'out-for-delivery': 'purple',
      'delivered': 'green',
      'completed': 'green',
      'cancelled': 'red'
    },
    reservation: {
      'pending': 'yellow',
      'confirmed': 'green',
      'seated': 'blue',
      'completed': 'green',
      'cancelled': 'red',
      'no-show': 'red'
    }
  };
  
  return colors[type]?.[status] || 'gray';
};