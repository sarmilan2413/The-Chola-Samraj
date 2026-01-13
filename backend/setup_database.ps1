# =====================================================
# CHOLA RESTAURANT DATABASE SETUP
# PowerShell script for XAMPP MySQL
# =====================================================

Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "CHOLA RESTAURANT DATABASE SETUP" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host ""

# Check if XAMPP MySQL is running
Write-Host "Checking if XAMPP MySQL is running..." -ForegroundColor Yellow
$mysqlProcess = Get-Process -Name "mysqld" -ErrorAction SilentlyContinue

if ($mysqlProcess) {
    Write-Host "✅ MySQL is running" -ForegroundColor Green
} else {
    Write-Host "❌ MySQL is not running. Please start XAMPP first." -ForegroundColor Red
    Write-Host ""
    Write-Host "To start XAMPP:" -ForegroundColor Yellow
    Write-Host "1. Open XAMPP Control Panel" -ForegroundColor White
    Write-Host "2. Start MySQL service" -ForegroundColor White
    Write-Host "3. Run this script again" -ForegroundColor White
    Write-Host ""
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host ""
Write-Host "Setting up database..." -ForegroundColor Yellow
Write-Host ""

# Check if MySQL command is available
try {
    $mysqlVersion = mysql --version 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ MySQL command line tool found" -ForegroundColor Green
    } else {
        throw "MySQL command not found"
    }
} catch {
    Write-Host "❌ MySQL command line tool not found!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Please ensure MySQL is in your PATH or use full path:" -ForegroundColor Yellow
    Write-Host "Example: C:\xampp\mysql\bin\mysql.exe -u root -p < setup_database.sql" -ForegroundColor White
    Write-Host ""
    Read-Host "Press Enter to exit"
    exit 1
}

# Run the SQL script
Write-Host "Executing SQL script..." -ForegroundColor Yellow
try {
    mysql -u root -p < setup_database.sql
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host ""
        Write-Host "✅ Database setup completed successfully!" -ForegroundColor Green
        Write-Host ""
        Write-Host "📊 Database: chola_restaurant" -ForegroundColor Cyan
        Write-Host "📋 Tables created: 15" -ForegroundColor Cyan
        Write-Host "📝 Sample data inserted" -ForegroundColor Cyan
        Write-Host ""
        Write-Host "🚀 You can now start the backend server:" -ForegroundColor Green
        Write-Host "   npm start" -ForegroundColor White
        Write-Host ""
    } else {
        throw "MySQL execution failed"
    }
} catch {
    Write-Host ""
    Write-Host "❌ Database setup failed!" -ForegroundColor Red
    Write-Host "Please check the error messages above." -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Common solutions:" -ForegroundColor Yellow
    Write-Host "1. Make sure MySQL is running in XAMPP" -ForegroundColor White
    Write-Host "2. Check if the password is correct (default is empty)" -ForegroundColor White
    Write-Host "3. Ensure you have permission to create databases" -ForegroundColor White
    Write-Host ""
}

Write-Host ""
Read-Host "Press Enter to exit"
