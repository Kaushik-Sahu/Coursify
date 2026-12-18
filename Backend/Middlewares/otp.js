const crypto = require('crypto');
const { Verification, PasswordReset } = require('../database/db');
const sendMail = require('../utils/mailer');
const otpTemplate = require('../utils/emailTemplate');

const generateOTP = () => crypto.randomInt(100000, 1000000).toString();

const sendOTP = async (email, username, password, role = 'User') => {
  const code = generateOTP();
  const normalizedEmail = email.trim().toLowerCase();
  const html = otpTemplate(code, 5, 'verification');

  await sendMail(normalizedEmail, 'Coursify — Email Verification Code', html);

  await Verification.findOneAndUpdate(
    { email: normalizedEmail },
    { $set: { username, password, code, role, createdAt: new Date() } },
    { upsert: true, new: true }
  );
};

const resendVerificationOTP = async (email, role = 'User') => {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await Verification.findOne({ email: normalizedEmail });
  if (!existing || (existing.role && existing.role !== role)) {
    return null;
  }

  const code = generateOTP();
  const html = otpTemplate(code, 5, 'verification');
  await sendMail(normalizedEmail, 'Coursify — New Verification Code', html);

  existing.code = code;
  existing.createdAt = new Date();
  await existing.save();
  return existing;
};

const sendPasswordResetOTP = async (email, role = 'User') => {
  const normalizedEmail = email.trim().toLowerCase();
  const code = generateOTP();
  const html = otpTemplate(code, 10, 'reset');

  await sendMail(normalizedEmail, 'Coursify — Password Reset Code', html);

  await PasswordReset.findOneAndUpdate(
    { email: normalizedEmail, role },
    { $set: { code, createdAt: new Date() } },
    { upsert: true, new: true }
  );
};

module.exports = { sendOTP, resendVerificationOTP, sendPasswordResetOTP };
