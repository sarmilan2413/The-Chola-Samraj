@echo off
echo 🌐 CHOLA Restaurant - Network Access Setup
echo ==========================================
echo.

REM Check if running as administrator
net session >nul 2>&1
if %errorLevel% == 0 (
    echo ✅ Running with administrator privileges
) else (
    echo ⚠️  This script should be run as administrator for firewall configuration
    echo    Right-click and select "Run as administrator"
    echo.
)

echo 🔍 Step 1: Detecting your network IP address...
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address"') do (
    set "ip=%%a"
    set "ip=!ip: =!"
    goto :found
)
:found

echo 📡 Your network IP address: %ip%
echo.

echo 🔍 Step 2: Checking XAMPP services...
tasklist /FI "IMAGENAME eq httpd.exe" 2>NUL | find /I /N "httpd.exe">NUL
if "%ERRORLEVEL%"=="0" (
    echo ✅ Apache is running
) else (
    echo ❌ Apache is not running
    echo    Please start XAMPP and start Apache service
    pause
    exit /b 1
)

tasklist /FI "IMAGENAME eq mysqld.exe" 2>NUL | find /I /N "mysqld.exe">NUL
if "%ERRORLEVEL%"=="0" (
    echo ✅ MySQL is running
) else (
    echo ❌ MySQL is not running
    echo    Please start XAMPP and start MySQL service
    pause
    exit /b 1
)

echo.
echo 🔍 Step 3: Configuring Windows Firewall...
echo    Adding Apache to firewall exceptions...

REM Add Apache to firewall
netsh advfirewall firewall add rule name="Apache HTTP Server" dir=in action=allow protocol=TCP localport=80
if %errorlevel% equ 0 (
    echo ✅ Apache firewall rule added
) else (
    echo ⚠️  Could not add Apache firewall rule (may already exist)
)

REM Add MySQL to firewall
netsh advfirewall firewall add rule name="MySQL Server" dir=in action=allow protocol=TCP localport=3306
if %errorlevel% equ 0 (
    echo ✅ MySQL firewall rule added
) else (
    echo ⚠️  Could not add MySQL firewall rule (may already exist)
)

REM Add Node.js backend to firewall
netsh advfirewall firewall add rule name="CHOLA Backend Server" dir=in action=allow protocol=TCP localport=5000
if %errorlevel% equ 0 (
    echo ✅ Backend server firewall rule added
) else (
    echo ⚠️  Could not add backend firewall rule (may already exist)
)

REM Add Vite frontend to firewall
netsh advfirewall firewall add rule name="CHOLA Frontend Server" dir=in action=allow protocol=TCP localport=5173
if %errorlevel% equ 0 (
    echo ✅ Frontend server firewall rule added
) else (
    echo ⚠️  Could not add frontend firewall rule (may already exist)
)

echo.
echo 🔍 Step 4: Updating backend configuration...
if exist "backend\.env" (
    echo ✅ Backend .env file exists
) else (
    echo 📝 Creating backend .env file...
    copy "network_config.env" "backend\.env"
    echo ✅ Backend .env file created
)

echo.
echo 🔍 Step 5: Installing dependencies...
echo    Installing backend dependencies...
cd backend
call npm install
if %errorlevel% neq 0 (
    echo ❌ Failed to install backend dependencies
    pause
    exit /b 1
)

cd ..
echo    Installing frontend dependencies...
cd frontend
call npm install
if %errorlevel% neq 0 (
    echo ❌ Failed to install frontend dependencies
    pause
    exit /b 1
)

cd ..
echo ✅ All dependencies installed

echo.
echo 🎉 Setup Complete! Your CHOLA Restaurant is ready for network access.
echo.
echo 📱 Access URLs:
echo    - Frontend: http://%ip%:5173
echo    - Backend API: http://%ip%:5000
echo    - Health Check: http://%ip%:5000/health
echo    - XAMPP Dashboard: http://%ip%
echo.
echo 🚀 To start the servers:
echo    1. Run: start_network_server.bat
echo    2. In another terminal, run: cd frontend && npm run dev
echo.
echo 📱 To access from other devices:
echo    - Make sure all devices are on the same WiFi network
echo    - Use the IP address %ip% instead of localhost
echo    - Example: http://%ip%:5173
echo.
echo ⚠️  Security Note: This configuration allows access from any device on your local network.
echo    Only use this for development/testing purposes.
echo.
pause



