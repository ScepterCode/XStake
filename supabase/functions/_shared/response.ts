/**
 * Response Utilities for Edge Functions
 * 
 * This module provides standardized response helpers for Edge Functions
 * to ensure consistent API responses across all endpoints.
 */

import { corsHeaders } from './cors.ts';

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

/**
 * Create a successful JSON response
 * 
 * @param data - Response data
 * @param status - HTTP status code (default: 200)
 */
export function successResponse<T>(data: T, status = 200): Response {
  const response: ApiResponse<T> = {
    success: true,
    data,
  };

  return new Response(JSON.stringify(response), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

/**
 * Create an error JSON response
 * 
 * @param code - Error code
 * @param message - Error message
 * @param status - HTTP status code (default: 400)
 * @param details - Additional error details
 */
export function errorResponse(
  code: string,
  message: string,
  status = 400,
  details?: unknown
): Response {
  const response: ApiResponse = {
    success: false,
    error: {
      code,
      message,
      details,
    },
  };

  return new Response(JSON.stringify(response), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

/**
 * Create a validation error response
 * 
 * @param message - Validation error message
 * @param details - Validation error details
 */
export function validationError(message: string, details?: unknown): Response {
  return errorResponse('VALIDATION_ERROR', message, 400, details);
}

/**
 * Create an authentication error response
 * 
 * @param message - Authentication error message
 */
export function authenticationError(message = 'Authentication required'): Response {
  return errorResponse('AUTHENTICATION_ERROR', message, 401);
}

/**
 * Create an authorization error response
 * 
 * @param message - Authorization error message
 */
export function authorizationError(message = 'Insufficient permissions'): Response {
  return errorResponse('AUTHORIZATION_ERROR', message, 403);
}

/**
 * Create a not found error response
 * 
 * @param resource - Resource that was not found
 */
export function notFoundError(resource = 'Resource'): Response {
  return errorResponse('NOT_FOUND', `${resource} not found`, 404);
}

/**
 * Create an internal server error response
 * 
 * @param message - Error message
 * @param details - Error details (only included in development)
 */
export function internalServerError(message = 'Internal server error', details?: unknown): Response {
  const isDevelopment = Deno.env.get('ENVIRONMENT') === 'development';
  
  return errorResponse(
    'INTERNAL_SERVER_ERROR',
    message,
    500,
    isDevelopment ? details : undefined
  );
}
