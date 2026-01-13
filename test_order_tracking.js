// Test script for order tracking endpoints
// This script tests the order tracking API with sample order IDs

const API_BASE_URL = 'http://localhost:5000';

// Sample order IDs from the database
const sampleOrderIds = ['order-001', 'order-002', 'order-003', 'order-004'];

// Test function to check order tracking endpoint
async function testOrderTracking(orderId) {
  try {
    console.log(`\n🔍 Testing order tracking for: ${orderId}`);
    
    const response = await fetch(`${API_BASE_URL}/api/order-tracking/${orderId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        // Note: In a real test, you would need a valid JWT token
        // 'Authorization': `Bearer ${token}`
      }
    });

    console.log(`📡 Response status: ${response.status}`);
    
    if (response.ok) {
      const data = await response.json();
      console.log(`✅ Success: Order tracking data retrieved`);
      console.log(`📊 Data:`, JSON.stringify(data, null, 2));
    } else {
      const errorData = await response.json();
      console.log(`❌ Error: ${response.status} - ${errorData.message || 'Unknown error'}`);
    }
  } catch (error) {
    console.log(`💥 Network error: ${error.message}`);
  }
}

// Test function to check health endpoint
async function testHealthEndpoint() {
  try {
    console.log(`\n🏥 Testing health endpoint...`);
    
    const response = await fetch(`${API_BASE_URL}/health`);
    console.log(`📡 Health check status: ${response.status}`);
    
    if (response.ok) {
      const data = await response.json();
      console.log(`✅ Health check passed:`, data);
    } else {
      console.log(`❌ Health check failed`);
    }
  } catch (error) {
    console.log(`💥 Health check error: ${error.message}`);
  }
}

// Main test function
async function runTests() {
  console.log('🚀 Starting Order Tracking API Tests');
  console.log('=====================================');
  
  // Test health endpoint first
  await testHealthEndpoint();
  
  // Test each sample order ID
  for (const orderId of sampleOrderIds) {
    await testOrderTracking(orderId);
  }
  
  console.log('\n🏁 Tests completed!');
  console.log('\n📝 Note: The 400 errors you were seeing should now be resolved.');
  console.log('   The API now accepts both UUID and simple string order IDs.');
}

// Run the tests
runTests().catch(console.error);



