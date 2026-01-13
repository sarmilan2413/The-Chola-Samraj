import { executeQuery } from './src/config/mysql.js';

async function setupReservationTables() {
  console.log('🏗️ Setting up reservation system tables...\n');
  
  try {
    // Create tables table if it doesn't exist
    const createTablesTable = `
      CREATE TABLE IF NOT EXISTS tables (
        table_number INT PRIMARY KEY,
        capacity INT NOT NULL,
        location VARCHAR(255) NOT NULL,
        description TEXT,
        is_available BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `;
    
    const tablesResult = await executeQuery(createTablesTable);
    if (tablesResult.success) {
      console.log('✅ tables table created successfully');
    } else {
      console.log('❌ Failed to create tables table:', tablesResult.error);
      process.exit(1);
    }
    
    // Insert sample tables
    console.log('\n📝 Inserting sample tables...');
    
    const sampleTables = [
      { table_number: 1, capacity: 2, location: 'Window Side' },
      { table_number: 2, capacity: 4, location: 'Center' },
      { table_number: 3, capacity: 2, location: 'Window Side' },
      { table_number: 4, capacity: 6, location: 'Center' },
      { table_number: 5, capacity: 2, location: 'Private Corner' },
      { table_number: 6, capacity: 4, location: 'Center' },
      { table_number: 7, capacity: 8, location: 'VIP Section' },
      { table_number: 8, capacity: 2, location: 'Window Side' },
      { table_number: 9, capacity: 4, location: 'Center' },
      { table_number: 10, capacity: 2, location: 'Private Corner' },
      { table_number: 11, capacity: 6, location: 'Center' },
      { table_number: 12, capacity: 2, location: 'Window Side' },
      { table_number: 13, capacity: 4, location: 'Center' },
      { table_number: 14, capacity: 2, location: 'Private Corner' },
      { table_number: 15, capacity: 8, location: 'VIP Section' },
      { table_number: 16, capacity: 2, location: 'Window Side' },
      { table_number: 17, capacity: 4, location: 'Center' },
      { table_number: 18, capacity: 6, location: 'Center' },
      { table_number: 19, capacity: 2, location: 'Private Corner' },
      { table_number: 20, capacity: 4, location: 'VIP Section' }
    ];
    
    for (const table of sampleTables) {
      const insertTableQuery = `
        INSERT INTO tables (table_number, capacity, location, is_available)
        VALUES (?, ?, ?, true)
        ON DUPLICATE KEY UPDATE
        capacity = VALUES(capacity),
        location = VALUES(location),
        updated_at = CURRENT_TIMESTAMP
      `;
      
      const insertResult = await executeQuery(insertTableQuery, [
        table.table_number, table.capacity, table.location
      ]);
      
      if (insertResult.success) {
        console.log(`✅ Inserted/Updated table ${table.table_number}: ${table.location} (${table.capacity} seats)`);
      } else {
        console.log(`❌ Failed to insert table ${table.table_number}:`, insertResult.error);
      }
    }
    
    // Verify tables
    console.log('\n🔍 Verifying tables...');
    const countResult = await executeQuery('SELECT COUNT(*) as count FROM tables');
    if (countResult.success) {
      console.log(`✅ Total tables: ${countResult.data[0].count}`);
    }
    
    // Check reservations table
    console.log('\n🔍 Checking reservations table...');
    const reservationsCheck = await executeQuery('SHOW TABLES LIKE "reservations"');
    if (reservationsCheck.success && reservationsCheck.data.length > 0) {
      console.log('✅ reservations table exists');
      
      const reservationsCount = await executeQuery('SELECT COUNT(*) as count FROM reservations');
      if (reservationsCount.success) {
        console.log(`✅ Total reservations: ${reservationsCount.data[0].count}`);
      }
    } else {
      console.log('❌ reservations table missing');
    }
    
    console.log('\n🎉 Reservation system tables setup completed!');
    console.log('\n📋 Available API Endpoints:');
    console.log('   Manager:');
    console.log('   - GET /api/reservations/tables - Get all tables');
    console.log('   - POST /api/reservations/tables - Create new table');
    console.log('   - PUT /api/reservations/tables/:table_number - Update table');
    console.log('   - DELETE /api/reservations/tables/:table_number - Delete table');
    console.log('   - GET /api/reservations - Get all reservations');
    console.log('   - PUT /api/reservations/:id - Update reservation status');
    console.log('   - DELETE /api/reservations/:id - Delete reservation');
    console.log('   Customer:');
    console.log('   - GET /api/reservations/available-tables - Get available tables');
    console.log('   - POST /api/reservations - Create reservation');
    console.log('   - GET /api/reservations - Get user reservations');
    console.log('   - PUT /api/reservations/:id - Cancel reservation');
    
  } catch (error) {
    console.error('❌ Setup failed:', error);
  }
  
  process.exit(0);
}

setupReservationTables().catch(console.error);