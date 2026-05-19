import { createClient } from '../_shared/supabase.ts';
import { corsHeaders } from '../_shared/cors.ts';
import { errorResponse, successResponse } from '../_shared/response.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(req);

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return errorResponse('Unauthorized', 401);
    }

    // Get user profile
    const { data: profile, error: profileError } = await supabase
      .from('users')
      .select('reputation_score')
      .eq('id', user.id)
      .single();

    if (profileError) {
      console.error('Error fetching user profile:', profileError);
      return errorResponse('Failed to fetch user profile');
    }

    // Get pending cases count
    const { count: pendingCount, error: pendingError } = await supabase
      .from('bet_umpires')
      .select('*', { count: 'exact', head: true })
      .eq('umpire_id', user.id)
      .in('status', ['proposed', 'accepted']);

    // Get completed cases count
    const { count: completedCount, error: completedError } = await supabase
      .from('bet_umpires')
      .select('*', { count: 'exact', head: true })
      .eq('umpire_id', user.id)
      .eq('status', 'decided');

    // Get total earnings from transactions
    const { data: earnings, error: earningsError } = await supabase
      .from('transactions')
      .select('amount')
      .eq('user_id', user.id)
      .eq('transaction_type', 'fee')
      .eq('status', 'completed');

    const total_earnings = earnings?.reduce((sum, t) => sum + t.amount, 0) || 0;

    // Calculate response rate (cases accepted / cases proposed)
    const { count: proposedCount } = await supabase
      .from('bet_umpires')
      .select('*', { count: 'exact', head: true })
      .eq('umpire_id', user.id);

    const { count: acceptedCount } = await supabase
      .from('bet_umpires')
      .select('*', { count: 'exact', head: true })
      .eq('umpire_id', user.id)
      .neq('status', 'declined');

    const response_rate = proposedCount && proposedCount > 0
      ? Math.round((acceptedCount || 0) / proposedCount * 100)
      : 100;

    // Calculate accuracy rate (simplified - based on reputation)
    // In a real system, this would track disputed decisions
    const accuracy_rate = Math.min(100, Math.round((profile.reputation_score / 100) * 100));

    return successResponse({
      pending_cases: pendingCount || 0,
      completed_cases: completedCount || 0,
      total_earnings,
      reputation_score: profile.reputation_score,
      response_rate,
      accuracy_rate,
    });

  } catch (error) {
    console.error('Error in get-umpire-stats:', error);
    return errorResponse('Internal server error', 500);
  }
});
