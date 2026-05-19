import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Currency formatting for Nigerian Naira
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount)
}

// Format relative time (e.g., "2 hours ago", "in 3 days")
export function formatRelativeTime(date: string | Date): string {
  const now = new Date()
  const targetDate = new Date(date)
  const diffInSeconds = Math.floor((targetDate.getTime() - now.getTime()) / 1000)
  
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  
  const intervals = [
    { label: 'year', seconds: 31536000 },
    { label: 'month', seconds: 2592000 },
    { label: 'day', seconds: 86400 },
    { label: 'hour', seconds: 3600 },
    { label: 'minute', seconds: 60 },
  ]
  
  for (const interval of intervals) {
    const count = Math.floor(Math.abs(diffInSeconds) / interval.seconds)
    if (count >= 1) {
      return rtf.format(diffInSeconds < 0 ? -count : count, interval.label as Intl.RelativeTimeFormatUnit)
    }
  }
  
  return rtf.format(0, 'second')
}

// Validate Nigerian phone number
export function validateNigerianPhone(phone: string): boolean {
  // Remove all non-digit characters
  const cleaned = phone.replace(/\D/g, '')
  
  // Check if it matches Nigerian phone number patterns
  const patterns = [
    /^234[789][01]\d{8}$/, // +234 format
    /^0[789][01]\d{8}$/, // 0 prefix format
    /^[789][01]\d{8}$/, // Without prefix
  ]
  
  return patterns.some(pattern => pattern.test(cleaned))
}

// Format Nigerian phone number to international format
export function formatNigerianPhone(phone: string): string {
  const cleaned = phone.replace(/\D/g, '')
  
  if (cleaned.startsWith('234')) {
    return `+${cleaned}`
  } else if (cleaned.startsWith('0')) {
    return `+234${cleaned.slice(1)}`
  } else if (cleaned.length === 10) {
    return `+234${cleaned}`
  }
  
  return phone // Return original if can't format
}

// Validate bet stake amount
export function validateStakeAmount(amount: number): boolean {
  return amount >= 500 && amount <= 100000
}

// Generate unique bet ID
export function generateBetId(): string {
  const timestamp = Date.now().toString(36)
  const randomStr = Math.random().toString(36).substring(2, 8)
  return `bet_${timestamp}_${randomStr}`
}

// Calculate platform fee (3-5% based on amount)
export function calculatePlatformFee(amount: number): number {
  if (amount <= 5000) return amount * 0.05 // 5% for small bets
  if (amount <= 20000) return amount * 0.04 // 4% for medium bets
  return amount * 0.03 // 3% for large bets
}

// Calculate umpire fee (1% of bet amount)
export function calculateUmpireFee(amount: number): number {
  return amount * 0.01
}

// Validate Twitter handle
export function validateTwitterHandle(handle: string): boolean {
  const cleaned = handle.replace('@', '')
  return /^[A-Za-z0-9_]{1,15}$/.test(cleaned)
}

// Format Twitter handle
export function formatTwitterHandle(handle: string): string {
  const cleaned = handle.replace('@', '')
  return `@${cleaned}`
}

// Generate shareable bet URL
export function generateBetShareUrl(betId: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://xstake.ng'
  return `${baseUrl}/bet/${betId}`
}

// Truncate text with ellipsis
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return text.substring(0, maxLength - 3) + '...'
}

// Debounce function for search inputs
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout
  return (...args: Parameters<T>) => {
    clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

// Check if user is online
export function isOnline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine
}

// Local storage helpers with error handling
export const storage = {
  get: (key: string) => {
    try {
      if (typeof window === 'undefined') return null
      const item = localStorage.getItem(key)
      return item ? JSON.parse(item) : null
    } catch {
      return null
    }
  },
  
  set: (key: string, value: any) => {
    try {
      if (typeof window === 'undefined') return
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Silently fail if localStorage is not available
    }
  },
  
  remove: (key: string) => {
    try {
      if (typeof window === 'undefined') return
      localStorage.removeItem(key)
    } catch {
      // Silently fail if localStorage is not available
    }
  }
}

// Performance monitoring helpers
export function measurePerformance(name: string, fn: () => void) {
  if (typeof performance === 'undefined') {
    fn()
    return
  }
  
  const start = performance.now()
  fn()
  const end = performance.now()
  console.log(`${name} took ${end - start} milliseconds`)
}