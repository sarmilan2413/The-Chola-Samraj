@echo off
echo 🚀 Starting CHOLA Restaurant Backend Server...
echo 📊 Testing database connection...

echo 🔍 Checking XAMPP MySQL service...

REM Test MySQL connection
mysql -h localhost -u root -e "SELECT 'Database connection successful!' as message;" chola_restaurant 2>nul

if %errorlevel% equ 0 (
    echo ✅ MySQL database connection successful!
    echo 📋 Database: chola_restaurant
    echo 🌐 Host: localhost
    echo 👤 User: root
) else (
    echo ❌ MySQL database connection failed!
    echo 💡 Please ensure:
    echo    1. XAMPP is running
    echo    2. MySQL service is started
    echo    3. Database 'chola_restaurant' exists
    echo    4. User 'root' has access
    echo.
    echo 🔧 To fix:
    echo    1. Start XAMPP Control Panel
    echo    2. Start MySQL service
    echo    3. Run database_setup.sql in phpMyAdmin
)

echo.
echo 🎯 Starting backend server...
echo 📡 Backend will be available at: http://localhost:5000
echo 🍽️  Menu API endpoint: http://localhost:5000/api/menu
echo 📅 Reservations API: http://localhost:5000/api/reservations
echo.

REM Start the backend server
cd backend
npm start

pause