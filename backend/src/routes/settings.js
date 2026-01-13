import express from 'express';
import { body, query } from 'express-validator';
import { executeQuery } from '../config/mysql.js';
import { authenticateToken, authorize, optionalAuth } from '../middleware/auth.js';
import { validateRequest, sanitizeInput } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';

const router = express.Router();

// Get all restaurant settings (public settings only for guests, all for authenticated users)
router.get('/', [
  optionalAuth,
  query('category').optional().isString().withMessage('Category must be a string'),
  query('public_only').optional().isBoolean().withMessage('public_only must be boolean'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { category, public_only } = req.query;
  const user = req.user;

  let whereConditions = [];
  let queryParams = [];

  // If user is not authenticated or public_only is true, only show public settings
  if (!user || public_only === 'true') {
    whereConditions.push('is_public = true');
  }

  // Filter by category if provided
  if (category) {
    whereConditions.push('category = ?');
    queryParams.push(category);
  }

  const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

  const settingsQuery = `
    SELECT 
      id,
      setting_key,
      setting_value,
      setting_type,
      category,
      description,
      is_public,
      created_at,
      updated_at
    FROM restaurant_settings 
    ${whereClause}
    ORDER BY category, setting_key
  `;

  const settingsResult = await executeQuery(settingsQuery, queryParams);

  if (!settingsResult.success) {
    throw new CustomError('Failed to fetch restaurant settings', 500);
  }

  // Format settings by category
  const settingsByCategory = {};
  settingsResult.data.forEach(setting => {
    if (!settingsByCategory[setting.category]) {
      settingsByCategory[setting.category] = [];
    }

    // Parse JSON values
    let parsedValue = setting.setting_value;
    if (setting.setting_type === 'json') {
      try {
        parsedValue = JSON.parse(setting.setting_value);
      } catch (e) {
        parsedValue = setting.setting_value;
      }
    } else if (setting.setting_type === 'boolean') {
      parsedValue = setting.setting_value === 'true';
    } else if (setting.setting_type === 'number') {
      parsedValue = parseFloat(setting.setting_value);
    }

    settingsByCategory[setting.category].push({
      id: setting.id,
      key: setting.setting_key,
      value: parsedValue,
      type: setting.setting_type,
      description: setting.description,
      is_public: setting.is_public,
      updated_at: setting.updated_at
    });
  });

  res.json({
    success: true,
    data: {
      settings: settingsByCategory,
      categories: Object.keys(settingsByCategory),
      total: settingsResult.data.length
    }
  });
}));

// Get specific setting by key
router.get('/:key', [
  optionalAuth,
  validateRequest
], asyncHandler(async (req, res) => {
  const { key } = req.params;
  const user = req.user;

  let whereConditions = ['setting_key = ?'];
  let queryParams = [key];

  // If user is not authenticated, only show public settings
  if (!user) {
    whereConditions.push('is_public = true');
  }

  const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

  const settingResult = await executeQuery(
    `SELECT * FROM restaurant_settings ${whereClause}`,
    queryParams
  );

  if (!settingResult.success || settingResult.data.length === 0) {
    throw new CustomError('Setting not found', 404);
  }

  const setting = settingResult.data[0];

  // Parse value based on type
  let parsedValue = setting.setting_value;
  if (setting.setting_type === 'json') {
    try {
      parsedValue = JSON.parse(setting.setting_value);
    } catch (e) {
      parsedValue = setting.setting_value;
    }
  } else if (setting.setting_type === 'boolean') {
    parsedValue = setting.setting_value === 'true';
  } else if (setting.setting_type === 'number') {
    parsedValue = parseFloat(setting.setting_value);
  }

  res.json({
    success: true,
    data: {
      setting: {
        id: setting.id,
        key: setting.setting_key,
        value: parsedValue,
        type: setting.setting_type,
        category: setting.category,
        description: setting.description,
        is_public: setting.is_public,
        updated_at: setting.updated_at
      }
    }
  });
}));

// Update restaurant setting (Manager only)
router.put('/:key', [
  authenticateToken,
  authorize('manager'),
  sanitizeInput,
  body('value').notEmpty().withMessage('Value is required'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { key } = req.params;
  const { value } = req.body;

  // Get current setting to determine type
  const currentSettingResult = await executeQuery(
    'SELECT * FROM restaurant_settings WHERE setting_key = ?',
    [key]
  );

  if (!currentSettingResult.success || currentSettingResult.data.length === 0) {
    throw new CustomError('Setting not found', 404);
  }

  const currentSetting = currentSettingResult.data[0];
  let processedValue = value;

  // Process value based on setting type
  if (currentSetting.setting_type === 'json') {
    processedValue = typeof value === 'string' ? value : JSON.stringify(value);
  } else if (currentSetting.setting_type === 'boolean') {
    processedValue = value ? 'true' : 'false';
  } else if (currentSetting.setting_type === 'number') {
    processedValue = parseFloat(value).toString();
  }

  // Update the setting
  const updateResult = await executeQuery(
    'UPDATE restaurant_settings SET setting_value = ?, updated_at = CURRENT_TIMESTAMP WHERE setting_key = ?',
    [processedValue, key]
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to update setting', 500);
  }

  // Get updated setting
  const updatedSettingResult = await executeQuery(
    'SELECT * FROM restaurant_settings WHERE setting_key = ?',
    [key]
  );

  const updatedSetting = updatedSettingResult.data[0];

  // Parse value for response
  let parsedValue = updatedSetting.setting_value;
  if (updatedSetting.setting_type === 'json') {
    try {
      parsedValue = JSON.parse(updatedSetting.setting_value);
    } catch (e) {
      parsedValue = updatedSetting.setting_value;
    }
  } else if (updatedSetting.setting_type === 'boolean') {
    parsedValue = updatedSetting.setting_value === 'true';
  } else if (updatedSetting.setting_type === 'number') {
    parsedValue = parseFloat(updatedSetting.setting_value);
  }

  res.json({
    success: true,
    message: 'Setting updated successfully',
    data: {
      setting: {
        id: updatedSetting.id,
        key: updatedSetting.setting_key,
        value: parsedValue,
        type: updatedSetting.setting_type,
        category: updatedSetting.category,
        description: updatedSetting.description,
        is_public: updatedSetting.is_public,
        updated_at: updatedSetting.updated_at
      }
    }
  });
}));

// Create new restaurant setting (Manager only)
router.post('/', [
  authenticateToken,
  authorize('manager'),
  sanitizeInput,
  body('key').trim().isLength({ min: 2 }).withMessage('Setting key must be at least 2 characters'),
  body('value').notEmpty().withMessage('Value is required'),
  body('type').isIn(['text', 'number', 'boolean', 'json', 'image']).withMessage('Valid setting type required'),
  body('category').optional().trim().isLength({ min: 2 }).withMessage('Category must be at least 2 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
  body('is_public').optional().isBoolean().withMessage('is_public must be boolean'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { key, value, type, category = 'general', description, is_public = false } = req.body;

  // Check if setting already exists
  const existingSettingResult = await executeQuery(
    'SELECT id FROM restaurant_settings WHERE setting_key = ?',
    [key]
  );

  if (existingSettingResult.success && existingSettingResult.data.length > 0) {
    throw new CustomError('Setting with this key already exists', 409);
  }

  let processedValue = value;

  // Process value based on type
  if (type === 'json') {
    processedValue = typeof value === 'string' ? value : JSON.stringify(value);
  } else if (type === 'boolean') {
    processedValue = value ? 'true' : 'false';
  } else if (type === 'number') {
    processedValue = parseFloat(value).toString();
  }

  // Generate UUID for new setting
  const { randomUUID } = await import('crypto');
  const settingId = randomUUID();

  // Create the setting
  const createResult = await executeQuery(
    `INSERT INTO restaurant_settings (id, setting_key, setting_value, setting_type, category, description, is_public) 
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [settingId, key, processedValue, type, category, description, is_public]
  );

  if (!createResult.success) {
    throw new CustomError('Failed to create setting', 500);
  }

  // Get created setting
  const newSettingResult = await executeQuery(
    'SELECT * FROM restaurant_settings WHERE id = ?',
    [settingId]
  );

  const newSetting = newSettingResult.data[0];

  // Parse value for response
  let parsedValue = newSetting.setting_value;
  if (newSetting.setting_type === 'json') {
    try {
      parsedValue = JSON.parse(newSetting.setting_value);
    } catch (e) {
      parsedValue = newSetting.setting_value;
    }
  } else if (newSetting.setting_type === 'boolean') {
    parsedValue = newSetting.setting_value === 'true';
  } else if (newSetting.setting_type === 'number') {
    parsedValue = parseFloat(newSetting.setting_value);
  }

  res.status(201).json({
    success: true,
    message: 'Setting created successfully',
    data: {
      setting: {
        id: newSetting.id,
        key: newSetting.setting_key,
        value: parsedValue,
        type: newSetting.setting_type,
        category: newSetting.category,
        description: newSetting.description,
        is_public: newSetting.is_public,
        created_at: newSetting.created_at,
        updated_at: newSetting.updated_at
      }
    }
  });
}));

// Delete restaurant setting (Manager only)
router.delete('/:key', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { key } = req.params;

  // Check if setting exists
  const settingResult = await executeQuery(
    'SELECT id FROM restaurant_settings WHERE setting_key = ?',
    [key]
  );

  if (!settingResult.success || settingResult.data.length === 0) {
    throw new CustomError('Setting not found', 404);
  }

  // Delete the setting
  const deleteResult = await executeQuery(
    'DELETE FROM restaurant_settings WHERE setting_key = ?',
    [key]
  );

  if (!deleteResult.success) {
    throw new CustomError('Failed to delete setting', 500);
  }

  res.json({
    success: true,
    message: 'Setting deleted successfully'
  });
}));

// Get settings categories
router.get('/categories/list', [
  optionalAuth,
  validateRequest
], asyncHandler(async (req, res) => {
  const user = req.user;

  let whereConditions = [];
  let queryParams = [];

  // If user is not authenticated, only show public settings
  if (!user) {
    whereConditions.push('is_public = true');
  }

  const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

  const categoriesResult = await executeQuery(
    `SELECT DISTINCT category, COUNT(*) as count 
     FROM restaurant_settings 
     ${whereClause}
     GROUP BY category 
     ORDER BY category`,
    queryParams
  );

  if (!categoriesResult.success) {
    throw new CustomError('Failed to fetch categories', 500);
  }

  res.json({
    success: true,
    data: {
      categories: categoriesResult.data
    }
  });
}));

export default router;