-- Add function to release bet funds with umpire fee
CREATE OR REPLACE FUNCTION release_bet_funds_with_umpire(
  p_bet_id UUID,
  p_winner_id UUID,
  p_umpire_id UUID,
  p_winner_amount DECIMAL(12,2),
  p_platform_fee DECIMAL(12,2),
  p_umpire_fee DECIMAL(12,2)
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Release escrow to winner
  INSERT INTO transactions (
    user_id,
    bet_id,
    transaction_type,
    amount,
    fee_amount,
    status,
    completed_at
  ) VALUES (
    p_winner_id,
    p_bet_id,
    'release',
    p_winner_amount,
    0,
    'completed',
    NOW()
  );

  -- Update winner wallet balance
  UPDATE users
  SET wallet_balance = wallet_balance + p_winner_amount
  WHERE id = p_winner_id;

  -- Record platform fee
  INSERT INTO transactions (
    user_id,
    bet_id,
    transaction_type,
    amount,
    fee_amount,
    status,
    completed_at
  ) VALUES (
    p_winner_id,
    p_bet_id,
    'fee',
    p_platform_fee,
    0,
    'completed',
    NOW()
  );

  -- Pay umpire fee
  INSERT INTO transactions (
    user_id,
    bet_id,
    transaction_type,
    amount,
    fee_amount,
    status,
    completed_at
  ) VALUES (
    p_umpire_id,
    p_bet_id,
    'fee',
    p_umpire_fee,
    0,
    'completed',
    NOW()
  );

  -- Update umpire wallet balance
  UPDATE users
  SET wallet_balance = wallet_balance + p_umpire_fee
  WHERE id = p_umpire_id;

  -- Update bet fees
  UPDATE bets
  SET 
    platform_fee = p_platform_fee,
    umpire_fee = p_umpire_fee
  WHERE id = p_bet_id;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION release_bet_funds_with_umpire TO authenticated;
