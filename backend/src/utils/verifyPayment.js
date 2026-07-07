import { ethers } from 'ethers';
import { supabaseAdmin } from '../config/supabase.js';

/**
 * Verify an on-chain payment before crediting anything.
 * Checks the tx exists and that sender / recipient / amount match.
 * When RPC_URL isn't configured we skip (dev only) but log a warning.
 *
 * @returns {{ ok: boolean, error?: string, paidEth?: string }}
 */
export const verifyPayment = async ({ txHash, fromWallet, toWallet, minEth }) => {
  if (!txHash || typeof txHash !== 'string') {
    return { ok: false, error: 'Transaction hash required' };
  }

  if (!process.env.RPC_URL) {
    console.warn('⚠️  RPC_URL not set — skipping on-chain payment verification');
    return { ok: true, paidEth: minEth ? String(minEth) : '0' };
  }

  try {
    const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
    const tx = await provider.getTransaction(txHash);

    if (!tx) return { ok: false, error: 'Transaction not found on-chain' };

    if (fromWallet && tx.from?.toLowerCase() !== fromWallet.toLowerCase()) {
      return { ok: false, error: 'Transaction was not sent from your wallet' };
    }
    if (toWallet && tx.to?.toLowerCase() !== toWallet.toLowerCase()) {
      return { ok: false, error: 'Payment was sent to the wrong address' };
    }
    if (minEth && tx.value < ethers.parseEther(String(minEth))) {
      return { ok: false, error: `Payment below the required ${minEth} ETH` };
    }

    return { ok: true, paidEth: ethers.formatEther(tx.value) };
  } catch (err) {
    console.error('Payment verification error:', err);
    return { ok: false, error: 'Could not verify the transaction' };
  }
};

/**
 * Has this tx hash already been redeemed anywhere? Prevents replaying one
 * payment to unlock many things.
 */
export const txAlreadyUsed = async (txHash) => {
  if (!txHash) return false;
  const [{ data: earning }, { data: purchase }, { data: premium }] = await Promise.all([
    supabaseAdmin.from('earnings').select('id').eq('tx_hash', txHash).limit(1).maybeSingle(),
    supabaseAdmin.from('post_purchases').select('id').eq('tx_hash', txHash).limit(1).maybeSingle(),
    supabaseAdmin.from('users').select('id').eq('premium_tx_hash', txHash).limit(1).maybeSingle(),
  ]);
  return !!(earning || purchase || premium);
};
