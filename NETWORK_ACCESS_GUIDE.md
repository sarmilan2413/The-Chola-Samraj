# CHOLA Restaurant - Network Access Setup Guide

## 🌐 Overview
This guide will help you configure your CHOLA Restaurant application to be accessible from other devices on your local network.

## 📋 Prerequisites
- XAMPP installed and running
- Node.js installed
- All devices connected to the same WiFi network

## 🚀 Quick Start

### Step 1: Run the Setup Script
1. **Right-click** on `setup_network_access.bat`
2. Select **"Run as administrator"**
3. Follow the on-screen instructions

### Step 2: Start the Servers
1. Run `start_network_server.bat` (starts backend)
2. Open a new terminal and run:
   ```bash
   cd frontend
   npm run dev
   ```

### Step 3: Access from Other Devices
- **Frontend**: `http://YOUR_IP:5173`
- **Backend API**: `http://YOUR_IP:5000`
- **Health Check**: `http://YOUR_IP:5000/health`

## 🔧 Manual Configuration

### XAMPP Configuration

#### 1. Configure Apache
1. Open XAMPP Control Panel
2. Click **"Config"** next to Apache
3. Select **"Apache (httpd.conf)"**
4. Find and change:
   ```apache
   Listen 80
   ```
   to:
   ```apache
   Listen 0.0.0.0:80
   ```

#### 2. Configure MySQL
1. Click **"Config"** next to MySQL
2. Select **"my.ini"**
3. Find and change:
   ```ini
   bind-address = 127.0.0.1
   ```
   to:
   ```ini
   bind-address = 0.0.0.0
   ```

#### 3. Restart Services
1. Stop Apache and MySQL in XAMPP
2. Start them again

### Windows Firewall Configuration

#### Allow Applications Through Firewall
1. Open **Windows Defender Firewall**
2. Click **"Allow an app or feature through Windows Defender Firewall"**
3. Click **"Change settings"**
4. Find and enable:
   - **Apache HTTP Server** (Private & Public)
   - **MySQL** (Private & Public)
   - **Node.js** (Private & Public)

#### Or use Command Line (as Administrator)
```cmd
netsh advfirewall firewall add rule name="Apache HTTP Server" dir=in action=allow protocol=TCP localport=80
netsh advfirewall firewall add rule name="MySQL Server" dir=in action=allow protocol=TCP localport=3306
netsh advfirewall firewall add rule name="CHOLA Backend Server" dir=in action=allow protocol=TCP localport=5000
netsh advfirewall firewall add rule name="CHOLA Frontend Server" dir=in action=allow protocol=TCP localport=5173
```

## 🔍 Finding Your Network IP Address

### Windows Command
```cmd
ipconfig
```
Look for **"IPv4 Address"** under your active network adapter.

### Common IP Ranges
- **192.168.1.x** (most home routers)
- **192.168.0.x** (some home routers)
- **10.0.0.x** (some corporate networks)
- **172.16.x.x - 172.31.x.x** (some networks)

## 📱 Testing Network Access

### From Your Computer
1. Open browser
2. Go to `http://YOUR_IP:5173`
3. You should see the CHOLA Restaurant app

### From Another Device
1. Connect to the same WiFi network
2. Open browser
3. Go to `http://YOUR_IP:5173`
4. The app should load normally

### Troubleshooting Tests

#### Test Backend API
```bash
curl http://YOUR_IP:5000/health
```
Should return:
```json
{
  "status": "OK",
  "message": "CHOLA Backend API is running"
}
```

#### Test Frontend
```bash
curl http://YOUR_IP:5173
```
Should return the HTML page.

## 🛠️ Troubleshooting

### Common Issues

#### 1. "This site can't be reached"
- **Check**: Windows Firewall settings
- **Solution**: Add firewall rules for ports 80, 3306, 5000, 5173

#### 2. "Access denied" or CORS errors
- **Check**: Backend CORS configuration
- **Solution**: Restart backend server after configuration changes

#### 3. Database connection fails
- **Check**: MySQL bind-address setting
- **Solution**: Set `bind-address = 0.0.0.0` in my.ini

#### 4. Frontend shows "localhost" in API calls
- **Check**: API configuration in frontend
- **Solution**: The frontend should automatically detect network IP

### Debug Commands

#### Check if services are listening
```cmd
netstat -an | findstr :80
netstat -an | findstr :3306
netstat -an | findstr :5000
netstat -an | findstr :5173
```

#### Test network connectivity
```cmd
ping YOUR_IP
telnet YOUR_IP 80
telnet YOUR_IP 5000
telnet YOUR_IP 5173
```

## 🔒 Security Considerations

### Development Only
- This configuration is for **development/testing only**
- Never use this setup in production
- All devices on your network can access the application

### Production Security
- Use proper authentication
- Implement HTTPS
- Use a reverse proxy (nginx/Apache)
- Configure proper firewall rules
- Use environment-specific configurations

## 📝 Configuration Files

### Backend Configuration
- **File**: `backend/.env`
- **Key Settings**:
  ```env
  PORT=5000
  DB_HOST=0.0.0.0
  CORS_ORIGIN=http://YOUR_IP:5173
  ```

### Frontend Configuration
- **File**: `frontend/vite.config.ts`
- **Key Settings**:
  ```typescript
  server: {
    host: '0.0.0.0',
    port: 5173
  }
  ```

## 🎯 Next Steps

1. **Test the setup** with multiple devices
2. **Verify all features** work correctly
3. **Check performance** on different devices
4. **Document any issues** for future reference

## 📞 Support

If you encounter issues:
1. Check the troubleshooting section above
2. Verify all services are running
3. Check firewall settings
4. Ensure all devices are on the same network
5. Review the console logs for errors

---

**Happy coding! 🚀**



