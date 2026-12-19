const express = require('express');
const { OAuth2Client } = require('google-auth-library');
const { User, Admin } = require('../database/db');
const { generateTokens, getCookieOptions } = require('../utils/token');
const { exactInsensitiveRegex } = require('../utils/helpers');

const router = express.Router();
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

router.post('/', async (req, res) => {
  const { token, role, username } = req.body;

  if (!token) {
    return res.status(400).json({ success: false, error: 'Google sign-in failed. Please try again.' });
  }
  if (!['user', 'admin'].includes(role)) {
    return res.status(400).json({ success: false, error: 'Please select Learner or Creator to continue.' });
  }
  if (!process.env.GOOGLE_CLIENT_ID) {
    return res.status(500).json({ success: false, error: 'Google Sign-In is not configured on the server.' });
  }

  try {
    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();

    if (!payload?.email || !payload.email_verified) {
      return res.status(401).json({ success: false, error: 'Google account email is not verified.' });
    }

    const email = payload.email.trim().toLowerCase();
    const googleId = payload.sub;
    const isCreator = role === 'admin';
    const Model = isCreator ? Admin : User;
    const OppositeModel = isCreator ? User : Admin;
    const otherRole = isCreator ? 'user' : 'admin';
    const otherLabel = isCreator ? 'User' : 'Creator';

    const emailPattern = exactInsensitiveRegex(email);

    // Prevent the same email from living in both collections and tell the user clearly which role to use.
    const crossRoleUser = await OppositeModel.findOne({ email: emailPattern });
    if (crossRoleUser) {
      return res.status(409).json({
        success: false,
        error: `This email is registered as a ${otherLabel}. Switch to ${otherLabel} to continue.`,
        existingRole: otherRole,
      });
    }

    let account = await Model.findOne({ email: emailPattern });

    if (!account) {
      const cleanUsername = username?.trim();
      if (!cleanUsername) {
        return res.status(202).json({
          requiresUsername: true,
          message: 'Please choose a username to finish setting up your account.',
          token,
        });
      }
      if (cleanUsername.length < 3 || cleanUsername.length > 30) {
        return res.status(400).json({
          success: false,
          error: 'Username must be between 3 and 30 characters.',
        });
      }

      const usernamePattern = exactInsensitiveRegex(cleanUsername);
      const [userTaken, adminTaken] = await Promise.all([
        User.exists({ username: usernamePattern }),
        Admin.exists({ username: usernamePattern }),
      ]);
      if (userTaken || adminTaken) {
        return res.status(409).json({ success: false, error: 'That username is already taken.' });
      }

      account = await Model.create({
        googleId,
        email,
        username: cleanUsername,
      });
    } else {
      if (account.blocked) {
        return res.status(403).json({
          success: false,
          error: 'Your account has been suspended.',
        });
      }
      if (!account.googleId) {
        account.googleId = googleId;
      }
    }

    const tokenRole = isCreator ? 'Admin' : 'User';
    const { accessToken, refreshToken } = generateTokens(account, tokenRole);
    account.refreshToken = refreshToken;
    await account.save();

    res.cookie('refreshToken', refreshToken, getCookieOptions());
    return res.status(200).json({
      accessToken,
      role,
      message: 'Signed in with Google successfully',
    });
  } catch (err) {
    console.error('Google Auth Error:', err.message);
    if (err.code === 11000) {
      return res.status(409).json({ success: false, error: 'An account with this detail already exists.' });
    }
    return res.status(401).json({ success: false, error: 'Google sign-in failed. Please try again.' });
  }
});

module.exports = router;
