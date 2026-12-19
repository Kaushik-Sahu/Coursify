const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User, Admin, Verification, PasswordReset, signupSchema } = require('../database/db');
const { sendOTP, resendVerificationOTP, sendPasswordResetOTP } = require('../Middlewares/otp');
const { generateTokens, getCookieOptions, getClearCookieOptions } = require('../utils/token');
const { exactInsensitiveRegex, roleLabel, roleSlug } = require('../utils/helpers');
const ErrorHandler = require('../utils/ErrorHandler');

function getOppositeAccount(userType) {
  if (userType === 'User') return { Model: Admin, role: 'Admin' };
  if (userType === 'Admin') return { Model: User, role: 'User' };
  return null;
}

const createAuthHandlers = (Model, userType) => {
  const signup = async (req, res, next) => {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues?.[0]?.message || 'Invalid input format';
      return next(new ErrorHandler(400, msg));
    }

    const { username, password, email } = parsed.data;
    const emailPattern = exactInsensitiveRegex(email);
    const usernamePattern = exactInsensitiveRegex(username);

    try {
      const existingSameRole = await Model.findOne({
        $or: [{ email: emailPattern }, { username: usernamePattern }],
      });

      if (existingSameRole) {
        if (existingSameRole.email.toLowerCase() === email) {
          return next(
            new ErrorHandler(
              409,
              `An account with this email already exists as a ${roleLabel(userType)}. Please log in instead.`
            )
          );
        }
        return next(new ErrorHandler(409, 'This username is already taken.'));
      }

      const opposite = getOppositeAccount(userType);
      if (opposite) {
        const existingOther = await opposite.Model.findOne({
          $or: [{ email: emailPattern }, { username: usernamePattern }],
        });

        if (existingOther) {
          if (existingOther.email.toLowerCase() === email) {
            return next(
              new ErrorHandler(
                409,
                `This email is already registered as a ${roleLabel(opposite.role)}. Switch to ${roleLabel(opposite.role)} to log in.`,
                { existingRole: roleSlug(opposite.role) }
              )
            );
          }
          return next(new ErrorHandler(409, 'This username is already taken.'));
        }
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      await sendOTP(email, username, hashedPassword, userType);

      return res.status(200).json({
        message: 'Verification code sent to your email.',
      });
    } catch (err) {
      return next(err);
    }
  };

  const resendOtp = async (req, res, next) => {
    const email = req.body.email?.trim().toLowerCase();
    if (!email) {
      return next(new ErrorHandler(400, 'Email is required'));
    }

    try {
      const updated = await resendVerificationOTP(email, userType);
      if (!updated) {
        return next(new ErrorHandler(404, 'No pending verification found for this email. Please sign up again.'));
      }
      return res.status(200).json({ message: 'A new verification code has been sent.' });
    } catch (err) {
      return next(err);
    }
  };

  const verify = async (req, res, next) => {
    const email = req.body.email?.trim().toLowerCase();
    const otp = req.body.otp?.trim();

    if (!email || !otp) {
      return next(new ErrorHandler(400, 'Email and verification code are required'));
    }

    try {
      const verification = await Verification.findOne({ email, code: otp });
      if (!verification || (verification.role && verification.role !== userType)) {
        return next(new ErrorHandler(400, 'Invalid or expired verification code'));
      }

      const existing = await Model.findOne({ email: exactInsensitiveRegex(email) });
      if (existing) {
        await Verification.deleteOne({ _id: verification._id });
        return next(
          new ErrorHandler(409, `A ${roleLabel(userType)} account with this email already exists. Please log in.`)
        );
      }

      const user = await Model.create({
        username: verification.username,
        password: verification.password,
        email,
      });

      await Verification.deleteOne({ _id: verification._id });

      const { accessToken, refreshToken } = generateTokens(user, userType);
      user.refreshToken = refreshToken;
      await user.save();

      res.cookie('refreshToken', refreshToken, getCookieOptions());

      return res.status(201).json({
        message: `${roleLabel(userType)} account created successfully`,
        accessToken,
        role: roleSlug(userType),
      });
    } catch (err) {
      return next(err);
    }
  };

  const login = async (req, res, next) => {
    const identifier = req.body.username?.trim();
    const password = req.body.password;

    if (!identifier || !password) {
      return next(new ErrorHandler(400, 'Username/email and password are required'));
    }

    try {
      const idPattern = exactInsensitiveRegex(identifier);
      const user = await Model.findOne({
        $or: [{ username: idPattern }, { email: idPattern }],
      }).select('+password +refreshToken');

      if (!user) {
        // Check the opposite role only to guide users who picked the wrong toggle,
        // and only reveal the role mismatch when the password actually matches.
        const opposite = getOppositeAccount(userType);
        if (opposite) {
          const otherAccount = await opposite.Model.findOne({
            $or: [{ username: idPattern }, { email: idPattern }],
          }).select('+password');

          if (otherAccount && otherAccount.password) {
            const matchesOther = await bcrypt.compare(password, otherAccount.password);
            if (matchesOther) {
              return next(
                new ErrorHandler(
                  409,
                  `This account is registered as a ${roleLabel(opposite.role)}. Switch to ${roleLabel(opposite.role)} to log in.`,
                  { existingRole: roleSlug(opposite.role) }
                )
              );
            }
          } else if (otherAccount && !otherAccount.password && otherAccount.googleId) {
            return next(
              new ErrorHandler(
                409,
                `This account is registered as a ${roleLabel(opposite.role)} using Google Sign-In.`,
                { existingRole: roleSlug(opposite.role) }
              )
            );
          }
        }
        return next(new ErrorHandler(401, 'Invalid username/email or password'));
      }

      if (user.blocked) {
        return next(new ErrorHandler(403, 'Your account has been suspended.'));
      }

      if (!user.password) {
        return next(new ErrorHandler(401, 'This account uses Google Sign-In. Please continue with Google.'));
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return next(new ErrorHandler(401, 'Invalid username/email or password'));
      }

      const { accessToken, refreshToken } = generateTokens(user, userType);
      user.refreshToken = refreshToken;
      await user.save();

      res.cookie('refreshToken', refreshToken, getCookieOptions());

      return res.status(200).json({
        message: 'Logged in successfully',
        accessToken,
        role: roleSlug(userType),
      });
    } catch (err) {
      return next(err);
    }
  };

  const refresh = async (req, res, next) => {
    const { refreshToken } = req.cookies;
    if (!refreshToken) {
      return next(new ErrorHandler(401, 'Your session has expired. Please sign in again.', { code: 'SESSION_EXPIRED' }));
    }

    try {
      const decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
      if (decoded.role && decoded.role !== userType) {
        res.clearCookie('refreshToken', getClearCookieOptions());
        return next(new ErrorHandler(401, 'Your session has expired. Please sign in again.', { code: 'SESSION_EXPIRED' }));
      }

      // refreshToken has select: false in the schema, so we must opt in explicitly.
      const user = await Model.findById(decoded.id).select('+refreshToken');
      if (!user || user.refreshToken !== refreshToken) {
        res.clearCookie('refreshToken', getClearCookieOptions());
        return next(new ErrorHandler(401, 'Your session has expired. Please sign in again.', { code: 'SESSION_EXPIRED' }));
      }

      if (user.blocked) {
        res.clearCookie('refreshToken', getClearCookieOptions());
        return next(new ErrorHandler(403, 'Your account has been suspended.', { code: 'ACCOUNT_SUSPENDED' }));
      }

      const { accessToken, refreshToken: newRefreshToken } = generateTokens(user, userType);
      user.refreshToken = newRefreshToken;
      await user.save();

      res.cookie('refreshToken', newRefreshToken, getCookieOptions());

      return res.json({ accessToken, role: roleSlug(userType) });
    } catch {
      res.clearCookie('refreshToken', getClearCookieOptions());
      return next(new ErrorHandler(401, 'Your session has expired. Please sign in again.', { code: 'SESSION_EXPIRED' }));
    }
  };

  const logout = async (req, res, next) => {
    const { refreshToken } = req.cookies;
    try {
      if (refreshToken) {
        await Model.updateOne({ refreshToken }, { $set: { refreshToken: null } });
      }
      res.clearCookie('refreshToken', getClearCookieOptions());
      return res.status(200).json({ message: `${roleLabel(userType)} logged out successfully` });
    } catch (err) {
      return next(err);
    }
  };

  const forgotPassword = async (req, res, next) => {
    const email = req.body.email?.trim().toLowerCase();
    if (!email) {
      return next(new ErrorHandler(400, 'Email is required'));
    }

    try {
      const user = await Model.findOne({ email: exactInsensitiveRegex(email) });
      if (!user) {
        const opposite = getOppositeAccount(userType);
        if (opposite) {
          const other = await opposite.Model.findOne({ email: exactInsensitiveRegex(email) });
          if (other) {
            return next(
              new ErrorHandler(
                409,
                `This email belongs to a ${roleLabel(opposite.role)} account. Switch to ${roleLabel(opposite.role)} to reset your password.`,
                { existingRole: roleSlug(opposite.role) }
              )
            );
          }
        }
        return next(new ErrorHandler(404, 'No account found with this email'));
      }

      await sendPasswordResetOTP(email, userType);
      return res.status(200).json({ message: 'Password reset code sent to your email.' });
    } catch (err) {
      return next(err);
    }
  };

  const resetPassword = async (req, res, next) => {
    const email = req.body.email?.trim().toLowerCase();
    const otp = req.body.otp?.trim();
    const newPassword = req.body.newPassword;

    if (!email || !otp || !newPassword) {
      return next(new ErrorHandler(400, 'Email, reset code, and new password are required'));
    }
    if (newPassword.length < 6) {
      return next(new ErrorHandler(400, 'Password must be at least 6 characters long'));
    }

    try {
      const resetDoc = await PasswordReset.findOne({ email, code: otp });
      if (!resetDoc || (resetDoc.role && resetDoc.role !== userType)) {
        return next(new ErrorHandler(400, 'Invalid or expired reset code'));
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await Model.updateOne(
        { email: exactInsensitiveRegex(email) },
        { $set: { password: hashedPassword, refreshToken: null } }
      );
      await PasswordReset.deleteOne({ _id: resetDoc._id });

      return res.status(200).json({ message: 'Password reset successfully. Please log in.' });
    } catch (err) {
      return next(err);
    }
  };

  const changePassword = async (req, res, next) => {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return next(new ErrorHandler(400, 'Current password and new password are required'));
    }
    if (newPassword.length < 6) {
      return next(new ErrorHandler(400, 'New password must be at least 6 characters long'));
    }

    try {
      const user = await Model.findById(req.userId).select('+password +refreshToken');
      if (!user) {
        return next(new ErrorHandler(404, 'Account not found'));
      }
      if (!user.password) {
        return next(new ErrorHandler(400, 'This account uses Google Sign-In and does not have a password yet. Use Forgot Password to set one.'));
      }

      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch) {
        return next(new ErrorHandler(401, 'Current password is incorrect'));
      }

      user.password = await bcrypt.hash(newPassword, 10);
      const { accessToken, refreshToken } = generateTokens(user, userType);
      user.refreshToken = refreshToken;
      await user.save();

      res.cookie('refreshToken', refreshToken, getCookieOptions());
      return res.status(200).json({
        message: 'Password updated successfully',
        accessToken,
      });
    } catch (err) {
      return next(err);
    }
  };

  const updatePreferences = async (req, res, next) => {
    const { emailNotif, pushNotif } = req.body;
    if (typeof emailNotif !== 'boolean' && typeof pushNotif !== 'boolean') {
      return next(new ErrorHandler(400, 'Provide at least one preference boolean to update'));
    }

    try {
      const updateFields = {};
      if (typeof emailNotif === 'boolean') updateFields.emailNotif = emailNotif;
      if (typeof pushNotif === 'boolean') updateFields.pushNotif = pushNotif;

      const user = await Model.findByIdAndUpdate(
        req.userId,
        { $set: updateFields },
        { new: true }
      );

      if (!user) {
        return next(new ErrorHandler(404, 'Account not found'));
      }

      return res.status(200).json({
        message: 'Preferences updated successfully',
        preferences: {
          emailNotif: user.emailNotif,
          pushNotif: user.pushNotif,
        },
      });
    } catch (err) {
      return next(err);
    }
  };

  return {
    signup,
    resendOtp,
    verify,
    login,
    refresh,
    logout,
    forgotPassword,
    resetPassword,
    changePassword,
    updatePreferences,
  };
};

module.exports = { createAuthHandlers };
