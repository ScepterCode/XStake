# Blocker #1: Betting Engine Implementation Plan

**Effort:** 40-60 hours  
**Priority:** CRITICAL  
**Status:** IN PROGRESS

## Overview
Build the core betting engine that allows users to create, discover, accept, and manage bets.

## Components to Build

### 1. Backend API (Edge Functions)
- `create-bet` - Create new bet proposals
- `get-bets` - Retrieve bets (feed, user bets, single bet)
- `accept-bet` - Accept a bet proposal
- `update-bet-status` - Update bet status
- `generate-bet-link` - Generate shareable bet links

### 2. Client-Side API
- `src/lib/api/bets.ts` - Bet operations wrapper
- Type definitions for bets
- Error handling

### 3. UI Components
- `BetCreationForm` - Multi-step bet creation wizard
- `BetCard` - Display bet information
- `BetFeed` - Browse available bets
- `BetDetails` - Full bet details page
- `BetAcceptance` - Accept bet workflow
- `MyBets` - User's bet history

### 4. Pages
- `/bets` - Bet discovery feed
- `/bets/create` - Create new bet
- `/bets/[id]` - Bet details
- `/my-bets` - User's bets

## Implementation Order
1. ✅ Backend: create-bet Edge Function
2. ✅ Backend: get-bets Edge Function  
3. ✅ Backend: accept-bet Edge Function
4. ✅ Client API: bets.ts
5. ✅ UI: BetCreationForm
6. ✅ UI: BetCard
7. ✅ UI: BetFeed
8. ✅ Pages: /bets/create
9. ✅ Pages: /bets
10. ✅ Pages: /bets/[id]

## Starting Implementation...
