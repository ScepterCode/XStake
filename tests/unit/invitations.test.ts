/**
 * Unit Tests for Bet Invitations API
 * 
 * Tests for accepting and declining bet invitations
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { acceptInvitation, declineInvitation, getInvitations, getInvitation } from '@/lib/api/invitations';

// Mock Supabase client
const mockSupabase = {
  auth: {
    getSession: vi.fn(),
    getUser: vi.fn(),
  },
  functions: {
    invoke: vi.fn(),
  },
  from: vi.fn(),
};

// Mock the createClient function
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => mockSupabase,
}));

describe('Bet Invitations API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('acceptInvitation', () => {
    it('should successfully accept invitation with wallet payment', async () => {
      // Mock authenticated session
      mockSupabase.auth.getSession.mockResolvedValue({
        data: {
          session: { user: { id: 'user-123' } },
        },
        error: null,
      });

      // Mock successful acceptance
      mockSupabase.functions.invoke.mockResolvedValue({
        data: {
          data: {
            bet: { id: 'bet-123', status: 'active' },
            message: 'Bet invitation accepted successfully',
            payment_method: 'wallet',
          },
        },
        error: null,
      });

      const result = await acceptInvitation('invitation-123');

      expect(result.success).toBe(true);
      expect(result.data?.payment_method).toBe('wallet');
      expect(result.data?.bet.status).toBe('active');
      expect(mockSupabase.functions.invoke).toHaveBeenCalledWith('accept-invitation', {
        body: {
          invitation_id: 'invitation-123',
          payment_provider: undefined,
        },
      });
    });

    it('should return payment URL when wallet balance insufficient', async () => {
      mockSupabase.auth.getSession.mockResolvedValue({
        data: {
          session: { user: { id: 'user-123' } },
        },
        error: null,
      });

      mockSupabase.functions.invoke.mockResolvedValue({
        data: {
          data: {
            requires_payment: true,
            payment_url: 'https://paystack.com/pay/xyz',
            payment_reference: 'REF-123',
            amount: 5000,
          },
        },
        error: null,
      });

      const result = await acceptInvitation('invitation-123', 'paystack');

      expect(result.success).toBe(true);
      expect(result.data?.requires_payment).toBe(true);
      expect(result.data?.payment_url).toBe('https://paystack.com/pay/xyz');
    });

    it('should return error when not authenticated', async () => {
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: null },
        error: null,
      });

      const result = await acceptInvitation('invitation-123');

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('UNAUTHORIZED');
    });

    it('should handle invitation not found error', async () => {
      mockSupabase.auth.getSession.mockResolvedValue({
        data: {
          session: { user: { id: 'user-123' } },
        },
        error: null,
      });

      mockSupabase.functions.invoke.mockResolvedValue({
        data: {
          error: {
            code: 'NOT_FOUND',
            message: 'Invitation not found',
          },
        },
        error: null,
      });

      const result = await acceptInvitation('invalid-id');

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('NOT_FOUND');
    });

    it('should handle expired invitation error', async () => {
      mockSupabase.auth.getSession.mockResolvedValue({
        data: {
          session: { user: { id: 'user-123' } },
        },
        error: null,
      });

      mockSupabase.functions.invoke.mockResolvedValue({
        data: {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'This invitation has expired',
          },
        },
        error: null,
      });

      const result = await acceptInvitation('expired-invitation');

      expect(result.success).toBe(false);
      expect(result.error?.message).toContain('expired');
    });

    it('should handle already accepted invitation error', async () => {
      mockSupabase.auth.getSession.mockResolvedValue({
        data: {
          session: { user: { id: 'user-123' } },
        },
        error: null,
      });

      mockSupabase.functions.invoke.mockResolvedValue({
        data: {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Cannot accept invitation with status: accepted',
          },
        },
        error: null,
      });

      const result = await acceptInvitation('already-accepted');

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('declineInvitation', () => {
    it('should successfully decline invitation', async () => {
      mockSupabase.auth.getSession.mockResolvedValue({
        data: {
          session: { user: { id: 'user-123' } },
        },
        error: null,
      });

      mockSupabase.functions.invoke.mockResolvedValue({
        data: {
          data: {
            bet: { id: 'bet-123', status: 'cancelled' },
            message: 'Bet invitation declined successfully',
          },
        },
        error: null,
      });

      const result = await declineInvitation('invitation-123');

      expect(result.success).toBe(true);
      expect(result.data?.bet.status).toBe('cancelled');
      expect(mockSupabase.functions.invoke).toHaveBeenCalledWith('decline-invitation', {
        body: {
          invitation_id: 'invitation-123',
        },
      });
    });

    it('should return error when not authenticated', async () => {
      mockSupabase.auth.getSession.mockResolvedValue({
        data: { session: null },
        error: null,
      });

      const result = await declineInvitation('invitation-123');

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('UNAUTHORIZED');
    });

    it('should handle invitation not found error', async () => {
      mockSupabase.auth.getSession.mockResolvedValue({
        data: {
          session: { user: { id: 'user-123' } },
        },
        error: null,
      });

      mockSupabase.functions.invoke.mockResolvedValue({
        data: {
          error: {
            code: 'NOT_FOUND',
            message: 'Invitation not found',
          },
        },
        error: null,
      });

      const result = await declineInvitation('invalid-id');

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('NOT_FOUND');
    });
  });

  describe('getInvitations', () => {
    it('should fetch all invitations for user', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({
        data: {
          user: { id: 'user-123' },
        },
        error: null,
      });

      const mockQuery = {
        select: vi.fn().mockReturnThis(),
        or: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: [
            { id: 'inv-1', status: 'pending' },
            { id: 'inv-2', status: 'accepted' },
          ],
          error: null,
        }),
      };

      mockSupabase.from.mockReturnValue(mockQuery);

      const result = await getInvitations();

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
      expect(mockSupabase.from).toHaveBeenCalledWith('bet_invitations');
    });

    it('should filter invitations by status', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({
        data: {
          user: { id: 'user-123' },
        },
        error: null,
      });

      const mockQuery = {
        select: vi.fn().mockReturnThis(),
        or: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: [{ id: 'inv-1', status: 'pending' }],
          error: null,
        }),
      };

      mockSupabase.from.mockReturnValue(mockQuery);

      const result = await getInvitations('pending');

      expect(result.success).toBe(true);
      expect(mockQuery.eq).toHaveBeenCalledWith('status', 'pending');
    });

    it('should filter invitations by type (sent)', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({
        data: {
          user: { id: 'user-123' },
        },
        error: null,
      });

      const mockQuery = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: [{ id: 'inv-1', inviter_id: 'user-123' }],
          error: null,
        }),
      };

      mockSupabase.from.mockReturnValue(mockQuery);

      const result = await getInvitations(undefined, 'sent');

      expect(result.success).toBe(true);
      expect(mockQuery.eq).toHaveBeenCalledWith('inviter_id', 'user-123');
    });

    it('should filter invitations by type (received)', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({
        data: {
          user: { id: 'user-123' },
        },
        error: null,
      });

      const mockQuery = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: [{ id: 'inv-1', invited_user_id: 'user-123' }],
          error: null,
        }),
      };

      mockSupabase.from.mockReturnValue(mockQuery);

      const result = await getInvitations(undefined, 'received');

      expect(result.success).toBe(true);
      expect(mockQuery.eq).toHaveBeenCalledWith('invited_user_id', 'user-123');
    });
  });

  describe('getInvitation', () => {
    it('should fetch single invitation by ID', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({
        data: {
          user: { id: 'user-123' },
        },
        error: null,
      });

      const mockQuery = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            id: 'inv-1',
            inviter_id: 'user-123',
            invited_user_id: 'user-456',
            status: 'pending',
          },
          error: null,
        }),
      };

      mockSupabase.from.mockReturnValue(mockQuery);

      const result = await getInvitation('inv-1');

      expect(result.success).toBe(true);
      expect(result.data?.id).toBe('inv-1');
    });

    it('should return error when user not authorized', async () => {
      mockSupabase.auth.getUser.mockResolvedValue({
        data: {
          user: { id: 'user-999' },
        },
        error: null,
      });

      const mockQuery = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            id: 'inv-1',
            inviter_id: 'user-123',
            invited_user_id: 'user-456',
          },
          error: null,
        }),
      };

      mockSupabase.from.mockReturnValue(mockQuery);

      const result = await getInvitation('inv-1');

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('FORBIDDEN');
    });
  });
});
