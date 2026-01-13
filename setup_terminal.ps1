# CHOLA Restaurant - Complete Terminal Setup Script
# This script sets up the entire CHOLA Restaurant application

Write-Host "🍽️  CHOLA Restaurant - Terminal Setup" -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""

# Step 1: Check Prerequisites
Write-Host "🔍 Step 1: Checking Prerequisites..." -ForegroundColor Yellow

# Check Node.js
try {
    $nodeVersion = node --version
    Write-Host "✅ Node.js: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "❌ Node.js not found. Please install Node.js first." -ForegroundColor Red
    exit 1
}

# Check npm
try {
    $npmVersion = npm --version
    Write-Host "✅ npm: $npmVersion" -ForegroundColor Green
} catch {
    Write-Host "❌ npm not found. Please install npm first." -ForegroundColor Red
    exit 1
}

# Check XAMPP services
$mysqlRunning = Get-Process | Where-Object {$_.ProcessName -like "*mysql*"}
$apacheRunning = Get-Process | Where-Object {$_.ProcessName -like "*httpd*"}

if ($mysqlRunning) {
    Write-Host "✅ MySQL: Running" -ForegroundColor Green
} else {
    Write-Host "❌ MySQL not running. Please start XAMPP and start MySQL service." -ForegroundColor Red
    exit 1
}

if ($apacheRunning) {
    Write-Host "✅ Apache: Running" -ForegroundColor Green
} else {
    Write-Host "❌ Apache not running. Please start XAMPP and start Apache service." -ForegroundColor Red
    exit 1
}

Write-Host ""

# Step 2: Database Setup
Write-Host "🗄️  Step 2: Setting up Database..." -ForegroundColor Yellow

# Check if database exists
try {
    $dbCheck = mysql -u root -e "USE chola_restaurant; SELECT COUNT(*) as table_count FROM information_schema.tables WHERE table_schema = 'chola_restaurant';" 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ Database 'chola_restaurant' exists" -ForegroundColor Green
    } else {
        Write-Host "📝 Creating database and importing data..." -ForegroundColor Yellow
        
        # Create database
        mysql -u root -e "CREATE DATABASE IF NOT EXISTS chola_restaurant;"
        
        # Import database structure and data
        if (Test-Path "backend\chola_restaurant_complete.sql") {
            mysql -u root chola_restaurant < "backend\chola_restaurant_complete.sql"
            Write-Host "✅ Database imported successfully" -ForegroundColor Green
        } else {
            Write-Host "⚠️  Database file not found. Please ensure 'backend\chola_restaurant_complete.sql' exists." -ForegroundColor Yellow
        }
    }
} catch {
    Write-Host "❌ Database setup failed. Please check MySQL connection." -ForegroundColor Red
    Write-Host "   Make sure XAMPP MySQL is running and accessible." -ForegroundColor Yellow
}

Write-Host ""

# Step 3: Backend Setup
Write-Host "⚙️  Step 3: Setting up Backend..." -ForegroundColor Yellow

# Navigate to backend directory
Set-Location "backend"

# Install backend dependencies
Write-Host "📦 Installing backend dependencies..." -ForegroundColor Yellow
npm install
if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Backend dependencies installed" -ForegroundColor Green
} else {
    Write-Host "❌ Failed to install backend dependencies" -ForegroundColor Red
    Set-Location ".."
    exit 1
}

# Create .env file if it doesn't exist
if (-not (Test-Path ".env")) {
    Write-Host "📝 Creating .env file..." -ForegroundColor Yellow
    Copy-Item "env.example" ".env"
    Write-Host "✅ .env file created" -ForegroundColor Green
} else {
    Write-Host "✅ .env file already exists" -ForegroundColor Green
}

# Go back to root directory
Set-Location ".."

Write-Host ""

# Step 4: Frontend Setup
Write-Host "🎨 Step 4: Setting up Frontend..." -ForegroundColor Yellow

# Install frontend dependencies
Write-Host "📦 Installing frontend dependencies..." -ForegroundColor Yellow
npm install
if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Frontend dependencies installed" -ForegroundColor Green
} else {
    Write-Host "❌ Failed to install frontend dependencies" -ForegroundColor Red
    exit 1
}

Write-Host ""

# Step 5: Start Services
Write-Host "🚀 Step 5: Starting Services..." -ForegroundColor Yellow

Write-Host "📡 Starting Backend Server..." -ForegroundColor Yellow
Write-Host "   Backend will run on: http://localhost:5000" -ForegroundColor Cyan
Write-Host "   API Health Check: http://localhost:5000/health" -ForegroundColor Cyan

# Start backend in background
$backendJob = Start-Job -ScriptBlock {
    Set-Location "C:\Users\HP PROBOOK 430 G6\Documents\my\htdocs\chola\backend"
    npm start
}

Write-Host "✅ Backend server started (PID: $($backendJob.Id))" -ForegroundColor Green

# Wait a moment for backend to start
Start-Sleep -Seconds 3

Write-Host ""
Write-Host "🌐 Starting Frontend Development Server..." -ForegroundColor Yellow
Write-Host "   Frontend will run on: http://localhost:5173" -ForegroundColor Cyan

# Start frontend in background
$frontendJob = Start-Job -ScriptBlock {
    Set-Location "C:\Users\HP PROBOOK 430 G6\Documents\my\htdocs\chola"
    npm run dev
}

Write-Host "✅ Frontend server started (PID: $($frontendJob.Id))" -ForegroundColor Green

Write-Host ""
Write-Host "🎉 Setup Complete!" -ForegroundColor Green
Write-Host "=================" -ForegroundColor Green
Write-Host ""
Write-Host "📱 Access your application:" -ForegroundColor Cyan
Write-Host "   • Frontend: http://localhost:5173" -ForegroundColor White
Write-Host "   • Backend API: http://localhost:5000" -ForegroundColor White
Write-Host "   • Health Check: http://localhost:5000/health" -ForegroundColor White
Write-Host ""
Write-Host "🔑 Default Login Credentials:" -ForegroundColor Cyan
Write-Host "   • Email: admin@cholasamraj.lk" -ForegroundColor White
Write-Host "   • Password: admin123" -ForegroundColor White
Write-Host ""
Write-Host "🛠️  Management Commands:" -ForegroundColor Cyan
Write-Host "   • Stop Backend: Stop-Job $($backendJob.Id)" -ForegroundColor White
Write-Host "   • Stop Frontend: Stop-Job $($frontendJob.Id)" -ForegroundColor White
Write-Host "   • View Backend Logs: Receive-Job $($backendJob.Id)" -ForegroundColor White
Write-Host "   • View Frontend Logs: Receive-Job $($frontendJob.Id)" -ForegroundColor White
Write-Host ""
Write-Host "📊 To check server status:" -ForegroundColor Cyan
Write-Host "   • Backend: curl http://localhost:5000/health" -ForegroundColor White
Write-Host "   • Frontend: curl http://localhost:5173" -ForegroundColor White
Write-Host ""

# Test the setup
Write-Host "🧪 Testing Setup..." -ForegroundColor Yellow
try {
    $healthResponse = Invoke-WebRequest -Uri "http://localhost:5000/health" -UseBasicParsing
    if ($healthResponse.StatusCode -eq 200) {
        Write-Host "✅ Backend is responding correctly" -ForegroundColor Green
    }
} catch {
    Write-Host "⚠️  Backend may still be starting up. Please wait a moment and try again." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "🎯 Next Steps:" -ForegroundColor Cyan
Write-Host "   1. Open your browser and go to http://localhost:5173" -ForegroundColor White
Write-Host "   2. Login with the admin credentials above" -ForegroundColor White
Write-Host "   3. Explore the restaurant management system" -ForegroundColor White
Write-Host "   4. Check the order tracking system (order-001, order-002, etc.)" -ForegroundColor White
Write-Host ""
Write-Host "Happy coding! 🚀" -ForegroundColor Green



