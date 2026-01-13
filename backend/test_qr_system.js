import fetch from 'node-fetch';

async function testQRSystem() {
  console.log('🔍 Testing QR Order System...\n');
  
  let passedTests = 0;
  let totalTests = 0;
  
  // Helper function to run a test
  async function runTest(name, testFn) {
    totalTests++;
    try {
      await testFn();
      console.log(`✅ ${name}`);
      passedTests++;
    } catch (error) {
      console.log(`❌ ${name}: ${error.message}`);
    }
  }
  
  // 1. Test QR Code Generation
  console.log('1️⃣ Testing QR Code Generation:');
  
  await runTest('Generate QR Code for Table 1', async () => {
    const response = await fetch('http://localhost:5000/api/qr-orders/generate/1');
    const data = await response.json();
    if (!data.success) throw new Error(data.message);
    if (!data.data.qr_code) throw new Error('QR code not generated');
  });
  
  await runTest('Get QR Code for Table 1', async () => {
    const response = await fetch('http://localhost:5000/api/qr-orders/table/1');
    const data = await response.json();
    if (!data.success) throw new Error(data.message);
    if (!data.data.qr_code) throw new Error('QR code not found');
  });
  
  // 2. Test Session Creation
  console.log('\n2️⃣ Testing Session Creation:');
  
  let sessionToken = '';
  await runTest('Create QR Session', async () => {
    const response = await fetch('http://localhost:5000/api/qr-orders/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        table_number: 1,
        qr_code: 'CHOLA-TABLE-001-2024'
      })
    });
    const data = await response.json();
    if (!data.success) throw new Error(data.message);
    if (!data.data.session_token) throw new Error('Session token not generated');
    sessionToken = data.data.session_token;
  });
  
  // 3. Test QR Order Creation
  console.log('\n3️⃣ Testing QR Order Creation:');
  
  let orderId = '';
  await runTest('Create QR Order', async () => {
    const response = await fetch('http://localhost:5000/api/qr-orders/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_token: sessionToken,
        customer_name: 'Test Customer',
        customer_phone: '0771234567',
        customer_email: 'test@email.com',
        order_type: 'dine_in',
        items: [
          {
            menu_item_id: 'item-001',
            quantity: 2,
            special_instructions: 'Extra spicy'
          },
          {
            menu_item_id: 'item-002',
            quantity: 1,
            special_instructions: 'Crispy'
          }
        ],
        special_instructions: 'Please make it quick',
        promo_code: 'WELCOME10'
      })
    });
    const data = await response.json();
    if (!data.success) throw new Error(data.message);
    if (!data.data.order_id) throw new Error('Order ID not generated');
    orderId = data.data.order_id;
  });
  
  // 4. Test Order Retrieval
  console.log('\n4️⃣ Testing Order Retrieval:');
  
  await runTest('Get QR Order Details', async () => {
    const response = await fetch(`http://localhost:5000/api/qr-orders/${orderId}`);
    const data = await response.json();
    if (!data.success) throw new Error(data.message);
    if (!data.data.order) throw new Error('Order not found');
    if (!data.data.items || data.data.items.length === 0) throw new Error('Order items not found');
  });
  
  await runTest('Get QR Orders for Table 1', async () => {
    const response = await fetch('http://localhost:5000/api/qr-orders/table/1/orders');
    const data = await response.json();
    if (!data.success) throw new Error(data.message);
    if (!data.data.orders) throw new Error('Orders not found');
  });
  
  // 5. Test Order Status Update (requires authentication)
  console.log('\n5️⃣ Testing Order Status Update:');
  
  // First, get a manager token
  let managerToken = '';
  await runTest('Get Manager Token', async () => {
    const response = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'manager@chola.com',
        password: 'password123'
      })
    });
    const data = await response.json();
    if (!data.success) throw new Error(data.message);
    if (!data.data.token) throw new Error('Manager token not generated');
    managerToken = data.data.token;
  });
  
  await runTest('Update Order Status', async () => {
    const response = await fetch(`http://localhost:5000/api/qr-orders/${orderId}/status`, {
      method: 'PUT',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${managerToken}`
      },
      body: JSON.stringify({
        status: 'confirmed',
        notes: 'Order confirmed by kitchen'
      })
    });
    const data = await response.json();
    if (!data.success) throw new Error(data.message);
  });
  
  // 6. Test Analytics
  console.log('\n6️⃣ Testing Analytics:');
  
  await runTest('Get QR Analytics', async () => {
    const response = await fetch('http://localhost:5000/api/qr-orders/analytics/summary', {
      headers: { 'Authorization': `Bearer ${managerToken}` }
    });
    const data = await response.json();
    if (!data.success) throw new Error(data.message);
    if (!data.data.analytics) throw new Error('Analytics not found');
  });
  
  // 7. Test Error Handling
  console.log('\n7️⃣ Testing Error Handling:');
  
  await runTest('Invalid QR Code', async () => {
    const response = await fetch('http://localhost:5000/api/qr-orders/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        table_number: 1,
        qr_code: 'INVALID-QR-CODE'
      })
    });
    const data = await response.json();
    if (data.success) throw new Error('Should have failed with invalid QR code');
  });
  
  await runTest('Invalid Session Token', async () => {
    const response = await fetch('http://localhost:5000/api/qr-orders/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_token: 'invalid-session-token',
        items: []
      })
    });
    const data = await response.json();
    if (data.success) throw new Error('Should have failed with invalid session token');
  });
  
  // Summary
  console.log('\n📊 QR Order System Test Results:');
  console.log(`   Passed: ${passedTests}/${totalTests} tests`);
  console.log(`   Success Rate: ${Math.round((passedTests / totalTests) * 100)}%`);
  
  if (passedTests === totalTests) {
    console.log('\n🎉 All QR Order System tests passed!');
    console.log('\n📋 Available QR Order Features:');
    console.log('   ✅ QR Code Generation for Tables');
    console.log('   ✅ Session Management');
    console.log('   ✅ Order Creation via QR');
    console.log('   ✅ Order Tracking and Status Updates');
    console.log('   ✅ Analytics and Reporting');
    console.log('   ✅ Error Handling');
    
    console.log('\n🌐 QR Order URLs:');
    console.log('   Frontend QR Order: http://localhost:5173/qr-order?table=1&code=CHOLA-TABLE-001-2024');
    console.log('   Generate QR Code: http://localhost:5000/api/qr-orders/generate/1');
    console.log('   QR Analytics: http://localhost:5000/api/qr-orders/analytics/summary');
  } else {
    console.log(`\n⚠️ ${totalTests - passedTests} tests failed. Check the errors above.`);
  }
}

testQRSystem().catch(console.error);
