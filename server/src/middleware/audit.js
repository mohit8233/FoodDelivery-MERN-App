import crypto from 'crypto';
import AuditLog from '../models/AuditLog.js';
const ipHash = (ip = '') => crypto.createHash('sha256').update(`${process.env.JWT_ACCESS_SECRET || 'audit'}:${ip}`).digest('hex').slice(0, 32);
export const auditLog = (req, res, next) => {
  res.on('finish', () => {
    if (req.path === '/health') return;
    AuditLog.create({
      user: req.user?._id, role: req.user?.role,
      action: `${req.method} ${req.baseUrl}${req.route?.path || ''}`,
      method: req.method, path: `${req.baseUrl}${req.route?.path || req.path}`,
      statusCode: res.statusCode, ipHash: ipHash(req.ip)
    }).catch(() => {});
  });
  next();
};
export const maskEmail = (email = '') => {
  const [name, domain] = String(email).split('@');
  return domain ? `${(name || '').slice(0, 2)}***@${domain}` : '***';
};
