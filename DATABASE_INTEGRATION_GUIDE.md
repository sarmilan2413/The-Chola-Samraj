# CHOLA Restaurant - Database Integration Setup Guide

## Overview
This guide will help you connect the CHOLA Restaurant application to your XAMPP MySQL database and fetch menu items from the database instead of using hardcoded data.

## Prerequisites
- XAMPP installed and running
- MySQL service started in XAMPP Control Panel
- Node.js and npm installed
- Backend dependencies installed (`npm install` in backend folder)

## Step 1: Database Setup

### 1.1 Start XAMPP Services
1. Open XAMPP Control Panel
2. Start **Apache** and **MySQL** services
3. Ensure both services show green status

### 1.2 Access phpMyAdmin
1. Open your web browser
2. Go to `http://localhost/phpMyAdmin`
3. You should see the phpMyAdmin interface

### 1.3 Create Database
1. Click on "New" in the left sidebar
2. Enter database name: `chola_restaurant`
3. Click "Create"

### 1.4 Import Database Structure
1. Select the `chola_restaurant` database
2. Click on "Import" tab
3. Click "Choose File" and select the `database_setup.sql` file
4. Click "Go" to execute the script

### 1.5 Verify Tables Created
You should see the following tables:
- `users` - User accounts and authentication
- `menu_categories` - Menu categories
- `menu_items` - Individual menu items
- `orders` - Customer orders
- `order_items` - Items within orders
- `reservations` - Table reservations
- `restaurant_settings` - Restaurant configuration
- `restaurant_tables` - Table management
- `promotions` - Promotional offers
- `notifications` - User notifications

## Step 2: Backend Configuration

### 2.1 Environment Variables
Create a `.env` file in the `backend` directory with the following content:

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# MySQL Database Configuration
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=
MYSQL_DATABASE=chola_restaurant

# JWT Configuration
JWT_SECRET=chola-super-secret-jwt-key-2024
JWT_EXPIRES_IN=7d

# CORS Configuration
FRONTEND_URL=http://localhost:5173

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### 2.2 Install Backend Dependencies
```bash
cd backend
npm install
```

### 2.3 Test Database Connection
```bash
# Test MySQL connection
mysql -h localhost -u root -e "SELECT 'Database connection successful!' as message;" chola_restaurant
```

## Step 3: Start Backend Server

### 3.1 Using Scripts
**Windows:**
```bash
start_backend.bat
```

**Linux/Mac:**
```bash
chmod +x start_backend.sh
./start_backend.sh
```

### 3.2 Manual Start
```bash
cd backend
npm start
```

### 3.3 Verify Server is Running
- Backend API: `http://localhost:5000`
- Health check: `http://localhost:5000/health`
- Menu API: `http://localhost:5000/api/menu`

## Step 4: Frontend Configuration

### 4.1 Install Frontend Dependencies
```bash
npm install
```

### 4.2 Start Frontend Development Server
```bash
npm run dev
```

### 4.3 Verify Frontend is Running
- Frontend: `http://localhost:5173`
- Menu should now load from database

## Step 5: Testing Database Integration

### 5.1 Test Menu API
```bash
# Test menu endpoint
curl http://localhost:5000/api/menu

# Test featured items
curl http://localhost:5000/api/menu/featured

# Test search
curl "http://localhost:5000/api/menu/search?q=biryani"
```

### 5.2 Test Frontend Integration
1. Open `http://localhost:5173`
2. Navigate to "Menu" section
3. Verify menu items are loaded from database
4. Check browser console for any errors

### 5.3 Test Reservations API
```bash
# Test available tables
curl "http://localhost:5000/api/reservations/available-tables?date=2024-01-15&time=19:00&guests=4"

# Test reservation creation (guest)
curl -X POST http://localhost:5000/api/reservations \
  -H "Content-Type: application/json" \
  -d '{
    "reservationDate": "2024-01-15",
    "reservationTime": "19:00",
    "guests": 4,
    "tableNumber": 5,
    "isGuest": true,
    "customerName": "John Doe",
    "customerPhone": "+1234567890",
    "customerEmail": "john@example.com"
  }'
```

## Step 6: Database Management

### 6.1 View Menu Items
```sql
-- View all menu items
SELECT * FROM menu_items;

-- View menu items with categories
SELECT 
  mi.name,
  mi.price,
  mi.description,
  mc.name as category_name
FROM menu_items mi
LEFT JOIN menu_categories mc ON mi.category_id = mc.id;
```

### 6.2 Add New Menu Items
```sql
-- Add a new menu item
INSERT INTO menu_items (
  id, category_id, name, description, price, 
  image_url, ingredients, preparation_time, 
  is_available, is_featured, sort_order
) VALUES (
  UUID(), 'cat-001', 'New Biryani', 'Description', 600.00,
  'image_url', '["rice", "spices"]', 30, 
  true, false, 0
);
```

### 6.3 Update Menu Items
```sql
-- Update menu item price
UPDATE menu_items 
SET price = 650.00 
WHERE name = 'Chola Chicken Biryani';

-- Toggle availability
UPDATE menu_items 
SET is_available = NOT is_available 
WHERE id = 'item-001';
```

## Troubleshooting

### Common Issues

#### 1. Database Connection Failed
**Error:** `ER_ACCESS_DENIED_ERROR` or `ECONNREFUSED`
**Solution:**
- Ensure XAMPP MySQL service is running
- Check if port 3306 is available
- Verify database credentials in `.env`

#### 2. Database Not Found
**Error:** `ER_BAD_DB_ERROR`
**Solution:**
- Create database `chola_restaurant`
- Import `database_setup.sql` script
- Check database name in `.env`

#### 3. Tables Not Found
**Error:** `ER_NO_SUCH_TABLE`
**Solution:**
- Verify all tables were created
- Check if `database_setup.sql` was imported correctly
- Run table creation queries manually

#### 4. API Not Responding
**Error:** Frontend shows loading or errors
**Solution:**
- Check if backend server is running on port 5000
- Verify CORS settings
- Check browser console for errors
- Test API endpoints directly

#### 5. Menu Items Not Loading
**Error:** Frontend shows empty menu
**Solution:**
- Check if menu items exist in database
- Verify API endpoint `/api/menu` returns data
- Check network tab in browser dev tools
- Ensure frontend is calling correct API URL

### Debug Commands

#### Test Database Connection
```bash
# Test MySQL connection
mysql -h localhost -u root -e "SELECT 'Connection OK' as status;"

# Test specific database
mysql -h localhost -u root chola_restaurant -e "SELECT COUNT(*) as menu_count FROM menu_items;"
```

#### Test API Endpoints
```bash
# Test health endpoint
curl http://localhost:5000/health

# Test menu endpoint
curl http://localhost:5000/api/menu

# Test with authentication
curl -H "Authorization: Bearer YOUR_TOKEN" http://localhost:5000/api/menu
```

#### Check Server Logs
```bash
# View backend logs
cd backend
npm start

# Check for errors in console output
```

## Performance Optimization

### Database Indexes
The setup script includes performance indexes:
- `idx_reservations_date_time` - For reservation queries
- `idx_reservations_customer` - For customer reservations
- `idx_orders_customer` - For order queries
- `idx_notifications_user` - For notification queries

### Connection Pooling
The backend uses MySQL connection pooling for better performance:
- Maximum 10 connections
- Automatic reconnection
- Connection timeout handling

## Security Considerations

### Database Security
1. **Change Default Passwords**
   - Update MySQL root password
   - Create dedicated database user
   - Limit user permissions

2. **API Security**
   - Use strong JWT secrets
   - Implement rate limiting
   - Validate all inputs
   - Use HTTPS in production

3. **Environment Variables**
   - Never commit `.env` files
   - Use different secrets for production
   - Rotate secrets regularly

## Production Deployment

### Database Setup
1. Use production MySQL server
2. Set up proper user accounts
3. Enable SSL connections
4. Configure backups
5. Set up monitoring

### Application Setup
1. Use production environment variables
2. Enable HTTPS
3. Set up reverse proxy
4. Configure logging
5. Set up monitoring and alerts

## Support

If you encounter issues:
1. Check this troubleshooting guide
2. Verify all prerequisites are met
3. Check server logs for errors
4. Test database connection manually
5. Verify API endpoints are working

## Next Steps

After successful database integration:
1. Add more menu items through the database
2. Test reservation system
3. Implement user management
4. Add order management
5. Set up analytics and reporting

---

*This guide is maintained alongside the codebase and should be updated with any changes to the database integration.*