import express from 'express';
import { body, query } from 'express-validator';
import { executeQuery } from '../config/mysql.js';
import { authenticateToken, authorize, optionalAuth } from '../middleware/auth.js';
import { validateRequest, sanitizeInput, validatePagination } from '../middleware/validation.js';
import { asyncHandler, CustomError } from '../middleware/errorHandler.js';

const router = express.Router();

// Get all menu items with categories
router.get('/', [
  optionalAuth,
  validatePagination,
  query('category').optional().isString().withMessage('Category must be a string'),
  query('featured').optional().isBoolean().withMessage('Featured must be boolean'),
  query('available').optional().isBoolean().withMessage('Available must be boolean'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { category, featured, available } = req.query;
  const { limit, offset } = req.pagination;

  let whereConditions = [];
  let queryParams = [];

  if (category) {
    whereConditions.push('c.name = ?');
    queryParams.push(category);
  }

  if (featured !== undefined) {
    whereConditions.push('mi.is_featured = ?');
    queryParams.push(featured === 'true');
  }

  if (available !== undefined) {
    whereConditions.push('mi.is_available = ?');
    queryParams.push(available === 'true');
  }

  const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

  // Get total count
  const countQuery = `
    SELECT COUNT(*) as total 
    FROM menu_items mi 
    LEFT JOIN categories c ON mi.category_id = c.id 
    ${whereClause}
  `;
  
  const countResult = await executeQuery(countQuery, queryParams);
  const total = countResult.data[0].total;

  // Get menu items
  const menuQuery = `
    SELECT 
      mi.id,
      mi.name,
      mi.description,
      mi.price,
      mi.image_url,
      mi.is_available,
      mi.is_featured,
      mi.ingredients,
      mi.preparation_time,
      mi.calories,
      mi.allergens,
      mi.nutritional_info,
      c.name as category_name,
      c.id as category_id
    FROM menu_items mi
    LEFT JOIN categories c ON mi.category_id = c.id
    ${whereClause}
    ORDER BY c.sort_order, mi.name
    LIMIT ? OFFSET ?
  `;

  queryParams.push(limit, offset);
  const menuResult = await executeQuery(menuQuery, queryParams);

  if (!menuResult.success) {
    throw new CustomError('Failed to fetch menu items', 500);
  }

  // Get categories
  const categoriesQuery = `
    SELECT id, name, description, image_url, sort_order
    FROM categories 
    WHERE is_active = true
    ORDER BY sort_order, name
  `;
  
  const categoriesResult = await executeQuery(categoriesQuery);

  res.json({
    success: true,
    data: {
      menuItems: menuResult.data,
      categories: categoriesResult.data,
      pagination: {
        total,
        page: req.pagination.page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    }
  });
}));

// Get single menu item
router.get('/:id', [
  optionalAuth,
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  const menuQuery = `
    SELECT 
      mi.*,
      c.name as category_name,
      c.id as category_id
    FROM menu_items mi
    LEFT JOIN categories c ON mi.category_id = c.id
    WHERE mi.id = ?
  `;

  const menuResult = await executeQuery(menuQuery, [id]);

  if (!menuResult.success || menuResult.data.length === 0) {
    throw new CustomError('Menu item not found', 404);
  }

  res.json({
    success: true,
    data: {
      menuItem: menuResult.data[0]
    }
  });
}));

// Create menu item (Manager only)
router.post('/', [
  authenticateToken,
  authorize('manager'),
  sanitizeInput,
  body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('description').trim().isLength({ min: 10 }).withMessage('Description must be at least 10 characters'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('category_id').isString().isLength({ min: 3 }).withMessage('Valid category ID required'),
  body('image_url').optional().isURL().withMessage('Valid image URL required'),
  body('preparation_time').optional().isInt({ min: 1 }).withMessage('Preparation time must be a positive integer'),
  body('calories').optional().isInt({ min: 0 }).withMessage('Calories must be a non-negative integer'),
  validateRequest
], asyncHandler(async (req, res) => {
  const {
    name,
    description,
    price,
    category_id,
    image_url,
    is_available = true,
    is_featured = false,
    ingredients = [],
    preparation_time = 15,
    calories,
    allergens = [],
    nutritional_info = {}
  } = req.body;

  // Verify category exists
  const categoryResult = await executeQuery(
    'SELECT id FROM categories WHERE id = ? AND is_active = true',
    [category_id]
  );

  if (!categoryResult.success || categoryResult.data.length === 0) {
    throw new CustomError('Category not found', 404);
  }

  // Create menu item (let MySQL generate UUID for id)
  const insertResult = await executeQuery(
    `INSERT INTO menu_items (
      name, description, price, category_id, image_url, is_available, 
      is_featured, ingredients, preparation_time, calories, allergens, nutritional_info
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name || null,
      description || null,
      price || null,
      category_id || null,
      image_url || null,
      is_available !== undefined ? is_available : true,
      is_featured !== undefined ? is_featured : false,
      ingredients ? JSON.stringify(ingredients) : null,
      preparation_time || 15,
      calories || null,
      allergens ? JSON.stringify(allergens) : null,
      nutritional_info ? JSON.stringify(nutritional_info) : null
    ]
  );

  if (!insertResult.success) {
    console.error('Insert failed:', insertResult.error);
    throw new CustomError('Failed to create menu item', 500);
  }

  // Get the created menu item using LAST_INSERT_ID() for UUID
  const menuResult = await executeQuery(
    'SELECT * FROM menu_items WHERE id = (SELECT id FROM menu_items ORDER BY created_at DESC LIMIT 1)'
  );

  if (!menuResult.success || menuResult.data.length === 0) {
    throw new CustomError('Failed to retrieve created menu item', 500);
  }

  const menuItemId = menuResult.data[0].id;

  res.status(201).json({
    success: true,
    message: 'Menu item created successfully',
    data: {
      menuItem: menuResult.data[0]
    }
  });
}));

// Update menu item (Manager only)
router.put('/:id', [
  authenticateToken,
  authorize('manager'),
  sanitizeInput,
  body('name').optional().trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('description').optional().trim().isLength({ min: 10 }).withMessage('Description must be at least 10 characters'),
  body('price').optional().isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('category_id').optional().isString().isLength({ min: 3 }).withMessage('Valid category ID required'),
  body('image_url').optional().isURL().withMessage('Valid image URL required'),
  body('preparation_time').optional().isInt({ min: 1 }).withMessage('Preparation time must be a positive integer'),
  body('calories').optional().isInt({ min: 0 }).withMessage('Calories must be a non-negative integer'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updateData = req.body;

  // Check if menu item exists
  const existingItem = await executeQuery(
    'SELECT id FROM menu_items WHERE id = ?',
    [id]
  );

  if (!existingItem.success || existingItem.data.length === 0) {
    throw new CustomError('Menu item not found', 404);
  }

  // Verify category if provided
  if (updateData.category_id) {
    const categoryResult = await executeQuery(
      'SELECT id FROM categories WHERE id = ? AND is_active = true',
      [updateData.category_id]
    );

    if (!categoryResult.success || categoryResult.data.length === 0) {
      throw new CustomError('Category not found', 404);
    }
  }

  // Build update query
  const updateFields = [];
  const updateValues = [];

  Object.keys(updateData).forEach(key => {
    if (updateData[key] !== undefined) {
      if (['ingredients', 'allergens', 'nutritional_info'].includes(key)) {
        updateFields.push(`${key} = ?`);
        updateValues.push(JSON.stringify(updateData[key]));
      } else {
        updateFields.push(`${key} = ?`);
        updateValues.push(updateData[key]);
      }
    }
  });

  if (updateFields.length === 0) {
    throw new CustomError('No fields to update', 400);
  }

  updateFields.push('updated_at = CURRENT_TIMESTAMP');
  updateValues.push(id);

  const updateResult = await executeQuery(
    `UPDATE menu_items SET ${updateFields.join(', ')} WHERE id = ?`,
    updateValues
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to update menu item', 500);
  }

  // Get updated menu item
  const menuResult = await executeQuery(
    'SELECT * FROM menu_items WHERE id = ?',
    [id]
  );

  res.json({
    success: true,
    message: 'Menu item updated successfully',
    data: {
      menuItem: menuResult.data[0]
    }
  });
}));

// Delete menu item (Manager only)
router.delete('/:id', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Check if menu item exists
  const existingItem = await executeQuery(
    'SELECT id FROM menu_items WHERE id = ?',
    [id]
  );

  if (!existingItem.success || existingItem.data.length === 0) {
    throw new CustomError('Menu item not found', 404);
  }

  // Soft delete (set is_available to false)
  const deleteResult = await executeQuery(
    'UPDATE menu_items SET is_available = false, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [id]
  );

  if (!deleteResult.success) {
    throw new CustomError('Failed to delete menu item', 500);
  }

  res.json({
    success: true,
    message: 'Menu item deleted successfully'
  });
}));

// Get categories
router.get('/categories/all', [
  optionalAuth,
  validateRequest
], asyncHandler(async (req, res) => {
  const categoriesQuery = `
    SELECT 
      c.*,
      COUNT(mi.id) as item_count
    FROM categories c
    LEFT JOIN menu_items mi ON c.id = mi.category_id AND mi.is_available = true
    WHERE c.is_active = true
    GROUP BY c.id
    ORDER BY c.sort_order, c.name
  `;

  const categoriesResult = await executeQuery(categoriesQuery);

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

// Toggle menu item availability (Manager only)
router.put('/:id/toggle-availability', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Check if menu item exists
  const existingItem = await executeQuery(
    'SELECT id, is_available FROM menu_items WHERE id = ?',
    [id]
  );

  if (!existingItem.success || existingItem.data.length === 0) {
    throw new CustomError('Menu item not found', 404);
  }

  const currentStatus = existingItem.data[0].is_available;
  const newStatus = !currentStatus;

  const updateResult = await executeQuery(
    'UPDATE menu_items SET is_available = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [newStatus, id]
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to toggle availability', 500);
  }

  res.json({
    success: true,
    message: `Menu item ${newStatus ? 'enabled' : 'disabled'} successfully`,
    data: {
      is_available: newStatus
    }
  });
}));

// Toggle menu item featured status (Manager only)
router.put('/:id/toggle-featured', [
  authenticateToken,
  authorize('manager'),
  validateRequest
], asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Check if menu item exists
  const existingItem = await executeQuery(
    'SELECT id, is_featured FROM menu_items WHERE id = ?',
    [id]
  );

  if (!existingItem.success || existingItem.data.length === 0) {
    throw new CustomError('Menu item not found', 404);
  }

  const currentStatus = existingItem.data[0].is_featured;
  const newStatus = !currentStatus;

  const updateResult = await executeQuery(
    'UPDATE menu_items SET is_featured = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [newStatus, id]
  );

  if (!updateResult.success) {
    throw new CustomError('Failed to toggle featured status', 500);
  }

  res.json({
    success: true,
    message: `Menu item ${newStatus ? 'featured' : 'unfeatured'} successfully`,
    data: {
      is_featured: newStatus
    }
  });
}));

export default router;