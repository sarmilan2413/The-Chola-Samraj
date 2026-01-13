# XAMPP Network Access Configuration Guide

## Step 1: Configure XAMPP Apache

### 1.1 Edit Apache Configuration
1. Open XAMPP Control Panel
2. Click "Config" next to Apache
3. Select "Apache (httpd.conf)"
4. Find the line: `Listen 80`
5. Change it to: `Listen 0.0.0.0:80`
6. Find the line: `ServerName localhost:80`
7. Change it to: `ServerName 0.0.0.0:80`

### 1.2 Configure Virtual Hosts
Add this configuration at the end of the httpd.conf file:

```apache
# Allow access from all network interfaces
<Directory "C:/xampp/htdocs">
    AllowOverride All
    Require all granted
</Directory>

# Virtual host for network access
<VirtualHost *:80>
    DocumentRoot "C:/xampp/htdocs"
    ServerName localhost
    <Directory "C:/xampp/htdocs">
        AllowOverride All
        Require all granted
    </Directory>
</VirtualHost>
```

### 1.3 Configure MySQL for Network Access
1. Click "Config" next to MySQL
2. Select "my.ini"
3. Find the line: `bind-address = 127.0.0.1`
4. Change it to: `bind-address = 0.0.0.0`
5. Save and restart MySQL service

## Step 2: Find Your Network IP Address

### Windows Command:
```cmd
ipconfig
```
Look for "IPv4 Address" under your active network adapter (usually WiFi or Ethernet).

### Example IP addresses:
- 192.168.1.100
- 192.168.0.50
- 10.0.0.100

## Step 3: Configure Windows Firewall

### 3.1 Allow Apache through Firewall
1. Open Windows Defender Firewall
2. Click "Allow an app or feature through Windows Defender Firewall"
3. Click "Change settings"
4. Find "Apache HTTP Server" and check both "Private" and "Public"
5. If not found, click "Allow another app" and browse to `C:\xampp\apache\bin\httpd.exe`

### 3.2 Allow MySQL through Firewall
1. Repeat the same process for MySQL
2. Browse to `C:\xampp\mysql\bin\mysqld.exe`

## Step 4: Test Network Access

### From another device on the same network:
- Open browser and go to: `http://YOUR_IP_ADDRESS`
- You should see the XAMPP dashboard
- For your app: `http://YOUR_IP_ADDRESS/your-project-folder`

## Step 5: Security Considerations

⚠️ **Important Security Notes:**
- This configuration allows access from any device on your local network
- Only use this for development/testing
- For production, use proper security measures
- Consider using a VPN for remote access instead

## Troubleshooting

### Common Issues:
1. **"This site can't be reached"** - Check firewall settings
2. **"Access denied"** - Verify Apache configuration
3. **Database connection fails** - Check MySQL bind-address setting
4. **CORS errors** - Update backend CORS configuration (see next steps)

### Test Commands:
```cmd
# Test if Apache is listening on all interfaces
netstat -an | findstr :80

# Test if MySQL is listening on all interfaces  
netstat -an | findstr :3306
```



