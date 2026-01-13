import fetch from 'node-fetch';

async function debugQROrder() {
  console.log('🔍 Debugging QR Order Creation...\n');
  
  try {
    // Step 1: Create session
    console.log('1. Creating session...');
    const sessionResponse = await fetch('http://localhost:5000/api/qr-orders/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        table_number: 1,
        qr_code: 'CHOLA-TABLE-001-2024'
      })
    });
    
    const sessionData = await sessionResponse.json();
    console.log('Session Response:', JSON.stringify(sessionData, null, 2));
    
    if (!sessionData.success) {
      console.log('❌ Session creation failed');
      return;
    }
    
    const sessionToken = sessionData.data.session_token;
    console.log(`✅ Session created: ${sessionToken.substring(0, 20)}...`);
    
    // Step 2: Create order
    console.log('\n2. Creating order...');
    const orderResponse = await fetch('http://localhost:5000/api/qr-orders/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_token: sessionToken,
        customer_name: 'Debug Customer',
        customer_phone: '0771234567',
        customer_email: 'debug@email.com',
        order_type: 'dine_in',
        items: [
          {
            menu_item_id: 'item-001',
            quantity: 1,
            special_instructions: 'Debug order'
          }
        ],
        special_instructions: 'Debug test order'
      })
    });
    
    const orderData = await orderResponse.json();
    console.log('Order Response:', JSON.stringify(orderData, null, 2));
    
    if (orderData.success) {
      console.log(`✅ Order created: ${orderData.data.order_id}`);
    } else {
      console.log('❌ Order creation failed');
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

debugQROrder().catch(console.error);
