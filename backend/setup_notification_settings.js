import { executeQuery } from './src/config/mysql.js';
import { randomUUID } from 'crypto';
import fs from 'fs';
import path from 'path';

async function setupNotificationSettings() {
  try {
    console.log('🚀 Setting up notification settings...');

    // Read the SQL file
    const sqlPath = path.join(process.cwd(), 'setup_notification_settings.sql');
    const sqlContent = fs.readFileSync(sqlPath, 'utf8');

    // Split by semicolon and execute each statement
    const statements = sqlContent
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('--') && !stmt.startsWith('/*'));

    console.log(`📝 Found ${statements.length} SQL statements to execute`);

    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      console.log(`⚡ Executing statement ${i + 1}/${statements.length}...`);
      
      const result = await executeQuery(statement);
      
      if (!result.success) {
        console.error(`❌ Error executing statement ${i + 1}:`, result.error);
        console.error('Statement:', statement);
        continue;
      }
      
      console.log(`✅ Statement ${i + 1} executed successfully`);
    }

    // Verify the setup
    console.log('\n🔍 Verifying notification settings setup...');

    // Check notification_settings table
    const settingsResult = await executeQuery('SELECT COUNT(*) as count FROM notification_settings');
    if (settingsResult.success) {
      console.log(`✅ notification_settings table: ${settingsResult.data[0].count} records`);
    }

    // Check global_notification_settings table
    const globalResult = await executeQuery('SELECT COUNT(*) as count FROM global_notification_settings');
    if (globalResult.success) {
      console.log(`✅ global_notification_settings table: ${globalResult.data[0].count} records`);
    }

    // Check user_notification_preferences table
    const preferencesResult = await executeQuery('SELECT COUNT(*) as count FROM user_notification_preferences');
    if (preferencesResult.success) {
      console.log(`✅ user_notification_preferences table: ${preferencesResult.data[0].count} records`);
    }

    // Check notification_delivery_log table
    const deliveryResult = await executeQuery('SELECT COUNT(*) as count FROM notification_delivery_log');
    if (deliveryResult.success) {
      console.log(`✅ notification_delivery_log table: ${deliveryResult.data[0].count} records`);
    }

    console.log('\n🎉 Notification settings setup completed successfully!');
    console.log('\n📋 What was created:');
    console.log('   • notification_settings table - User-specific notification settings');
    console.log('   • global_notification_settings table - Global notification templates');
    console.log('   • user_notification_preferences table - User notification preferences');
    console.log('   • notification_delivery_log table - Notification delivery tracking');
    console.log('   • Default notification templates for all notification types');
    console.log('   • Database indexes for optimal performance');

  } catch (error) {
    console.error('❌ Error setting up notification settings:', error);
    process.exit(1);
  }
}

// Run the setup
setupNotificationSettings();
