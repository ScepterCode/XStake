/**
 * Supabase Realtime Integration
 * 
 * Provides real-time subscriptions for live updates across the platform.
 * Implements Blocker #5: Real-time Features
 */

import { createClient } from '@/lib/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { Bet } from '@/types';

export type BetUpdatePayload = {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new: Bet;
  old: Bet | null;
};

export type Notification = {
  id: string;
  user_id: string;
  bet_id?: string;
  notification_type: 'bet_proposal' | 'bet_accepted' | 'umpire_request' | 'decision_required' | 'funds_received' | 'deadline_approaching';
  title: string;
  message: string;
  read_at?: string;
  created_at: string;
};

export type NotificationPayload = {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new: Notification;
  old: Notification | null;
};

/**
 * Subscribe to user notifications
 */
export function subscribeToNotifications(
  userId: string,
  onNotification: (payload: NotificationPayload) => void
): RealtimeChannel {
  const supabase = createClient();
  
  const channel = supabase
    .channel(`notifications:${userId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        onNotification({
          eventType: payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE',
          new: payload.new as Notification,
          old: payload.old as Notification | null,
        });
      }
    )
    .subscribe();

  return channel;
}

/**
 * Subscribe to bet updates for a specific bet
 */
export function subscribeToBet(
  betId: string,
  onUpdate: (payload: BetUpdatePayload) => void
): RealtimeChannel {
  const supabase = createClient();
  
  const channel = supabase
    .channel(`bet:${betId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'bets',
        filter: `id=eq.${betId}`,
      },
      (payload) => {
        onUpdate({
          eventType: payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE',
          new: payload.new as Bet,
          old: payload.old as Bet | null,
        });
      }
    )
    .subscribe();

  return channel;
}

/**
 * Subscribe to all bets feed updates
 */
export function subscribeToBetsFeed(
  onUpdate: (payload: BetUpdatePayload) => void,
  filters?: { status?: string; category?: string }
): RealtimeChannel {
  const supabase = createClient();
  
  let filterString = '';
  if (filters?.status) {
    filterString += `status=eq.${filters.status}`;
  }
  
  const channel = supabase
    .channel('bets:feed')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'bets',
        filter: filterString || undefined,
      },
      (payload) => {
        onUpdate({
          eventType: payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE',
          new: payload.new as Bet,
          old: payload.old as Bet | null,
        });
      }
    )
    .subscribe();

  return channel;
}

/**
 * Subscribe to umpire case updates
 */
export function subscribeToUmpireCase(
  caseId: string,
  onUpdate: (payload: BetUpdatePayload) => void
): RealtimeChannel {
  const supabase = createClient();
  
  const channel = supabase
    .channel(`umpire-case:${caseId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'bet_umpires',
        filter: `id=eq.${caseId}`,
      },
      (payload) => {
        onUpdate({
          eventType: payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE',
          new: payload.new as any,
          old: payload.old as any,
        });
      }
    )
    .subscribe();

  return channel;
}

/**
 * Unsubscribe from a channel
 */
export async function unsubscribe(channel: RealtimeChannel): Promise<void> {
  await channel.unsubscribe();
}

/**
 * Unsubscribe from all channels
 */
export async function unsubscribeAll(): Promise<void> {
  const supabase = createClient();
  await supabase.removeAllChannels();
}
