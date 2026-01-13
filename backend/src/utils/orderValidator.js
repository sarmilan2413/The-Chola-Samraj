import { executeQuery } from '../config/mysql.js';

export class OrderValidator {
  static async validateOrderItems(items) {
    const errors = [];
    const validatedItems = [];

    for (const item of items) {
      // Validate menu item exists and is available
      const menuItemResult = await executeQuery(
        'SELECT id, name, price, is_available FROM menu_items WHERE id = ?',
        [item.menu_item_id]
      );

      if (!menuItemResult.success || menuItemResult.data.length === 0) {
        errors.push(`Menu item ${item.menu_item_id} not found`);
        continue;
      }

      const menuItem = menuItemResult.data[0];

      if (!menuItem.is_available) {
        errors.push(`Menu item ${menuItem.name} is not available`);
        continue;
      }

      // Validate quantity
      if (!item.quantity || item.quantity < 1 || item.quantity > 50) {
        errors.push(`Invalid quantity for ${menuItem.name}: ${item.quantity}`);
        continue;
      }

      // Validate price (should match menu price)
      if (item.price && Math.abs(item.price - menuItem.price) > 0.01) {
        errors.push(`Price mismatch for ${menuItem.name}: expected ${menuItem.price}, got ${item.price}`);
        continue;
      }

      validatedItems.push({
        menu_item_id: item.menu_item_id,
        menu_item_name: menuItem.name,
        price: menuItem.price,
        quantity: item.quantity,
        notes: item.notes || null
      });
    }

    return { errors, validatedItems };
  }

  static async validateOrderData(orderData) {
    const errors = [];

    // Validate order type specific requirements
    if (orderData.type === 'delivery' && !orderData.delivery_address) {
      errors.push('Delivery address is required for delivery orders');
    }

    if (orderData.type === 'dine-in' && !orderData.table_number) {
      errors.push('Table number is required for dine-in orders');
    }

    // Validate payment method
    const validPaymentMethods = ['cash', 'card', 'wallet', 'online'];
    if (!validPaymentMethods.includes(orderData.payment_method)) {
      errors.push(`Invalid payment method: ${orderData.payment_method}`);
    }

    // Validate discount
    if (orderData.discount < 0) {
      errors.push('Discount cannot be negative');
    }

    // Validate promo code if provided
    if (orderData.promo_code) {
      const promoResult = await executeQuery(
        'SELECT * FROM promotions WHERE promo_code = ? AND is_active = true',
        [orderData.promo_code]
      );

      if (!promoResult.success || promoResult.data.length === 0) {
        errors.push(`Invalid promo code: ${orderData.promo_code}`);
      }
    }

    return {
      valid: errors.length === 0,
      error: errors.length > 0 ? errors.join(', ') : null,
      errors
    };
  }

  static async validateCustomer(customerId) {
    const customerResult = await executeQuery(
      'SELECT id, name, email, is_active FROM users WHERE id = ? AND role = "customer"',
      [customerId]
    );

    if (!customerResult.success || customerResult.data.length === 0) {
      return { valid: false, error: 'Customer not found or invalid' };
    }

    const customer = customerResult.data[0];

    if (!customer.is_active) {
      return { valid: false, error: 'Customer account is inactive' };
    }

    return { valid: true, customer };
  }

  static async validateTableAvailability(tableNumber, reservationDate, reservationTime) {
    if (!tableNumber || !reservationDate || !reservationTime) {
      return { available: true }; // Skip validation if not dine-in
    }

    // Check if table exists
    const tableResult = await executeQuery(
      'SELECT id, capacity, is_available FROM tables WHERE table_number = ?',
      [tableNumber]
    );

    if (!tableResult.success || tableResult.data.length === 0) {
      return { available: false, error: 'Table not found' };
    }

    const table = tableResult.data[0];

    if (!table.is_available) {
      return { available: false, error: 'Table is not available' };
    }

    // Check for existing reservations at the same time
    const reservationResult = await executeQuery(
      'SELECT id FROM reservations WHERE table_number = ? AND reservation_date = ? AND reservation_time = ? AND status IN ("pending", "confirmed")',
      [tableNumber, reservationDate, reservationTime]
    );

    if (reservationResult.success && reservationResult.data.length > 0) {
      return { available: false, error: 'Table is already reserved at this time' };
    }

    return { available: true, table };
  }

  static calculateOrderTotal(items, discount = 0, taxRate = 0, serviceCharge = 0) {
    let subtotal = 0;

    for (const item of items) {
      subtotal += item.price * item.quantity;
    }

    const discountAmount = Math.min(discount, subtotal);
    const afterDiscount = subtotal - discountAmount;
    const taxAmount = afterDiscount * (taxRate / 100);
    const serviceAmount = afterDiscount * (serviceCharge / 100);
    const total = afterDiscount + taxAmount + serviceAmount;

    return {
      subtotal,
      discountAmount,
      taxAmount,
      serviceAmount,
      total: Math.round(total * 100) / 100, // Round to 2 decimal places
      errors: []
    };
  }

  static async logValidation(orderId, validationType, isValid, errorMessage = null) {
    const { randomUUID } = await import('crypto');
    const validationId = randomUUID();

    await executeQuery(
      'INSERT INTO order_validations (id, order_id, validation_type, is_valid, error_message) VALUES (?, ?, ?, ?, ?)',
      [validationId, orderId, validationType, isValid, errorMessage]
    );
  }
}