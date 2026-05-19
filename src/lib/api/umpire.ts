/**
 * Umpire API Client
 * 
 * Client-side API functions for umpire operations.
 */

import { createClient } from '@/lib/supabase/client';
import type { ApiResponse } from '@/types';

const FUNCTIONS_URL = process.env.NEXT_PUBLIC_SUPABASE_URL + '/functions/v1';

export interface UmpireStats {
  pending_cases: number;
  completed_cases: number;
  total_earnings: number;
  reputation_score: number;
  response_rate: number;
  accuracy_rate: number;
}

export interface UmpireCase {
  id: string;
  bet_id: string;
  bet_title: string;
  bet_description: string;
  stake_amount: number;
  category: string;
  deadline: string;
  status: 'pending' | 'decided';
  decision?: string;
  decision_confidence?: number;
  created_at: string;
}

export interface SubmitDecisionData {
  case_id: string;
  winner_id: string;
  justification: string;
  confidence: number;
}

/**
 * Get umpire statistics
 */
export async function getUmpireStats(): Promise<ApiResponse<UmpireStats>> {
  try {
    const supabase = createClient();
    
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError || !session) {
      return { error: 'Authentication required' };
    }

    const response = await fetch(`${FUNCTIONS_URL}/get-umpire-stats`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${session.access_token}`,
      },
    });

    const result = await response.json();

    if (!response.ok) {
      return { error: result.error || 'Failed to fetch umpire stats' };
    }

    return { data: result };
  } catch (error) {
    console.error('Error fetching umpire stats:', error);
    return { error: 'Failed to fetch umpire stats' };
  }
}

/**
 * Get umpire cases
 */
export async function getUmpireCases(
  status: 'all' | 'pending' | 'decided' = 'all'
): Promise<ApiResponse<{ cases: UmpireCase[]; count: number }>> {
  try {
    const supabase = createClient();
    
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError || !session) {
      return { error: 'Authentication required' };
    }

    const response = await fetch(`${FUNCTIONS_URL}/get-umpire-cases?status=${status}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${session.access_token}`,
      },
    });

    const result = await response.json();

    if (!response.ok) {
      return { error: result.error || 'Failed to fetch umpire cases' };
    }

    return { data: result };
  } catch (error) {
    console.error('Error fetching umpire cases:', error);
    return { error: 'Failed to fetch umpire cases' };
  }
}

/**
 * Get a single umpire case by ID
 */
export async function getUmpireCaseById(
  caseId: string
): Promise<ApiResponse<UmpireCase>> {
  try {
    const supabase = createClient();
    
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError || !session) {
      return { error: 'Authentication required' };
    }

    // Fetch case details directly from database
    const { data: caseData, error: caseError } = await supabase
      .from('bet_umpires')
      .select(`
        id,
        bet_id,
        status,
        decision,
        decision_confidence,
        bets (
          id,
          title,
          description,
          stake_amount,
          category,
          deadline,
          creator_id,
          acceptor_id,
          status
        )
      `)
      .eq('id', caseId)
      .single();

    if (caseError || !caseData) {
      return { error: 'Case not found' };
    }

    // Transform to UmpireCase format
    const umpireCase: UmpireCase = {
      id: caseData.id,
      bet_id: caseData.bet_id,
      bet_title: (caseData.bets as any)?.title || 'Unknown',
      bet_description: (caseData.bets as any)?.description || '',
      stake_amount: (caseData.bets as any)?.stake_amount || 0,
      category: (caseData.bets as any)?.category || 'other',
      deadline: (caseData.bets as any)?.deadline || new Date().toISOString(),
      status: caseData.status === 'decided' ? 'decided' : 'pending',
      decision: caseData.decision,
      decision_confidence: caseData.decision_confidence,
      created_at: new Date().toISOString(),
    };

    return { data: umpireCase };
  } catch (error) {
    console.error('Error fetching umpire case:', error);
    return { error: 'Failed to fetch umpire case' };
  }
}

/**
 * Submit umpire decision
 */
export async function submitUmpireDecision(
  data: SubmitDecisionData
): Promise<ApiResponse<{ message: string }>> {
  try {
    const supabase = createClient();
    
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError || !session) {
      return { error: 'Authentication required' };
    }

    const response = await fetch(`${FUNCTIONS_URL}/submit-umpire-decision`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(data),
    });

    const result = await response.json();

    if (!response.ok) {
      return { error: result.error || 'Failed to submit decision' };
    }

    return { data: result, message: result.message };
  } catch (error) {
    console.error('Error submitting decision:', error);
    return { error: 'Failed to submit decision' };
  }
}
