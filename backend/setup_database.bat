@echo off
echo =====================================================
echo CHOLA RESTAURANT DATABASE SETUP
echo =====================================================
echo.

REM Check if XAMPP is running
echo Checking if XAMPP MySQL is running...
tasklist /FI "IMAGENAME eq mysqld.exe" 2>NUL | find /I /N "mysqld.exe">NUL
if "%ERRORLEVEL%"=="0" (
    echo ✅ MySQL is running
) else (
    echo ❌ MySQL is not running. Please start XAMPP first.
    echo.
    echo To start XAMPP:
    echo 1. Open XAMPP Control Panel
    echo 2. Start MySQL service
    echo 3. Run this script again
    echo.
    pause
    exit /b 1
)

echo.
echo Setting up database...
echo.

REM Run the SQL script
mysql -u root -p < setup_database.sql

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ✅ Database setup completed successfully!
    echo.
    echo 📊 Database: chola_restaurant
    echo 📋 Tables created: 15
    echo 📝 Sample data inserted
    echo.
    echo 🚀 You can now start the backend server:
    echo    npm start
    echo.
) else (
    echo.
    echo ❌ Database setup failed!
    echo Please check the error messages above.
    echo.
)

echo.
pause
