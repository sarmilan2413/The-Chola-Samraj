# CHOLA Restaurant - Quick Terminal Setup

## 🚀 One-Command Setup

Run this single command to set up everything:

```powershell
.\setup_terminal.ps1
```

## 📋 Manual Setup (Step by Step)

If you prefer to run each step manually:

### 1. Check Prerequisites
```powershell
# Check Node.js
node --version

# Check npm  
npm --version

# Check XAMPP services
Get-Process | Where-Object {$_.ProcessName -like "*mysql*" -or $_.ProcessName -like "*httpd*"}
```

### 2. Database Setup
```powershell
# Create database
mysql -u root -e "CREATE DATABASE IF NOT EXISTS chola_restaurant;"

# Import sample data
mysql -u root chola_restaurant < backend\chola_restaurant_complete.sql
```

### 3. Backend Setup
```powershell
# Navigate to backend
cd backend

# Install dependencies
npm install

# Create environment file
copy env.example .env

# Start backend server
npm start
```

### 4. Frontend Setup (New Terminal)
```powershell
# Navigate to project root
cd ..

# Install dependencies
npm install

# Start frontend server
npm run dev
```

## 🌐 Access URLs

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:5000
- **Health Check**: http://localhost:5000/health

## 🔑 Login Credentials

- **Email**: admin@cholasamraj.lk
- **Password**: admin123

## 🧪 Test Commands

```powershell
# Test backend health
curl http://localhost:5000/health

# Test frontend
curl http://localhost:5173

# Test order tracking (requires auth token)
curl http://localhost:5000/api/order-tracking/order-001
```

## 🛠️ Troubleshooting

### Backend won't start
- Check if port 5000 is available
- Ensure MySQL is running
- Check .env file configuration

### Frontend won't start  
- Check if port 5173 is available
- Ensure backend is running first
- Check npm dependencies

### Database connection issues
- Ensure XAMPP MySQL is running
- Check MySQL credentials in .env
- Verify database exists

## 📊 Server Management

```powershell
# View running processes
Get-Process | Where-Object {$_.ProcessName -like "*node*"}

# Stop servers
Get-Process | Where-Object {$_.ProcessName -like "*node*"} | Stop-Process

# View logs
# Backend logs appear in the terminal where you ran 'npm start'
# Frontend logs appear in the terminal where you ran 'npm run dev'
```

## 🎯 Features to Test

1. **Menu Management** - Add/edit menu items
2. **Order Tracking** - Track orders (order-001, order-002, etc.)
3. **Reservations** - Manage table reservations
4. **Reviews & Feedback** - Customer feedback system
5. **QR Code Orders** - QR-based ordering system
6. **Analytics** - Restaurant analytics dashboard

## 🔧 Development Commands

```powershell
# Backend development
cd backend
npm run dev          # Start with nodemon
npm test            # Run tests
npm run lint        # Lint code

# Frontend development  
npm run dev         # Start Vite dev server
npm run build       # Build for production
npm run preview     # Preview production build
```

---

**Ready to start? Run `.\setup_terminal.ps1` and you're good to go! 🚀**



