import { Router } from 'express';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import * as fs from 'fs';
import * as path from 'path';
import Anthropic from '@anthropic-ai/sdk';

const router = Router();

const VENMO_API_BASE = 'https://api.venmo.com/v1';
const CLIENT_ID = '1';

// File path for storing tokens
const TOKEN_FILE = path.join(process.cwd(), 'venmo-tokens.json');

// Load token from file
const loadToken = (): { deviceId: string; accessToken: string; userId: string } | null => {
  try {
    if (fs.existsSync(TOKEN_FILE)) {
      const data = fs.readFileSync(TOKEN_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Error loading token:', error);
  }
  return null;
};

// Save token to file
const saveToken = (token: { deviceId: string; accessToken: string; userId: string } | null) => {
  try {
    if (token) {
      fs.writeFileSync(TOKEN_FILE, JSON.stringify(token, null, 2));
    } else {
      // Delete file if token is null
      if (fs.existsSync(TOKEN_FILE)) {
        fs.unlinkSync(TOKEN_FILE);
      }
    }
  } catch (error) {
    console.error('Error saving token:', error);
  }
};

// Store token in memory and file
let tokenStore = loadToken();

// Get or create deviceId
const getDeviceId = (): string => {
  if (tokenStore?.deviceId) {
    return tokenStore.deviceId;
  }
  return uuidv4();
};

router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }

    const deviceId = getDeviceId();
    const url = `${VENMO_API_BASE}/oauth/access_token`;

    console.log('Attempting Venmo login:', { url, username: username.substring(0, 3) + '***', deviceId: deviceId.substring(0, 8) + '...' });

    const response = await axios.post(
      url,
      {
        phone_email_or_username: username,
        client_id: CLIENT_ID,
        password: password,
      },
      {
        headers: {
          'device-id': deviceId,
          'Content-Type': 'application/json',
          'User-Agent': 'Venmo/7.44.0 (iPhone; iOS 14.0; Scale/2.0)',
        },
      }
    );

    const { access_token, balance, user } = response.data;

    // Store token (only deviceId, accessToken, and userId - no balance or user object)
    tokenStore = { deviceId, accessToken: access_token, userId: user.id };
    saveToken(tokenStore);

    res.json({
      success: true,
      deviceId,
      balance,
      user,
    });
  } catch (error: any) {
    console.error('Venmo login error:', {
      status: error.response?.status,
      statusText: error.response?.statusText,
      url: error.config?.url,
      message: error.message
    });

    if (error.response?.status === 401) {
      // Two-factor authentication required
      const otpSecret = error.response.headers['venmo-otp-secret'];
      console.log('2FA required, otpSecret:', otpSecret ? 'present' : 'missing');
      return res.status(401).json({
        error: 'Two-factor authentication required',
        requiresOTP: true,
        otpSecret,
        deviceId: error.config.headers['device-id'],
      });
    }

    res.status(500).json({
      error: 'Login failed',
      details: error.response?.data || error.message,
      status: error.response?.status
    });
  }
});

router.post('/request-otp', async (req, res) => {
  try {
    const { deviceId, otpSecret, via = 'sms' } = req.body;

    console.log('Requesting OTP:', { deviceId: deviceId?.substring(0, 8) + '...', via, hasSecret: !!otpSecret });

    const response = await axios.post(
      `${VENMO_API_BASE}/account/two-factor/token`,
      { via },
      {
        headers: {
          'device-id': deviceId,
          'venmo-otp-secret': otpSecret,
          'Content-Type': 'application/json',
          'User-Agent': 'Venmo/7.44.0 (iPhone; iOS 14.0; Scale/2.0)',
        },
      }
    );

    console.log('OTP request successful:', response.data);
    res.json({ success: true, message: 'OTP sent' });
  } catch (error: any) {
    console.error('OTP request failed:', {
      status: error.response?.status,
      data: error.response?.data,
      message: error.message
    });
    res.status(500).json({
      error: 'Failed to request OTP',
      details: error.response?.data || error.message
    });
  }
});

router.post('/verify-otp', async (req, res) => {
  try {
    const { username, password, deviceId, otpSecret, otp } = req.body;

    console.log('Verifying OTP:', {
      username: username?.substring(0, 3) + '***',
      deviceId: deviceId?.substring(0, 8) + '...',
      hasSecret: !!otpSecret,
      otp: otp ? 'provided' : 'missing'
    });

    const response = await axios.post(
      `${VENMO_API_BASE}/oauth/access_token?client_id=${CLIENT_ID}`,
      {
        phone_email_or_username: username,
        client_id: CLIENT_ID,
        password: password,
      },
      {
        headers: {
          'device-id': deviceId,
          'venmo-otp-secret': otpSecret,
          'Venmo-Otp': otp,
          'Content-Type': 'application/json',
          'User-Agent': 'Venmo/7.44.0 (iPhone; iOS 14.0; Scale/2.0)',
        },
      }
    );

    const { access_token, balance, user } = response.data;

    // Store token (only deviceId, accessToken, and userId - no balance or user object)
    tokenStore = { deviceId, accessToken: access_token, userId: user.id };
    saveToken(tokenStore);

    res.json({
      success: true,
      deviceId,
      balance,
      user,
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'OTP verification failed',
      details: error.response?.data || error.message
    });
  }
});

router.get('/balance', async (req, res) => {
  try {
    if (!tokenStore) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get fresh profile data which includes balance
    const response = await axios.get(`${VENMO_API_BASE}/me`, {
      headers: {
        'Authorization': `Bearer ${tokenStore.accessToken}`,
      },
    });

    // Extract fresh balance from Venmo API response (it's a string, so parse it)
    const balanceStr = response.data.data?.balance || '0';
    const balance = parseFloat(balanceStr);

    res.json({
      balance,
      profile: response.data,
      deviceId: tokenStore.deviceId,
    });
  } catch (error: any) {
    // If token is invalid, clear it
    if (error.response?.status === 401) {
      tokenStore = null;
      saveToken(null);
    }
    res.status(error.response?.status || 500).json({
      error: 'Failed to get balance',
      details: error.response?.data || error.message
    });
  }
});

router.post('/logout', async (req, res) => {
  try {
    if (tokenStore) {
      await axios.delete(`${VENMO_API_BASE}/oauth/access_token`, {
        headers: {
          'Authorization': `Bearer ${tokenStore.accessToken}`,
        },
      });
      tokenStore = null;
      saveToken(null);
    }

    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({
      error: 'Logout failed',
      details: error.response?.data || error.message
    });
  }
});

// Format timestamp to readable relative format
const formatRelativeTimestamp = (isoString: string): string => {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins === 1) return '1 min ago';
  if (diffMins < 60) return `${diffMins} mins ago`;
  if (diffHours === 1) return '1 hour ago';
  if (diffHours < 24) return `${diffHours} hours ago`;
  if (diffDays === 1) return '1 day ago';
  if (diffDays < 7) return `${diffDays} days ago`;

  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

router.get('/recent-donors', async (req, res) => {
  try {
    if (!tokenStore) {
      return res.status(401).json({ error: 'No authenticated user found' });
    }

    const userId = tokenStore.userId;

    // Fetch transactions from Venmo
    const response = await axios.get(
      `${VENMO_API_BASE}/stories/target-or-actor/${userId}`,
      {
        headers: {
          'Authorization': `Bearer ${tokenStore.accessToken}`,
          'Content-Type': 'application/json',
        },
        params: {
          limit: 50  // Get more to ensure we have at least 3 incoming
        }
      }
    );

    // Filter for incoming payments (where user is the target and action is 'pay')
    const incomingPayments = response.data.data
      .filter((transaction: any) => {
        const payment = transaction.payment;
        return payment &&
               payment.target?.user?.id === userId &&
               payment.action === 'pay';
      })
      .slice(0, 3)  // Get last 3
      .map((transaction: any) => {
        const payment = transaction.payment;
        return {
          name: payment.actor.display_name,
          username: payment.actor.username,
          profilePictureUrl: payment.actor.profile_picture_url,
          amount: payment.amount,
          note: payment.note,
          relativeTimestamp: formatRelativeTimestamp(payment.date_created),
          rawTimestamp: payment.date_created
        };
      });

    res.json({
      success: true,
      donors: incomingPayments
    });
  } catch (error: any) {
    console.error('Failed to fetch recent donors:', {
      status: error.response?.status,
      message: error.message
    });
    res.status(500).json({
      error: 'Failed to fetch recent donors',
      details: error.response?.data || error.message
    });
  }
});

router.get('/generate_encouragement', async (req, res) => {
  try {
    if (!tokenStore) {
      return res.status(401).json({ error: 'No authenticated user found' });
    }

    const userId = tokenStore.userId;

    // Get balance from Venmo (same as homepage uses)
    const profileResponse = await axios.get(`${VENMO_API_BASE}/me`, {
      headers: {
        'Authorization': `Bearer ${tokenStore.accessToken}`,
      },
    });

    // Extract balance from Venmo API response (it's a string, so parse it)
    const balanceStr = profileResponse.data.data?.balance || '0';
    const totalRaised = parseFloat(balanceStr);
    const goal = 2000;
    const percentageComplete = (totalRaised / goal) * 100;

    // Fetch recent transactions for donor info
    const transactionsResponse = await axios.get(
      `${VENMO_API_BASE}/stories/target-or-actor/${userId}`,
      {
        headers: {
          'Authorization': `Bearer ${tokenStore.accessToken}`,
          'Content-Type': 'application/json',
        },
        params: {
          limit: 50
        }
      }
    );

    // Filter for incoming payments
    const incomingPayments = transactionsResponse.data.data
      .filter((transaction: any) => {
        const payment = transaction.payment;
        return payment &&
               payment.target?.user?.id === userId &&
               payment.action === 'pay';
      });

    // Determine spooky theme based on progress
    let themeContext = '';
    if (percentageComplete < 25) {
      themeContext = "0-25% progress: The spirits are restless... emphasize we're just beginning";
    } else if (percentageComplete < 50) {
      themeContext = "25-50% progress: The cauldron is bubbling... we're brewing something";
    } else if (percentageComplete < 75) {
      themeContext = "50-75% progress: The full moon rises... we're past halfway";
    } else {
      themeContext = "75-100% progress: Almost midnight! We're so close";
    }

    // Initialize Anthropic client
    const anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    });

    // Get the most recent donor
    const lastDonor = incomingPayments.length > 0 ? incomingPayments[0].payment.actor.display_name : null;
    const lastDonorAmount = incomingPayments.length > 0 ? incomingPayments[0].payment.amount : null;

    // Generate encouragement message
    const message = await anthropic.messages.create({
      model: "claude-3-5-haiku-20241022",
      max_tokens: 200,
      messages: [
        {
          role: "user",
          content: `Generate a SHORT, punchy Halloween fundraising message that's SPICY, HILARIOUS, and slightly unhinged.

EXACT NUMBERS (DO NOT CHANGE):
- Current: $${totalRaised}
- Goal: $${goal}
${lastDonor ? `- Last donor: ${lastDonor} just threw in $${lastDonorAmount}` : ''}

Recent donors (for inspo):
${JSON.stringify(incomingPayments.slice(0, 5).map((t: any) => ({
  name: t.payment.actor.display_name,
  amount: t.payment.amount,
  note: t.payment.note
})), null, 2)}

Rules:
- ONE SHORT sentence - be CONCISE and punchy
- Roast/thank ${lastDonor} in a hilarious, edgy way
- SWEAR LIBERALLY - use profanity freely, be crude, vulgar, and RAUNCHY (but keep it playful not hateful)
- Be sexually suggestive and inappropriate - innuendos and dirty jokes encouraged
- Make EVERYONE feel guilty - non-donors AND previous donors who could donate MORE
- Create serious FOMO and social pressure
- Mention that donations get DOUBLED at $${goal}
- Be creative, punchy, and borderline chaotic
- Halloween vibes but make it FUNNY and memorable
- Use EXACTLY $${totalRaised} and $${goal}
- Keep it BRIEF - no rambling

Go absolutely fucking unhinged and RAUNCHY:`
        }
      ],
    });

    const encouragementText = message.content[0].type === 'text' ? message.content[0].text : '';

    // Get recent donors for display
    const recentDonors = incomingPayments
      .slice(0, 3)
      .map((transaction: any) => ({
        name: transaction.payment.actor.display_name,
        username: transaction.payment.actor.username,
        profilePictureUrl: transaction.payment.actor.profile_picture_url,
        amount: transaction.payment.amount,
        note: transaction.payment.note,
        relativeTimestamp: formatRelativeTimestamp(transaction.payment.date_created),
        rawTimestamp: transaction.payment.date_created
      }));

    res.json({
      encouragement: encouragementText,
      donors: recentDonors,
      totalRaised,
      goal,
      percentageComplete
    });
  } catch (error: any) {
    console.error('Failed to generate encouragement:', {
      status: error.response?.status,
      message: error.message
    });
    res.status(500).json({
      error: 'Failed to generate encouragement',
      details: error.response?.data || error.message
    });
  }
});

export default router;
