/**
 * Database Types
 * 
 * Auto-generated types for Supabase database schema.
 * These types provide type safety for database operations.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          twitter_id: string
          twitter_handle: string
          display_name: string | null
          phone_number: string | null
          phone_verified: boolean
          reputation_score: number
          is_umpire: boolean
          umpire_verified: boolean
          wallet_balance: number
          total_bets_created: number
          total_bets_won: number
          total_amount_won: number
          account_status: string
          created_at: string
          updated_at: string
          last_active_at: string
        }
        Insert: {
          id?: string
          twitter_id: string
          twitter_handle: string
          display_name?: string | null
          phone_number?: string | null
          phone_verified?: boolean
          reputation_score?: number
          is_umpire?: boolean
          umpire_verified?: boolean
          wallet_balance?: number
          total_bets_created?: number
          total_bets_won?: number
          total_amount_won?: number
          account_status?: string
          created_at?: string
          updated_at?: string
          last_active_at?: string
        }
        Update: {
          id?: string
          twitter_id?: string
          twitter_handle?: string
          display_name?: string | null
          phone_number?: string | null
          phone_verified?: boolean
          reputation_score?: number
          is_umpire?: boolean
          umpire_verified?: boolean
          wallet_balance?: number
          total_bets_created?: number
          total_bets_won?: number
          total_amount_won?: number
          account_status?: string
          created_at?: string
          updated_at?: string
          last_active_at?: string
        }
      }
      bets: {
        Row: {
          id: string
          creator_id: string
          acceptor_id: string | null
          title: string
          description: string
          stake_amount: number
          category: string
          deadline: string
          status: string
          winner_id: string | null
          resolution_method: string | null
          platform_fee: number | null
          umpire_fee: number | null
          created_at: string
          accepted_at: string | null
          resolved_at: string | null
          expires_at: string
        }
        Insert: {
          id?: string
          creator_id: string
          acceptor_id?: string | null
          title: string
          description: string
          stake_amount: number
          category: string
          deadline: string
          status?: string
          winner_id?: string | null
          resolution_method?: string | null
          platform_fee?: number | null
          umpire_fee?: number | null
          created_at?: string
          accepted_at?: string | null
          resolved_at?: string | null
          expires_at?: string
        }
        Update: {
          id?: string
          creator_id?: string
          acceptor_id?: string | null
          title?: string
          description?: string
          stake_amount?: number
          category?: string
          deadline?: string
          status?: string
          winner_id?: string | null
          resolution_method?: string | null
          platform_fee?: number | null
          umpire_fee?: number | null
          created_at?: string
          accepted_at?: string | null
          resolved_at?: string | null
          expires_at?: string
        }
      }
      transactions: {
        Row: {
          id: string
          user_id: string
          bet_id: string | null
          transaction_type: string
          amount: number
          fee_amount: number
          payment_provider: string | null
          provider_transaction_id: string | null
          status: string
          created_at: string
          completed_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          bet_id?: string | null
          transaction_type: string
          amount: number
          fee_amount?: number
          payment_provider?: string | null
          provider_transaction_id?: string | null
          status?: string
          created_at?: string
          completed_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          bet_id?: string | null
          transaction_type?: string
          amount?: number
          fee_amount?: number
          payment_provider?: string | null
          provider_transaction_id?: string | null
          status?: string
          created_at?: string
          completed_at?: string | null
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}
