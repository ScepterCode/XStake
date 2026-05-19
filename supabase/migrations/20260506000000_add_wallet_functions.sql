-- Migration: Add wallet balance management functions
-- Description: Creates functions for updating wallet balances and managing transactions

-- Function to update wallet balance
CREATE OR REPLACE FUNCTION update_wallet_balance(
  p_user_id UUID,
  p_amount DECIMAL(12,2),
  p_transaction_type VARCHAR(20)
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Update user wallet balance
  UPDATE users
  SET 
    wallet_balance = wallet_balance + p_amount,
    updated_at = NOW()
  WHERE id = p_user_id;

  -- Verify the update was successful
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found: %', p_user_id;
  END IF;

  -- Check for negative balance (except for escrow operations)
  IF p_transaction_type != 'escrow' THEN
    DECLARE
      current_balance DECIMAL(12,2);
    BEGIN
      SELECT wallet_balance INTO current_balance
      FROM users
      WHERE id = p_user_id;

      IF current_balance < 0 THEN
        RAISE EXCEPTION 'Insufficient balance for user: %', p_user_id;
      END IF;
    END;
  END IF;
END;
$$;

-- Function to get wallet balance with escrowed amounts
CREATE OR REPLACE FUNCTION get_wallet_balance(p_user_id UUID)
RETURNS TABLE (
  available_balance DECIMAL(12,2),
  escrowed_balance DECIMAL(12,2),
  total_balance DECIMAL(12,2)
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    u.wallet_balance as available_balance,
    COALESCE(SUM(t.amount), 0) as escrowed_balance,
    u.wallet_balance + COALESCE(SUM(t.amount), 0) as total_balance
  FROM users u
  LEFT JOIN transactions t ON t.user_id = u.id 
    AND t.transaction_type = 'escrow' 
    AND t.status = 'pending'
  WHERE u.id = p_user_id
  GROUP BY u.id, u.wallet_balance;
END;
$$;

-- Function to process escrow for a bet
CREATE OR REPLACE FUNCTION escrow_bet_funds(
  p_bet_id UUID,
  p_user_id UUID,
  p_amount DECIMAL(10,2)
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_transaction_id UUID;
  v_current_balance DECIMAL(12,2);
BEGIN
  -- Check if user has sufficient balance
  SELECT wallet_balance INTO v_current_balance
  FROM users
  WHERE id = p_user_id;

  IF v_current_balance < p_amount THEN
    RAISE EXCEPTION 'Insufficient balance. Available: %, Required: %', v_current_balance, p_amount;
  END IF;

  -- Deduct from wallet balance
  UPDATE users
  SET 
    wallet_balance = wallet_balance - p_amount,
    updated_at = NOW()
  WHERE id = p_user_id;

  -- Create escrow transaction
  INSERT INTO transactions (
    user_id,
    bet_id,
    transaction_type,
    amount,
    fee_amount,
    status
  )
  VALUES (
    p_user_id,
    p_bet_id,
    'escrow',
    p_amount,
    0,
    'pending'
  )
  RETURNING id INTO v_transaction_id;

  RETURN v_transaction_id;
END;
$$;

-- Function to release escrowed funds after bet resolution
CREATE OR REPLACE FUNCTION release_bet_funds(
  p_bet_id UUID,
  p_winner_id UUID,
  p_platform_fee DECIMAL(8,2),
  p_umpire_fee DECIMAL(8,2),
  p_umpire_id UUID DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_total_amount DECIMAL(12,2);
  v_winner_amount DECIMAL(12,2);
BEGIN
  -- Calculate total escrowed amount
  SELECT SUM(amount) INTO v_total_amount
  FROM transactions
  WHERE bet_id = p_bet_id
    AND transaction_type = 'escrow'
    AND status = 'pending';

  IF v_total_amount IS NULL OR v_total_amount = 0 THEN
    RAISE EXCEPTION 'No escrowed funds found for bet: %', p_bet_id;
  END IF;

  -- Calculate winner amount after fees
  v_winner_amount := v_total_amount - p_platform_fee - p_umpire_fee;

  -- Mark escrow transactions as completed
  UPDATE transactions
  SET 
    status = 'completed',
    completed_at = NOW()
  WHERE bet_id = p_bet_id
    AND transaction_type = 'escrow'
    AND status = 'pending';

  -- Create release transaction for winner
  INSERT INTO transactions (
    user_id,
    bet_id,
    transaction_type,
    amount,
    fee_amount,
    status,
    completed_at
  )
  VALUES (
    p_winner_id,
    p_bet_id,
    'release',
    v_winner_amount,
    p_platform_fee + p_umpire_fee,
    'completed',
    NOW()
  );

  -- Update winner's wallet balance
  UPDATE users
  SET 
    wallet_balance = wallet_balance + v_winner_amount,
    total_amount_won = total_amount_won + v_winner_amount,
    total_bets_won = total_bets_won + 1,
    updated_at = NOW()
  WHERE id = p_winner_id;

  -- Create platform fee transaction
  INSERT INTO transactions (
    user_id,
    bet_id,
    transaction_type,
    amount,
    fee_amount,
    status,
    completed_at
  )
  VALUES (
    p_winner_id,
    p_bet_id,
    'fee',
    p_platform_fee,
    0,
    'completed',
    NOW()
  );

  -- If umpire exists, create umpire fee transaction and update balance
  IF p_umpire_id IS NOT NULL THEN
    INSERT INTO transactions (
      user_id,
      bet_id,
      transaction_type,
      amount,
      fee_amount,
      status,
      completed_at
    )
    VALUES (
      p_umpire_id,
      p_bet_id,
      'fee',
      p_umpire_fee,
      0,
      'completed',
      NOW()
    );

    UPDATE users
    SET 
      wallet_balance = wallet_balance + p_umpire_fee,
      updated_at = NOW()
    WHERE id = p_umpire_id;
  END IF;
END;
$$;

-- Function to refund escrowed funds (for cancelled bets)
CREATE OR REPLACE FUNCTION refund_bet_funds(p_bet_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_transaction RECORD;
BEGIN
  -- Loop through all escrowed transactions for this bet
  FOR v_transaction IN
    SELECT user_id, amount
    FROM transactions
    WHERE bet_id = p_bet_id
      AND transaction_type = 'escrow'
      AND status = 'pending'
  LOOP
    -- Refund to user's wallet
    UPDATE users
    SET 
      wallet_balance = wallet_balance + v_transaction.amount,
      updated_at = NOW()
    WHERE id = v_transaction.user_id;

    -- Create refund transaction
    INSERT INTO transactions (
      user_id,
      bet_id,
      transaction_type,
      amount,
      fee_amount,
      status,
      completed_at
    )
    VALUES (
      v_transaction.user_id,
      p_bet_id,
      'refund',
      v_transaction.amount,
      0,
      'completed',
      NOW()
    );
  END LOOP;

  -- Mark original escrow transactions as cancelled
  UPDATE transactions
  SET 
    status = 'cancelled',
    completed_at = NOW()
  WHERE bet_id = p_bet_id
    AND transaction_type = 'escrow'
    AND status = 'pending';
END;
$$;

-- Grant execute permissions to authenticated users
GRANT EXECUTE ON FUNCTION update_wallet_balance TO authenticated;
GRANT EXECUTE ON FUNCTION get_wallet_balance TO authenticated;
GRANT EXECUTE ON FUNCTION escrow_bet_funds TO authenticated;
GRANT EXECUTE ON FUNCTION release_bet_funds TO service_role;
GRANT EXECUTE ON FUNCTION refund_bet_funds TO service_role;

-- Add comments for documentation
COMMENT ON FUNCTION update_wallet_balance IS 'Updates user wallet balance for deposits and withdrawals';
COMMENT ON FUNCTION get_wallet_balance IS 'Returns available, escrowed, and total balance for a user';
COMMENT ON FUNCTION escrow_bet_funds IS 'Escrows funds from user wallet for a bet';
COMMENT ON FUNCTION release_bet_funds IS 'Releases escrowed funds to winner after bet resolution';
COMMENT ON FUNCTION refund_bet_funds IS 'Refunds escrowed funds for cancelled bets';
