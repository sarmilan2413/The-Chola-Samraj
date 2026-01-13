# CHOLA Restaurant Management System - Complete Setup Guide

## Overview
This is a complete restaurant management system with frontend (React + TypeScript) and backend (Node.js + Express + MySQL) integration.

## Prerequisites
- Node.js (v16 or higher)
- XAMPP (for MySQL database)
- Git

## Quick Start

### 1. Database Setup (XAMPP)

1. **Start XAMPP**
   - Open XAMPP Control Panel
   - Start Apache and MySQL services

2. **Create Database**
   ```sql
   CREATE DATABASE chola_restaurant;
   ```

3. **Import Database Schema**
   - Open phpMyAdmin (http://localhost/phpmyadmin)
   - Select `chola_restaurant` database
   - Go to Import tab
   - Upload `backend/database_setup.sql` file
   - Click "Go" to execute

### 2. Backend Setup

1. **Navigate to backend directory**
   ```bash
   cd backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment**
   ```bash
   cp env.example .env
   ```
   
   Edit `.env` file with your settings:
   ```
   PORT=5000
   DB_HOST=localhost
   DB_PORT=3306
   DB_NAME=chola_restaurant
   DB_USER=root
   DB_PASSWORD=
   JWT_SECRET=your-super-secret-jwt-key
   CORS_ORIGIN=http://localhost:5173
   ```

4. **Start backend server**
   ```bash
   npm run dev
   ```
   
   Or use the provided scripts:
   - Windows: `start_server.bat`
   - Linux/Mac: `./start_server.sh`

### 3. Frontend Setup

1. **Navigate to project root**
   ```bash
   cd ..
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start frontend development server**
   ```bash
   npm run dev
   ```

4. **Access the application**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:5000

## Default Login Credentials

### Admin Account
- Email: `admin@cholasamraj.lk`
- Password: `admin123`

### Test Customer Account
You can register a new account or use the registration form.

## Features

### Customer Features
- Browse menu with categories
- Add items to cart
- Place orders (delivery, takeout, dine-in)
- Make table reservations
- Track order status
- Leave reviews
- Earn reward coins
- View order history

### Manager Features
- Dashboard with analytics
- Menu management
- Order management
- Reservation management
- Staff management
- Review management
- Promotion management
- User management
- Analytics and reports

### Staff Features
- Order management
- Reservation management
- Delivery tracking
 ## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update profile
- `PUT /api/auth/change-password` - Change password

### Menu
- `GET /api/menu` - Get all menu items
- `GET /api/menu/:id` - Get single menu item
- `POST /api/menu` - Create menu item (Manager)
- `PUT /api/menu/:id` - Update menu item (Manager)
- `DELETE /api/menu/:id` - Delete menu item (Manager)

### Orders
- `POST /api/orders` - Create new order
- `GET /api/orders/my-orders` - Get user's orders
- `GET /api/orders` - Get all orders (Manager/Staff)
- `GET /api/orders/:id` - Get single order
- `PATCH /api/orders/:id/status` - Update order status (Manager/Staff)
- `PATCH /api/orders/:id/cancel` - Cancel order

### Reservations
- `POST /api/reservations` - Create reservation
- `GET /api/reservations/my-reservations` - Get user's reservations
- `GET /api/reservations` - Get all reservations (Manager/Staff)
- `GET /api/reservations/:id` - Get single reservation
- `PATCH /api/reservations/:id/status` - Update reservation status (Manager/Staff)
- `PATCH /api/reservations/:id/cancel` - Cancel reservation
- `GET /api/reservations/tables/available` - Get available tables

### Reviews
- `POST /api/reviews` - Create review
- `GET /api/reviews` - Get all reviews
- `GET /api/reviews/:id` - Get single review
- `PATCH /api/reviews/:id/response` - Add manager response (Manager)
- `GET /api/reviews/my-reviews` - Get user's reviews

### Users
- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update profile
- `GET /api/users` - Get all users (Manager)
- `GET /api/users/:id` - Get single user (Manager)
- `PUT /api/users/:id` - Update user (Manager)
- `PATCH /api/users/:id/deactivate` - Deactivate user (Manager)

### Analytics
- `GET /api/analytics/dashboard` - Get dashboard data (Manager)
- `GET /api/analytics/sales` - Get sales analytics (Manager)
- `GET /api/analytics/customers` - Get customer analytics (Manager)
- `GET /api/analytics/menu` - Get menu analytics (Manager)
- `POST /api/analytics/track` - Track analytics event

### Staff
- `GET /api/staff` - Get all staff (Manager)
- `POST /api/staff` - Create staff member (Manager)
- `GET /api/staff/:id` - Get single staff member (Manager)
- `PUT /api/staff/:id` - Update staff member (Manager)
- `GET /api/staff/delivery/performance` - Get delivery performance (Manager)

### Promotions
- `GET /api/promotions` - Get all promotions
- `GET /api/promotions/:id` - Get single promotion
- `POST /api/promotions` - Create promotion (Manager)
- `PUT /api/promotions/:id` - Update promotion (Manager)
- `DELETE /api/promotions/:id` - Delete promotion (Manager)
- `POST /api/promotions/validate` - Validate promo code

## Database Schema

### Main Tables
- `users` - User accounts and profiles
- `categories` - Menu categories
- `menu_items` - Menu items with details
- `orders` - Customer orders
- `order_items` - Individual items in orders
- `reservations` - Table reservations
- `reviews` - Customer reviews
- `tables` - Restaurant tables
- `notifications` - User notifications
- `promotions` - Promotional offers
- `analytics` - Analytics tracking
- `delivery_tracking` - Delivery staff tracking

## Troubleshooting

### Common Issues

1. **Database Connection Error**
   - Ensure XAMPP MySQL is running
   - Check database credentials in `.env`
   - Verify database `chola_restaurant` exists

2. **CORS Error**
   - Check `CORS_ORIGIN` in backend `.env`
   - Ensure frontend URL matches the setting

3. **Port Already in Use**
   - Change `PORT` in backend `.env`
   - Update frontend API URLs accordingly

4. **Authentication Issues**
   - Check JWT_SECRET in `.env`
   - Verify token is being sent in headers

### Development Tips

1. **Database Changes**
   - Always backup before making schema changes
   - Use migrations for production environments

2. **API Testing**
   - Use Postman or similar tools to test API endpoints
   - Check browser developer tools for network errors

3. **Frontend Development**
   - Use browser dev tools to debug API calls
   - Check console for JavaScript errors

## Production Deployment

### Backend Deployment
1. Set `NODE_ENV=production` in `.env`
2. Use PM2 or similar process manager
3. Set up reverse proxy (nginx)
4. Configure SSL certificates

### Frontend Deployment
1. Build production bundle: `npm run build`
2. Deploy to static hosting (Netlify, Vercel, etc.)
3. Update API URLs for production

### Database
1. Use production MySQL server
2. Set up regular backups
3. Configure proper security settings

## Support

For issues or questions:
1. Check this documentation
2. Review error logs
3. Check database connection
4. Verify environment configuration

## License

This project is licensed under the MIT License.