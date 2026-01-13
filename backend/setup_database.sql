-- =====================================================
-- CHOLA RESTAURANT DATABASE SETUP
-- Complete SQL script for XAMPP MySQL
-- =====================================================

-- Create database if it doesn't exist
CREATE DATABASE IF NOT EXISTS chola_restaurant;
USE chola_restaurant;

-- =====================================================
-- 1. USERS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    phone VARCHAR(20),
    role ENUM('customer', 'staff', 'manager', 'admin') DEFAULT 'customer',
    is_active BOOLEAN DEFAULT TRUE,
    email_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- =====================================================
-- 2. MENU CATEGORIES
-- =====================================================
CREATE TABLE IF NOT EXISTS menu_categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    image_url VARCHAR(255),
    sort_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- =====================================================
-- 3. MENU ITEMS
-- =====================================================
CREATE TABLE IF NOT EXISTS menu_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL,
    category_id INT,
    image_url VARCHAR(255),
    is_available BOOLEAN DEFAULT TRUE,
    is_featured BOOLEAN DEFAULT FALSE,
    preparation_time INT DEFAULT 15, -- in minutes
    calories INT,
    allergens TEXT,
    ingredients TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES menu_categories(id) ON DELETE SET NULL
);

-- =====================================================
-- 4. TABLES
-- =====================================================
CREATE TABLE IF NOT EXISTS tables (
    table_number INT PRIMARY KEY,
    capacity INT NOT NULL,
    location VARCHAR(255) NOT NULL,
    description TEXT,
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- =====================================================
-- 5. RESERVATIONS
-- =====================================================
CREATE TABLE IF NOT EXISTS reservations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    table_number INT,
    reservation_date DATE NOT NULL,
    reservation_time TIME NOT NULL,
    party_size INT NOT NULL,
    status ENUM('pending', 'confirmed', 'seated', 'completed', 'cancelled', 'no_show') DEFAULT 'pending',
    special_requests TEXT,
    customer_name VARCHAR(100),
    customer_phone VARCHAR(20),
    customer_email VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (table_number) REFERENCES tables(table_number) ON DELETE CASCADE
);

-- =====================================================
-- 6. ORDERS
-- =====================================================
CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_number VARCHAR(20) UNIQUE NOT NULL,
    user_id INT,
    table_number INT,
    order_type ENUM('dine_in', 'takeaway', 'delivery') DEFAULT 'dine_in',
    status ENUM('pending', 'confirmed', 'preparing', 'ready', 'served', 'completed', 'cancelled') DEFAULT 'pending',
    total_amount DECIMAL(10,2) NOT NULL,
    tax_amount DECIMAL(10,2) DEFAULT 0,
    discount_amount DECIMAL(10,2) DEFAULT 0,
    final_amount DECIMAL(10,2) NOT NULL,
    payment_status ENUM('pending', 'paid', 'refunded') DEFAULT 'pending',
    payment_method ENUM('cash', 'card', 'online') DEFAULT 'cash',
    special_instructions TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (table_number) REFERENCES tables(table_number) ON DELETE SET NULL
);

-- =====================================================
-- 7. ORDER ITEMS
-- =====================================================
CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    menu_item_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    unit_price DECIMAL(10,2) NOT NULL,
    total_price DECIMAL(10,2) NOT NULL,
    special_instructions TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE
);

-- =====================================================
-- 8. ORDER TRACKING
-- =====================================================
CREATE TABLE IF NOT EXISTS order_tracking (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    status ENUM('pending', 'confirmed', 'preparing', 'ready', 'served', 'completed', 'cancelled') NOT NULL,
    notes TEXT,
    updated_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

-- =====================================================
-- 9. REVIEWS
-- =====================================================
CREATE TABLE IF NOT EXISTS reviews (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    order_id INT,
    menu_item_id INT,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL,
    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE SET NULL
);

-- =====================================================
-- 10. FEEDBACK
-- =====================================================
CREATE TABLE IF NOT EXISTS feedback (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    order_id INT,
    feedback_type ENUM('food_quality', 'service', 'ambiance', 'cleanliness', 'other') NOT NULL,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    is_anonymous BOOLEAN DEFAULT FALSE,
    status ENUM('pending', 'reviewed', 'resolved') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
);

-- =====================================================
-- 11. REWARDS SYSTEM
-- =====================================================
CREATE TABLE IF NOT EXISTS reward_tiers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    min_points INT NOT NULL,
    max_points INT,
    discount_percentage DECIMAL(5,2) DEFAULT 0,
    benefits TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_rewards (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    points_earned INT DEFAULT 0,
    points_redeemed INT DEFAULT 0,
    current_points INT DEFAULT 0,
    tier_id INT DEFAULT 1,
    last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (tier_id) REFERENCES reward_tiers(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS reward_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    order_id INT,
    points_earned INT DEFAULT 0,
    points_redeemed INT DEFAULT 0,
    transaction_type ENUM('earned', 'redeemed', 'expired', 'adjusted') NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
);

-- =====================================================
-- 12. PROMOTIONS
-- =====================================================
CREATE TABLE IF NOT EXISTS promotions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    promo_code VARCHAR(20) UNIQUE,
    discount_type ENUM('percentage', 'fixed_amount', 'free_item') NOT NULL,
    discount_value DECIMAL(10,2) NOT NULL,
    min_order_amount DECIMAL(10,2) DEFAULT 0,
    max_discount_amount DECIMAL(10,2),
    usage_limit INT,
    used_count INT DEFAULT 0,
    start_date DATETIME NOT NULL,
    end_date DATETIME NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- =====================================================
-- 13. NOTIFICATIONS
-- =====================================================
CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    title VARCHAR(100) NOT NULL,
    message TEXT NOT NULL,
    type ENUM('order_update', 'promotion', 'reservation', 'reward', 'general') NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    related_id INT, -- Can reference order_id, reservation_id, etc.
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- =====================================================
-- 14. STAFF SCHEDULE
-- =====================================================
CREATE TABLE IF NOT EXISTS staff_schedule (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    work_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    position VARCHAR(50),
    status ENUM('scheduled', 'present', 'absent', 'late') DEFAULT 'scheduled',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- =====================================================
-- 15. ANALYTICS
-- =====================================================
CREATE TABLE IF NOT EXISTS daily_analytics (
    id INT AUTO_INCREMENT PRIMARY KEY,
    date DATE NOT NULL,
    total_orders INT DEFAULT 0,
    total_revenue DECIMAL(10,2) DEFAULT 0,
    total_customers INT DEFAULT 0,
    average_order_value DECIMAL(10,2) DEFAULT 0,
    peak_hour TIME,
    most_popular_item VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_date (date)
);

-- =====================================================
-- INSERT SAMPLE DATA
-- =====================================================

-- Insert sample users
INSERT INTO users (username, email, password_hash, first_name, last_name, phone, role) VALUES
('admin', 'admin@chola.com', '$2b$10$rQZ8K9vQ8K9vQ8K9vQ8K9e', 'Admin', 'User', '1234567890', 'admin'),
('manager1', 'manager@chola.com', '$2b$10$rQZ8K9vQ8K9vQ8K9vQ8K9e', 'John', 'Manager', '1234567891', 'manager'),
('staff1', 'staff@chola.com', '$2b$10$rQZ8K9vQ8K9vQ8K9vQ8K9e', 'Jane', 'Staff', '1234567892', 'staff'),
('customer1', 'customer1@email.com', '$2b$10$rQZ8K9vQ8K9vQ8K9vQ8K9e', 'Alice', 'Customer', '1234567893', 'customer'),
('customer2', 'customer2@email.com', '$2b$10$rQZ8K9vQ8K9vQ8K9vQ8K9e', 'Bob', 'Customer', '1234567894', 'customer');

-- Insert menu categories
INSERT INTO menu_categories (name, description, sort_order) VALUES
('Appetizers', 'Start your meal with our delicious appetizers', 1),
('Main Course', 'Hearty main dishes to satisfy your hunger', 2),
('Desserts', 'Sweet endings to perfect your dining experience', 3),
('Beverages', 'Refreshing drinks and beverages', 4),
('Specials', 'Chef\'s special recommendations', 5);

-- Insert menu items
INSERT INTO menu_items (name, description, price, category_id, is_featured, preparation_time, calories) VALUES
-- Appetizers
('Samosa', 'Crispy fried pastry filled with spiced potatoes', 3.99, 1, TRUE, 10, 150),
('Pakora', 'Mixed vegetable fritters with tamarind chutney', 4.99, 1, FALSE, 12, 180),
('Chicken Tikka', 'Tender chicken marinated in yogurt and spices', 7.99, 1, TRUE, 15, 220),

-- Main Course
('Butter Chicken', 'Creamy tomato curry with tender chicken pieces', 16.99, 2, TRUE, 20, 450),
('Biryani Rice', 'Fragrant basmati rice with spiced meat', 14.99, 2, TRUE, 25, 380),
('Dal Makhani', 'Creamy black lentils slow-cooked to perfection', 12.99, 2, FALSE, 18, 320),
('Tandoori Naan', 'Fresh baked bread from the clay oven', 3.99, 2, FALSE, 8, 120),

-- Desserts
('Gulab Jamun', 'Sweet milk dumplings in rose syrup', 5.99, 3, TRUE, 5, 280),
('Kheer', 'Traditional rice pudding with nuts', 4.99, 3, FALSE, 10, 200),
('Mango Lassi', 'Sweet yogurt drink with fresh mango', 4.99, 4, TRUE, 5, 150),

-- Beverages
('Masala Chai', 'Spiced tea with milk', 2.99, 4, FALSE, 5, 80),
('Mango Lassi', 'Sweet yogurt drink with fresh mango', 4.99, 4, TRUE, 5, 150),
('Fresh Lime Soda', 'Refreshing lime drink', 3.99, 4, FALSE, 3, 50);

-- Insert tables
INSERT INTO tables (table_number, capacity, location, description) VALUES
(1, 2, 'Window Side', 'Cozy table by the window'),
(2, 4, 'Center', 'Central dining area'),
(3, 2, 'Window Side', 'Romantic window seating'),
(4, 6, 'Center', 'Family dining table'),
(5, 2, 'Private Corner', 'Quiet corner table'),
(6, 4, 'Center', 'Main dining area'),
(7, 8, 'VIP Section', 'Premium dining experience'),
(8, 2, 'Window Side', 'Street view seating'),
(9, 4, 'Center', 'Comfortable family table'),
(10, 2, 'Private Corner', 'Intimate dining space'),
(11, 6, 'Center', 'Large group table'),
(12, 2, 'Window Side', 'Garden view table'),
(13, 4, 'Center', 'Main dining area'),
(14, 2, 'Private Corner', 'Quiet dining spot'),
(15, 8, 'VIP Section', 'Executive dining'),
(16, 2, 'Window Side', 'City view table'),
(17, 4, 'Center', 'Family friendly table'),
(18, 6, 'Center', 'Group dining table'),
(19, 2, 'Private Corner', 'Romantic setting'),
(20, 4, 'VIP Section', 'Premium experience');

-- Insert reward tiers
INSERT INTO reward_tiers (name, min_points, max_points, discount_percentage, benefits) VALUES
('Bronze', 0, 99, 0, 'Basic member benefits'),
('Silver', 100, 299, 5, '5% discount on all orders'),
('Gold', 300, 599, 10, '10% discount + priority booking'),
('Platinum', 600, 999, 15, '15% discount + free appetizer'),
('Diamond', 1000, NULL, 20, '20% discount + VIP treatment');

-- Insert sample reservations
INSERT INTO reservations (user_id, table_number, reservation_date, reservation_time, party_size, status, customer_name, customer_phone) VALUES
(4, 1, '2024-02-15', '19:00:00', 2, 'confirmed', 'Alice Customer', '1234567893'),
(5, 4, '2024-02-15', '20:00:00', 4, 'pending', 'Bob Customer', '1234567894'),
(4, 7, '2024-02-16', '18:30:00', 6, 'confirmed', 'Alice Customer', '1234567893');

-- Insert sample orders
INSERT INTO orders (order_number, user_id, table_number, order_type, status, total_amount, final_amount, payment_status) VALUES
('ORD001', 4, 1, 'dine_in', 'completed', 25.97, 25.97, 'paid'),
('ORD002', 5, 4, 'dine_in', 'preparing', 45.95, 45.95, 'paid'),
('ORD003', 4, 7, 'dine_in', 'pending', 32.98, 32.98, 'pending');

-- Insert order items
INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price, total_price) VALUES
(1, 1, 2, 3.99, 7.98), -- 2 Samosas
(1, 4, 1, 16.99, 16.99), -- 1 Butter Chicken
(1, 8, 1, 3.99, 3.99), -- 1 Tandoori Naan
(2, 3, 2, 7.99, 15.98), -- 2 Chicken Tikka
(2, 4, 2, 16.99, 33.98), -- 2 Butter Chicken
(2, 8, 2, 3.99, 7.98), -- 2 Tandoori Naan
(3, 1, 1, 3.99, 3.99), -- 1 Samosa
(3, 5, 1, 14.99, 14.99), -- 1 Biryani Rice
(3, 7, 1, 12.99, 12.99); -- 1 Dal Makhani

-- Insert order tracking
INSERT INTO order_tracking (order_id, status, notes, updated_by) VALUES
(1, 'completed', 'Order served successfully', 2),
(2, 'preparing', 'Food is being prepared', 2),
(3, 'pending', 'Order received', 2);

-- Insert sample reviews
INSERT INTO reviews (user_id, order_id, menu_item_id, rating, comment, is_verified) VALUES
(4, 1, 4, 5, 'Excellent butter chicken!', TRUE),
(4, 1, 1, 4, 'Good samosas', TRUE),
(5, 2, 3, 5, 'Amazing chicken tikka', TRUE);

-- Insert sample feedback
INSERT INTO feedback (user_id, order_id, feedback_type, rating, comment) VALUES
(4, 1, 'food_quality', 5, 'Food was delicious and well-prepared'),
(4, 1, 'service', 4, 'Good service, staff was friendly'),
(5, 2, 'ambiance', 5, 'Great atmosphere and music');

-- Insert user rewards
INSERT INTO user_rewards (user_id, points_earned, current_points, tier_id) VALUES
(4, 50, 50, 1),
(5, 25, 25, 1);

-- Insert reward transactions
INSERT INTO reward_transactions (user_id, order_id, points_earned, transaction_type, description) VALUES
(4, 1, 25, 'earned', 'Points earned from order ORD001'),
(5, 2, 25, 'earned', 'Points earned from order ORD002');

-- Insert sample promotions
INSERT INTO promotions (name, description, promo_code, discount_type, discount_value, min_order_amount, start_date, end_date) VALUES
('Welcome Discount', '10% off your first order', 'WELCOME10', 'percentage', 10.00, 20.00, '2024-01-01 00:00:00', '2024-12-31 23:59:59'),
('Happy Hour', '20% off all appetizers', 'HAPPY20', 'percentage', 20.00, 0.00, '2024-01-01 00:00:00', '2024-12-31 23:59:59'),
('Family Special', '$5 off orders over $50', 'FAMILY5', 'fixed_amount', 5.00, 50.00, '2024-01-01 00:00:00', '2024-12-31 23:59:59');

-- Insert sample notifications
INSERT INTO notifications (user_id, title, message, type, related_id) VALUES
(4, 'Order Ready', 'Your order ORD001 is ready for pickup', 'order_update', 1),
(5, 'New Promotion', 'Check out our new family special!', 'promotion', 3),
(4, 'Reservation Confirmed', 'Your table reservation for 7:00 PM is confirmed', 'reservation', 1);

-- Insert daily analytics
INSERT INTO daily_analytics (date, total_orders, total_revenue, total_customers, average_order_value, peak_hour, most_popular_item) VALUES
('2024-02-14', 15, 450.75, 12, 30.05, '19:00:00', 'Butter Chicken'),
('2024-02-13', 22, 680.50, 18, 30.93, '20:00:00', 'Biryani Rice'),
('2024-02-12', 18, 520.25, 15, 28.90, '19:30:00', 'Chicken Tikka');

-- =====================================================
-- CREATE INDEXES FOR BETTER PERFORMANCE
-- =====================================================

-- User indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_role ON users(role);

-- Order indexes
CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_created_at ON orders(created_at);
CREATE INDEX idx_orders_order_number ON orders(order_number);

-- Reservation indexes
CREATE INDEX idx_reservations_user_id ON reservations(user_id);
CREATE INDEX idx_reservations_date ON reservations(reservation_date);
CREATE INDEX idx_reservations_status ON reservations(status);

-- Menu item indexes
CREATE INDEX idx_menu_items_category ON menu_items(category_id);
CREATE INDEX idx_menu_items_available ON menu_items(is_available);

-- Review indexes
CREATE INDEX idx_reviews_user_id ON reviews(user_id);
CREATE INDEX idx_reviews_menu_item_id ON reviews(menu_item_id);
CREATE INDEX idx_reviews_rating ON reviews(rating);

-- Notification indexes
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_is_read ON notifications(is_read);

-- =====================================================
-- COMPLETION MESSAGE
-- =====================================================

SELECT 'Database setup completed successfully!' as message;
SELECT 'Total tables created: 15' as tables_created;
SELECT 'Sample data inserted successfully!' as data_inserted;
