import { executeTransaction } from './src/config/mysql.js';

async function testTransaction() {
  console.log('🔍 Testing Transaction Function...\n');
  
  try {
    const result = await executeTransaction(async (connection) => {
      console.log('Inside transaction...');
      
      // Simple test query
      const [rows] = await connection.execute('SELECT 1 as test');
      console.log('Test query result:', rows);
      
      return { success: true, data: rows };
    });
    
    console.log('Transaction result:', result);
    
    if (result.success) {
      console.log('✅ Transaction test passed');
    } else {
      console.log('❌ Transaction test failed:', result.error);
    }
    
  } catch (error) {
    console.error('❌ Transaction error:', error.message);
  }
}

testTransaction().catch(console.error);
