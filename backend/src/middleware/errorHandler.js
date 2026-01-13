// Error handling middleware
export const errorHandler = (err, req, res, next) => {
  console.error('Error:', err);

  // Default error
  let error = {
    success: false,
    message: 'Internal Server Error',
    statusCode: 500
  };

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    error.message = 'Validation Error';
    error.statusCode = 400;
    error.details = Object.values(err.errors).map(val => val.message);
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    error.message = 'Duplicate field value entered';
    error.statusCode = 400;
  }

  // Mongoose cast error
  if (err.name === 'CastError') {
    error.message = 'Resource not found';
    error.statusCode = 404;
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    error.message = 'Invalid token';
    error.statusCode = 401;
  }

  if (err.name === 'TokenExpiredError') {
    error.message = 'Token expired';
    error.statusCode = 401;
  }

  // MySQL errors
  if (err.code === 'ER_DUP_ENTRY') {
    error.message = 'Duplicate entry';
    error.statusCode = 400;
  }

  if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    error.message = 'Referenced record not found';
    error.statusCode = 400;
  }

  if (err.code === 'ER_ROW_IS_REFERENCED_2') {
    error.message = 'Cannot delete referenced record';
    error.statusCode = 400;
  }

  // Custom error or error with statusCode
  if (err.isCustom || err.statusCode) {
    error.message = err.message;
    error.statusCode = err.statusCode || 500;
  }

  // Log error in development
  if (process.env.NODE_ENV === 'development') {
    error.stack = err.stack;
  }

  res.status(error.statusCode).json(error);
};

// 404 handler
export const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

// Async error handler wrapper
export const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Custom error class
export class CustomError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isCustom = true;
  }
}

// Common error responses
export const errorResponses = {
  unauthorized: (message = 'Unauthorized') => ({
    success: false,
    message,
    statusCode: 401
  }),
  
  forbidden: (message = 'Forbidden') => ({
    success: false,
    message,
    statusCode: 403
  }),
  
  notFound: (message = 'Resource not found') => ({
    success: false,
    message,
    statusCode: 404
  }),
  
  badRequest: (message = 'Bad request') => ({
    success: false,
    message,
    statusCode: 400
  }),
  
  conflict: (message = 'Conflict') => ({
    success: false,
    message,
    statusCode: 409
  }),
  
  tooManyRequests: (message = 'Too many requests') => ({
    success: false,
    message,
    statusCode: 429
  }),
  
  internalError: (message = 'Internal server error') => ({
    success: false,
    message,
    statusCode: 500
  })
};