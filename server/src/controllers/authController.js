import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import User from '../models/User.js';
import Address from '../models/Address.js';
import { ApiError, asyncHandler } from '../utils/helpers.js';
import { hashToken, issueTokens, publicUser, uploadImage } from '../services/core.js';
import { sendMail, smtpConfigured } from '../config/integrations.js';
import { timingSafeEqualStr, issueCsrfToken, PASSWORD_REGEX, PASSWORD_MESSAGE } from '../middleware/security.js';
import { PRIVACY_POLICY_VERSION } from '../config/privacy.js';
import { maskEmail } from '../middleware/audit.js';

const authResponse = async (user, res, status = 200) => {
  const accessToken = await issueTokens(user, res);
  res.status(status).json({ success: true, accessToken, csrfToken: res.locals.csrfToken, user: publicUser(user) });
};
// Client calls this on page load to get a CSRF token before /auth/refresh.
export const csrfToken = asyncHandler(async (req, res) => {
  res.json({ success: true, csrfToken: issueCsrfToken(res) });
});
const OTP_MINUTES = () => Number(process.env.OTP_EXPIRES_MINUTES || 10);
const sendOtp = async (user) => {
  const otp = String(crypto.randomInt(100000, 1000000));
  user.emailOtpHash = hashToken(`${user.email}:${otp}`);
  user.emailOtpExpires = Date.now() + OTP_MINUTES() * 60 * 1000;
  user.emailOtpAttempts = 0;
  await user.save({ validateBeforeSave: false });
  const sent = await sendMail({ to: user.email, subject: 'Your FoodDelivery verification OTP', html: `<p>Your OTP is <b>${otp}</b>. It expires in ${OTP_MINUTES()} minutes.</p>` });
  if (!sent) console.log(`[dev OTP] ${maskEmail(user.email)} -> ${otp} (SMTP not configured, dev only)`);
  // Dev only: lets local demo work without SMTP. Never returned in production.
  return process.env.NODE_ENV !== 'production' && !smtpConfigured() ? otp : undefined;
};
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;
  const existing = await User.findOne({ email });
  if (existing?.isEmailVerified !== false && existing) throw new ApiError(409, 'Email already registered');
  // Re-registering an unverified email just sends a fresh OTP (no duplicate account).
  const consentRecord = { givenAt: new Date(), policyVersion: PRIVACY_POLICY_VERSION, purposes: ['account', 'orders', 'payments', 'support'], withdrawnAt: undefined };
  const user = existing || await User.create({ name, email, phone, password: await bcrypt.hash(password, 12), role: 'customer', isEmailVerified: false, consent: consentRecord, adultConfirmedAt: new Date() });
  if (existing) { user.consent = consentRecord; user.adultConfirmedAt = new Date(); user.isActive = true; await user.save({ validateBeforeSave: false }); }
  const devOtp = await sendOtp(user);
  res.status(201).json({ success: true, requiresEmailVerification: true, email: user.email, message: `OTP sent to ${user.email}. Verify your email to continue.`, ...(devOtp ? { devOtp } : {}) });
});
export const verifyEmail = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  const user = await User.findOne({ email }).select('+emailOtpHash +emailOtpAttempts');
  if (!user) throw new ApiError(400, 'Invalid OTP');
  if (user.isEmailVerified !== false) return authResponse(user, res);
  if (!user.emailOtpHash || !user.emailOtpExpires || user.emailOtpExpires < Date.now()) throw new ApiError(400, 'OTP expired. Please resend OTP.');
  if ((user.emailOtpAttempts || 0) >= 5) throw new ApiError(429, 'Too many wrong OTP attempts. Please resend OTP.');
  if (!timingSafeEqualStr(user.emailOtpHash, hashToken(`${user.email}:${otp}`))) {
    user.emailOtpAttempts = (user.emailOtpAttempts || 0) + 1;
    await user.save({ validateBeforeSave: false });
    throw new ApiError(400, 'Invalid OTP');
  }
  user.isEmailVerified = true; user.emailOtpHash = undefined; user.emailOtpExpires = undefined; user.emailOtpAttempts = 0;
  await user.save({ validateBeforeSave: false });
  await authResponse(user, res);
});
export const resendOtp = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  let devOtp;
  if (user && user.isEmailVerified === false) devOtp = await sendOtp(user);
  res.json({ success: true, message: 'If this email needs verification, a new OTP has been sent.', ...(devOtp ? { devOtp } : {}) });
});
export const login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+password +failedLoginAttempts +lockUntil');
  if (user?.lockUntil && user.lockUntil > Date.now()) {
    throw new ApiError(423, `Account locked due to too many wrong passwords. Try again after ${Math.ceil((user.lockUntil - Date.now()) / 60000)} minute(s).`);
  }
  const passwordOk = user?.password ? await bcrypt.compare(req.body.password, user.password) : false;
  if (!user || !passwordOk) {
    if (user) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      const maxAttempts = Number(process.env.LOGIN_MAX_ATTEMPTS || 5);
      if (user.failedLoginAttempts >= maxAttempts) {
        user.lockUntil = Date.now() + Number(process.env.LOGIN_LOCK_MINUTES || 15) * 60 * 1000;
        user.failedLoginAttempts = 0;
      }
      await user.save({ validateBeforeSave: false });
    }
    throw new ApiError(401, 'Invalid email or password');
  }
  if (user.consent?.withdrawnAt) throw new ApiError(403, 'Consent withdrawn. Contact the grievance email in the Privacy Policy to restore or delete your account.');
  if (!user.isActive) throw new ApiError(403, 'Account disabled');
  if (user.isEmailVerified === false) throw new ApiError(403, 'Email not verified. Please verify your email with the OTP sent to you.');
  user.failedLoginAttempts = 0; user.lockUntil = undefined;
  await user.save({ validateBeforeSave: false });
  await authResponse(user, res);
});
export const googleLogin = asyncHandler(async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID) throw new ApiError(501, 'Google login is not configured. Add GOOGLE_CLIENT_ID in server/.env');
  const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  const ticket = await client.verifyIdToken({ idToken: req.body.credential, audience: process.env.GOOGLE_CLIENT_ID });
  const payload = ticket.getPayload();
  if (!payload.email_verified) throw new ApiError(403, 'Google email is not verified');
  let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email: payload.email }] });
  if (!user) user = await User.create({ name: payload.name, email: payload.email, avatar: payload.picture, googleId: payload.sub, isEmailVerified: true, consent: { givenAt: new Date(), policyVersion: PRIVACY_POLICY_VERSION, purposes: ['account', 'orders', 'payments', 'support'] }, adultConfirmedAt: new Date() });
  else { user.googleId = user.googleId || payload.sub; user.isEmailVerified = true; await user.save(); }
  await authResponse(user, res);
});
export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies.refreshToken;
  if (!token) throw new ApiError(401, 'Refresh token missing');
  let decoded;
  try { decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET); } catch { throw new ApiError(401, 'Refresh token expired'); }
  const user = await User.findById(decoded.id).select('+refreshTokenHash');
  if (!user || !timingSafeEqualStr(user.refreshTokenHash || '', hashToken(token))) throw new ApiError(401, 'Invalid refresh token');
  await authResponse(user, res);
});
export const logout = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, { refreshTokenHash: null });
  res.clearCookie('refreshToken', { path: '/api/auth' });
  res.clearCookie('csrfToken', { path: '/api/auth' });
  res.json({ success: true, message: 'Logged out' });
});
export const me = asyncHandler(async (req, res) => res.json({ success: true, user: publicUser(req.user) }));
export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, vehicle, isAvailable } = req.body;
  if (name) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;
  if (req.user.role === 'delivery') { if (vehicle !== undefined) req.user.vehicle = vehicle; if (isAvailable !== undefined) req.user.isAvailable = isAvailable === true || isAvailable === 'true'; }
  if (req.file) req.user.avatar = await uploadImage(req.file, 'food-delivery/avatars');
  await req.user.save();
  res.json({ success: true, user: publicUser(req.user) });
});
export const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!user.password || !(await bcrypt.compare(req.body.currentPassword || '', user.password))) throw new ApiError(400, 'Current password is wrong');
  if (!PASSWORD_REGEX.test(req.body.newPassword || '')) throw new ApiError(400, PASSWORD_MESSAGE);
  user.password = await bcrypt.hash(req.body.newPassword, 12);
  await user.save();
  res.json({ success: true, message: 'Password changed' });
});
export const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    user.resetPasswordTokenHash = hashToken(token);
    user.resetPasswordExpires = Date.now() + 30 * 60 * 1000;
    await user.save({ validateBeforeSave: false });
    const link = `${process.env.CLIENT_URL}/reset-password/${token}`;
    await sendMail({ to: user.email, subject: 'Reset your FoodDelivery password', html: `<p>Reset link (30 min): <a href="${link}">${link}</a></p>` });
    if (process.env.NODE_ENV !== 'production') return res.json({ success: true, message: 'Reset link sent if email exists', devResetToken: token });
  }
  res.json({ success: true, message: 'Reset link sent if email exists' });
});
export const resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ resetPasswordTokenHash: hashToken(req.params.token), resetPasswordExpires: { $gt: Date.now() } });
  if (!user) throw new ApiError(400, 'Reset link invalid or expired');
  if (!PASSWORD_REGEX.test(req.body.password || '')) throw new ApiError(400, PASSWORD_MESSAGE);
  user.password = await bcrypt.hash(req.body.password, 12);
  user.resetPasswordTokenHash = undefined; user.resetPasswordExpires = undefined; user.failedLoginAttempts = 0; user.lockUntil = undefined;
  await user.save();
  res.json({ success: true, message: 'Password reset successful' });
});
// Addresses
export const listAddresses = asyncHandler(async (req, res) => res.json({ success: true, addresses: await Address.find({ user: req.user._id }).sort('-isDefault -createdAt') }));
const ADDRESS_FIELDS = ['label', 'fullName', 'phone', 'line1', 'line2', 'city', 'state', 'pincode', 'landmark', 'isDefault'];
const pickAddress = (body) => Object.fromEntries(ADDRESS_FIELDS.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));
export const createAddress = asyncHandler(async (req, res) => {
  if (req.body.isDefault) await Address.updateMany({ user: req.user._id }, { isDefault: false });
  const address = await Address.create({ ...pickAddress(req.body), user: req.user._id });
  res.status(201).json({ success: true, address });
});
export const updateAddress = asyncHandler(async (req, res) => {
  if (req.body.isDefault) await Address.updateMany({ user: req.user._id }, { isDefault: false });
  const address = await Address.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, pickAddress(req.body), { new: true, runValidators: true });
  if (!address) throw new ApiError(404, 'Address not found');
  res.json({ success: true, address });
});
export const deleteAddress = asyncHandler(async (req, res) => {
  const address = await Address.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!address) throw new ApiError(404, 'Address not found');
  res.json({ success: true, message: 'Address deleted' });
});
