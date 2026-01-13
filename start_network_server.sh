#!/bin/bash

echo "🌐 Starting CHOLA Restaurant for Network Access..."
echo ""

# Get the local IP address
echo "🔍 Detecting your network IP address..."
ip=$(hostname -I | awk '{print $1}')
echo "📡 Your network IP address: $ip"
echo ""

# Check if XAMPP services are running (adjust based on your system)
echo "🔍 Checking XAMPP services..."

# Check Apache
if pgrep -x "httpd" > /dev/null || pgrep -x "apache2" > /dev/null; then
    echo "✅ Apache is running"
else
    echo "❌ Apache is not running. Please start XAMPP first."
    exit 1
fi

# Check MySQL
if pgrep -x "mysqld" > /dev/null; then
    echo "✅ MySQL is running"
else
    echo "❌ MySQL is not running. Please start XAMPP first."
    exit 1
fi

echo ""
echo "🚀 Starting backend server for network access..."
echo "📡 Backend will be available at: http://$ip:5000"
echo "🌐 Frontend will be available at: http://$ip:5173"
echo ""
echo "📱 Access from other devices:"
echo "   - Backend API: http://$ip:5000"
echo "   - Frontend App: http://$ip:5173"
echo "   - Health Check: http://$ip:5000/health"
echo ""

# Start the backend server
cd backend
npm start



