import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import Notification from '../models/Notification.js';
import { cloudinary, cloudinaryConfigured } from '../config/integrations.js';
import { issueCsrfToken } from '../middleware/security.js';

export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
export const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, phone: u.phone, role: u.role, avatar: u.avatar, vehicle: u.vehicle, isAvailable: u.isAvailable, isEmailVerified: u.isEmailVerified !== false });
export const issueTokens = async (user, res) => {
  const accessToken = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_ACCESS_SECRET, { expiresIn: process.env.ACCESS_TOKEN_EXPIRES || '15m' });
  const refreshToken = jwt.sign({ id: user._id }, process.env.JWT_REFRESH_SECRET, { expiresIn: `${Number(process.env.REFRESH_TOKEN_DAYS || 7)}d` });
  user.refreshTokenHash = hashToken(refreshToken);
  await user.save({ validateBeforeSave: false });
  res.cookie('refreshToken', refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax', maxAge: Number(process.env.REFRESH_TOKEN_DAYS || 7) * 24 * 60 * 60 * 1000, path: '/api/auth' });
  res.locals.csrfToken = issueCsrfToken(res);
  return accessToken;
};
export const notify = async (io, userId, title, message, link = '') => {
  if (!userId) return;
  const n = await Notification.create({ user: userId, title, message, link });
  io?.to(`user:${userId}`).emit('notification', n);
  return n;
};
export const uploadImage = async (file, folder = 'food-delivery') => {
  if (!file) return '';
  if (!cloudinaryConfigured()) return `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder, resource_type: 'image' }, (err, result) => err ? reject(err) : resolve(result.secure_url));
    stream.end(file.buffer);
  });
};
