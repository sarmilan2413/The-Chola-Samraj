@echo off
echo CHOLA Backend Integration Test
echo ==============================
echo.

REM Check if backend is running
echo Checking if backend server is running...
curl -s http://localhost:5000/health >nul 2>&1
if %errorlevel% neq 0 (
    echo Error: Backend server is not running on http://localhost:5000
    echo Please start the backend server first:
    echo   cd backend ^&^& npm run dev
    pause
    exit /b 1
)

echo Backend server is running
echo.

REM Test health endpoint
echo Testing GET /health...
curl -s http://localhost:5000/health >nul 2>&1
if %errorlevel% equ 0 (
    echo PASS
) else (
    echo FAIL
)

REM Test menu endpoint
echo Testing GET /api/menu...
curl -s http://localhost:5000/api/menu >nul 2>&1
if %errorlevel% equ 0 (
    echo PASS
) else (
    echo FAIL
)

REM Test categories endpoint
echo Testing GET /api/menu/categories/all...
curl -s http://localhost:5000/api/menu/categories/all >nul 2>&1
if %errorlevel% equ 0 (
    echo PASS
) else (
    echo FAIL
)

REM Test promotions endpoint
echo Testing GET /api/promotions...
curl -s http://localhost:5000/api/promotions >nul 2>&1
if %errorlevel% equ 0 (
    echo PASS
) else (
    echo FAIL
)

echo.
echo Integration test completed!
echo.
echo Next steps:
echo 1. Start the frontend: npm run dev
echo 2. Open http://localhost:5173 in your browser
echo 3. Register a new account or login with admin@cholasamraj.lk / admin123
echo 4. Test the full application functionality
echo.
pause