# CHOLA Restaurant - Database Integration Script (PowerShell)
# This script sets up the complete database integration via terminal

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "CHOLA Restaurant - Database Integration" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Step 1: Check XAMPP MySQL service
Write-Host "[1/6] Checking XAMPP MySQL service..." -ForegroundColor Yellow
$mysqlRunning = Get-NetTCPConnection -LocalPort 3306 -ErrorAction SilentlyContinue
if ($mysqlRunning) {
    Write-Host "✅ MySQL service is running on port 3306" -ForegroundColor Green
} else {
    Write-Host "❌ MySQL service is not running" -ForegroundColor Red
    Write-Host "Please start XAMPP MySQL service first" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

# Step 2: Set up MySQL command line access
Write-Host ""
Write-Host "[2/6] Setting up MySQL command line access..." -ForegroundColor Yellow
$mysqlPath = "C:\xampp\mysql\bin"
if (Test-Path "$mysqlPath\mysql.exe") {
    Write-Host "✅ MySQL command line tools found" -ForegroundColor Green
    $env:PATH += ";$mysqlPath"
} else {
    Write-Host "❌ MySQL command line tools not found" -ForegroundColor Red
    Write-Host "Please ensure XAMPP is installed in C:\xampp\" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

# Step 3: Test MySQL connection
Write-Host ""
Write-Host "[3/6] Testing MySQL connection..." -ForegroundColor Yellow
try {
    $result = & mysql -h localhost -u root -e "SELECT 'MySQL connection successful!' as message;" 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ MySQL connection successful" -ForegroundColor Green
    } else {
        throw "Connection failed"
    }
} catch {
    Write-Host "❌ MySQL connection failed" -ForegroundColor Red
    Write-Host "Please check XAMPP MySQL service and credentials" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

# Step 4: Create database
Write-Host ""
Write-Host "[4/6] Creating database..." -ForegroundColor Yellow
try {
    & mysql -h localhost -u root -e "CREATE DATABASE IF NOT EXISTS chola_restaurant;" 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ Database 'chola_restaurant' created/verified" -ForegroundColor Green
    } else {
        throw "Database creation failed"
    }
} catch {
    Write-Host "❌ Failed to create database" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

# Step 5: Create tables
Write-Host ""
Write-Host "[5/6] Setting up database tables..." -ForegroundColor Yellow

$createTablesSQL = @"
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  phone VARCHAR(20),
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('customer', 'manager', 'delivery') DEFAULT 'customer',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS menu_categories (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  sort_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS menu_items (
  id VARCHAR(36) PRIMARY KEY,
  category_id VARCHAR(36),
  name VARCHAR(200) NOT NULL,
  description TEXT,
  price DECIMAL(10,2) NOT NULL,
  image_url VARCHAR(500),
  ingredients JSON,
  preparation_time INT DEFAULT 15,
  is_available BOOLEAN DEFAULT TRUE,
  is_featured BOOLEAN DEFAULT FALSE,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES menu_categories(id)
);

CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(36) PRIMARY KEY,
  customer_id VARCHAR(36) NOT NULL,
  customer_name VARCHAR(100) NOT NULL,
  customer_phone VARCHAR(20),
  total_amount DECIMAL(10,2) NOT NULL,
  status ENUM('pending', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled') DEFAULT 'pending',
  order_type ENUM('dine_in', 'takeaway', 'delivery') DEFAULT 'dine_in',
  special_instructions TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS order_items (
  id VARCHAR(36) PRIMARY KEY,
  order_id VARCHAR(36) NOT NULL,
  menu_item_id VARCHAR(36) NOT NULL,
  quantity INT NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  total_price DECIMAL(10,2) NOT NULL,
  special_requests TEXT,
  FOREIGN KEY (order_id) REFERENCES orders(id),
  FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
);

CREATE TABLE IF NOT EXISTS reservations (
  id VARCHAR(36) PRIMARY KEY,
  customer_id VARCHAR(36),
  customer_name VARCHAR(100) NOT NULL,
  customer_phone VARCHAR(20) NOT NULL,
  reservation_date DATE NOT NULL,
  reservation_time TIME NOT NULL,
  guests INT NOT NULL,
  table_number INT,
  status ENUM('pending', 'confirmed', 'seated', 'completed', 'cancelled') DEFAULT 'pending',
  special_requests TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS restaurant_settings (
  id VARCHAR(36) PRIMARY KEY,
  setting_key VARCHAR(100) UNIQUE NOT NULL,
  setting_value TEXT,
  description TEXT,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS restaurant_tables (
  table_number INT PRIMARY KEY,
  capacity INT NOT NULL,
  location VARCHAR(255),
  description TEXT,
  is_available BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS promotions (
  id VARCHAR(36) PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  discount_type ENUM('percentage', 'fixed') NOT NULL,
  discount_value DECIMAL(10,2) NOT NULL,
  min_order_amount DECIMAL(10,2),
  valid_from DATE NOT NULL,
  valid_until DATE NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  type ENUM('info', 'success', 'warning', 'error') DEFAULT 'info',
  read_status BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Create indexes for better performance
CREATE INDEX idx_reservations_date_time ON reservations(reservation_date, reservation_time);
CREATE INDEX idx_reservations_customer ON reservations(customer_id);
CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_menu_items_category ON menu_items(category_id);
CREATE INDEX idx_menu_items_available ON menu_items(is_available);
"@

try {
    $createTablesSQL | & mysql -h localhost -u root chola_restaurant 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ Database tables created successfully" -ForegroundColor Green
    } else {
        throw "Table creation failed"
    }
} catch {
    Write-Host "❌ Failed to create database tables" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

# Step 6: Insert sample data
Write-Host ""
Write-Host "[6/6] Inserting sample data..." -ForegroundColor Yellow

$sampleDataSQL = @"
-- Insert menu categories
INSERT IGNORE INTO menu_categories (id, name, description, sort_order) VALUES
('cat-001', 'Biryani', 'Premium biryani collection', 1),
('cat-002', 'Sides', 'Accompaniments and sides', 2),
('cat-003', 'Beverages', 'Drinks and beverages', 3),
('cat-004', 'Desserts', 'Sweet treats and desserts', 4);

-- Insert sample menu items
INSERT IGNORE INTO menu_items (id, category_id, name, description, price, image_url, ingredients, preparation_time, is_available, is_featured, sort_order) VALUES
('item-001', 'cat-001', 'Chola Royal Mutton Biryani', 'Signature mutton biryani with aromatic basmati rice, tender mutton pieces, and royal spices', 850.00, 'https://images.pexels.com/photos/1893556/pexels-photo-1893556.jpeg', '[\"Basmati rice\", \"Mutton\", \"Saffron\", \"Cardamom\", \"Cinnamon\", \"Bay leaves\", \"Onions\", \"Yogurt\"]', 45, true, true, 1),
('item-002', 'cat-001', 'Chola Chicken Biryani', 'Fragrant chicken biryani with marinated chicken, long-grain rice, and traditional spices', 750.00, 'https://images.pexels.com/photos/2474661/pexels-photo-2474661.jpeg', '[\"Basmati rice\", \"Chicken\", \"Garam masala\", \"Turmeric\", \"Ginger-garlic paste\", \"Mint\", \"Coriander\"]', 40, true, true, 2),
('item-003', 'cat-001', 'Chola Fish Biryani', 'Delicate fish biryani with fresh fish, aromatic rice, and coastal spices', 650.00, 'https://images.pexels.com/photos/725991/pexels-photo-725991.jpeg', '[\"Basmati rice\", \"Fresh fish\", \"Coconut milk\", \"Curry leaves\", \"Mustard seeds\", \"Fenugreek\"]', 35, true, false, 3),
('item-004', 'cat-001', 'Chola Vegetable Biryani', 'Aromatic vegetable biryani with mixed vegetables, basmati rice, and royal spices', 550.00, 'https://images.pexels.com/photos/1624487/pexels-photo-1624487.jpeg', '[\"Basmati rice\", \"Mixed vegetables\", \"Cashews\", \"Raisins\", \"Saffron\", \"Garam masala\"]', 30, true, false, 4),
('item-005', 'cat-001', 'Chola Prawn Biryani', 'Luxurious prawn biryani with jumbo prawns, aromatic rice, and coastal flavors', 950.00, 'https://images.pexels.com/photos/5560763/pexels-photo-5560763.jpeg', '[\"Basmati rice\", \"Jumbo prawns\", \"Coconut milk\", \"Curry leaves\", \"Cumin\", \"Coriander powder\"]', 35, true, true, 5),
('item-006', 'cat-001', 'Chola Beef Biryani', 'Rich beef biryani with tender beef pieces, long-grain rice, and robust spices', 800.00, 'https://images.pexels.com/photos/1099680/pexels-photo-1099680.jpeg', '[\"Basmati rice\", \"Beef\", \"Onions\", \"Tomatoes\", \"Garam masala\", \"Red chili powder\", \"Yogurt\"]', 50, true, false, 6),
('item-007', 'cat-002', 'Raita (Yogurt Side)', 'Cooling yogurt raita with cucumber, mint, and spices - perfect with biryani', 120.00, 'https://images.pexels.com/photos/2097090/pexels-photo-2097090.jpeg', '[\"Yogurt\", \"Cucumber\", \"Mint\", \"Cumin powder\", \"Salt\", \"Black pepper\"]', 5, true, false, 1),
('item-008', 'cat-002', 'Chola Special Pickle', 'Traditional mixed pickle with mango, lime, and spices - authentic accompaniment', 80.00, 'https://images.pexels.com/photos/1639557/pexels-photo-1639557.jpeg', '[\"Mango\", \"Lime\", \"Green chilies\", \"Mustard seeds\", \"Fenugreek\", \"Turmeric\"]', 2, true, false, 2),
('item-009', 'cat-002', 'Papad (Crispy Lentil Wafers)', 'Crispy lentil wafers - traditional accompaniment to biryani', 60.00, 'https://images.pexels.com/photos/1683545/pexels-photo-1683545.jpeg', '[\"Lentil flour\", \"Cumin seeds\", \"Black pepper\", \"Salt\", \"Oil\"]', 3, true, false, 3),
('item-010', 'cat-003', 'Chola Special Lassi', 'Creamy sweet lassi with rose water and cardamom - perfect with spicy biryani', 150.00, 'https://images.pexels.com/photos/2147491/pexels-photo-2147491.jpeg', '[\"Yogurt\", \"Sugar\", \"Rose water\", \"Cardamom\", \"Ice\"]', 5, true, true, 1),
('item-011', 'cat-003', 'Fresh Lime Soda', 'Refreshing lime soda with mint and salt - cooling drink for spicy food', 100.00, 'https://images.pexels.com/photos/1893556/pexels-photo-1893556.jpeg', '[\"Fresh lime\", \"Soda water\", \"Mint leaves\", \"Salt\", \"Sugar\", \"Ice\"]', 3, true, false, 2),
('item-012', 'cat-004', 'Chola Royal Kheer', 'Traditional rice pudding with saffron, cardamom, and nuts - perfect ending', 200.00, 'https://images.pexels.com/photos/2474661/pexels-photo-2474661.jpeg', '[\"Rice\", \"Milk\", \"Sugar\", \"Saffron\", \"Cardamom\", \"Almonds\", \"Pistachios\"]', 25, true, true, 1);

-- Insert restaurant tables
INSERT IGNORE INTO restaurant_tables (table_number, capacity, location, description, is_available) VALUES
(1, 2, 'Window Side', 'Cozy table by the window', true),
(2, 4, 'Main Hall', 'Central table in main dining area', true),
(3, 6, 'Main Hall', 'Large family table', true),
(4, 2, 'Corner', 'Private corner table', true),
(5, 4, 'Main Hall', 'Standard dining table', true),
(6, 8, 'VIP Section', 'Premium VIP table', true),
(7, 2, 'Window Side', 'Romantic window table', true),
(8, 4, 'Main Hall', 'Central dining table', true),
(9, 6, 'Main Hall', 'Family dining table', true),
(10, 4, 'Corner', 'Quiet corner table', true),
(11, 2, 'Window Side', 'Window view table', true),
(12, 4, 'Main Hall', 'Standard table', true),
(13, 6, 'Main Hall', 'Large table for groups', true),
(14, 2, 'Corner', 'Intimate corner table', true),
(15, 4, 'Main Hall', 'Central table', true),
(16, 8, 'VIP Section', 'Executive VIP table', true),
(17, 2, 'Window Side', 'Window dining table', true),
(18, 4, 'Main Hall', 'Regular dining table', true),
(19, 6, 'Main Hall', 'Group dining table', true),
(20, 4, 'Corner', 'Private corner table', true);

-- Insert restaurant settings
INSERT IGNORE INTO restaurant_settings (id, setting_key, setting_value, description) VALUES
('setting-001', 'restaurant_name', 'CHOLA Restaurant', 'Restaurant name'),
('setting-002', 'restaurant_address', '123 Main Street, City', 'Restaurant address'),
('setting-003', 'restaurant_phone', '+1-234-567-8900', 'Restaurant phone number'),
('setting-004', 'restaurant_email', 'info@chola-restaurant.com', 'Restaurant email'),
('setting-005', 'opening_hours', '11:00 AM - 11:00 PM', 'Restaurant opening hours'),
('setting-006', 'max_reservation_guests', '20', 'Maximum guests per reservation'),
('setting-007', 'reservation_advance_days', '30', 'Days in advance for reservations'),
('setting-008', 'delivery_radius', '10', 'Delivery radius in kilometers');
"@

try {
    $sampleDataSQL | & mysql -h localhost -u root chola_restaurant 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ Sample data inserted successfully" -ForegroundColor Green
    } else {
        throw "Sample data insertion failed"
    }
} catch {
    Write-Host "❌ Failed to insert sample data" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

# Success message
Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "✅ DATABASE INTEGRATION COMPLETE!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Database: chola_restaurant" -ForegroundColor Cyan
Write-Host "Tables: 9 tables created" -ForegroundColor Cyan
Write-Host "Sample Data: Menu items, categories, tables, settings" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. Start backend server: cd backend; npm start" -ForegroundColor White
Write-Host "2. Start frontend: npm run dev" -ForegroundColor White
Write-Host "3. Test API: curl http://localhost:5000/api/menu" -ForegroundColor White
Write-Host ""
Write-Host "Database is ready for CHOLA Restaurant!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green

Read-Host "Press Enter to continue"