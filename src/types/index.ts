// Core type definitions for XStake platform

export interface User {
  id: string
  twitter_id: string
  twitter_handle: string
  display_name?: string
  phone_number?: string
  phone_verified: boolean
  reputation_score: number
  is_umpire: boolean
  umpire_verified: boolean
  wallet_balance: number
  total_bets_created: number
  total_bets_won: number
  total_amount_won: number
  account_status: 'active' | 'suspended' | 'banned'
  created_at: string
  updated_at: string
  last_active_at: string
}

export interface Bet {
  id: string
  creator_id: string
  acceptor_id?: string
  title: string
  description: string
  stake_amount: number
  category: 'sports' | 'politics' | 'crypto' | 'entertainment' | 'other'
  deadline: string
  status: 'proposed' | 'accepted' | 'active' | 'resolved' | 'cancelled' | 'expired'
  winner_id?: string
  resolution_method?: 'mutual' | 'umpire'
  platform_fee?: number
  umpire_fee?: number
  created_at: string
  accepted_at?: string
  resolved_at?: string
  expires_at: string
}

export interface BetUmpire {
  id: string
  bet_id: string
  umpire_id: string
  proposed_by: 'creator' | 'acceptor'
  status: 'proposed' | 'accepted' | 'declined' | 'decided'
  accepted_at?: string
  decision?: string
  decision_confidence?: number
  submitted_at?: string
}

export interface Transaction {
  id: string
  user_id: string
  bet_id?: string
  transaction_type: 'deposit' | 'withdrawal' | 'escrow' | 'release' | 'fee' | 'refund'
  amount: number
  fee_amount: number
  payment_provider?: string
  provider_transaction_id?: string
  status: 'pending' | 'completed' | 'failed' | 'cancelled'
  created_at: string
  completed_at?: string
}

export interface WalletBalance {
  available_balance: number
  escrowed_balance: number
  total_deposits: number
  total_withdrawals: number
}

export interface PaymentProvider {
  id: string
  name: 'paystack' | 'flutterwave' | 'opay'
  display_name: string
  is_active: boolean
  minimum_amount: number
  maximum_amount: number
}

export interface ReputationEvent {
  user_id: string
  event_type: 'bet_won' | 'bet_lost' | 'umpire_decision' | 'dispute_resolved' | 'suspicious_activity'
  impact: number
  description: string
  created_at: string
}

export interface NotificationPreferences {
  bet_updates: boolean
  umpire_requests: boolean
  payment_notifications: boolean
  marketing_emails: boolean
  push_notifications: boolean
}

// API Response types
export interface ApiResponse<T> {
  data?: T
  error?: string
  message?: string
}

export interface PaginatedResponse<T> {
  data: T[]
  count: number
  page: number
  limit: number
  total_pages: number
}

// Form types
export interface BetCreationForm {
  title: string
  description: string
  stake_amount: number
  category: Bet['category']
  deadline: string
  proposed_umpires: string[]
}

export interface UserRegistrationForm {
  twitter_handle: string
  phone_number: string
  display_name?: string
}

export interface PhoneVerificationForm {
  phone_number: string
  verification_code: string
}

// Error types
export interface ValidationError {
  field: string
  message: string
}

export interface AppError {
  code: string
  message: string
  details?: any
}