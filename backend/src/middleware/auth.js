import jwt from 'jsonwebtoken';
import { ethers } from 'ethers';
import { config } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';

/**
 * Universal auth middleware — supports both:
 *  - Wallet auth (JWT with walletAddress)
 *  - Email/Google auth (JWT with id from Supabase users table)
 */
export const authenticateWallet = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const decoded = jwt.verify(token, config.jwtSecret);

    if (decoded.walletAddress) {
      // Wallet authentication
      const walletAddr = decoded.walletAddress.toLowerCase();
      req.walletAddress = walletAddr;

      const { data: user } = await supabaseAdmin
        .from('users')
        .select('id, wallet_address, username, email')
        .eq('wallet_address', walletAddr)
        .single();

      if (user) {
        req.user = { ...decoded, _id: user.id, id: user.id };
      } else {
        req.user = { walletAddress: walletAddr };
      }
    } else if (decoded.id || decoded._id) {
      // Email / Google authentication
      const userId = decoded.id || decoded._id;

      const { data: user } = await supabaseAdmin
        .from('users')
        .select('id, wallet_address, username, email')
        .eq('id', userId)
        .single();

      if (user) {
        req.user = { ...decoded, _id: user.id, id: user.id };
        req.walletAddress = user.wallet_address?.toLowerCase() || null;
      } else {
        req.user = decoded;
        req.walletAddress = decoded.walletAddress?.toLowerCase() || null;
      }
    } else {
      return res.status(401).json({ error: 'Invalid token format' });
    }

    next();
  } catch (error) {
    console.error('Auth error:', error);
    res.status(401).json({ error: 'Invalid authentication token' });
  }
};

/**
 * Optional auth — populates req.user / req.walletAddress when a valid token is
 * present, but never rejects the request. Used for endpoints that behave
 * differently for logged-in users (e.g. impressions per unique viewer).
 */
export const optionalAuth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) return next();

    const decoded = jwt.verify(token, config.jwtSecret);
    const userId = decoded.id || decoded._id;

    if (userId) {
      const { data: user } = await supabaseAdmin
        .from('users')
        .select('id, wallet_address, username')
        .eq('id', userId)
        .single();
      if (user) {
        req.user = { ...decoded, _id: user.id, id: user.id };
        req.walletAddress = user.wallet_address?.toLowerCase() || null;
      }
    } else if (decoded.walletAddress) {
      req.walletAddress = decoded.walletAddress.toLowerCase();
      const { data: user } = await supabaseAdmin
        .from('users')
        .select('id, wallet_address, username')
        .eq('wallet_address', req.walletAddress)
        .single();
      if (user) req.user = { ...decoded, _id: user.id, id: user.id };
    }
  } catch {
    // Invalid token → treat as anonymous
  }
  next();
};

export const verifySignature = (message, signature, expectedAddress) => {
  try {
    const recoveredAddress = ethers.verifyMessage(message, signature);
    return recoveredAddress.toLowerCase() === expectedAddress.toLowerCase();
  } catch (error) {
    return false;
  }
};

export const generateToken = (walletAddress) => {
  return jwt.sign(
    { walletAddress: walletAddress.toLowerCase() },
    config.jwtSecret,
    { expiresIn: config.jwtExpire }
  );
};
