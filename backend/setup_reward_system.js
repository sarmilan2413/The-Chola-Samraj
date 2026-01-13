import mysql from 'mysql2/promise';
import fs from 'fs';

async function executeRewardSystemSetup() {
  try {
    // Create connection
    const connection = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: '', // XAMPP default
      database: 'chola_restaurant',
      multipleStatements: true
    });

    console.log('Connected to MySQL database');

    // Read SQL file
    const sqlContent = fs.readFileSync('enhanced_reward_system.sql', 'utf8');
    
    // Split by semicolon and execute each statement
    const statements = sqlContent.split(';').filter(stmt => stmt.trim().length > 0);
    
    for (const statement of statements) {
      if (statement.trim()) {
        try {
          await connection.execute(statement);
          console.log('✓ Executed statement successfully');
        } catch (error) {
          if (error.code !== 'ER_TABLE_EXISTS_ERROR' && error.code !== 'ER_DUP_ENTRY') {
            console.error('Error executing statement:', error.message);
          }
        }
      }
    }

    console.log('✅ Enhanced reward system setup completed successfully!');
    
    // Verify tables were created
    const [tables] = await connection.execute("SHOW TABLES LIKE 'reward_%'");
    console.log('Created reward tables:', tables.map(t => Object.values(t)[0]));

    const [promoTables] = await connection.execute("SHOW TABLES LIKE 'promo_%'");
    console.log('Created promo tables:', promoTables.map(t => Object.values(t)[0]));

    await connection.end();
    console.log('Database connection closed');

  } catch (error) {
    console.error('Error setting up reward system:', error);
  }
}

executeRewardSystemSetup();