-- =====================================================
-- QR ORDER SYSTEM DATABASE SCHEMA
-- =====================================================

-- 1. QR CODES TABLE
-- Stores QR codes for tables and orders
CREATE TABLE IF NOT EXISTS qr_codes (
    id VARCHAR(36) PRIMARY KEY,
    table_number INT NOT NULL,
    qr_code VARCHAR(255) UNIQUE NOT NULL,
    qr_type ENUM('table', 'order', 'menu') NOT NULL DEFAULT 'table',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (table_number) REFERENCES restaurant_tables(table_number) ON DELETE CASCADE
);

-- 2. QR ORDERS TABLE
-- Stores orders placed via QR codes
CREATE TABLE IF NOT EXISTS qr_orders (
    id VARCHAR(36) PRIMARY KEY,
    qr_code_id VARCHAR(36) NOT NULL,
    table_number INT NOT NULL,
    customer_name VARCHAR(100),
    customer_phone VARCHAR(20),
    customer_email VARCHAR(100),
    order_type ENUM('dine_in', 'takeaway', 'delivery') DEFAULT 'dine_in',
    total DECIMAL(10,2) NOT NULL DEFAULT 0,
    status ENUM('pending', 'confirmed', 'preparing', 'ready', 'served', 'cancelled') DEFAULT 'pending',
    payment_method ENUM('cash', 'card', 'online', 'pending') DEFAULT 'pending',
    payment_status ENUM('pending', 'paid', 'failed', 'refunded') DEFAULT 'pending',
    special_instructions TEXT,
    discount DECIMAL(10,2) DEFAULT 0,
    coins_earned INT DEFAULT 0,
    promo_code_id VARCHAR(36),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (qr_code_id) REFERENCES qr_codes(id) ON DELETE CASCADE,
    FOREIGN KEY (table_number) REFERENCES restaurant_tables(table_number) ON DELETE CASCADE,
    FOREIGN KEY (promo_code_id) REFERENCES promotions(id) ON DELETE SET NULL
);

-- 3. QR ORDER ITEMS TABLE
-- Stores individual items in QR orders
CREATE TABLE IF NOT EXISTS qr_order_items (
    id VARCHAR(36) PRIMARY KEY,
    qr_order_id VARCHAR(36) NOT NULL,
    menu_item_id VARCHAR(36) NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    unit_price DECIMAL(10,2) NOT NULL,
    total_price DECIMAL(10,2) NOT NULL,
    special_instructions TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (qr_order_id) REFERENCES qr_orders(id) ON DELETE CASCADE,
    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE
);

-- 4. QR ORDER TRACKING TABLE
-- Tracks status changes for QR orders
CREATE TABLE IF NOT EXISTS qr_order_tracking (
    id VARCHAR(36) PRIMARY KEY,
    qr_order_id VARCHAR(36) NOT NULL,
    status ENUM('pending', 'confirmed', 'preparing', 'ready', 'served', 'cancelled') NOT NULL,
    notes TEXT,
    updated_by VARCHAR(36),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (qr_order_id) REFERENCES qr_orders(id) ON DELETE CASCADE,
    FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

-- 5. QR SESSIONS TABLE
-- Tracks QR code scanning sessions
CREATE TABLE IF NOT EXISTS qr_sessions (
    id VARCHAR(36) PRIMARY KEY,
    qr_code_id VARCHAR(36) NOT NULL,
    table_number INT NOT NULL,
    session_token VARCHAR(255) UNIQUE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (qr_code_id) REFERENCES qr_codes(id) ON DELETE CASCADE,
    FOREIGN KEY (table_number) REFERENCES restaurant_tables(table_number) ON DELETE CASCADE
);

-- 6. QR ANALYTICS TABLE
-- Stores analytics data for QR orders
CREATE TABLE IF NOT EXISTS qr_analytics (
    id VARCHAR(36) PRIMARY KEY,
    table_number INT NOT NULL,
    qr_code_id VARCHAR(36) NOT NULL,
    scan_count INT DEFAULT 1,
    order_count INT DEFAULT 0,
    total_revenue DECIMAL(10,2) DEFAULT 0,
    avg_order_value DECIMAL(10,2) DEFAULT 0,
    last_scan_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (qr_code_id) REFERENCES qr_codes(id) ON DELETE CASCADE,
    FOREIGN KEY (table_number) REFERENCES restaurant_tables(table_number) ON DELETE CASCADE
);

-- Create indexes for better performance (if they don't exist)
CREATE INDEX IF NOT EXISTS idx_qr_codes_table ON qr_codes(table_number);
CREATE INDEX IF NOT EXISTS idx_qr_codes_code ON qr_codes(qr_code);
CREATE INDEX IF NOT EXISTS idx_qr_orders_table ON qr_orders(table_number);
CREATE INDEX IF NOT EXISTS idx_qr_orders_status ON qr_orders(status);
CREATE INDEX IF NOT EXISTS idx_qr_orders_created ON qr_orders(created_at);
CREATE INDEX IF NOT EXISTS idx_qr_order_items_order ON qr_order_items(qr_order_id);
CREATE INDEX IF NOT EXISTS idx_qr_order_tracking_order ON qr_order_tracking(qr_order_id);
CREATE INDEX IF NOT EXISTS idx_qr_sessions_token ON qr_sessions(session_token);
CREATE INDEX IF NOT EXISTS idx_qr_sessions_active ON qr_sessions(is_active);
CREATE INDEX IF NOT EXISTS idx_qr_analytics_table ON qr_analytics(table_number);

-- Insert sample QR codes for tables
INSERT INTO qr_codes (id, table_number, qr_code, qr_type, is_active) VALUES
('qr-001', 1, 'CHOLA-TABLE-001-2024', 'table', TRUE),
('qr-002', 2, 'CHOLA-TABLE-002-2024', 'table', TRUE),
('qr-003', 3, 'CHOLA-TABLE-003-2024', 'table', TRUE),
('qr-004', 4, 'CHOLA-TABLE-004-2024', 'table', TRUE),
('qr-005', 5, 'CHOLA-TABLE-005-2024', 'table', TRUE),
('qr-006', 6, 'CHOLA-TABLE-006-2024', 'table', TRUE),
('qr-007', 7, 'CHOLA-TABLE-007-2024', 'table', TRUE),
('qr-008', 8, 'CHOLA-TABLE-008-2024', 'table', TRUE),
('qr-009', 9, 'CHOLA-TABLE-009-2024', 'table', TRUE),
('qr-010', 10, 'CHOLA-TABLE-010-2024', 'table', TRUE);

-- Insert sample QR orders
INSERT INTO qr_orders (id, qr_code_id, table_number, customer_name, customer_phone, customer_email, order_type, total, status, payment_method, payment_status, special_instructions, discount, coins_earned) VALUES
('qro-001', 'qr-001', 1, 'Rajesh Kumar', '0771234567', 'rajesh@email.com', 'dine_in', 25.97, 'served', 'card', 'paid', 'Extra spicy please', 2.50, 5),
('qro-002', 'qr-003', 3, 'Priya Sharma', '0772345678', 'priya@email.com', 'dine_in', 45.95, 'preparing', 'online', 'paid', 'No onions', 5.00, 8),
('qro-003', 'qr-005', 5, 'Amit Patel', '0773456789', 'amit@email.com', 'dine_in', 32.98, 'ready', 'cash', 'pending', 'Mild spice', 0.00, 6),
('qro-004', 'qr-007', 7, 'Sneha Reddy', '0774567890', 'sneha@email.com', 'dine_in', 18.99, 'pending', 'pending', 'pending', 'Extra crispy', 0.00, 3);

-- Insert sample QR order items
INSERT INTO qr_order_items (id, qr_order_id, menu_item_id, quantity, unit_price, total_price, special_instructions) VALUES
-- Order 1 items
('qroi-001', 'qro-001', 'item-001', 2, 3.99, 7.98, 'Extra spicy'),
('qroi-002', 'qro-001', 'item-002', 1, 5.99, 5.99, 'Crispy'),
('qroi-003', 'qro-001', 'item-010', 1, 12.00, 12.00, 'Well done'),

-- Order 2 items
('qroi-004', 'qro-002', 'item-003', 1, 6.99, 6.99, 'No onions'),
('qroi-005', 'qro-002', 'item-011', 1, 16.99, 16.99, 'Medium spice'),
('qroi-006', 'qro-002', 'item-015', 1, 4.99, 4.99, 'Fresh'),
('qroi-007', 'qro-002', 'item-020', 1, 17.00, 17.00, 'Extra rice'),

-- Order 3 items
('qroi-008', 'qro-003', 'item-004', 1, 7.99, 7.99, 'Mild spice'),
('qroi-009', 'qro-003', 'item-012', 1, 15.99, 15.99, 'Extra sauce'),
('qroi-010', 'qro-003', 'item-016', 1, 9.00, 9.00, 'Soft'),

-- Order 4 items
('qroi-011', 'qro-004', 'item-001', 3, 3.99, 11.97, 'Extra crispy'),
('qroi-012', 'qro-004', 'item-005', 1, 7.00, 7.00, 'Fresh');

-- Insert sample QR order tracking
INSERT INTO qr_order_tracking (id, qr_order_id, status, notes, updated_by) VALUES
('qrot-001', 'qro-001', 'pending', 'Order received via QR code', '550e8400-e29b-41d4-a716-446655440003'),
('qrot-002', 'qro-001', 'confirmed', 'Order confirmed by kitchen', '550e8400-e29b-41d4-a716-446655440003'),
('qrot-003', 'qro-001', 'preparing', 'Food preparation started', '550e8400-e29b-41d4-a716-446655440003'),
('qrot-004', 'qro-001', 'ready', 'Order ready for serving', '550e8400-e29b-41d4-a716-446655440003'),
('qrot-005', 'qro-001', 'served', 'Order served to customer', '550e8400-e29b-41d4-a716-446655440003'),

('qrot-006', 'qro-002', 'pending', 'Order received via QR code', '550e8400-e29b-41d4-a716-446655440003'),
('qrot-007', 'qro-002', 'confirmed', 'Order confirmed by kitchen', '550e8400-e29b-41d4-a716-446655440003'),
('qrot-008', 'qro-002', 'preparing', 'Food preparation started', '550e8400-e29b-41d4-a716-446655440003'),

('qrot-009', 'qro-003', 'pending', 'Order received via QR code', '550e8400-e29b-41d4-a716-446655440003'),
('qrot-010', 'qro-003', 'confirmed', 'Order confirmed by kitchen', '550e8400-e29b-41d4-a716-446655440003'),
('qrot-011', 'qro-003', 'preparing', 'Food preparation started', '550e8400-e29b-41d4-a716-446655440003'),
('qrot-012', 'qro-003', 'ready', 'Order ready for serving', '550e8400-e29b-41d4-a716-446655440003'),

('qrot-013', 'qro-004', 'pending', 'Order received via QR code', '550e8400-e29b-41d4-a716-446655440003');

-- Insert sample QR sessions
INSERT INTO qr_sessions (id, qr_code_id, table_number, session_token, is_active, expires_at) VALUES
('qrs-001', 'qr-001', 1, 'sess_001_2024_abc123', TRUE, DATE_ADD(NOW(), INTERVAL 2 HOUR)),
('qrs-002', 'qr-003', 3, 'sess_002_2024_def456', TRUE, DATE_ADD(NOW(), INTERVAL 2 HOUR)),
('qrs-003', 'qr-005', 5, 'sess_003_2024_ghi789', TRUE, DATE_ADD(NOW(), INTERVAL 2 HOUR)),
('qrs-004', 'qr-007', 7, 'sess_004_2024_jkl012', TRUE, DATE_ADD(NOW(), INTERVAL 2 HOUR));

-- Insert sample QR analytics
INSERT INTO qr_analytics (id, table_number, qr_code_id, scan_count, order_count, total_revenue, avg_order_value, last_scan_at) VALUES
('qra-001', 1, 'qr-001', 15, 8, 185.50, 23.19, NOW()),
('qra-002', 2, 'qr-002', 12, 5, 125.75, 25.15, NOW()),
('qra-003', 3, 'qr-003', 18, 10, 245.30, 24.53, NOW()),
('qra-004', 4, 'qr-004', 8, 3, 67.50, 22.50, NOW()),
('qra-005', 5, 'qr-005', 22, 12, 298.75, 24.90, NOW()),
('qra-006', 6, 'qr-006', 6, 2, 45.25, 22.63, NOW()),
('qra-007', 7, 'qr-007', 14, 7, 156.80, 22.40, NOW()),
('qra-008', 8, 'qr-008', 9, 4, 89.50, 22.38, NOW()),
('qra-009', 9, 'qr-009', 11, 6, 134.25, 22.38, NOW()),
('qra-010', 10, 'qr-010', 7, 3, 72.00, 24.00, NOW());

-- Create a view for QR order summary
CREATE VIEW qr_order_summary AS
SELECT 
    qo.id,
    qo.table_number,
    qo.customer_name,
    qo.customer_phone,
    qo.order_type,
    qo.total,
    qo.status,
    qo.payment_method,
    qo.payment_status,
    qo.created_at,
    COUNT(qoi.id) as item_count,
    GROUP_CONCAT(mi.name SEPARATOR ', ') as items
FROM qr_orders qo
LEFT JOIN qr_order_items qoi ON qo.id = qoi.qr_order_id
LEFT JOIN menu_items mi ON qoi.menu_item_id = mi.id
GROUP BY qo.id, qo.table_number, qo.customer_name, qo.customer_phone, qo.order_type, qo.total, qo.status, qo.payment_method, qo.payment_status, qo.created_at;

-- Create a view for QR analytics summary
CREATE VIEW qr_analytics_summary AS
SELECT 
    qa.table_number,
    qa.scan_count,
    qa.order_count,
    qa.total_revenue,
    qa.avg_order_value,
    qa.last_scan_at,
    rt.capacity,
    rt.location
FROM qr_analytics qa
LEFT JOIN restaurant_tables rt ON qa.table_number = rt.table_number
ORDER BY qa.total_revenue DESC;

-- Add some sample QR code URLs (these would be generated by the system)
UPDATE qr_codes SET qr_code = CONCAT('https://chola-restaurant.com/qr/', qr_code) WHERE qr_type = 'table';

COMMIT;
