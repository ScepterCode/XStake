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

    // Get query parameters
    const url = new URL(req.url);
    const status = url.searchParams.get('status') || 'all';

    // Build query
    let query = supabase
      .from('bet_umpires')
      .select(`
        id,
        bet_id,
        status,
        accepted_at,
        submitted_at,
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
      .eq('umpire_id', user.id)
      .order('created_at', { ascending: false });

    // Filter by status if specified
    if (status !== 'all') {
      if (status === 'pending') {
        query = query.in('status', ['proposed', 'accepted']);
      } else if (status === 'decided') {
        query = query.eq('status', 'decided');
      }
    }

    const { data: cases, error: casesError } = await query;

    if (casesError) {
      console.error('Error fetching umpire cases:', casesError);
      return errorResponse('Failed to fetch umpire cases');
    }

    // Transform data for frontend
    const transformedCases = cases?.map((case_: any) => ({
      id: case_.id,
      bet_id: case_.bet_id,
      bet_title: case_.bets?.title || 'Unknown',
      bet_description: case_.bets?.description || '',
      stake_amount: case_.bets?.stake_amount || 0,
      category: case_.bets?.category || 'other',
      deadline: case_.bets?.deadline || new Date().toISOString(),
      status: case_.status === 'decided' ? 'decided' : 'pending',
      decision: case_.decision,
      decision_confidence: case_.decision_confidence,
      created_at: case_.accepted_at || new Date().toISOString(),
    })) || [];

    return successResponse({
      cases: transformedCases,
      count: transformedCases.length,
    });

  } catch (error) {
    console.error('Error in get-umpire-cases:', error);
    return errorResponse('Internal server error', 500);
  }
});
