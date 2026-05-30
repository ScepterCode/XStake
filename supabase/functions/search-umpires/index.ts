// Edge Function: Search Umpires
// Description: Search for umpires by username or ID with filtering and sorting
// Task: 6.1-6.9

import { createClient } from '../_shared/supabase.ts';
import { corsHeaders } from '../_shared/cors.ts';
import { errorResponse, successResponse } from '../_shared/response.ts';

interface SearchUmpiresRequest {
  query?: string;           // Username search query
  umpire_id?: string;       // Direct ID lookup
  verified_only?: boolean;  // Filter for verified umpires
  min_reputation?: number;  // Minimum reputation score
  sort_by?: 'reputation' | 'cases_handled' | 'success_rate';
  page?: number;            // Page number (1-indexed)
  page_size?: number;       // Results per page (default 20)
}

interface UmpireResult {
  id: string;
  username: string;
  display_name: string;
  reputation_score: number;
  umpire_verified: boolean;
  umpire_stats: {
    cases_handled: number;
    successful_resolutions: number;
    success_rate: number;
    avg_resolution_time_hours: number;
  };
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Parse query parameters
    const url = new URL(req.url);
    const query = url.searchParams.get('query') || undefined;
    const umpire_id = url.searchParams.get('id') || undefined;
    const verified_only = url.searchParams.get('verifiedOnly') !== 'false'; // Default true
    const min_reputation = parseInt(url.searchParams.get('minReputation') || '0');
    const sort_by = (url.searchParams.get('sortBy') || 'reputation') as 'reputation' | 'cases_handled' | 'success_rate';
    const page = parseInt(url.searchParams.get('page') || '1');
    const page_size = parseInt(url.searchParams.get('limit') || '20');

    console.log('[Search Umpires] Request:', { query, umpire_id, verified_only, min_reputation, sort_by, page });

    // Initialize Supabase client
    const supabase = createClient(req);

    // Validate inputs
    if (!query && !umpire_id) {
      // If no query or ID, return all umpires (browse mode)
      // This is allowed for browsing the umpire directory
    }

    if (page < 1 || page_size < 1 || page_size > 100) {
      return errorResponse('Invalid pagination parameters', 400);
    }

    // ========================================================================
    // CASE 1: Direct ID Lookup
    // ========================================================================

    if (umpire_id) {
      const { data: umpire, error: lookupError } = await supabase
        .from('users')
        .select(`
          id,
          username,
          display_name,
          reputation_score,
          is_umpire,
          umpire_verified
        `)
        .eq('id', umpire_id)
        .eq('is_umpire', true)
        .eq('account_status', 'active')
        .single();

      if (lookupError || !umpire) {
        return errorResponse('Umpire not found', 404);
      }

      // Apply verified filter
      if (verified_only && !umpire.umpire_verified) {
        return errorResponse('Umpire is not verified', 404);
      }

      // Get umpire stats
      const stats = await getUmpireStats(supabase, umpire_id);

      const result: UmpireResult = {
        id: umpire.id,
        username: umpire.username || '',
        display_name: umpire.display_name || '',
        reputation_score: umpire.reputation_score || 0,
        umpire_verified: umpire.umpire_verified || false,
        umpire_stats: stats,
      };

      return successResponse({
        umpires: [result],
        pagination: {
          page: 1,
          page_size: 1,
          total: 1,
          total_pages: 1,
        },
      });
    }

    // ========================================================================
    // CASE 2: Username Search with Autocomplete or Browse All
    // ========================================================================

    // Build query
    let queryBuilder = supabase
      .from('users')
      .select(`
        id,
        username,
        username_lowercase,
        display_name,
        reputation_score,
        is_umpire,
        umpire_verified
      `, { count: 'exact' })
      .eq('is_umpire', true)
      .eq('account_status', 'active');

    // Apply verified filter (default: only show verified umpires)
    if (verified_only) {
      queryBuilder = queryBuilder.eq('umpire_verified', true);
    }

    // Apply reputation filter
    if (min_reputation > 0) {
      queryBuilder = queryBuilder.gte('reputation_score', min_reputation);
    }

    // Apply username search (case-insensitive, prefix match for autocomplete)
    if (query) {
      const searchQuery = query.toLowerCase().trim();
      queryBuilder = queryBuilder.or(
        `username_lowercase.ilike.${searchQuery}%,display_name.ilike.%${searchQuery}%`
      );
    }

    // Apply sorting (initial sort, may be re-sorted after stats)
    switch (sort_by) {
      case 'reputation':
        queryBuilder = queryBuilder.order('reputation_score', { ascending: false });
        break;
      case 'cases_handled':
      case 'success_rate':
        // Will sort after fetching stats
        queryBuilder = queryBuilder.order('reputation_score', { ascending: false });
        break;
    }

    // Apply pagination
    const offset = (page - 1) * page_size;
    queryBuilder = queryBuilder.range(offset, offset + page_size - 1);

    // Execute query
    const { data: umpires, error: searchError, count } = await queryBuilder;

    if (searchError) {
      console.error('[Search Umpires] Search error:', searchError);
      return errorResponse('Failed to search umpires', 500);
    }

    if (!umpires || umpires.length === 0) {
      return successResponse({
        umpires: [],
        pagination: {
          page,
          page_size,
          total: 0,
          total_pages: 0,
        },
      });
    }

    // Get stats for all umpires (batch query)
    const umpireIds = umpires.map(u => u.id);
    const statsMap = await getUmpireStatsBatch(supabase, umpireIds);

    // Build results
    let results: UmpireResult[] = umpires.map(umpire => ({
      id: umpire.id,
      username: umpire.username || '',
      display_name: umpire.display_name || '',
      reputation_score: umpire.reputation_score || 0,
      umpire_verified: umpire.umpire_verified || false,
      umpire_stats: statsMap.get(umpire.id) || {
        cases_handled: 0,
        successful_resolutions: 0,
        success_rate: 0,
        avg_resolution_time_hours: 0,
      },
    }));

    // Sort by cases_handled or success_rate if requested
    if (sort_by === 'cases_handled') {
      results.sort((a, b) => b.umpire_stats.cases_handled - a.umpire_stats.cases_handled);
    } else if (sort_by === 'success_rate') {
      results.sort((a, b) => b.umpire_stats.success_rate - a.umpire_stats.success_rate);
    }

    return successResponse({
      umpires: results,
      pagination: {
        page,
        page_size,
        total: count || 0,
        total_pages: Math.ceil((count || 0) / page_size),
      },
    });

  } catch (error) {
    console.error('[Search Umpires] Error:', error);
    return errorResponse(
      error instanceof Error ? error.message : 'Failed to search umpires',
      500
    );
  }
});

// ============================================================================
// Helper Functions
// ============================================================================

async function getUmpireStats(supabase: any, umpireId: string) {
  // Query bet_umpires table for stats
  const { data: cases, error } = await supabase
    .from('bet_umpires')
    .select('status, decision, created_at, submitted_at')
    .eq('umpire_id', umpireId);

  if (error || !cases) {
    return {
      cases_handled: 0,
      successful_resolutions: 0,
      success_rate: 0,
      avg_resolution_time_hours: 0,
    };
  }

  const casesHandled = cases.length;
  const decidedCases = cases.filter((c: any) => c.status === 'decided');
  const successfulResolutions = decidedCases.length;
  const successRate = casesHandled > 0 ? (successfulResolutions / casesHandled) * 100 : 0;

  // Calculate average resolution time
  let totalResolutionTime = 0;
  let resolvedCount = 0;

  for (const c of decidedCases) {
    if (c.created_at && c.submitted_at) {
      const created = new Date(c.created_at).getTime();
      const submitted = new Date(c.submitted_at).getTime();
      totalResolutionTime += (submitted - created);
      resolvedCount++;
    }
  }

  const avgResolutionTimeHours = resolvedCount > 0
    ? totalResolutionTime / resolvedCount / (1000 * 60 * 60)
    : 0;

  return {
    cases_handled: casesHandled,
    successful_resolutions: successfulResolutions,
    success_rate: Math.round(successRate * 10) / 10, // Round to 1 decimal
    avg_resolution_time_hours: Math.round(avgResolutionTimeHours * 10) / 10,
  };
}

async function getUmpireStatsBatch(supabase: any, umpireIds: string[]) {
  // Query all cases for these umpires
  const { data: cases, error } = await supabase
    .from('bet_umpires')
    .select('umpire_id, status, decision, created_at, submitted_at')
    .in('umpire_id', umpireIds);

  if (error || !cases) {
    return new Map();
  }

  // Group by umpire_id
  const statsMap = new Map();

  for (const umpireId of umpireIds) {
    const umpireCases = cases.filter((c: any) => c.umpire_id === umpireId);
    const casesHandled = umpireCases.length;
    const decidedCases = umpireCases.filter((c: any) => c.status === 'decided');
    const successfulResolutions = decidedCases.length;
    const successRate = casesHandled > 0 ? (successfulResolutions / casesHandled) * 100 : 0;

    // Calculate average resolution time
    let totalResolutionTime = 0;
    let resolvedCount = 0;

    for (const c of decidedCases) {
      if (c.created_at && c.submitted_at) {
        const created = new Date(c.created_at).getTime();
        const submitted = new Date(c.submitted_at).getTime();
        totalResolutionTime += (submitted - created);
        resolvedCount++;
      }
    }

    const avgResolutionTimeHours = resolvedCount > 0
      ? totalResolutionTime / resolvedCount / (1000 * 60 * 60)
      : 0;

    statsMap.set(umpireId, {
      cases_handled: casesHandled,
      successful_resolutions: successfulResolutions,
      success_rate: Math.round(successRate * 10) / 10,
      avg_resolution_time_hours: Math.round(avgResolutionTimeHours * 10) / 10,
    });
  }

  return statsMap;
}
