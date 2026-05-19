import { createClient } from './server'
import { validateUserSession, validateBettingEligibility } from './security'

type User = any
type Bet = any
type Transaction = any
type BetUmpire = any

/**
 * Database service layer for XStake platform
 * Implements core business logic and data access patterns
 */

export class DatabaseService {
  private supabase

  constructor() {
    this.supabase = createClient()
  }

  /**
   * User Management
   */
  async createUser(userData: {
    twitterId: string
    twitterHandle: string
    displayName?: string
    phoneNumber?: string
  }) {
    const supabase = await this.supabase
    
    const { data, error } = await supabase
      .from('users')
      .insert({
        twitter_id: userData.twitterId,
        twitter_handle: userData.twitterHandle,
        display_name: userData.displayName,
        phone_number: userData.phoneNumber,
        phone_verified: false,
        reputation_score: 100.00,
        account_status: 'active'
      })
      .select()
      .single()

    if (error) throw error
    return data
  }

  async getUserById(userId: string): Promise<User | null> {
    const supabase = await this.supabase
    
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single()

    if (error) return null
    return data
  }

  async getUserByTwitterId(twitterId: string): Promise<User | null> {
    const supabase = await this.supabase
    
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('twitter_id', twitterId)
      .single()

    if (error) return null
    return data
  }

  async updateUserVerification(userId: string, phoneVerified: boolean) {
    const supabase = await this.supabase
    
    const { data, error } = await supabase
      .from('users')
      .update({ 
        phone_verified: phoneVerified,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId)
      .select()
      .single()

    if (error) throw error
    return data
  }

  /**
   * Bet Management
   */
  async createBet(betData: {
    creatorId: string
    title: string
    description: string
    stakeAmount: number
    category: string
    deadline: string
  }) {
    // Validate user eligibility
    await validateBettingEligibility(betData.creatorId)
    
    const supabase = await this.supabase
    
    // Validate stake amount (500-100,000 NGN)
    if (betData.stakeAmount < 500 || betData.stakeAmount > 100000) {
      throw new Error('Stake amount must be between 500 and 100,000 NGN')
    }

    const { data, error } = await supabase
      .from('bets')
      .insert({
        creator_id: betData.creatorId,
        title: betData.title,
        description: betData.description,
        stake_amount: betData.stakeAmount,
        category: betData.category,
        deadline: betData.deadline,
        status: 'proposed',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days from now
      })
      .select()
      .single()

    if (error) throw error
    return data
  }

  async getBetById(betId: string): Promise<Bet | null> {
    const supabase = await this.supabase
    
    const { data, error } = await supabase
      .from('bets')
      .select(`
        *,
        creator:creator_id(id, twitter_handle, display_name, reputation_score),
        acceptor:acceptor_id(id, twitter_handle, display_name, reputation_score),
        winner:winner_id(id, twitter_handle, display_name)
      `)
      .eq('id', betId)
      .single()

    if (error) return null
    return data
  }

  async getActiveBets(limit: number = 20, offset: number = 0) {
    const supabase = await this.supabase
    
    const { data, error } = await supabase
      .from('bets')
      .select(`
        *,
        creator:creator_id(id, twitter_handle, display_name, reputation_score)
      `)
      .in('status', ['proposed', 'active'])
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (error) throw error
    return data || []
  }

  async acceptBet(betId: string, acceptorId: string) {
    // Validate user eligibility
    await validateBettingEligibility(acceptorId)
    
    const supabase = await this.supabase
    
    // Check if bet is still available
    const bet = await this.getBetById(betId)
    if (!bet || bet.status !== 'proposed') {
      throw new Error('Bet is not available for acceptance')
    }
    
    if (bet.creator_id === acceptorId) {
      throw new Error('Cannot accept your own bet')
    }
    
    if (new Date(bet.expires_at!) < new Date()) {
      throw new Error('Bet has expired')
    }

    const { data, error } = await supabase
      .from('bets')
      .update({
        acceptor_id: acceptorId,
        status: 'accepted',
        accepted_at: new Date().toISOString()
      })
      .eq('id', betId)
      .select()
      .single()

    if (error) throw error
    return data
  }

  /**
   * Umpire Management
   */
  async getAvailableUmpires(category?: string, excludeUserIds: string[] = []) {
    const supabase = await this.supabase
    
    let query = supabase
      .from('users')
      .select('id, twitter_handle, display_name, reputation_score, is_umpire, umpire_verified')
      .eq('is_umpire', true)
      .eq('umpire_verified', true)
      .eq('account_status', 'active')
      .order('reputation_score', { ascending: false })

    if (excludeUserIds.length > 0) {
      query = query.not('id', 'in', `(${excludeUserIds.join(',')})`)
    }

    const { data, error } = await query.limit(10)

    if (error) throw error
    return data || []
  }

  async assignUmpire(betId: string, umpireId: string, proposedBy: 'creator' | 'acceptor') {
    const supabase = await this.supabase
    
    const { data, error } = await supabase
      .from('bet_umpires')
      .insert({
        bet_id: betId,
        umpire_id: umpireId,
        proposed_by: proposedBy,
        status: 'proposed'
      })
      .select()
      .single()

    if (error) throw error
    return data
  }

  /**
   * Wallet and Transaction Management
   */
  async getUserWalletBalance(userId: string): Promise<number> {
    const supabase = await this.supabase
    
    const { data, error } = await supabase
      .from('users')
      .select('wallet_balance')
      .eq('id', userId)
      .single()

    if (error) throw error
    return data?.wallet_balance || 0
  }

  async createTransaction(transactionData: {
    userId: string
    betId?: string
    transactionType: 'deposit' | 'withdrawal' | 'escrow' | 'release' | 'fee' | 'refund'
    amount: number
    feeAmount?: number
    paymentProvider?: string
    providerTransactionId?: string
  }) {
    const supabase = await this.supabase
    
    const { data, error } = await supabase
      .from('transactions')
      .insert({
        user_id: transactionData.userId,
        bet_id: transactionData.betId,
        transaction_type: transactionData.transactionType,
        amount: transactionData.amount,
        fee_amount: transactionData.feeAmount || 0,
        payment_provider: transactionData.paymentProvider,
        provider_transaction_id: transactionData.providerTransactionId,
        status: 'pending'
      })
      .select()
      .single()

    if (error) throw error
    return data
  }

  async completeTransaction(transactionId: string) {
    const supabase = await this.supabase
    
    const { data, error } = await supabase
      .from('transactions')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString()
      })
      .eq('id', transactionId)
      .select()
      .single()

    if (error) throw error
    return data
  }

  async getUserTransactions(userId: string, limit: number = 20, offset: number = 0) {
    const supabase = await this.supabase
    
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (error) throw error
    return data || []
  }

  /**
   * Reputation Management
   */
  async addReputationEvent(eventData: {
    userId: string
    betId?: string
    eventType: 'bet_won' | 'bet_lost' | 'umpire_decision' | 'user_rating' | 'penalty' | 'bonus'
    reputationChange: number
    description?: string
  }) {
    const supabase = await this.supabase
    
    const { data, error } = await supabase
      .from('reputation_events')
      .insert({
        user_id: eventData.userId,
        bet_id: eventData.betId,
        event_type: eventData.eventType,
        reputation_change: eventData.reputationChange,
        description: eventData.description
      })
      .select()
      .single()

    if (error) throw error

    // Update user's reputation score
    await this.updateUserReputationScore(eventData.userId)
    
    return data
  }

  private async updateUserReputationScore(userId: string) {
    const supabase = await this.supabase
    
    // Calculate new reputation score using the database function
    const { data, error } = await supabase
      .rpc('calculate_reputation_score', { user_uuid: userId })

    if (error) throw error

    // Update the user's reputation score
    await supabase
      .from('users')
      .update({ reputation_score: data })
      .eq('id', userId)
  }

  /**
   * Notification Management
   */
  async createNotification(notificationData: {
    userId: string
    betId?: string
    notificationType: 'bet_proposal' | 'bet_accepted' | 'umpire_request' | 'decision_required' | 'funds_received' | 'deadline_approaching'
    title: string
    message: string
  }) {
    const supabase = await this.supabase
    
    const { data, error } = await supabase
      .from('notifications')
      .insert({
        user_id: notificationData.userId,
        bet_id: notificationData.betId,
        notification_type: notificationData.notificationType,
        title: notificationData.title,
        message: notificationData.message
      })
      .select()
      .single()

    if (error) throw error
    return data
  }

  async getUserNotifications(userId: string, unreadOnly: boolean = false) {
    const supabase = await this.supabase
    
    let query = supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (unreadOnly) {
      query = query.is('read_at', null)
    }

    const { data, error } = await query.limit(50)

    if (error) throw error
    return data || []
  }

  async markNotificationAsRead(notificationId: string) {
    const supabase = await this.supabase
    
    const { data, error } = await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', notificationId)
      .select()
      .single()

    if (error) throw error
    return data
  }
}