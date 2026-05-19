// Application constants for XStake platform

export const APP_CONFIG = {
  name: 'XStake',
  fullName: 'XStake - Social Betting Platform',
  description: 'Transform Twitter arguments into structured wagers with escrow and neutral umpire arbitration',
  version: '1.0.0',
  url: process.env.NEXT_PUBLIC_APP_URL || 'https://xstake.ng',
  supportEmail: 'support@xstake.ng',
  twitterHandle: '@XStakeNG',
} as const

export const BET_CONFIG = {
  minStakeAmount: 500, // NGN
  maxStakeAmount: 100000, // NGN
  proposalExpiryDays: 7,
  resolutionTimeoutHours: 24,
  umpireResponseTimeoutHours: 12,
  umpireDecisionTimeoutHours: 72,
  minUmpires: 3,
  maxUmpires: 5,
} as const

export const FEE_CONFIG = {
  platformFeeRates: {
    small: 0.05, // 5% for bets <= 5,000 NGN
    medium: 0.04, // 4% for bets <= 20,000 NGN
    large: 0.03, // 3% for bets > 20,000 NGN
  },
  umpireFeeRate: 0.01, // 1% of bet amount
  smallBetThreshold: 5000,
  mediumBetThreshold: 20000,
} as const

export const PAYMENT_CONFIG = {
  providers: {
    paystack: {
      name: 'Paystack',
      minAmount: 100,
      maxAmount: 5000000,
      currency: 'NGN',
    },
    flutterwave: {
      name: 'Flutterwave',
      minAmount: 100,
      maxAmount: 5000000,
      currency: 'NGN',
    },
    opay: {
      name: 'Opay',
      minAmount: 100,
      maxAmount: 1000000,
      currency: 'NGN',
    },
  },
  withdrawalLimits: {
    daily: 500000, // NGN
    monthly: 10000000, // NGN
  },
} as const

export const REPUTATION_CONFIG = {
  initialScore: 100,
  maxScore: 1000,
  minScore: 0,
  decayPeriodDays: 90,
  decayRate: 0.1, // 10% decay per period
  thresholds: {
    excellent: 800,
    good: 600,
    fair: 400,
    poor: 200,
  },
} as const

export const NOTIFICATION_CONFIG = {
  types: {
    BET_ACCEPTED: 'bet_accepted',
    BET_EXPIRED: 'bet_expired',
    UMPIRE_REQUEST: 'umpire_request',
    DECISION_REQUIRED: 'decision_required',
    BET_RESOLVED: 'bet_resolved',
    FUNDS_RECEIVED: 'funds_received',
    DEADLINE_APPROACHING: 'deadline_approaching',
  },
  channels: {
    PUSH: 'push',
    EMAIL: 'email',
    SMS: 'sms',
    IN_APP: 'in_app',
  },
} as const

export const VALIDATION_CONFIG = {
  twitterHandle: {
    minLength: 1,
    maxLength: 15,
    pattern: /^[A-Za-z0-9_]+$/,
  },
  phoneNumber: {
    nigerianPatterns: [
      /^234[789][01]\d{8}$/, // +234 format
      /^0[789][01]\d{8}$/, // 0 prefix format
      /^[789][01]\d{8}$/, // Without prefix
    ],
  },
  bet: {
    titleMaxLength: 200,
    descriptionMaxLength: 2000,
    minDeadlineHours: 1,
    maxDeadlineDays: 30, // Updated to match UI and edge function
  },
} as const

export const CACHE_CONFIG = {
  keys: {
    USER_PROFILE: 'user_profile',
    WALLET_BALANCE: 'wallet_balance',
    BET_HISTORY: 'bet_history',
    UMPIRE_SUGGESTIONS: 'umpire_suggestions',
    LEADERBOARD: 'leaderboard',
  },
  ttl: {
    SHORT: 5 * 60 * 1000, // 5 minutes
    MEDIUM: 30 * 60 * 1000, // 30 minutes
    LONG: 24 * 60 * 60 * 1000, // 24 hours
  },
} as const

export const PERFORMANCE_CONFIG = {
  targets: {
    loadTime: 2000, // 2 seconds
    firstContentfulPaint: 1500, // 1.5 seconds
    largestContentfulPaint: 2500, // 2.5 seconds
    cumulativeLayoutShift: 0.1,
    firstInputDelay: 100, // 100ms
  },
  monitoring: {
    sampleRate: 0.1, // 10% of users
    errorThreshold: 0.05, // 5% error rate
  },
} as const

export const SECURITY_CONFIG = {
  session: {
    accessTokenExpiry: 15 * 60 * 1000, // 15 minutes
    refreshTokenExpiry: 7 * 24 * 60 * 60 * 1000, // 7 days
    maxConcurrentSessions: 3,
  },
  rateLimits: {
    authentication: 5, // per minute
    betCreation: 10, // per hour
    walletOperations: 20, // per hour
    generalAPI: 100, // per minute
  },
  twoFactorThreshold: 10000, // NGN - require 2FA for amounts above this
} as const

export const BET_CATEGORIES = [
  { value: 'sports', label: 'Sports', icon: '⚽' },
  { value: 'politics', label: 'Politics', icon: '🗳️' },
  { value: 'crypto', label: 'Cryptocurrency', icon: '₿' },
  { value: 'entertainment', label: 'Entertainment', icon: '🎬' },
  { value: 'other', label: 'Other', icon: '📝' },
] as const

export const BET_STATUSES = [
  { value: 'proposed', label: 'Proposed', color: 'blue' },
  { value: 'accepted', label: 'Accepted', color: 'yellow' },
  { value: 'active', label: 'Active', color: 'green' },
  { value: 'resolved', label: 'Resolved', color: 'gray' },
  { value: 'cancelled', label: 'Cancelled', color: 'red' },
  { value: 'expired', label: 'Expired', color: 'red' },
] as const

export const TRANSACTION_TYPES = [
  { value: 'deposit', label: 'Deposit', icon: '⬇️' },
  { value: 'withdrawal', label: 'Withdrawal', icon: '⬆️' },
  { value: 'escrow', label: 'Escrow', icon: '🔒' },
  { value: 'release', label: 'Release', icon: '🔓' },
  { value: 'fee', label: 'Fee', icon: '💰' },
  { value: 'refund', label: 'Refund', icon: '↩️' },
] as const

export const ERROR_MESSAGES = {
  NETWORK_ERROR: 'Network connection failed. Please check your internet connection.',
  AUTHENTICATION_FAILED: 'Authentication failed. Please try logging in again.',
  INSUFFICIENT_FUNDS: 'Insufficient funds in your wallet.',
  INVALID_STAKE_AMOUNT: `Stake amount must be between ₦${BET_CONFIG.minStakeAmount.toLocaleString()} and ₦${BET_CONFIG.maxStakeAmount.toLocaleString()}.`,
  INVALID_PHONE_NUMBER: 'Please enter a valid Nigerian phone number.',
  INVALID_TWITTER_HANDLE: 'Please enter a valid Twitter handle.',
  BET_EXPIRED: 'This bet proposal has expired.',
  UNAUTHORIZED: 'You are not authorized to perform this action.',
  SERVER_ERROR: 'Server error occurred. Please try again later.',
  VALIDATION_ERROR: 'Please check your input and try again.',
} as const

export const SUCCESS_MESSAGES = {
  BET_CREATED: 'Bet proposal created successfully!',
  BET_ACCEPTED: 'Bet accepted successfully!',
  PAYMENT_SUCCESSFUL: 'Payment processed successfully!',
  WITHDRAWAL_INITIATED: 'Withdrawal request submitted successfully!',
  PROFILE_UPDATED: 'Profile updated successfully!',
  PHONE_VERIFIED: 'Phone number verified successfully!',
  DECISION_SUBMITTED: 'Decision submitted successfully!',
} as const

// PWA specific constants
export const PWA_CONFIG = {
  themeColor: '#1DA1F2',
  backgroundColor: '#FFFFFF',
  display: 'standalone',
  orientation: 'portrait',
  scope: '/',
  startUrl: '/',
  installPrompt: {
    deferredPromptDelay: 3000, // 3 seconds
    maxPrompts: 3,
    daysBetweenPrompts: 7,
  },
} as const

export const OFFLINE_CONFIG = {
  fallbackPage: '/offline',
  cacheStrategies: {
    images: 'StaleWhileRevalidate',
    api: 'NetworkFirst',
    static: 'CacheFirst',
  },
  maxCacheAge: {
    images: 24 * 60 * 60, // 24 hours
    api: 5 * 60, // 5 minutes
    static: 7 * 24 * 60 * 60, // 7 days
  },
} as const