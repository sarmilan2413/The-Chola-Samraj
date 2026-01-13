# 🏛️ Chola Samraj Restaurant Management System

A complete restaurant management system with separate frontend and backend architecture.

## 📁 Project Structure

```
chola-restaurant-management/
├── frontend/                 # React + TypeScript Frontend
│   ├── src/                 # Source code
│   ├── public/              # Static assets
│   ├── package.json         # Frontend dependencies
│   ├── vite.config.ts       # Vite configuration
│   ├── tailwind.config.js   # Tailwind CSS config
│   └── tsconfig.json        # TypeScript config
├── backend/                 # Node.js + Express Backend
│   ├── src/                 # Source code
│   ├── package.json         # Backend dependencies
│   ├── .env                 # Environment variables
│   └── database_setup.sql   # Database schema
├── package.json             # Root package.json (orchestrates both)
├── README.md                # This file
└── docs/                    # Documentation
```

## 🚀 Quick Start

### Prerequisites
- Node.js (v18 or higher)
- MySQL (XAMPP recommended)
- Git

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd chola-restaurant-management
   ```

2. **Install all dependencies**
   ```bash
   npm run setup
   ```

3. **Set up the database**
   ```bash
   # Start XAMPP MySQL
   # Import the database
   mysql -u root < database_setup.sql
   ```

4. **Configure environment**
   ```bash
   # Copy backend environment file
   cp backend/env.example backend/.env
   # Edit backend/.env with your settings
   ```

### Development

**Start both frontend and backend in development mode:**
```bash
npm run dev
```

**Or start them separately:**
```bash
# Terminal 1 - Backend
npm run dev:backend

# Terminal 2 - Frontend  
npm run dev:frontend
```

### Production

**Build and start both applications:**
```bash
npm run build:frontend
npm run start:backend
```

## 🛠️ Available Scripts

### Root Level Scripts
- `npm run setup` - Install all dependencies
- `npm run dev` - Start both frontend and backend in development
- `npm run start` - Start both applications in production
- `npm run install:all` - Install dependencies for both projects

### Frontend Scripts
- `npm run dev:frontend` - Start frontend development server
- `npm run build:frontend` - Build frontend for production
- `npm run lint:frontend` - Lint frontend code

### Backend Scripts
- `npm run dev:backend` - Start backend development server
- `npm run start:backend` - Start backend in production
- `npm run lint:backend` - Lint backend code

## 🏗️ Architecture

### Frontend (React + TypeScript)
- **Framework:** React 18 with TypeScript
- **Build Tool:** Vite
- **Styling:** Tailwind CSS
- **State Management:** React Context API
- **Routing:** React Router
- **HTTP Client:** Fetch API

### Backend (Node.js + Express)
- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MySQL (XAMPP)
- **Authentication:** JWT
- **Validation:** express-validator
- **Security:** Helmet, CORS

## 📊 Features

### Customer Features
- Browse menu with categories
- Place orders (dine-in, takeout, delivery)
- Make table reservations
- Track order status
- Leave reviews and ratings
- Loyalty points system

### Manager Features
- Dashboard with analytics
- Menu management (CRUD operations)
- Order management and tracking
- Reservation management
- Staff management
- Promotions and offers
- User management

### Staff Features
- Order preparation tracking
- Delivery management
- Customer service tools

## 🔧 Configuration

### Frontend Configuration
- **Port:** 5173 (development)
- **API Base URL:** http://localhost:5000/api
- **Environment:** Development/Production

### Backend Configuration
- **Port:** 5000
- **Database:** MySQL (localhost:3306)
- **CORS:** http://localhost:5173
- **JWT Secret:** Configure in .env

## 📱 API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `POST /api/auth/logout` - User logout

### Menu Management
- `GET /api/menu` - Get all menu items
- `POST /api/menu` - Create menu item (Manager)
- `PUT /api/menu/:id` - Update menu item (Manager)
- `DELETE /api/menu/:id` - Delete menu item (Manager)

### Orders
- `GET /api/orders` - Get orders
- `POST /api/orders` - Create order
- `PUT /api/orders/:id/status` - Update order status

### Reservations
- `GET /api/reservations` - Get reservations
- `POST /api/reservations` - Create reservation
- `PUT /api/reservations/:id` - Update reservation

## 🗄️ Database Schema

### Core Tables
- `users` - User accounts and authentication
- `menu_items` - Restaurant menu items
- `categories` - Menu categories
- `orders` - Customer orders
- `order_items` - Order line items
- `reservations` - Table reservations
- `reviews` - Customer reviews
- `tables` - Restaurant tables
- `promotions` - Discounts and offers

## 🚀 Deployment

### Frontend Deployment
```bash
npm run build:frontend
# Deploy the 'frontend/dist' folder to your hosting service
```

### Backend Deployment
```bash
npm run start:backend
# Deploy to your server with PM2 or similar
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the documentation in the `docs/` folder
- Review the setup guides for common issues

---

**Built with ❤️ for Chola Samraj Restaurant**