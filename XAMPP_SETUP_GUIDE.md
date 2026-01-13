# CHOLA Restaurant - XAMPP MySQL Setup Guide

## Prerequisites
- XAMPP installed and running
- MySQL service started in XAMPP Control Panel

## Database Setup Steps

### 1. Start XAMPP Services
1. Open XAMPP Control Panel
2. Start **Apache** and **MySQL** services
3. Ensure both services are running (green status)

### 2. Access phpMyAdmin
1. Open your web browser
2. Go to `http://localhost/phpMyAdmin`
3. You should see the phpMyAdmin interface

### 3. Create Database
1. Click on "New" in the left sidebar
2. Enter database name: `chola_restaurant`
3. Click "Create"

### 4. Import Database Structure
1. Select the `chola_restaurant` database
2. Click on "Import" tab
3. Click "Choose File" and select the `database_setup.sql` file
4. Click "Go" to execute the script

### 5. Verify Tables Created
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

## Backend Configuration

### 1. Environment Variables
Create a `.env` file in the `backend` directory:

```env
# MySQL Database Configuration
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=
MYSQL_DATABASE=chola_restaurant

# JWT Secret
JWT_SECRET=your-super-secret-jwt-key-here

# Server Configuration
PORT=5000
NODE_ENV=development
```

### 2. Install Backend Dependencies
```bash
cd backend
npm install
```

### 3. Start Backend Server
```bash
npm start
```

## Frontend Configuration

### 1. Install Frontend Dependencies
```bash
npm install
```

### 2. Start Frontend Development Server
```bash
npm run dev
```

## Testing the Table Reservation System

### 1. Access the Application
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000`

### 2. Create a Test User
1. Register a new customer account
2. Login with the credentials

### 3. Test Table Reservation
1. Navigate to "Reservations" in the sidebar
2. Select a date and time
3. Choose number of guests
4. Select an available table
5. Submit the reservation

### 4. Verify in Database
1. Go to phpMyAdmin
2. Select `chola_restaurant` database
3. Click on `reservations` table
4. Click "Browse" to see created reservations

## API Endpoints

### Reservations
- `GET /api/reservations` - Get all reservations
- `POST /api/reservations` - Create new reservation
- `PUT /api/reservations/:id` - Update reservation
- `GET /api/reservations/available-tables` - Get available tables

### Example API Call
```javascript
// Get available tables
fetch('/api/reservations/available-tables?date=2024-01-15&time=19:00&guests=4')
  .then(response => response.json())
  .then(data => console.log(data));
```

## Troubleshooting

### Common Issues

1. **MySQL Connection Failed**
   - Ensure MySQL service is running in XAMPP
   - Check if port 3306 is available
   - Verify database credentials in `.env`

2. **Tables Not Created**
   - Check if `database_setup.sql` was imported correctly
   - Verify all SQL statements executed without errors

3. **API Not Responding**
   - Ensure backend server is running on port 5000
   - Check for any error messages in the console
   - Verify CORS settings if needed

4. **Frontend Not Loading**
   - Ensure frontend server is running on port 5173
   - Check for any build errors
   - Clear browser cache if needed

### Database Connection Test
```sql
-- Test database connection
SELECT 'Database connection successful!' as message;

-- Check table counts
SELECT 
  'users' as table_name, COUNT(*) as count FROM users
UNION ALL
SELECT 'reservations', COUNT(*) FROM reservations
UNION ALL
SELECT 'restaurant_tables', COUNT(*) FROM restaurant_tables;
```

## Sample Data

The setup script includes sample data:
- 20 restaurant tables with different capacities and locations
- Sample menu categories and items
- Restaurant settings
- Performance indexes

## Security Notes

1. **Change Default Passwords**
   - Update JWT_SECRET in `.env`
   - Use strong passwords for production

2. **Database Security**
   - Create dedicated database user (not root)
   - Limit user permissions
   - Enable SSL for production

3. **API Security**
   - Implement rate limiting
   - Add input validation
   - Use HTTPS in production

## Production Deployment

For production deployment:
1. Use a production MySQL server
2. Set up proper environment variables
3. Enable SSL/HTTPS
4. Implement proper logging
5. Set up monitoring and backups

## Support

If you encounter any issues:
1. Check the console logs for errors
2. Verify all services are running
3. Ensure all dependencies are installed
4. Check database connectivity
5. Review the API endpoints documentation