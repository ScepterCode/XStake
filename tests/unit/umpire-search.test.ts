/**
 * Umpire Search Unit Tests
 * 
 * Tests for umpire search functionality including:
 * - Username search with autocomplete
 * - ID lookup
 * - Filtering (verified, min reputation)
 * - Sorting (reputation, cases handled, success rate)
 * - Pagination
 * - Stats calculation
 * 
 * Validates: Requirements FR-5.1 through FR-5.8
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';

// Initialize Supabase client for testing with service role key
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

describe('Umpire Search - Username Search', () => {
  let testUmpireId1: string;
  let testUmpireId2: string;
  let testUmpireId3: string;

  beforeAll(async () => {
    // Create test umpires
    const timestamp = Date.now();
    testUmpireId1 = crypto.randomUUID();
    testUmpireId2 = crypto.randomUUID();
    testUmpireId3 = crypto.randomUUID();

    await supabase.from('users').insert([
      {
        id: testUmpireId1,
        twitter_id: `umpire_twitter_${timestamp}_1`,
        twitter_handle: `umpire${timestamp}_1`,
        display_name: 'Test Umpire 1',
        username: `umpire_test_${timestamp}_1`,
        username_lowercase: `umpire_test_${timestamp}_1`,
        is_umpire: true,
        umpire_verified: true,
        reputation_score: 150,
      },
      {
        id: testUmpireId2,
        twitter_id: `umpire_twitter_${timestamp}_2`,
        twitter_handle: `umpire${timestamp}_2`,
        display_name: 'Test Umpire 2',
        username: `umpire_test_${timestamp}_2`,
        username_lowercase: `umpire_test_${timestamp}_2`,
        is_umpire: true,
        umpire_verified: true,
        reputation_score: 180,
      },
      {
        id: testUmpireId3,
        twitter_id: `umpire_twitter_${timestamp}_3`,
        twitter_handle: `umpire${timestamp}_3`,
        display_name: 'Test Umpire 3',
        username: `umpire_test_${timestamp}_3`,
        username_lowercase: `umpire_test_${timestamp}_3`,
        is_umpire: true,
        umpire_verified: false,
        reputation_score: 120,
      },
    ]);
  });

  afterAll(async () => {
    // Clean up test umpires
    if (testUmpireId1) {
      await supabase.from('users').delete().eq('id', testUmpireId1);
    }
    if (testUmpireId2) {
      await supabase.from('users').delete().eq('id', testUmpireId2);
    }
    if (testUmpireId3) {
      await supabase.from('users').delete().eq('id', testUmpireId3);
    }
  });

  it('should search umpires by username prefix', async () => {
    const { data: umpire1 } = await supabase
      .from('users')
      .select('username')
      .eq('id', testUmpireId1)
      .single();

    const searchPrefix = umpire1!.username.substring(0, 10);

    const { data, error } = await supabase
      .from('users')
      .select('id, username, is_umpire, umpire_verified')
      .ilike('username_lowercase', `${searchPrefix}%`)
      .eq('is_umpire', true)
      .eq('account_status', 'active');

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data!.length).toBeGreaterThan(0);
    expect(data!.some(u => u.id === testUmpireId1)).toBe(true);
  });

  it('should return only verified umpires when filtered', async () => {
    const { data: umpire1 } = await supabase
      .from('users')
      .select('username')
      .eq('id', testUmpireId1)
      .single();

    const searchPrefix = umpire1!.username.substring(0, 10);

    const { data, error } = await supabase
      .from('users')
      .select('id, username, umpire_verified')
      .ilike('username_lowercase', `${searchPrefix}%`)
      .eq('is_umpire', true)
      .eq('umpire_verified', true)
      .eq('account_status', 'active');

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data!.every(u => u.umpire_verified === true)).toBe(true);
    expect(data!.some(u => u.id === testUmpireId3)).toBe(false); // Unverified umpire excluded
  });

  it('should order results by reputation score', async () => {
    const { data: umpire1 } = await supabase
      .from('users')
      .select('username')
      .eq('id', testUmpireId1)
      .single();

    const searchPrefix = umpire1!.username.substring(0, 10);

    const { data, error } = await supabase
      .from('users')
      .select('id, username, reputation_score')
      .ilike('username_lowercase', `${searchPrefix}%`)
      .eq('is_umpire', true)
      .eq('account_status', 'active')
      .order('reputation_score', { ascending: false });

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data!.length).toBeGreaterThan(0);

    // Verify descending order
    for (let i = 0; i < data!.length - 1; i++) {
      expect(data![i].reputation_score).toBeGreaterThanOrEqual(data![i + 1].reputation_score);
    }
  });

  it('should filter by minimum reputation score', async () => {
    const minReputation = 140;

    const { data: umpire1 } = await supabase
      .from('users')
      .select('username')
      .eq('id', testUmpireId1)
      .single();

    const searchPrefix = umpire1!.username.substring(0, 10);

    const { data, error } = await supabase
      .from('users')
      .select('id, username, reputation_score')
      .ilike('username_lowercase', `${searchPrefix}%`)
      .eq('is_umpire', true)
      .gte('reputation_score', minReputation)
      .eq('account_status', 'active');

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data!.every(u => u.reputation_score >= minReputation)).toBe(true);
  });

  it('should be case-insensitive', async () => {
    const { data: umpire1 } = await supabase
      .from('users')
      .select('username')
      .eq('id', testUmpireId1)
      .single();

    const searchPrefix = umpire1!.username.substring(0, 10).toUpperCase();

    const { data, error } = await supabase
      .from('users')
      .select('id, username')
      .ilike('username_lowercase', `${searchPrefix.toLowerCase()}%`)
      .eq('is_umpire', true)
      .eq('account_status', 'active');

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data!.some(u => u.id === testUmpireId1)).toBe(true);
  });
});

describe('Umpire Search - ID Lookup', () => {
  let testUmpireId: string;

  beforeAll(async () => {
    const timestamp = Date.now();
    testUmpireId = crypto.randomUUID();

    await supabase.from('users').insert({
      id: testUmpireId,
      twitter_id: `umpire_id_test_${timestamp}`,
      twitter_handle: `umpire_id_${timestamp}`,
      display_name: 'ID Test Umpire',
      username: `umpire_id_${timestamp}`,
      username_lowercase: `umpire_id_${timestamp}`,
      is_umpire: true,
      umpire_verified: true,
      reputation_score: 160,
    });
  });

  afterAll(async () => {
    if (testUmpireId) {
      await supabase.from('users').delete().eq('id', testUmpireId);
    }
  });

  it('should find umpire by exact ID', async () => {
    const { data, error } = await supabase
      .from('users')
      .select('id, username, is_umpire')
      .eq('id', testUmpireId)
      .eq('is_umpire', true)
      .single();

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data!.id).toBe(testUmpireId);
    expect(data!.is_umpire).toBe(true);
  });

  it('should return null for non-existent ID', async () => {
    const fakeId = crypto.randomUUID();

    const { data, error } = await supabase
      .from('users')
      .select('id, username')
      .eq('id', fakeId)
      .eq('is_umpire', true)
      .single();

    expect(error).not.toBeNull();
    expect(data).toBeNull();
  });

  it('should return null for non-umpire user ID', async () => {
    const regularUserId = crypto.randomUUID();
    const timestamp = Date.now();

    // Create regular user
    await supabase.from('users').insert({
      id: regularUserId,
      twitter_id: `regular_user_${timestamp}`,
      twitter_handle: `regular_${timestamp}`,
      display_name: 'Regular User',
      is_umpire: false,
    });

    const { data, error } = await supabase
      .from('users')
      .select('id, username')
      .eq('id', regularUserId)
      .eq('is_umpire', true)
      .single();

    expect(error).not.toBeNull();
    expect(data).toBeNull();

    // Clean up
    await supabase.from('users').delete().eq('id', regularUserId);
  });
});

describe('Umpire Search - Pagination', () => {
  let testUmpireIds: string[] = [];

  beforeAll(async () => {
    const timestamp = Date.now();

    // Create 25 test umpires for pagination testing
    const umpires = [];
    for (let i = 0; i < 25; i++) {
      const id = crypto.randomUUID();
      testUmpireIds.push(id);
      umpires.push({
        id,
        twitter_id: `page_umpire_${timestamp}_${i}`,
        twitter_handle: `page_ump_${timestamp}_${i}`,
        display_name: `Page Umpire ${i}`,
        username: `page_umpire_${timestamp}_${i}`,
        username_lowercase: `page_umpire_${timestamp}_${i}`,
        is_umpire: true,
        umpire_verified: true,
        reputation_score: 100 + i,
      });
    }

    await supabase.from('users').insert(umpires);
  });

  afterAll(async () => {
    // Clean up test umpires
    for (const id of testUmpireIds) {
      await supabase.from('users').delete().eq('id', id);
    }
  });

  it('should return first page with limit 20', async () => {
    const { data: firstUmpire } = await supabase
      .from('users')
      .select('username')
      .eq('id', testUmpireIds[0])
      .single();

    const searchPrefix = firstUmpire!.username.substring(0, 13);

    const { data, error } = await supabase
      .from('users')
      .select('id, username')
      .ilike('username_lowercase', `${searchPrefix}%`)
      .eq('is_umpire', true)
      .order('reputation_score', { ascending: false })
      .range(0, 19); // First 20 results

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data!.length).toBe(20);
  });

  it('should return second page with remaining results', async () => {
    const { data: firstUmpire } = await supabase
      .from('users')
      .select('username')
      .eq('id', testUmpireIds[0])
      .single();

    const searchPrefix = firstUmpire!.username.substring(0, 13);

    const { data, error } = await supabase
      .from('users')
      .select('id, username')
      .ilike('username_lowercase', `${searchPrefix}%`)
      .eq('is_umpire', true)
      .order('reputation_score', { ascending: false })
      .range(20, 39); // Second page (21-40)

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data!.length).toBe(5); // Only 5 remaining (25 total)
  });

  it('should return correct total count', async () => {
    const { data: firstUmpire } = await supabase
      .from('users')
      .select('username')
      .eq('id', testUmpireIds[0])
      .single();

    const searchPrefix = firstUmpire!.username.substring(0, 13);

    const { count, error } = await supabase
      .from('users')
      .select('id', { count: 'exact', head: true })
      .ilike('username_lowercase', `${searchPrefix}%`)
      .eq('is_umpire', true);

    expect(error).toBeNull();
    expect(count).toBe(25);
  });
});

describe('Umpire Stats Calculation', () => {
  let testUmpireId: string;
  let testBetId1: string;
  let testBetId2: string;
  let testCreatorId: string;
  let testAcceptorId: string;

  beforeAll(async () => {
    const timestamp = Date.now();
    testUmpireId = crypto.randomUUID();
    testBetId1 = crypto.randomUUID();
    testBetId2 = crypto.randomUUID();
    testCreatorId = crypto.randomUUID();
    testAcceptorId = crypto.randomUUID();

    // Create test users
    await supabase.from('users').insert([
      {
        id: testUmpireId,
        twitter_id: `stats_umpire_${timestamp}`,
        twitter_handle: `stats_ump_${timestamp}`,
        display_name: 'Stats Umpire',
        username: `stats_umpire_${timestamp}`,
        username_lowercase: `stats_umpire_${timestamp}`,
        is_umpire: true,
        umpire_verified: true,
        reputation_score: 170,
      },
      {
        id: testCreatorId,
        twitter_id: `creator_${timestamp}`,
        twitter_handle: `creator_${timestamp}`,
        display_name: 'Creator',
      },
      {
        id: testAcceptorId,
        twitter_id: `acceptor_${timestamp}`,
        twitter_handle: `acceptor_${timestamp}`,
        display_name: 'Acceptor',
      },
    ]);

    // Create test bets
    await supabase.from('bets').insert([
      {
        id: testBetId1,
        creator_id: testCreatorId,
        acceptor_id: testAcceptorId,
        title: 'Test Bet 1',
        description: 'Test bet for stats',
        stake_amount: 1000,
        category: 'sports',
        deadline: new Date(Date.now() + 86400000).toISOString(),
        status: 'active',
      },
      {
        id: testBetId2,
        creator_id: testCreatorId,
        acceptor_id: testAcceptorId,
        title: 'Test Bet 2',
        description: 'Test bet for stats',
        stake_amount: 2000,
        category: 'sports',
        deadline: new Date(Date.now() + 86400000).toISOString(),
        status: 'active',
      },
    ]);

    // Create umpire assignments
    const now = new Date();
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);

    await supabase.from('bet_umpires').insert([
      {
        bet_id: testBetId1,
        umpire_id: testUmpireId,
        proposed_by: 'creator',
        status: 'decided',
        decision: 'Creator wins',
        decision_confidence: 8,
        created_at: twoHoursAgo.toISOString(),
        submitted_at: now.toISOString(),
      },
      {
        bet_id: testBetId2,
        umpire_id: testUmpireId,
        proposed_by: 'acceptor',
        status: 'decided',
        decision: 'Acceptor wins',
        decision_confidence: 9,
        created_at: twoHoursAgo.toISOString(),
        submitted_at: now.toISOString(),
      },
    ]);
  });

  afterAll(async () => {
    // Clean up in reverse order of dependencies
    if (testBetId1 && testBetId2) {
      await supabase.from('bet_umpires').delete().in('bet_id', [testBetId1, testBetId2]);
      await supabase.from('bets').delete().in('id', [testBetId1, testBetId2]);
    }
    if (testUmpireId) {
      await supabase.from('users').delete().eq('id', testUmpireId);
    }
    if (testCreatorId) {
      await supabase.from('users').delete().eq('id', testCreatorId);
    }
    if (testAcceptorId) {
      await supabase.from('users').delete().eq('id', testAcceptorId);
    }
  });

  it('should calculate total cases handled', async () => {
    const { data, error } = await supabase
      .from('bet_umpires')
      .select('id')
      .eq('umpire_id', testUmpireId)
      .eq('status', 'decided');

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data!.length).toBe(2);
  });

  it('should calculate successful resolutions', async () => {
    const { data, error } = await supabase
      .from('bet_umpires')
      .select('id, status')
      .eq('umpire_id', testUmpireId)
      .eq('status', 'decided');

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data!.length).toBe(2);
    expect(data!.every(c => c.status === 'decided')).toBe(true);
  });

  it('should calculate success rate', async () => {
    const { data, error } = await supabase
      .from('bet_umpires')
      .select('id, status')
      .eq('umpire_id', testUmpireId);

    expect(error).toBeNull();
    expect(data).toBeDefined();

    const totalCases = data!.length;
    const successfulCases = data!.filter(c => c.status === 'decided').length;
    const successRate = Math.round((successfulCases / totalCases) * 100);

    expect(successRate).toBe(100); // All cases decided
  });

  it('should calculate average resolution time', async () => {
    const { data, error } = await supabase
      .from('bet_umpires')
      .select('created_at, submitted_at')
      .eq('umpire_id', testUmpireId)
      .eq('status', 'decided');

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data!.length).toBe(2);

    let totalHours = 0;
    for (const caseItem of data!) {
      const created = new Date(caseItem.created_at).getTime();
      const submitted = new Date(caseItem.submitted_at!).getTime();
      const hours = (submitted - created) / (1000 * 60 * 60);
      totalHours += hours;
    }

    const avgHours = totalHours / data!.length;
    expect(avgHours).toBeGreaterThan(0);
    expect(avgHours).toBeLessThanOrEqual(3); // Should be around 2 hours
  });
});

describe('Umpire Search - Sorting', () => {
  let testUmpireIds: string[] = [];

  beforeAll(async () => {
    const timestamp = Date.now();

    // Create umpires with different stats
    const umpires = [
      {
        id: crypto.randomUUID(),
        twitter_id: `sort_umpire_${timestamp}_1`,
        twitter_handle: `sort_ump_${timestamp}_1`,
        display_name: 'High Rep Umpire',
        username: `sort_umpire_${timestamp}_1`,
        username_lowercase: `sort_umpire_${timestamp}_1`,
        is_umpire: true,
        umpire_verified: true,
        reputation_score: 190,
      },
      {
        id: crypto.randomUUID(),
        twitter_id: `sort_umpire_${timestamp}_2`,
        twitter_handle: `sort_ump_${timestamp}_2`,
        display_name: 'Medium Rep Umpire',
        username: `sort_umpire_${timestamp}_2`,
        username_lowercase: `sort_umpire_${timestamp}_2`,
        is_umpire: true,
        umpire_verified: true,
        reputation_score: 150,
      },
      {
        id: crypto.randomUUID(),
        twitter_id: `sort_umpire_${timestamp}_3`,
        twitter_handle: `sort_ump_${timestamp}_3`,
        display_name: 'Low Rep Umpire',
        username: `sort_umpire_${timestamp}_3`,
        username_lowercase: `sort_umpire_${timestamp}_3`,
        is_umpire: true,
        umpire_verified: true,
        reputation_score: 110,
      },
    ];

    testUmpireIds = umpires.map(u => u.id);
    await supabase.from('users').insert(umpires);
  });

  afterAll(async () => {
    for (const id of testUmpireIds) {
      await supabase.from('users').delete().eq('id', id);
    }
  });

  it('should sort by reputation score (descending)', async () => {
    const { data: firstUmpire } = await supabase
      .from('users')
      .select('username')
      .eq('id', testUmpireIds[0])
      .single();

    const searchPrefix = firstUmpire!.username.substring(0, 13);

    const { data, error } = await supabase
      .from('users')
      .select('id, username, reputation_score')
      .ilike('username_lowercase', `${searchPrefix}%`)
      .eq('is_umpire', true)
      .order('reputation_score', { ascending: false });

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data!.length).toBe(3);

    // Verify descending order
    expect(data![0].reputation_score).toBe(190);
    expect(data![1].reputation_score).toBe(150);
    expect(data![2].reputation_score).toBe(110);
  });
});

describe('Umpire Search - Edge Cases', () => {
  it('should return empty array for non-existent username', async () => {
    const { data, error } = await supabase
      .from('users')
      .select('id, username')
      .ilike('username_lowercase', 'nonexistent_umpire_xyz%')
      .eq('is_umpire', true);

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data!.length).toBe(0);
  });

  it('should handle empty search query', async () => {
    const { data, error } = await supabase
      .from('users')
      .select('id, username')
      .eq('is_umpire', true)
      .eq('umpire_verified', true)
      .limit(10);

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(Array.isArray(data)).toBe(true);
  });

  it('should exclude inactive umpires', async () => {
    const timestamp = Date.now();
    const inactiveUmpireId = crypto.randomUUID();

    await supabase.from('users').insert({
      id: inactiveUmpireId,
      twitter_id: `inactive_umpire_${timestamp}`,
      twitter_handle: `inactive_${timestamp}`,
      display_name: 'Inactive Umpire',
      username: `inactive_umpire_${timestamp}`,
      username_lowercase: `inactive_umpire_${timestamp}`,
      is_umpire: true,
      umpire_verified: true,
      account_status: 'suspended',
    });

    const { data, error } = await supabase
      .from('users')
      .select('id, username')
      .ilike('username_lowercase', `inactive_umpire_${timestamp}%`)
      .eq('is_umpire', true)
      .eq('account_status', 'active');

    expect(error).toBeNull();
    expect(data).toBeDefined();
    expect(data!.some(u => u.id === inactiveUmpireId)).toBe(false);

    // Clean up
    await supabase.from('users').delete().eq('id', inactiveUmpireId);
  });
});
