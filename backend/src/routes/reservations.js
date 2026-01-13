import express from 'express';
import { body, query, param } from 'express-validator';
import { executeQuery, executeTransaction } from '../config/mysql.js';
import { authenticateToken, authorize, optionalAuth } from '../middleware/auth.js';
import { validateRequest, sanitizeInput, validatePagination } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';

const router = express.Router();

// ==================== TABLE MANAGEMENT (Manager Only) ====================

// Get all tables
router.get('/tables', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const tablesResult = await executeQuery(`
    SELECT 
      table_number,
      capacity,
      location,
      is_available,
      created_at,
      updated_at
    FROM restaurant_tables 
    ORDER BY table_number ASC
  `);

  if (!tablesResult.success) {
    throw new CustomError('Failed to fetch tables', 500);
  }

  res.json({
    success: true,
    data: {
      tables: tablesResult.data,
      total: tablesResult.data.length
    }
  });
}));

// Create new table
router.post('/tables', [
  authenticateToken,
  authorize('manager'),
  body('table_number').isInt({ min: 1 }).withMessage('Valid table number required'),
  body('capacity').isInt({ min: 1, max: 20 }).withMessage('Capacity must be between 1 and 20'),
  body('location').trim().isLength({ min: 1, max: 100 }).withMessage('Location is required and must be less than 100 characters'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { table_number, capacity, location } = req.body;

  const insertResult = await executeQuery(`
    INSERT INTO restaurant_tables (table_number, capacity, location, is_available)
    VALUES (?, ?, ?, true)
  `, [table_number, capacity, location]);

  if (!insertResult.success) {
    throw new CustomError('Failed to create table', 500);
  }

  res.status(201).json({
    success: true,
    message: 'Table created successfully',
    data: { table_number }
  });
}));

// Update table
router.put('/tables/:table_number', [
  authenticateToken,
  authorize('manager'),
  param('table_number').isInt({ min: 1 }).withMessage('Valid table number required'),
  body('capacity').optional().isInt({ min: 1, max: 20 }).withMessage('Capacity must be between 1 and 20'),
  body('location').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Location must be less than 100 characters'),
  body('is_available').optional().isBoolean().withMessage('is_available must be a boolean'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { table_number } = req.params;
  const { capacity, location, is_available } = req.body;

  const updateFields = [];
  const updateValues = [];

  if (capacity !== undefined) {
    updateFields.push('capacity = ?');
    updateValues.push(capacity);
  }
  if (location !== undefined) {
    updateFields.push('location = ?');
    updateValues.push(location);
  }
  if (is_available !== undefined) {
    updateFields.push('is_available = ?');
    updateValues.push(is_available);
  }

  if (updateFields.length === 0) {
    throw new CustomError('No fields to update', 400);
  }

  updateValues.push(table_number);

  const updateResult = await executeQuery(`
    UPDATE restaurant_tables 
    SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP
    WHERE table_number = ?
  `, updateValues);

  if (!updateResult.success) {
    throw new CustomError('Failed to update table', 500);
  }

  if (updateResult.data.affectedRows === 0) {
    throw new CustomError('Table not found', 404);
  }

  res.json({
    success: true,
    message: 'Table updated successfully'
  });
}));

// Delete table
router.delete('/tables/:table_number', [
  authenticateToken,
  authorize('manager'),
  param('table_number').isInt({ min: 1 }).withMessage('Valid table number required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { table_number } = req.params;

  const deleteResult = await executeQuery(`
    DELETE FROM restaurant_tables WHERE table_number = ?
  `, [table_number]);

  if (!deleteResult.success) {
    throw new CustomError('Failed to delete table', 500);
  }

  if (deleteResult.data.affectedRows === 0) {
    throw new CustomError('Table not found', 404);
  }

  res.json({
    success: true,
    message: 'Table deleted successfully'
  });
}));

// Get available tables for a specific date/time
router.get('/available-tables', [
  authenticateToken,
  query('date').isISO8601().withMessage('Valid date required'),
  query('time').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid time required (HH:MM)'),
  query('guests').isInt({ min: 1, max: 20 }).withMessage('Guests must be between 1 and 20'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { date, time, guests } = req.query;

  // Get all tables that can accommodate the requested number of guests
  const tablesResult = await executeQuery(`
    SELECT 
      table_number as number,
      capacity,
      location,
      is_available
    FROM restaurant_tables 
    WHERE capacity >= ? AND is_available = true
    ORDER BY table_number ASC
  `, [guests]);

  if (!tablesResult.success) {
    throw new CustomError('Failed to fetch tables', 500);
  }

  // Check which tables are already reserved for the requested date/time
  const reservationsResult = await executeQuery(`
    SELECT table_number 
    FROM reservations 
    WHERE reservation_date = ? 
    AND reservation_time = ? 
    AND status IN ('pending', 'confirmed', 'seated')
  `, [date, time]);

  const reservedTables = new Set();
  if (reservationsResult.success) {
    reservationsResult.data.forEach(res => reservedTables.add(res.table_number));
  }

  // Mark tables as available/unavailable
  const allTables = tablesResult.data.map(table => ({
    ...table,
    isAvailable: !reservedTables.has(table.number)
  }));

  res.json({
    success: true,
    data: {
      allTables,
      availableCount: allTables.filter(t => t.isAvailable).length,
      totalCount: allTables.length
    }
  });
}));

// Create new reservation
router.post('/', [
  authenticateToken,
  sanitizeInput,
  body('reservation_date').isISO8601().withMessage('Valid reservation date required'),
  body('reservation_time').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid reservation time required (HH:MM)'),
  body('guests').isInt({ min: 1, max: 20 }).withMessage('Guests must be between 1 and 20'),
  body('table_number').optional().isInt({ min: 1 }).withMessage('Valid table number required'),
  body('special_requests').optional().trim().isLength({ max: 500 }).withMessage('Special requests must be less than 500 characters'),
  validateRequest
], asyncHandler(async (req, res) => {
  const {
    reservation_date,
    reservation_time,
    guests,
    table_number,
    special_requests
  } = req.body;

  const customer_id = req.user.id;
  const customer_name = req.user.name;
  const customer_phone = req.user.phone;

  // Validate reservation date is not in the past
  const reservationDateTime = new Date(`${reservation_date}T${reservation_time}`);
  const now = new Date();
  
  if (reservationDateTime <= now) {
    throw new CustomError('Reservation date and time must be in the future', 400);
  }

  // Check if table is available (if table_number provided)
  if (table_number) {
    const tableConflict = await executeQuery(
      `SELECT id FROM reservations 
       WHERE reservation_date = ? 
       AND reservation_time = ? 
       AND table_number = ? 
       AND status IN ('pending', 'confirmed', 'seated')`,
      [reservation_date, reservation_time, table_number]
    );

    if (tableConflict.success && tableConflict.data.length > 0) {
      throw new CustomError('Table is already reserved for this time', 409);
    }

    // Verify table exists and can accommodate guests
    const tableResult = await executeQuery(
      'SELECT capacity FROM restaurant_tables WHERE table_number = ? AND is_available = true',
      [table_number]
    );

    if (!tableResult.success || tableResult.data.length === 0) {
      throw new CustomError('Table not found or not available', 404);
    }

    if (tableResult.data[0].capacity < guests) {
      throw new CustomError(`Table can only accommodate ${tableResult.data[0].capacity} guests`, 400);
    }
  }

  // Create reservation
  const reservationResult = await executeQuery(
    `INSERT INTO reservations (
      customer_id, customer_name, customer_phone, reservation_date, 
      reservation_time, guests, table_number, special_requests, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
    [
      customer_id, customer_name, customer_phone, reservation_date,
      reservation_time, guests, table_number, special_requests
    ]
  );

  if (!reservationResult.success) {
    throw new CustomError('Failed to create reservation', 500);
  }

  // Get the reservation ID from the inserted record
  const reservationId = reservationResult.data.insertId || reservationResult.data.affectedRows;

  // Create notification (optional - don't fail reservation if notification fails)
  try {
    await executeQuery(
      'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)',
      [
        customer_id,
        'Reservation Requested',
        `Your table reservation for ${guests} guests on ${reservation_date} at ${reservation_time} has been requested.`,
        'reservation'
      ]
    );
  } catch (notificationError) {
    console.log('⚠️ Notification creation failed, but reservation was created:', notificationError.message);
  }

  // Get complete reservation data using the most recent reservation for this customer
  const reservationData = await executeQuery(
    'SELECT * FROM reservations WHERE customer_id = ? ORDER BY created_at DESC LIMIT 1',
    [customer_id]
  );

  res.status(201).json({
    success: true,
    message: 'Reservation created successfully',
    data: {
      reservation: reservationData.data[0]
    }
  });
}));

// Get user's reservations
router.get('/my-reservations', [
  authenticateToken,
  validatePagination,
  query('status').optional().isIn(['pending', 'confirmed', 'seated', 'completed', 'cancelled', 'no-show']).withMessage('Invalid status'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { status } = req.query;
  const { limit, offset } = req.pagination;
  const customer_id = req.user.id;

  let whereClause = 'WHERE customer_id = ?';
  let queryParams = [customer_id];

  if (status) {
    whereClause += ' AND status = ?';
    queryParams.push(status);
  }

  // Get total count
  const countQuery = `SELECT COUNT(*) as total FROM reservations ${whereClause}`;
  const countResult = await executeQuery(countQuery, queryParams);
  const total = countResult.data[0].total;

  // Get reservations
  const reservationsQuery = `
    SELECT * FROM reservations 
    ${whereClause}
    ORDER BY reservation_date DESC, reservation_time DESC
    LIMIT ? OFFSET ?
  `;

  queryParams.push(limit, offset);
  const reservationsResult = await executeQuery(reservationsQuery, queryParams);

  res.json({
    success: true,
    data: {
      reservations: reservationsResult.data,
      pagination: {
        total,
        page: req.pagination.page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    }
  });
}));

// Get all reservations (Manager/Staff only)
router.get('/', [
  authenticateToken,
  authorize('manager', 'staff'),
  validatePagination,
  query('status').optional().isIn(['pending', 'confirmed', 'seated', 'completed', 'cancelled', 'no-show']).withMessage('Invalid status'),
  query('date').optional().isISO8601().withMessage('Valid date required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { status, date } = req.query;
  const { limit, offset } = req.pagination;

  let whereConditions = [];
  let queryParams = [];

  if (status) {
    whereConditions.push('status = ?');
    queryParams.push(status);
  }

  if (date) {
    whereConditions.push('reservation_date = ?');
    queryParams.push(date);
  }

  const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

  // Get total count
  const countQuery = `SELECT COUNT(*) as total FROM reservations ${whereClause}`;
  const countResult = await executeQuery(countQuery, queryParams);
  const total = countResult.data[0].total;

  // Get reservations
  const reservationsQuery = `
    SELECT * FROM reservations 
    ${whereClause}
    ORDER BY reservation_date ASC, reservation_time ASC
    LIMIT ? OFFSET ?
  `;

  queryParams.push(limit, offset);
  const reservationsResult = await executeQuery(reservationsQuery, queryParams);

  res.json({
    success: true,
    data: {
      reservations: reservationsResult.data,
      pagination: {
        total,
        page: req.pagination.page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    }
  });
}));

// Get single reservation
router.get('/:id', [
  authenticateToken,
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const userRole = req.user.role;

  let whereClause = 'WHERE id = ?';
  let queryParams = [id];

  // Customers can only see their own reservations
  if (userRole === 'customer') {
    whereClause += ' AND customer_id = ?';
    queryParams.push(userId);
  }

  const reservationResult = await executeQuery(
    `SELECT * FROM reservations ${whereClause}`,
    queryParams
  );

  if (!reservationResult.success || reservationResult.data.length === 0) {
    throw new CustomError('Reservation not found', 404);
  }

  res.json({
    success: true,
    data: {
      reservation: reservationResult.data[0]
    }
  });
}));

// Update reservation status (Manager/Staff only)
router.put('/:id', [
  authenticateToken,
  authorize('manager', 'staff'),
  param('id').isUUID().withMessage('Valid reservation ID required'),
  body('status').optional().isIn(['pending', 'confirmed', 'seated', 'completed', 'cancelled', 'no-show']).withMessage('Invalid status'),
  body('table_number').optional().isInt({ min: 1 }).withMessage('Valid table number required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, table_number } = req.body;

  // Check if reservation exists
  const reservationResult = await executeQuery(
    'SELECT * FROM reservations WHERE id = ?',
    [id]
  );

  if (!reservationResult.success || reservationResult.data.length === 0) {
    throw new CustomError('Reservation not found', 404);
  }

  const reservation = reservationResult.data[0];

  // Build update query dynamically
  const updateFields = [];
  const updateValues = [];

  if (status !== undefined) {
    updateFields.push('status = ?');
    updateValues.push(status);
  }

  if (table_number !== undefined) {
    updateFields.push('table_number = ?');
    updateValues.push(table_number);
  }

  if (updateFields.length === 0) {
    throw new CustomError('No fields to update', 400);
  }

  updateValues.push(id);

  const updateResult = await executeQuery(
    `UPDATE reservations SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    updateValues
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to update reservation', 500);
  }

  // Get updated reservation
  const updatedReservationResult = await executeQuery(
    'SELECT * FROM reservations WHERE id = ?',
    [id]
  );

  res.json({
    success: true,
    message: 'Reservation updated successfully',
    data: {
      reservation: updatedReservationResult.data[0]
    }
  });
}));

// Update reservation status (Manager/Staff only)
router.patch('/:id/status', [
  authenticateToken,
  authorize('manager', 'staff'),
  sanitizeInput,
  body('status').isIn(['pending', 'confirmed', 'seated', 'completed', 'cancelled', 'no-show']).withMessage('Invalid status'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  // Check if reservation exists
  const existingReservation = await executeQuery(
    'SELECT id, customer_id, status FROM reservations WHERE id = ?',
    [id]
  );

  if (!existingReservation.success || existingReservation.data.length === 0) {
    throw new CustomError('Reservation not found', 404);
  }

  const reservation = existingReservation.data[0];

  // Update reservation status
  const updateResult = await executeQuery(
    'UPDATE reservations SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [status, id]
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to update reservation status', 500);
  }

  // Create notification for customer
  const statusMessages = {
    'confirmed': 'Your reservation has been confirmed',
    'seated': 'Your table is ready',
    'completed': 'Thank you for dining with us',
    'cancelled': 'Your reservation has been cancelled',
    'no-show': 'You were marked as no-show'
  };

  const message = statusMessages[status] || `Your reservation status has been updated to ${status}`;

  await executeQuery(
    'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)',
    [
      reservation.customer_id,
      'Reservation Status Updated',
      message,
      'reservation'
    ]
  );

  res.json({
    success: true,
    message: 'Reservation status updated successfully'
  });
}));

// Cancel reservation
router.patch('/:id/cancel', [
  authenticateToken,
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const userRole = req.user.role;

  // Check if reservation exists and user has permission
  let whereClause = 'WHERE id = ?';
  let queryParams = [id];

  if (userRole === 'customer') {
    whereClause += ' AND customer_id = ?';
    queryParams.push(userId);
  }

  const existingReservation = await executeQuery(
    `SELECT id, status, reservation_date, reservation_time FROM reservations ${whereClause}`,
    queryParams
  );

  if (!existingReservation.success || existingReservation.data.length === 0) {
    throw new CustomError('Reservation not found', 404);
  }

  const reservation = existingReservation.data[0];

  // Check if reservation can be cancelled
  if (['completed', 'cancelled', 'no-show'].includes(reservation.status)) {
    throw new CustomError('Reservation cannot be cancelled', 400);
  }

  // Check if reservation is too close to cancel (less than 2 hours)
  const reservationDateTime = new Date(`${reservation.reservation_date}T${reservation.reservation_time}`);
  const now = new Date();
  const hoursUntilReservation = (reservationDateTime - now) / (1000 * 60 * 60);

  if (hoursUntilReservation < 2) {
    throw new CustomError('Reservation cannot be cancelled less than 2 hours before the scheduled time', 400);
  }

  // Update reservation status
  const updateResult = await executeQuery(
    'UPDATE reservations SET status = "cancelled", updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [id]
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to cancel reservation', 500);
  }

  res.json({
    success: true,
    message: 'Reservation cancelled successfully'
  });
}));

// Get available tables for a specific date and time
router.get('/tables/available', [
  optionalAuth,
  query('date').isISO8601().withMessage('Valid date required'),
  query('time').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid time required (HH:MM)'),
  query('guests').isInt({ min: 1 }).withMessage('Guests count required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { date, time, guests } = req.query;

  // Get all tables that can accommodate the guests
  const availableTablesQuery = `
    SELECT t.*, 
           CASE WHEN r.id IS NOT NULL THEN false ELSE true END as is_available
    FROM restaurant_tables t
    LEFT JOIN reservations r ON t.table_number = r.table_number 
      AND r.reservation_date = ? 
      AND r.reservation_time = ? 
      AND r.status IN ('pending', 'confirmed', 'seated')
    WHERE t.is_available = true 
      AND t.capacity >= ?
    ORDER BY t.capacity ASC, t.table_number ASC
  `;

  const tablesResult = await executeQuery(availableTablesQuery, [date, time, guests]);

  res.json({
    success: true,
    data: {
      tables: tablesResult.data,
      requestedGuests: parseInt(guests),
      requestedDate: date,
      requestedTime: time
    }
  });
}));

// Get reservation statistics (Manager only)
router.get('/stats/overview', [
  authenticateToken,
  authorize('manager'),
  query('start_date').optional().isISO8601().withMessage('Valid start date required'),
  query('end_date').optional().isISO8601().withMessage('Valid end date required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { start_date, end_date } = req.query;

  let dateFilter = '';
  let queryParams = [];

  if (start_date && end_date) {
    dateFilter = 'WHERE reservation_date BETWEEN ? AND ?';
    queryParams = [start_date, end_date];
  }

  // Get reservation statistics
  const statsQuery = `
    SELECT 
      COUNT(*) as total_reservations,
      SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) as confirmed,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
      SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled,
      SUM(CASE WHEN status = 'no-show' THEN 1 ELSE 0 END) as no_show,
      AVG(guests) as avg_guests_per_reservation,
      SUM(guests) as total_guests
    FROM reservations 
    ${dateFilter}
  `;

  const statsResult = await executeQuery(statsQuery, queryParams);

  // Get daily reservations for the period
  const dailyQuery = `
    SELECT 
      reservation_date,
      COUNT(*) as reservations,
      SUM(guests) as total_guests
    FROM reservations 
    ${dateFilter}
    GROUP BY reservation_date
    ORDER BY reservation_date ASC
  `;

  const dailyResult = await executeQuery(dailyQuery, queryParams);

  res.json({
    success: true,
    data: {
      overview: statsResult.data[0],
      dailyBreakdown: dailyResult.data
    }
  });
}));

// Guest reservation endpoint (no authentication required)
router.post('/guest', [
  sanitizeInput,
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('phone').trim().isLength({ min: 10, max: 20 }).withMessage('Valid phone number required'),
  body('reservation_date').isISO8601().withMessage('Valid reservation date required'),
  body('reservation_time').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid reservation time required (HH:MM)'),
  body('guests').isInt({ min: 1, max: 20 }).withMessage('Guests must be between 1 and 20'),
  body('special_requests').optional().trim().isLength({ max: 500 }).withMessage('Special requests must be less than 500 characters'),
  validateRequest
], asyncHandler(async (req, res) => {
  const {
    name,
    email,
    phone,
    reservation_date,
    reservation_time,
    guests,
    special_requests
  } = req.body;

  // Validate reservation date is not in the past
  const reservationDateTime = new Date(`${reservation_date}T${reservation_time}`);
  const now = new Date();
  
  if (reservationDateTime <= now) {
    throw new CustomError('Reservation date and time must be in the future', 400);
  }

  // Create guest reservation
  const reservationResult = await executeQuery(
    `INSERT INTO reservations (
      customer_id, customer_name, customer_phone, reservation_date, 
      reservation_time, guests, special_requests, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
    [
      null, // No customer_id for guest reservations
      name, 
      phone, 
      reservation_date,
      reservation_time, 
      guests, 
      special_requests
    ]
  );

  if (!reservationResult.success) {
    throw new CustomError('Failed to create reservation', 500);
  }

  const reservationId = reservationResult.data.insertId || 'guest-reservation-' + Date.now();

  res.json({
    success: true,
    message: 'Reservation submitted successfully. We will contact you shortly to confirm.',
    data: {
      reservation: {
        id: reservationId,
        name,
        email,
        phone,
        reservation_date,
        reservation_time,
        guests,
        special_requests,
        status: 'pending'
      }
    }
  });
}));

export default router;