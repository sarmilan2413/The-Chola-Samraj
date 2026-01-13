@echo off
echo 🌐 Starting CHOLA Restaurant for Network Access...
echo.

REM Get the local IP address
echo 🔍 Detecting your network IP address...
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address"') do (
    set "ip=%%a"
    set "ip=!ip: =!"
    goto :found
)
:found

echo 📡 Your network IP address: %ip%
echo.

REM Check if XAMPP is running
echo 🔍 Checking XAMPP services...
tasklist /FI "IMAGENAME eq httpd.exe" 2>NUL | find /I /N "httpd.exe">NUL
if "%ERRORLEVEL%"=="0" (
    echo ✅ Apache is running
) else (
    echo ❌ Apache is not running. Please start XAMPP first.
    pause
    exit /b 1
)

tasklist /FI "IMAGENAME eq mysqld.exe" 2>NUL | find /I /N "mysqld.exe">NUL
if "%ERRORLEVEL%"=="0" (
    echo ✅ MySQL is running
) else (
    echo ❌ MySQL is not running. Please start XAMPP first.
    pause
    exit /b 1
)

echo.
echo 🚀 Starting backend server for network access...
echo 📡 Backend will be available at: http://%ip%:5000
echo 🌐 Frontend will be available at: http://%ip%:5173
echo.
echo 📱 Access from other devices:
echo    - Backend API: http://%ip%:5000
echo    - Frontend App: http://%ip%:5173
echo    - Health Check: http://%ip%:5000/health
echo.

REM Start the backend server
cd backend
npm start

pause



