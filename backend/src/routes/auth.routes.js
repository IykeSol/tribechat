import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { supabaseAdmin } from '../config/supabase.js';

const router = express.Router();

// Generate JWT Token
const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d',
  });
};

// ─────────────────────────────────────────────
// POST /api/auth/register
// Register with email/password
// ─────────────────────────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { email, password, username } = req.body;

    if (!email || !password || !username) {
      return res.status(400).json({ error: 'Please provide all fields' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    // Check if email or username already exists
    const { data: existingEmail } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('email', email.toLowerCase())
      .maybeSingle();

    if (existingEmail) {
      return res.status(400).json({ error: 'Email already in use' });
    }

    const { data: existingUsername } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('username', username)
      .maybeSingle();

    if (existingUsername) {
      return res.status(400).json({ error: 'Username taken' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .insert({
        email: email.toLowerCase(),
        password: hashedPassword,
        username,
        auth_provider: 'local',
        wallet_address: null,
      })
      .select('id, email, username, wallet_address')
      .single();

    if (error) {
      if (error.code === '23505') {
        return res.status(400).json({ error: 'Email or username already in use' });
      }
      throw error;
    }

    const token = generateToken(user.id);

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        walletAddress: user.wallet_address,
      },
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Server error during registration' });
  }
});

// ─────────────────────────────────────────────
// POST /api/auth/login
// Login with email/password
// ─────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .select('id, email, username, password, wallet_address, profile_image_url, auth_provider')
      .eq('email', email.toLowerCase())
      .maybeSingle();

    if (error || !user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (!user.password) {
      return res.status(401).json({ error: 'This account uses Google login. Please sign in with Google.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = generateToken(user.id);

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        walletAddress: user.wallet_address,
        profileImageUrl: user.profile_image_url,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// ─────────────────────────────────────────────
// GET /api/auth/google
// Google OAuth — redirect straight to Google (no Supabase Auth needed)
// ─────────────────────────────────────────────
router.get('/google', (req, res) => {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: process.env.GOOGLE_CALLBACK_URL,
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account',
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
});

// ─────────────────────────────────────────────
// GET /api/auth/google/callback
// Exchange the code with Google, upsert the user, issue our JWT
// ─────────────────────────────────────────────
router.get('/google/callback', async (req, res) => {
  try {
    const { code, error: oauthError } = req.query;

    if (oauthError || !code) {
      return res.redirect(`${process.env.FRONTEND_URL}/login?error=oauth_failed`);
    }

    // Exchange authorization code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: process.env.GOOGLE_CALLBACK_URL,
        grant_type: 'authorization_code',
      }),
    });
    const tokens = await tokenRes.json();

    if (!tokens.access_token) {
      console.error('Google token exchange failed:', tokens);
      return res.redirect(`${process.env.FRONTEND_URL}/login?error=oauth_failed`);
    }

    // Fetch the Google profile
    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const profile = await profileRes.json(); // { sub, email, name, picture }

    if (!profile.sub) {
      return res.redirect(`${process.env.FRONTEND_URL}/login?error=oauth_failed`);
    }

    const email = profile.email?.toLowerCase() || null;

    // Find existing user by google_id, then by email
    let { data: user } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('google_id', profile.sub)
      .maybeSingle();

    if (!user && email) {
      const { data: byEmail } = await supabaseAdmin
        .from('users')
        .select('id')
        .eq('email', email)
        .maybeSingle();

      if (byEmail) {
        // Link this Google account to the existing email account
        await supabaseAdmin
          .from('users')
          .update({
            google_id: profile.sub,
            display_name: profile.name || undefined,
            profile_image_url: profile.picture || undefined,
          })
          .eq('id', byEmail.id);
        user = byEmail;
      }
    }

    if (!user) {
      // New user — generate a unique username from the email
      const base =
        (email?.split('@')[0] || 'user').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20) || 'user';
      let username = base;

      const { data: taken } = await supabaseAdmin
        .from('users')
        .select('id')
        .eq('username', username)
        .maybeSingle();
      if (taken) {
        username = `${base}_${Math.random().toString(36).slice(2, 6)}`;
      }

      const { data: created, error } = await supabaseAdmin
        .from('users')
        .insert({
          email,
          google_id: profile.sub,
          username,
          display_name: profile.name,
          profile_image_url: profile.picture,
          auth_provider: 'google',
        })
        .select('id')
        .single();

      if (error) throw error;
      user = created;
    }

    const token = generateToken(user.id);
    res.redirect(`${process.env.FRONTEND_URL}/auth/callback?token=${token}`);
  } catch (error) {
    console.error('Google callback error:', error);
    res.redirect(`${process.env.FRONTEND_URL}/login?error=server_error`);
  }
});

// ─────────────────────────────────────────────
// GET /api/auth/me
// Get current user
// ─────────────────────────────────────────────
router.get('/me', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token provided' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .select('id, email, username, wallet_address, profile_image_url, is_creator, verified, impression_count, created_at')
      .eq('id', decoded.id)
      .single();

    if (error || !user) {
      return res.status(401).json({ error: 'User not found' });
    }

    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        walletAddress: user.wallet_address,
        profileImageUrl: user.profile_image_url,
        isCreator: user.is_creator,
        verified: user.verified,
        impressionCount: user.impression_count,
      },
    });
  } catch (error) {
    console.error('Get me error:', error);
    res.status(401).json({ error: 'Invalid token' });
  }
});

export default router;
