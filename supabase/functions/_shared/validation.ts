/**
 * Validation Utilities for Edge Functions
 * 
 * This module provides common validation functions for request data
 * to ensure data integrity and security.
 */

/**
 * Validate that a value is a non-empty string
 */
export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Validate that a value is a valid number
 */
export function isValidNumber(value: unknown): value is number {
  return typeof value === 'number' && !isNaN(value) && isFinite(value);
}

/**
 * Validate that a value is a positive number
 */
export function isPositiveNumber(value: unknown): value is number {
  return isValidNumber(value) && value > 0;
}

/**
 * Validate that a value is a valid UUID
 */
export function isValidUUID(value: unknown): value is string {
  if (!isNonEmptyString(value)) return false;
  
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(value);
}

/**
 * Validate that a value is a valid email address
 */
export function isValidEmail(value: unknown): value is string {
  if (!isNonEmptyString(value)) return false;
  
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(value);
}

/**
 * Validate that a value is a valid phone number (Nigerian format)
 */
export function isValidNigerianPhone(value: unknown): value is string {
  if (!isNonEmptyString(value)) return false;
  
  // Nigerian phone numbers: +234XXXXXXXXXX or 0XXXXXXXXXX
  const phoneRegex = /^(\+234|0)[7-9][0-1]\d{8}$/;
  return phoneRegex.test(value.replace(/\s/g, ''));
}

/**
 * Validate that a value is within a specified range
 */
export function isInRange(value: number, min: number, max: number): boolean {
  return isValidNumber(value) && value >= min && value <= max;
}

/**
 * Validate stake amount for XStake platform (500-100,000 NGN)
 */
export function isValidStakeAmount(value: unknown): value is number {
  return isValidNumber(value) && isInRange(value, 500, 100000);
}

/**
 * Validate that required fields are present in an object
 */
export function hasRequiredFields<T extends Record<string, unknown>>(
  obj: unknown,
  fields: (keyof T)[]
): obj is T {
  if (typeof obj !== 'object' || obj === null) return false;
  
  return fields.every(field => field in obj);
}

/**
 * Sanitize string input to prevent XSS attacks
 */
export function sanitizeString(value: string): string {
  return value
    .replace(/[<>]/g, '') // Remove angle brackets
    .trim();
}

/**
 * Validate and parse JSON from request body
 */
export async function parseRequestBody<T = unknown>(req: Request): Promise<T | null> {
  try {
    const body = await req.json();
    return body as T;
  } catch {
    return null;
  }
}
