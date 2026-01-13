-- =====================================================
-- CHOLA RESTAURANT - COMPLETE DATABASE SETUP
-- Comprehensive SQL script with sample data
-- Based on project analysis of all route files
-- =====================================================

-- Create database if it doesn't exist
CREATE DATABASE IF NOT EXISTS chola_restaurant;
USE chola_restaurant;

-- =====================================================
-- 1. USERS TABLE (with UUID support)
-- =====================================================
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) PRIMARY KEY,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    address TEXT,
    role ENUM('customer', 'manager', 'staff', 'delivery', 'admin') DEFAULT 'customer',
    is_active BOOLEAN DEFAULT TRUE,
    reward_coins INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- =====================================================
-- 2. CATEGORIES TABLE (Menu Categories)
-- =====================================================
CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    image_url VARCHAR(255),
    sort_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- =====================================================
-- 3. MENU ITEMS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS menu_items (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL,
    category_id VARCHAR(36),
    image_url VARCHAR(255),
    is_available BOOLEAN DEFAULT TRUE,
    is_featured BOOLEAN DEFAULT FALSE,
    ingredients JSON,
    preparation_time INT DEFAULT 15,
    calories INT,
    allergens JSON,
    nutritional_info JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

-- =====================================================
-- 4. RESTAURANT TABLES
-- =====================================================
CREATE TABLE IF NOT EXISTS restaurant_tables (
    table_number INT PRIMARY KEY,
    capacity INT NOT NULL,
    location VARCHAR(255) NOT NULL,
    description TEXT,
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- =====================================================
-- 5. RESERVATIONS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS reservations (
    id VARCHAR(36) PRIMARY KEY,
    customer_id VARCHAR(36),
    customer_name VARCHAR(100),
    customer_phone VARCHAR(20),
    customer_email VARCHAR(100),
    reservation_date DATE NOT NULL,
    reservation_time TIME NOT NULL,
    guests INT NOT NULL,
    table_number INT,
    special_requests TEXT,
    status ENUM('pending', 'confirmed', 'seated', 'completed', 'cancelled', 'no-show') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (table_number) REFERENCES restaurant_tables(table_number) ON DELETE SET NULL
);

-- =====================================================
-- 6. ORDERS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(36) PRIMARY KEY,
    customer_id VARCHAR(36),
    customer_name VARCHAR(100),
    customer_phone VARCHAR(20),
    customer_email VARCHAR(100),
    total DECIMAL(10,2) NOT NULL,
    discount DECIMAL(10,2) DEFAULT 0,
    type ENUM('delivery', 'takeout', 'dine-in') DEFAULT 'dine-in',
    payment_method ENUM('cash', 'card', 'wallet') DEFAULT 'cash',
    payment_status ENUM('pending', 'paid', 'refunded') DEFAULT 'pending',
    delivery_address TEXT,
    table_number INT,
    special_instructions TEXT,
    promo_code_id VARCHAR(36),
    coins_earned INT DEFAULT 0,
    status ENUM('pending', 'confirmed', 'preparing', 'ready', 'out-for-delivery', 'delivered', 'completed', 'cancelled') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (table_number) REFERENCES restaurant_tables(table_number) ON DELETE SET NULL
);

-- =====================================================
-- 7. ORDER ITEMS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS order_items (
    id VARCHAR(36) PRIMARY KEY,
    order_id VARCHAR(36) NOT NULL,
    menu_item_id VARCHAR(36),
    menu_item_name VARCHAR(100) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE SET NULL
);

-- =====================================================
-- 8. ORDER TRACKING TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS order_tracking (
    id VARCHAR(36) PRIMARY KEY,
    order_id VARCHAR(36) NOT NULL,
    status ENUM('pending', 'confirmed', 'preparing', 'ready', 'out-for-delivery', 'delivered', 'completed', 'cancelled') NOT NULL,
    status_message TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- =====================================================
-- 9. REVIEWS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS reviews (
    id VARCHAR(36) PRIMARY KEY,
    customer_id VARCHAR(36) NOT NULL,
    customer_name VARCHAR(100) NOT NULL,
    order_id VARCHAR(36),
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    type ENUM('food', 'service', 'overall') NOT NULL,
    is_verified BOOLEAN DEFAULT FALSE,
    manager_response TEXT,
    response_date TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
);

-- =====================================================
-- 10. FEEDBACK TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS feedback (
    id VARCHAR(36) PRIMARY KEY,
    order_id VARCHAR(36) NOT NULL,
    customer_id VARCHAR(36) NOT NULL,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    feedback_type ENUM('food_quality', 'service', 'delivery', 'overall') DEFAULT 'overall',
    coins_awarded INT DEFAULT 0,
    status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
    manager_response TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE
);

-- =====================================================
-- 11. FEEDBACK IMAGES TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS feedback_images (
    id VARCHAR(36) PRIMARY KEY,
    feedback_id VARCHAR(36) NOT NULL,
    image_url VARCHAR(255) NOT NULL,
    image_name VARCHAR(255) NOT NULL,
    image_size INT,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (feedback_id) REFERENCES feedback(id) ON DELETE CASCADE
);

-- =====================================================
-- 12. FEEDBACK REWARDS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS feedback_rewards (
    id VARCHAR(36) PRIMARY KEY,
    feedback_id VARCHAR(36) NOT NULL,
    customer_id VARCHAR(36) NOT NULL,
    coins_awarded INT NOT NULL,
    reward_type VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (feedback_id) REFERENCES feedback(id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE
);

-- =====================================================
-- 13. NOTIFICATIONS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36),
    title VARCHAR(100) NOT NULL,
    message TEXT NOT NULL,
    type ENUM('order', 'reservation', 'feedback_request', 'success', 'order_update', 'promotion', 'reward', 'general') NOT NULL,
    order_id VARCHAR(36),
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
);

-- =====================================================
-- 14. REWARD CATEGORIES TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS reward_categories (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    color VARCHAR(7) DEFAULT '#FFD700',
    icon VARCHAR(50) DEFAULT 'gift',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- =====================================================
-- 15. REWARD ITEMS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS reward_items (
    id VARCHAR(36) PRIMARY KEY,
    category_id VARCHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    cost_coins INT NOT NULL,
    discount_type ENUM('percentage', 'fixed', 'free_item') NOT NULL,
    discount_value DECIMAL(10,2) NOT NULL,
    minimum_order DECIMAL(10,2) DEFAULT 0,
    maximum_discount DECIMAL(10,2),
    valid_from DATETIME NULL,
    valid_to DATETIME NULL,
    usage_limit INT,
    used_count INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    image_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES reward_categories(id) ON DELETE CASCADE
);

-- =====================================================
-- 16. REWARD REDEMPTIONS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS reward_redemptions (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    item_id VARCHAR(36) NOT NULL,
    coins_used INT NOT NULL,
    redemption_type ENUM('discount', 'free_item', 'special_offer') NOT NULL,
    status ENUM('active', 'used', 'expired', 'cancelled') DEFAULT 'active',
    expires_at TIMESTAMP NOT NULL,
    applied_at TIMESTAMP NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES reward_items(id) ON DELETE CASCADE
);

-- =====================================================
-- 17. PROMOTIONS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS promotions (
    id VARCHAR(36) PRIMARY KEY,
    title VARCHAR(100) NOT NULL,
    description TEXT,
    promo_code VARCHAR(20) UNIQUE,
    discount_type ENUM('percentage', 'fixed', 'free_item') NOT NULL,
    discount_value DECIMAL(10,2) NOT NULL,
    minimum_order DECIMAL(10,2) DEFAULT 0,
    maximum_discount DECIMAL(10,2),
    usage_limit INT,
    used_count INT DEFAULT 0,
    valid_from DATETIME NOT NULL,
    valid_to DATETIME NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- =====================================================
-- 18. PROMO CODE USAGE TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS promo_code_usage (
    id VARCHAR(36) PRIMARY KEY,
    promotion_id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    order_id VARCHAR(36) NOT NULL,
    discount_applied DECIMAL(10,2) NOT NULL,
    used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (promotion_id) REFERENCES promotions(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- =====================================================
-- 19. COIN TRANSACTIONS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS coin_transactions (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    transaction_type ENUM('earned', 'spent', 'expired', 'adjusted') NOT NULL,
    amount INT NOT NULL,
    source ENUM('order', 'review', 'referral', 'bonus', 'reward', 'feedback_submission') NOT NULL,
    source_id VARCHAR(36),
    order_id VARCHAR(36),
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
);

-- =====================================================
-- 20. STAFF SCHEDULE TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS staff_schedule (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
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
-- 21. DAILY ANALYTICS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS daily_analytics (
    id VARCHAR(36) PRIMARY KEY,
    date DATE NOT NULL UNIQUE,
    total_orders INT DEFAULT 0,
    total_revenue DECIMAL(10,2) DEFAULT 0,
    total_customers INT DEFAULT 0,
    average_order_value DECIMAL(10,2) DEFAULT 0,
    peak_hour TIME,
    most_popular_item VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- =====================================================
-- CREATE INDEXES FOR PERFORMANCE
-- =====================================================

-- User indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_reward_coins ON users(reward_coins);

-- Order indexes
CREATE INDEX idx_orders_customer_id ON orders(customer_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_created_at ON orders(created_at);
CREATE INDEX idx_orders_type ON orders(type);

-- Reservation indexes
CREATE INDEX idx_reservations_customer_id ON reservations(customer_id);
CREATE INDEX idx_reservations_date ON reservations(reservation_date);
CREATE INDEX idx_reservations_status ON reservations(status);

-- Menu item indexes
CREATE INDEX idx_menu_items_category ON menu_items(category_id);
CREATE INDEX idx_menu_items_available ON menu_items(is_available);
CREATE INDEX idx_menu_items_featured ON menu_items(is_featured);

-- Review indexes
CREATE INDEX idx_reviews_customer_id ON reviews(customer_id);
CREATE INDEX idx_reviews_rating ON reviews(rating);
CREATE INDEX idx_reviews_type ON reviews(type);

-- Feedback indexes
CREATE INDEX idx_feedback_order_id ON feedback(order_id);
CREATE INDEX idx_feedback_customer_id ON feedback(customer_id);
CREATE INDEX idx_feedback_status ON feedback(status);

-- Notification indexes
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_is_read ON notifications(is_read);
CREATE INDEX idx_notifications_type ON notifications(type);

-- Reward indexes
CREATE INDEX idx_reward_items_category ON reward_items(category_id);
CREATE INDEX idx_reward_items_active ON reward_items(is_active);
CREATE INDEX idx_reward_redemptions_user ON reward_redemptions(user_id);

-- Promo indexes
CREATE INDEX idx_promotions_code ON promotions(promo_code);
CREATE INDEX idx_promotions_active ON promotions(is_active);

-- =====================================================
-- INSERT SAMPLE DATA
-- =====================================================

-- Insert sample users
INSERT INTO users (id, email, password, name, phone, address, role, reward_coins) VALUES
('550e8400-e29b-41d4-a716-446655440001', 'admin@chola.com', '$2b$10$rQZ8K9vQ8K9vQ8K9vQ8K9e', 'Admin User', '0112345678', '123 Main Street, Colombo', 'admin', 0),
('550e8400-e29b-41d4-a716-446655440002', 'manager@chola.com', '$2b$10$rQZ8K9vQ8K9vQ8K9vQ8K9e', 'Rajesh Kumar', '0112345679', '456 Manager Lane, Colombo', 'manager', 0),
('550e8400-e29b-41d4-a716-446655440003', 'staff@chola.com', '$2b$10$rQZ8K9vQ8K9vQ8K9vQ8K9e', 'Priya Sharma', '0112345680', '789 Staff Street, Colombo', 'staff', 0),
('550e8400-e29b-41d4-a716-446655440004', 'delivery@chola.com', '$2b$10$rQZ8K9vQ8K9vQ8K9vQ8K9e', 'Suresh Patel', '0112345681', '321 Delivery Road, Colombo', 'delivery', 0),
('550e8400-e29b-41d4-a716-446655440005', 'customer1@email.com', '$2b$10$rQZ8K9vQ8K9vQ8K9vQ8K9e', 'Anjali Singh', '0112345682', '555 Customer Avenue, Colombo', 'customer', 150),
('550e8400-e29b-41d4-a716-446655440006', 'customer2@email.com', '$2b$10$rQZ8K9vQ8K9vQ8K9vQ8K9e', 'Vikram Reddy', '0112345683', '777 Customer Street, Colombo', 'customer', 75),
('550e8400-e29b-41d4-a716-446655440007', 'customer3@email.com', '$2b$10$rQZ8K9vQ8K9vQ8K9vQ8K9e', 'Meera Fernando', '0112345684', '999 Customer Lane, Colombo', 'customer', 200);

-- Insert menu categories
INSERT INTO categories (id, name, description, sort_order) VALUES
('cat-001', 'Appetizers', 'Start your meal with our delicious appetizers', 1),
('cat-002', 'Main Course', 'Hearty main dishes to satisfy your hunger', 2),
('cat-003', 'Rice & Biryani', 'Fragrant rice dishes and biryanis', 3),
('cat-004', 'Bread & Roti', 'Fresh baked breads and rotis', 4),
('cat-005', 'Desserts', 'Sweet endings to perfect your dining experience', 5),
('cat-006', 'Beverages', 'Refreshing drinks and beverages', 6),
('cat-007', 'Specials', 'Chef\'s special recommendations', 7);

-- Insert menu items
INSERT INTO menu_items (id, name, description, price, category_id, is_featured, preparation_time, calories, ingredients, allergens) VALUES
-- Appetizers
('item-001', 'Samosa', 'Crispy fried pastry filled with spiced potatoes and peas', 3.99, 'cat-001', TRUE, 10, 150, '["Potatoes", "Peas", "Onions", "Spices", "Flour"]', '["Gluten", "Wheat"]'),
('item-002', 'Chicken Pakora', 'Tender chicken pieces marinated in spices and deep-fried', 5.99, 'cat-001', TRUE, 12, 220, '["Chicken", "Chickpea flour", "Spices", "Oil"]', '["Gluten"]'),
('item-003', 'Paneer Tikka', 'Cottage cheese cubes marinated in yogurt and spices', 6.99, 'cat-001', FALSE, 15, 180, '["Paneer", "Yogurt", "Spices", "Bell peppers"]', '["Dairy"]'),
('item-004', 'Fish Pakora', 'Fresh fish pieces coated in spiced batter and fried', 7.99, 'cat-001', TRUE, 12, 200, '["Fish", "Chickpea flour", "Spices", "Oil"]', '["Fish", "Gluten"]'),

-- Main Course
('item-005', 'Butter Chicken', 'Tender chicken in creamy tomato curry with butter', 16.99, 'cat-002', TRUE, 20, 450, '["Chicken", "Tomatoes", "Cream", "Butter", "Spices"]', '["Dairy"]'),
('item-006', 'Chicken Curry', 'Traditional chicken curry with aromatic spices', 14.99, 'cat-002', FALSE, 18, 380, '["Chicken", "Onions", "Tomatoes", "Spices", "Oil"]', '[]'),
('item-007', 'Dal Makhani', 'Creamy black lentils slow-cooked to perfection', 12.99, 'cat-002', TRUE, 15, 320, '["Black lentils", "Kidney beans", "Cream", "Butter", "Spices"]', '["Dairy"]'),
('item-008', 'Lamb Biryani', 'Fragrant basmati rice with tender lamb pieces', 18.99, 'cat-002', TRUE, 25, 520, '["Lamb", "Basmati rice", "Spices", "Saffron", "Yogurt"]', '["Dairy"]'),
('item-009', 'Palak Paneer', 'Cottage cheese in creamy spinach curry', 13.99, 'cat-002', FALSE, 15, 280, '["Paneer", "Spinach", "Cream", "Spices", "Onions"]', '["Dairy"]'),

-- Rice & Biryani
('item-010', 'Chicken Biryani', 'Fragrant basmati rice with spiced chicken', 15.99, 'cat-003', TRUE, 25, 480, '["Chicken", "Basmati rice", "Spices", "Saffron", "Yogurt"]', '["Dairy"]'),
('item-011', 'Vegetable Biryani', 'Mixed vegetables with aromatic basmati rice', 12.99, 'cat-003', FALSE, 20, 350, '["Mixed vegetables", "Basmati rice", "Spices", "Saffron"]', '[]'),
('item-012', 'Jeera Rice', 'Basmati rice flavored with cumin seeds', 4.99, 'cat-003', FALSE, 10, 200, '["Basmati rice", "Cumin seeds", "Oil", "Salt"]', '[]'),

-- Bread & Roti
('item-013', 'Naan', 'Soft leavened bread baked in tandoor', 3.99, 'cat-004', TRUE, 8, 120, '["Flour", "Yogurt", "Yeast", "Oil"]', '["Gluten", "Dairy"]'),
('item-014', 'Garlic Naan', 'Naan bread topped with garlic and herbs', 4.99, 'cat-004', TRUE, 8, 140, '["Flour", "Yogurt", "Garlic", "Herbs", "Oil"]', '["Gluten", "Dairy"]'),
('item-015', 'Roti', 'Whole wheat flatbread', 2.99, 'cat-004', FALSE, 5, 80, '["Whole wheat flour", "Water", "Oil"]', '["Gluten"]'),

-- Desserts
('item-016', 'Gulab Jamun', 'Sweet milk dumplings in rose syrup', 5.99, 'cat-005', TRUE, 5, 280, '["Milk powder", "Flour", "Sugar", "Rose water", "Cardamom"]', '["Dairy", "Gluten"]'),
('item-017', 'Kheer', 'Traditional rice pudding with nuts', 4.99, 'cat-005', FALSE, 10, 200, '["Rice", "Milk", "Sugar", "Nuts", "Cardamom"]', '["Dairy", "Nuts"]'),
('item-018', 'Ras Malai', 'Cottage cheese dumplings in sweetened milk', 6.99, 'cat-005', TRUE, 8, 250, '["Cottage cheese", "Milk", "Sugar", "Saffron", "Cardamom"]', '["Dairy"]'),

-- Beverages
('item-019', 'Mango Lassi', 'Sweet yogurt drink with fresh mango', 4.99, 'cat-006', TRUE, 5, 150, '["Yogurt", "Mango", "Sugar", "Cardamom"]', '["Dairy"]'),
('item-020', 'Masala Chai', 'Spiced tea with milk', 2.99, 'cat-006', FALSE, 5, 80, '["Tea leaves", "Milk", "Spices", "Sugar"]', '["Dairy"]'),
('item-021', 'Fresh Lime Soda', 'Refreshing lime drink', 3.99, 'cat-006', FALSE, 3, 50, '["Lime", "Soda water", "Sugar", "Salt"]', '[]');

-- Insert restaurant tables
INSERT INTO restaurant_tables (table_number, capacity, location, description) VALUES
(1, 2, 'Window Side', 'Cozy table by the window with garden view'),
(2, 4, 'Center', 'Central dining area with good ambiance'),
(3, 2, 'Window Side', 'Romantic window seating'),
(4, 6, 'Center', 'Family dining table for large groups'),
(5, 2, 'Private Corner', 'Quiet corner table for intimate dining'),
(6, 4, 'Center', 'Main dining area table'),
(7, 8, 'VIP Section', 'Premium dining experience with exclusive service'),
(8, 2, 'Window Side', 'Street view seating'),
(9, 4, 'Center', 'Comfortable family table'),
(10, 2, 'Private Corner', 'Intimate dining space'),
(11, 6, 'Center', 'Large group table'),
(12, 2, 'Window Side', 'Garden view table'),
(13, 4, 'Center', 'Main dining area'),
(14, 2, 'Private Corner', 'Quiet dining spot'),
(15, 8, 'VIP Section', 'Executive dining table'),
(16, 2, 'Window Side', 'City view table'),
(17, 4, 'Center', 'Family friendly table'),
(18, 6, 'Center', 'Group dining table'),
(19, 2, 'Private Corner', 'Romantic setting'),
(20, 4, 'VIP Section', 'Premium experience table');

-- Insert sample reservations
INSERT INTO reservations (id, customer_id, customer_name, customer_phone, customer_email, reservation_date, reservation_time, guests, table_number, status, special_requests) VALUES
('res-001', '550e8400-e29b-41d4-a716-446655440005', 'Anjali Singh', '0112345682', 'customer1@email.com', '2024-02-15', '19:00:00', 2, 1, 'confirmed', 'Anniversary dinner, please arrange flowers'),
('res-002', '550e8400-e29b-41d4-a716-446655440006', 'Vikram Reddy', '0112345683', 'customer2@email.com', '2024-02-15', '20:00:00', 4, 4, 'pending', 'Birthday celebration'),
('res-003', '550e8400-e29b-41d4-a716-446655440007', 'Meera Fernando', '0112345684', 'customer3@email.com', '2024-02-16', '18:30:00', 6, 7, 'confirmed', 'Business dinner with clients'),
('res-004', NULL, 'John Smith', '0112345685', 'john@email.com', '2024-02-16', '19:30:00', 2, 3, 'pending', 'First time visiting, vegetarian options needed');

-- Insert sample orders
INSERT INTO orders (id, customer_id, customer_name, customer_phone, customer_email, total, type, payment_method, payment_status, table_number, status, coins_earned) VALUES
('order-001', '550e8400-e29b-41d4-a716-446655440005', 'Anjali Singh', '0112345682', 'customer1@email.com', 25.97, 'dine-in', 'card', 'paid', 1, 'completed', 12),
('order-002', '550e8400-e29b-41d4-a716-446655440006', 'Vikram Reddy', '0112345683', 'customer2@email.com', 45.95, 'dine-in', 'card', 'paid', 4, 'preparing', 22),
('order-003', '550e8400-e29b-41d4-a716-446655440007', 'Meera Fernando', '0112345684', 'customer3@email.com', 32.98, 'delivery', 'cash', 'pending', NULL, 'pending', 16),
('order-004', NULL, 'Guest Customer', '0112345686', 'guest@email.com', 18.97, 'takeout', 'cash', 'paid', NULL, 'completed', 0);

-- Insert order items
INSERT INTO order_items (id, order_id, menu_item_id, menu_item_name, price, quantity, notes) VALUES
-- Order 1 items
('oi-001', 'order-001', 'item-001', 'Samosa', 3.99, 2, 'Extra spicy'),
('oi-002', 'order-001', 'item-005', 'Butter Chicken', 16.99, 1, 'Medium spicy'),
('oi-003', 'order-001', 'item-013', 'Naan', 3.99, 1, 'Garlic naan preferred'),

-- Order 2 items
('oi-004', 'order-002', 'item-002', 'Chicken Pakora', 5.99, 2, ''),
('oi-005', 'order-002', 'item-005', 'Butter Chicken', 16.99, 2, 'One mild, one spicy'),
('oi-006', 'order-002', 'item-013', 'Naan', 3.99, 2, ''),

-- Order 3 items
('oi-007', 'order-003', 'item-001', 'Samosa', 3.99, 1, ''),
('oi-008', 'order-003', 'item-010', 'Chicken Biryani', 15.99, 1, 'Extra raita'),
('oi-009', 'order-003', 'item-007', 'Dal Makhani', 12.99, 1, ''),

-- Order 4 items
('oi-010', 'order-004', 'item-016', 'Gulab Jamun', 5.99, 2, ''),
('oi-011', 'order-004', 'item-019', 'Mango Lassi', 4.99, 1, ''),
('oi-012', 'order-004', 'item-020', 'Masala Chai', 2.99, 2, '');

-- Insert order tracking
INSERT INTO order_tracking (id, order_id, status, status_message) VALUES
('ot-001', 'order-001', 'completed', 'Order served successfully'),
('ot-002', 'order-002', 'preparing', 'Food is being prepared in the kitchen'),
('ot-003', 'order-003', 'pending', 'Order received and is being processed'),
('ot-004', 'order-004', 'completed', 'Takeout order ready for pickup');

-- Insert sample reviews
INSERT INTO reviews (id, customer_id, customer_name, order_id, rating, comment, type, is_verified, manager_response) VALUES
('rev-001', '550e8400-e29b-41d4-a716-446655440005', 'Anjali Singh', 'order-001', 5, 'Excellent food and service! The butter chicken was amazing.', 'overall', TRUE, 'Thank you for your wonderful feedback! We are delighted you enjoyed your meal.'),
('rev-002', '550e8400-e29b-41d4-a716-446655440005', 'Anjali Singh', 'order-001', 5, 'The samosas were perfectly crispy and flavorful.', 'food', TRUE, 'We are glad you loved our samosas!'),
('rev-003', '550e8400-e29b-41d4-a716-446655440006', 'Vikram Reddy', 'order-002', 4, 'Good food, friendly staff. Will definitely come back.', 'overall', TRUE, 'Thank you for choosing us! We look forward to serving you again.'),
('rev-004', '550e8400-e29b-41d4-a716-446655440007', 'Meera Fernando', NULL, 5, 'Outstanding service and delicious food every time!', 'service', TRUE, 'We appreciate your continued support!');

-- Insert sample feedback
INSERT INTO feedback (id, order_id, customer_id, rating, comment, feedback_type, coins_awarded, status) VALUES
('fb-001', 'order-001', '550e8400-e29b-41d4-a716-446655440005', 5, 'Amazing experience! Food was delicious and service was excellent.', 'overall', 15, 'approved'),
('fb-002', 'order-002', '550e8400-e29b-41d4-a716-446655440006', 4, 'Good food quality, could improve on delivery time.', 'food_quality', 12, 'approved'),
('fb-003', 'order-004', '550e8400-e29b-41d4-a716-446655440005', 5, 'Perfect takeout experience!', 'overall', 10, 'approved');

-- Insert feedback images
INSERT INTO feedback_images (id, feedback_id, image_url, image_name, image_size) VALUES
('fi-001', 'fb-001', '/uploads/feedback/feedback-1758832787233-336641004.png', 'food-photo-1.jpg', 1024000),
('fi-002', 'fb-001', '/uploads/feedback/feedback-1758856946726-710205576.png', 'restaurant-interior.jpg', 2048000),
('fi-003', 'fb-002', '/uploads/feedback/feedback-1758866400983-178379540.png', 'delivery-food.jpg', 1536000);

-- Insert feedback rewards
INSERT INTO feedback_rewards (id, feedback_id, customer_id, coins_awarded, reward_type) VALUES
('fr-001', 'fb-001', '550e8400-e29b-41d4-a716-446655440005', 15, 'feedback_submission'),
('fr-002', 'fb-002', '550e8400-e29b-41d4-a716-446655440006', 12, 'feedback_submission'),
('fr-003', 'fb-003', '550e8400-e29b-41d4-a716-446655440005', 10, 'feedback_submission');

-- Insert notifications
INSERT INTO notifications (id, user_id, title, message, type, order_id) VALUES
('not-001', '550e8400-e29b-41d4-a716-446655440005', 'Order Ready', 'Your order #001 is ready for pickup', 'order', 'order-001'),
('not-002', '550e8400-e29b-41d4-a716-446655440006', 'Order Update', 'Your order #002 is being prepared', 'order_update', 'order-002'),
('not-003', '550e8400-e29b-41d4-a716-446655440005', 'Feedback Request', 'Please share your feedback for order #001', 'feedback_request', 'order-001'),
('not-004', '550e8400-e29b-41d4-a716-446655440005', 'Reservation Confirmed', 'Your table reservation for 7:00 PM is confirmed', 'reservation', NULL);

-- Insert reward categories
INSERT INTO reward_categories (id, name, description, color, icon) VALUES
('rc-001', 'Discounts', 'Money-saving rewards', '#FF6B6B', 'percent'),
('rc-002', 'Free Items', 'Complimentary food items', '#4ECDC4', 'gift'),
('rc-003', 'Special Offers', 'Exclusive deals and promotions', '#45B7D1', 'star'),
('rc-004', 'VIP Benefits', 'Premium customer perks', '#96CEB4', 'crown');

-- Insert reward items
INSERT INTO reward_items (id, category_id, name, description, cost_coins, discount_type, discount_value, minimum_order, maximum_discount, valid_from, valid_to, usage_limit, is_active) VALUES
('ri-001', 'rc-001', '10% Off Next Order', 'Get 10% discount on your next order', 50, 'percentage', 10.00, 20.00, 5.00, '2024-01-01 00:00:00', '2024-12-31 23:59:59', 100, TRUE),
('ri-002', 'rc-001', 'LKR 5 Off Order', 'Get LKR 5 off any order over LKR 30', 30, 'fixed', 5.00, 30.00, 5.00, '2024-01-01 00:00:00', '2024-12-31 23:59:59', 200, TRUE),
('ri-003', 'rc-002', 'Free Samosa', 'Get a free samosa with your order', 25, 'free_item', 3.99, 15.00, 3.99, '2024-01-01 00:00:00', '2024-12-31 23:59:59', 150, TRUE),
('ri-004', 'rc-002', 'Free Mango Lassi', 'Get a free mango lassi with your order', 35, 'free_item', 4.99, 20.00, 4.99, '2024-01-01 00:00:00', '2024-12-31 23:59:59', 100, TRUE),
('ri-005', 'rc-003', '15% Off Weekend Special', 'Get 15% off on weekend orders', 75, 'percentage', 15.00, 40.00, 10.00, '2024-01-01 00:00:00', '2024-12-31 23:59:59', 50, TRUE),
('ri-006', 'rc-004', 'VIP Table Reservation', 'Priority table reservation for any time', 100, 'free_item', 0.00, 0.00, 0.00, '2024-01-01 00:00:00', '2024-12-31 23:59:59', 25, TRUE);

-- Insert reward redemptions
INSERT INTO reward_redemptions (id, user_id, item_id, coins_used, redemption_type, status, expires_at, description) VALUES
('rr-001', '550e8400-e29b-41d4-a716-446655440005', 'ri-001', 50, 'discount', 'active', '2024-03-15 23:59:59', 'Redeemed: 10% Off Next Order'),
('rr-002', '550e8400-e29b-41d4-a716-446655440005', 'ri-003', 25, 'free_item', 'used', '2024-02-28 23:59:59', 'Redeemed: Free Samosa'),
('rr-003', '550e8400-e29b-41d4-a716-446655440006', 'ri-002', 30, 'discount', 'active', '2024-03-10 23:59:59', 'Redeemed: LKR 5 Off Order');

-- Insert promotions
INSERT INTO promotions (id, title, description, promo_code, discount_type, discount_value, minimum_order, maximum_discount, usage_limit, used_count, valid_from, valid_to, is_active) VALUES
('promo-001', 'Welcome Discount', '10% off your first order', 'WELCOME10', 'percentage', 10.00, 20.00, 5.00, 100, 15, '2024-01-01 00:00:00', '2024-12-31 23:59:59', TRUE),
('promo-002', 'Happy Hour Special', '20% off all appetizers', 'HAPPY20', 'percentage', 20.00, 0.00, 10.00, 200, 45, '2024-01-01 00:00:00', '2024-12-31 23:59:59', TRUE),
('promo-003', 'Family Special', 'LKR 10 off orders over LKR 50', 'FAMILY10', 'fixed', 10.00, 50.00, 10.00, 150, 30, '2024-01-01 00:00:00', '2024-12-31 23:59:59', TRUE),
('promo-004', 'Weekend Delight', '15% off weekend orders', 'WEEKEND15', 'percentage', 15.00, 30.00, 8.00, 100, 20, '2024-01-01 00:00:00', '2024-12-31 23:59:59', TRUE);

-- Insert promo code usage
INSERT INTO promo_code_usage (id, promotion_id, user_id, order_id, discount_applied) VALUES
('pcu-001', 'promo-001', '550e8400-e29b-41d4-a716-446655440005', 'order-001', 2.60),
('pcu-002', 'promo-002', '550e8400-e29b-41d4-a716-446655440006', 'order-002', 2.40),
('pcu-003', 'promo-003', '550e8400-e29b-41d4-a716-446655440007', 'order-003', 10.00);

-- Insert coin transactions
INSERT INTO coin_transactions (id, user_id, transaction_type, amount, source, source_id, order_id, description) VALUES
('ct-001', '550e8400-e29b-41d4-a716-446655440005', 'earned', 12, 'order', 'order-001', 'order-001', 'Coins earned from order completion'),
('ct-002', '550e8400-e29b-41d4-a716-446655440005', 'earned', 15, 'feedback_submission', 'fb-001', 'order-001', 'Coins earned from feedback submission'),
('ct-003', '550e8400-e29b-41d4-a716-446655440005', 'spent', 50, 'reward', 'ri-001', NULL, 'Redeemed: 10% Off Next Order'),
('ct-004', '550e8400-e29b-41d4-a716-446655440006', 'earned', 22, 'order', 'order-002', 'order-002', 'Coins earned from order completion'),
('ct-005', '550e8400-e29b-41d4-a716-446655440006', 'earned', 12, 'feedback_submission', 'fb-002', 'order-002', 'Coins earned from feedback submission'),
('ct-006', '550e8400-e29b-41d4-a716-446655440006', 'spent', 30, 'reward', 'ri-002', NULL, 'Redeemed: LKR 5 Off Order'),
('ct-007', '550e8400-e29b-41d4-a716-446655440007', 'earned', 16, 'order', 'order-003', 'order-003', 'Coins earned from order completion');

-- Insert staff schedule
INSERT INTO staff_schedule (id, user_id, work_date, start_time, end_time, position, status) VALUES
('ss-001', '550e8400-e29b-41d4-a716-446655440003', '2024-02-15', '09:00:00', '17:00:00', 'Server', 'present'),
('ss-002', '550e8400-e29b-41d4-a716-446655440004', '2024-02-15', '10:00:00', '18:00:00', 'Delivery', 'present'),
('ss-003', '550e8400-e29b-41d4-a716-446655440003', '2024-02-16', '09:00:00', '17:00:00', 'Server', 'scheduled'),
('ss-004', '550e8400-e29b-41d4-a716-446655440004', '2024-02-16', '10:00:00', '18:00:00', 'Delivery', 'scheduled');

-- Insert daily analytics
INSERT INTO daily_analytics (id, date, total_orders, total_revenue, total_customers, average_order_value, peak_hour, most_popular_item) VALUES
('da-001', '2024-02-14', 15, 450.75, 12, 30.05, '19:00:00', 'Butter Chicken'),
('da-002', '2024-02-13', 22, 680.50, 18, 30.93, '20:00:00', 'Chicken Biryani'),
('da-003', '2024-02-12', 18, 520.25, 15, 28.90, '19:30:00', 'Chicken Pakora'),
('da-004', '2024-02-11', 25, 750.80, 20, 30.03, '20:30:00', 'Lamb Biryani'),
('da-005', '2024-02-10', 20, 600.40, 16, 30.02, '19:00:00', 'Butter Chicken');

-- =====================================================
-- COMPLETION MESSAGE
-- =====================================================

SELECT 'Chola Restaurant Database Setup Completed Successfully!' as message;
SELECT 'Total tables created: 21' as tables_created;
SELECT 'Sample data inserted successfully!' as data_inserted;
SELECT 'Ready for production use!' as status;
