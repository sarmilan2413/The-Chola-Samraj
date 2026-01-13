import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

// Create email transporter
const createTransporter = () => {
  return nodemailer.createTransporter({
    host: process.env.EMAIL_HOST,
    port: parseInt(process.env.EMAIL_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
};

// Send order confirmation email
export const sendOrderConfirmation = async (customerEmail, customerName, orderData) => {
  try {
    const transporter = createTransporter();
    
    const mailOptions = {
      from: `"CHOLA Royal Biryani House" <${process.env.EMAIL_USER}>`,
      to: customerEmail,
      subject: `Order Confirmation #${orderData.id}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #d4af37;">CHOLA Royal Biryani House</h2>
          <h3>Order Confirmation</h3>
          <p>Dear ${customerName},</p>
          <p>Thank you for your order! Here are the details:</p>
          
          <div style="background-color: #f5f5f5; padding: 20px; border-radius: 5px;">
            <h4>Order Details</h4>
            <p><strong>Order ID:</strong> ${orderData.id}</p>
            <p><strong>Order Type:</strong> ${orderData.type}</p>
            <p><strong>Total Amount:</strong> LKR ${orderData.total}</p>
            <p><strong>Status:</strong> ${orderData.status}</p>
            <p><strong>Order Date:</strong> ${new Date(orderData.created_at).toLocaleString()}</p>
          </div>
          
          <div style="margin-top: 20px;">
            <h4>Items Ordered</h4>
            <ul>
              ${orderData.items.map(item => `
                <li>${item.name} x ${item.quantity} - LKR ${item.price * item.quantity}</li>
              `).join('')}
            </ul>
          </div>
          
          <p>We'll notify you when your order is ready!</p>
          <p>Best regards,<br>CHOLA Team</p>
        </div>
      `
    };

    const result = await transporter.sendMail(mailOptions);
    console.log('Order confirmation email sent:', result.messageId);
    return { success: true, messageId: result.messageId };
  } catch (error) {
    console.error('Error sending order confirmation email:', error);
    return { success: false, error: error.message };
  }
};

// Send reservation confirmation email
export const sendReservationConfirmation = async (customerEmail, customerName, reservationData) => {
  try {
    const transporter = createTransporter();
    
    const mailOptions = {
      from: `"CHOLA Royal Biryani House" <${process.env.EMAIL_USER}>`,
      to: customerEmail,
      subject: `Reservation Confirmation #${reservationData.id}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #d4af37;">CHOLA Royal Biryani House</h2>
          <h3>Reservation Confirmation</h3>
          <p>Dear ${customerName},</p>
          <p>Your table reservation has been confirmed! Here are the details:</p>
          
          <div style="background-color: #f5f5f5; padding: 20px; border-radius: 5px;">
            <h4>Reservation Details</h4>
            <p><strong>Reservation ID:</strong> ${reservationData.id}</p>
            <p><strong>Date:</strong> ${new Date(reservationData.reservation_date).toLocaleDateString()}</p>
            <p><strong>Time:</strong> ${reservationData.reservation_time}</p>
            <p><strong>Guests:</strong> ${reservationData.guests}</p>
            <p><strong>Table Number:</strong> ${reservationData.table_number || 'To be assigned'}</p>
            <p><strong>Status:</strong> ${reservationData.status}</p>
          </div>
          
          ${reservationData.special_requests ? `
            <div style="margin-top: 20px;">
              <h4>Special Requests</h4>
              <p>${reservationData.special_requests}</p>
            </div>
          ` : ''}
          
          <p>We look forward to serving you!</p>
          <p>Best regards,<br>CHOLA Team</p>
        </div>
      `
    };

    const result = await transporter.sendMail(mailOptions);
    console.log('Reservation confirmation email sent:', result.messageId);
    return { success: true, messageId: result.messageId };
  } catch (error) {
    console.error('Error sending reservation confirmation email:', error);
    return { success: false, error: error.message };
  }
};

// Send password reset email
export const sendPasswordResetEmail = async (customerEmail, customerName, resetToken) => {
  try {
    const transporter = createTransporter();
    const resetUrl = `${process.env.CORS_ORIGIN}/reset-password?token=${resetToken}`;
    
    const mailOptions = {
      from: `"CHOLA Royal Biryani House" <${process.env.EMAIL_USER}>`,
      to: customerEmail,
      subject: 'Password Reset Request',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #d4af37;">CHOLA Royal Biryani House</h2>
          <h3>Password Reset Request</h3>
          <p>Dear ${customerName},</p>
          <p>You requested a password reset for your account. Click the link below to reset your password:</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetUrl}" style="background-color: #d4af37; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px;">
              Reset Password
            </a>
          </div>
          
          <p>This link will expire in 1 hour for security reasons.</p>
          <p>If you didn't request this password reset, please ignore this email.</p>
          <p>Best regards,<br>CHOLA Team</p>
        </div>
      `
    };

    const result = await transporter.sendMail(mailOptions);
    console.log('Password reset email sent:', result.messageId);
    return { success: true, messageId: result.messageId };
  } catch (error) {
    console.error('Error sending password reset email:', error);
    return { success: false, error: error.message };
  }
};

// Send welcome email
export const sendWelcomeEmail = async (customerEmail, customerName) => {
  try {
    const transporter = createTransporter();
    
    const mailOptions = {
      from: `"CHOLA Royal Biryani House" <${process.env.EMAIL_USER}>`,
      to: customerEmail,
      subject: 'Welcome to CHOLA Royal Biryani House!',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #d4af37;">CHOLA Royal Biryani House</h2>
          <h3>Welcome to our royal family!</h3>
          <p>Dear ${customerName},</p>
          <p>Welcome to CHOLA Royal Biryani House! We're thrilled to have you as part of our royal family.</p>
          
          <div style="background-color: #f5f5f5; padding: 20px; border-radius: 5px;">
            <h4>What you can enjoy:</h4>
            <ul>
              <li>Premium biryani collection</li>
              <li>Easy online ordering</li>
              <li>Table reservations</li>
              <li>Reward coins for every order</li>
              <li>Exclusive promotions</li>
            </ul>
          </div>
          
          <p>Start your royal dining experience today!</p>
          <p>Best regards,<br>CHOLA Team</p>
        </div>
      `
    };

    const result = await transporter.sendMail(mailOptions);
    console.log('Welcome email sent:', result.messageId);
    return { success: true, messageId: result.messageId };
  } catch (error) {
    console.error('Error sending welcome email:', error);
    return { success: false, error: error.message };
  }
};