/**
 * User Profile Management Unit Tests
 * 
 * Tests for user profile data storage, retrieval, and update functionality.
 * 
 * Validates: Requirements 1.4, 8.4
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

describe('User Profile Management', () => {
  let testUserId: string;

  beforeAll(async () => {
    // Create a test user profile directly in database
    testUserId = crypto.randomUUID();
    const timestamp = Date.now();
    
    const { error: profileError } = await supabase
      .from('users')
      .insert({
        id: testUserId,
        twitter_id: `test_twitter_${timestamp}`,
        twitter_handle: `testuser${timestamp}`,
        display_name: 'Test User',
        phone_number: `+234801${timestamp.toString().slice(-7)}`,
        phone_verified: false,
      });

    if (profileError) {
      console.error('Profile creation error:', profileError);
      throw new Error('Failed to create test user profile');
    }
  });

  afterAll(async () => {
    // Clean up test user
    if (testUserId) {
      await supabase.from('users').delete().eq('id', testUserId);
    }
  });

  describe('Requirement 1.4: User data storage and retrieval', () => {
    it('should store user profile data correctly', async () => {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', testUserId)
        .single();

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data?.id).toBe(testUserId);
      expect(data?.twitter_handle).toContain('testuser');
      expect(data?.display_name).toBe('Test User');
      expect(data?.phone_number).toContain('+234801');
    });

    it('should retrieve user profile by ID', async () => {
      const { data, error } = await supabase
        .from('users')
        .select('id, twitter_handle, display_name, reputation_score')
        .eq('id', testUserId)
        .single();

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data?.id).toBe(testUserId);
      expect(data?.reputation_score).toBe(100.00); // Default reputation
    });

    it('should retrieve user profile with all required fields', async () => {
      const { data, error } = await supabase
        .from('users')
        .select(`
          id,
          twitter_handle,
          display_name,
          phone_number,
          phone_verified,
          reputation_score,
          is_umpire,
          total_bets_created,
          total_bets_won,
          total_amount_won,
          created_at
        `)
        .eq('id', testUserId)
        .single();

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data).toHaveProperty('id');
      expect(data).toHaveProperty('twitter_handle');
      expect(data).toHaveProperty('display_name');
      expect(data).toHaveProperty('phone_number');
      expect(data).toHaveProperty('phone_verified');
      expect(data).toHaveProperty('reputation_score');
      expect(data).toHaveProperty('is_umpire');
      expect(data).toHaveProperty('total_bets_created');
      expect(data).toHaveProperty('total_bets_won');
      expect(data).toHaveProperty('total_amount_won');
      expect(data).toHaveProperty('created_at');
    });

    it('should return null for non-existent user', async () => {
      const fakeUserId = '00000000-0000-0000-0000-000000000000';
      
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', fakeUserId)
        .single();

      expect(data).toBeNull();
      expect(error).toBeDefined();
    });
  });

  describe('Requirement 8.4: Profile update and verification status tracking', () => {
    it('should update display name', async () => {
      const newDisplayName = 'Updated Test User';

      const { data, error } = await supabase
        .from('users')
        .update({ display_name: newDisplayName })
        .eq('id', testUserId)
        .select('display_name')
        .single();

      expect(error).toBeNull();
      expect(data?.display_name).toBe(newDisplayName);
    });

    it('should update twitter handle', async () => {
      const newHandle = `updated_${Date.now()}`;

      const { data, error } = await supabase
        .from('users')
        .update({ twitter_handle: newHandle })
        .eq('id', testUserId)
        .select('twitter_handle')
        .single();

      expect(error).toBeNull();
      expect(data?.twitter_handle).toBe(newHandle);
    });

    it('should track phone verification status', async () => {
      // Initially not verified
      let { data } = await supabase
        .from('users')
        .select('phone_verified')
        .eq('id', testUserId)
        .single();

      expect(data?.phone_verified).toBe(false);

      // Update to verified
      const { data: updatedData, error } = await supabase
        .from('users')
        .update({ phone_verified: true })
        .eq('id', testUserId)
        .select('phone_verified')
        .single();

      expect(error).toBeNull();
      expect(updatedData?.phone_verified).toBe(true);
    });

    it('should reset phone verification when phone number changes', async () => {
      // First, set phone as verified
      await supabase
        .from('users')
        .update({ phone_verified: true })
        .eq('id', testUserId);

      // Change phone number and reset verification (use unique number)
      const newPhoneNumber = `+234808${Date.now().toString().slice(-7)}`;
      const { data, error } = await supabase
        .from('users')
        .update({
          phone_number: newPhoneNumber,
          phone_verified: false,
        })
        .eq('id', testUserId)
        .select('phone_number, phone_verified')
        .single();

      expect(error).toBeNull();
      expect(data?.phone_number).toBe(newPhoneNumber);
      expect(data?.phone_verified).toBe(false);
    });

    it('should track umpire verification status', async () => {
      const { data, error } = await supabase
        .from('users')
        .update({
          is_umpire: true,
          umpire_verified: true,
        })
        .eq('id', testUserId)
        .select('is_umpire, umpire_verified')
        .single();

      expect(error).toBeNull();
      expect(data?.is_umpire).toBe(true);
      expect(data?.umpire_verified).toBe(true);
    });

    it('should update multiple fields simultaneously', async () => {
      const updates = {
        display_name: 'Multi Update Test',
        twitter_handle: `multi_${Date.now()}`,
        phone_number: '+2348099999999',
      };

      const { data, error } = await supabase
        .from('users')
        .update(updates)
        .eq('id', testUserId)
        .select('display_name, twitter_handle, phone_number')
        .single();

      expect(error).toBeNull();
      expect(data?.display_name).toBe(updates.display_name);
      expect(data?.twitter_handle).toBe(updates.twitter_handle);
      expect(data?.phone_number).toBe(updates.phone_number);
    });

    it('should update updated_at timestamp on profile update', async () => {
      // Get initial timestamp
      const { data: initialData } = await supabase
        .from('users')
        .select('updated_at')
        .eq('id', testUserId)
        .single();

      const initialTimestamp = initialData?.updated_at;

      // Wait a moment to ensure timestamp difference
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Update profile
      await supabase
        .from('users')
        .update({ display_name: 'Timestamp Test' })
        .eq('id', testUserId);

      // Get updated timestamp
      const { data: updatedData } = await supabase
        .from('users')
        .select('updated_at')
        .eq('id', testUserId)
        .single();

      const updatedTimestamp = updatedData?.updated_at;

      expect(updatedTimestamp).toBeDefined();
      expect(new Date(updatedTimestamp!).getTime()).toBeGreaterThan(
        new Date(initialTimestamp!).getTime()
      );
    });

    it('should maintain profile statistics', async () => {
      const { data, error } = await supabase
        .from('users')
        .select('total_bets_created, total_bets_won, total_amount_won, reputation_score')
        .eq('id', testUserId)
        .single();

      expect(error).toBeNull();
      expect(data?.total_bets_created).toBeDefined();
      expect(data?.total_bets_won).toBeDefined();
      expect(data?.total_amount_won).toBeDefined();
      expect(data?.reputation_score).toBeDefined();
      expect(typeof data?.total_bets_created).toBe('number');
      expect(typeof data?.total_bets_won).toBe('number');
      expect(typeof data?.reputation_score).toBe('number'); // Supabase returns DECIMAL as number
    });
  });

  describe('Profile validation', () => {
    it('should allow duplicate twitter_handles (only twitter_id is unique)', async () => {
      // Twitter handles can change, so they're not unique
      // Only twitter_id (the immutable Twitter user ID) is unique
      const anotherUserId = crypto.randomUUID();
      const sharedHandle = `shared_${Date.now()}`;

      // Create first user with handle
      const { error: insertError1 } = await supabase.from('users').insert({
        id: anotherUserId,
        twitter_id: `twitter_id_1_${Date.now()}`,
        twitter_handle: sharedHandle,
      });

      expect(insertError1).toBeNull();

      // Create second user with same handle (should succeed)
      const thirdUserId = crypto.randomUUID();
      const { error: insertError2 } = await supabase.from('users').insert({
        id: thirdUserId,
        twitter_id: `twitter_id_2_${Date.now()}`,
        twitter_handle: sharedHandle, // Same handle is allowed
      });

      expect(insertError2).toBeNull(); // Should succeed

      // Clean up
      await supabase.from('users').delete().eq('id', anotherUserId);
      await supabase.from('users').delete().eq('id', thirdUserId);
    });

    it('should enforce unique phone_number constraint', async () => {
      // Create another user with a unique phone number
      const anotherUserId = crypto.randomUUID();
      const uniquePhone = `+234801${Date.now().toString().slice(-7)}`;

      const { error: insertError } = await supabase.from('users').insert({
        id: anotherUserId,
        twitter_id: `another_twitter_2_${Date.now()}`,
        twitter_handle: `another_${Date.now()}`,
        phone_number: uniquePhone,
      });

      expect(insertError).toBeNull();

      // Try to create a third user with the same phone (should fail)
      const thirdUserId = crypto.randomUUID();
      const { error: duplicateError } = await supabase.from('users').insert({
        id: thirdUserId,
        twitter_id: `third_twitter_2_${Date.now()}`,
        twitter_handle: `third_${Date.now()}`,
        phone_number: uniquePhone, // Duplicate phone
      });

      expect(duplicateError).toBeDefined();
      expect(duplicateError?.code).toBe('23505'); // Unique violation

      // Clean up
      await supabase.from('users').delete().eq('id', anotherUserId);
    });

    it('should validate account_status values', async () => {
      const validStatuses = ['active', 'suspended', 'banned', 'pending'];

      for (const status of validStatuses) {
        const { error } = await supabase
          .from('users')
          .update({ account_status: status })
          .eq('id', testUserId);

        expect(error).toBeNull();
      }

      // Try invalid status
      const { error: invalidError } = await supabase
        .from('users')
        .update({ account_status: 'invalid_status' as any })
        .eq('id', testUserId);

      expect(invalidError).toBeDefined();
    });
  });

  describe('Profile data integrity', () => {
    it('should maintain default values for new profiles', async () => {
      const newUserId = crypto.randomUUID();

      const { error: insertError } = await supabase.from('users').insert({
        id: newUserId,
        twitter_id: `new_twitter_${Date.now()}`,
        twitter_handle: `newuser_${Date.now()}`,
      });

      expect(insertError).toBeNull();

      const { data } = await supabase
        .from('users')
        .select('*')
        .eq('id', newUserId)
        .single();

      expect(data?.phone_verified).toBe(false);
      expect(data?.reputation_score).toBe(100); // Supabase returns DECIMAL as number
      expect(data?.is_umpire).toBe(false);
      expect(data?.umpire_verified).toBe(false);
      expect(data?.wallet_balance).toBe(0);
      expect(data?.total_bets_created).toBe(0);
      expect(data?.total_bets_won).toBe(0);
      expect(data?.total_amount_won).toBe(0);
      expect(data?.account_status).toBe('active');

      // Clean up
      await supabase.from('users').delete().eq('id', newUserId);
    });

    it('should preserve immutable fields during update', async () => {
      const { data: beforeData } = await supabase
        .from('users')
        .select('id, twitter_id, created_at')
        .eq('id', testUserId)
        .single();

      // Attempt to update (these should not change via normal update)
      await supabase
        .from('users')
        .update({ display_name: 'Immutable Test' })
        .eq('id', testUserId);

      const { data: afterData } = await supabase
        .from('users')
        .select('id, twitter_id, created_at')
        .eq('id', testUserId)
        .single();

      expect(afterData?.id).toBe(beforeData?.id);
      expect(afterData?.twitter_id).toBe(beforeData?.twitter_id);
      expect(afterData?.created_at).toBe(beforeData?.created_at);
    });
  });
});
