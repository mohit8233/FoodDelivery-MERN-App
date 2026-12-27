import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Address from '../models/Address.js';
import Order from '../models/Order.js';
import Cart from '../models/Cart.js';
import Notification from '../models/Notification.js';
import Review from '../models/Review.js';
import Payment from '../models/Payment.js';
import { ApiError, asyncHandler } from '../utils/helpers.js';
import { publicUser } from '../services/core.js';
import { sendMail } from '../config/integrations.js';
import { PRIVACY_POLICY_VERSION, grievanceEmail, dataFiduciaryName } from '../config/privacy.js';

export const privacyNotice = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    policyVersion: PRIVACY_POLICY_VERSION,
    dataFiduciary: dataFiduciaryName(),
    grievanceEmail: grievanceEmail(),
    notice: {
      dataCollected: ['Name', 'Email', 'Phone (optional)', 'Delivery address', 'Order history', 'Payment status (no card data)'],
      purposes: ['Account creation and login', 'Order processing and delivery', 'Payment processing', 'Order updates and support', 'Legal/tax records'],
      retention: 'Account data until you delete your account. Order/payment records are anonymised on account deletion and kept for legal/tax purposes. Audit logs are kept for over 1 year. OTPs expire in minutes and are cleaned up automatically.',
      sharedWith: [
        { name: 'Razorpay', why: 'Online payments' },
        { name: 'Cloudinary', why: 'Profile/product image storage (if configured)' },
        { name: 'SMTP email provider', why: 'OTP, order and password-reset emails' },
        { name: 'MongoDB Atlas / hosting provider', why: 'Database and server hosting' }
      ],
      yourRights: ['Access/download your data', 'Correct your data (Profile page)', 'Withdraw consent', 'Delete your account and personal data', 'Raise a grievance'],
      children: 'This service is for users aged 18 or above. We do not knowingly collect children\'s personal data.'
    }
  });
});

// DPDP right: access — apna saara data JSON me download karo.
export const exportMyData = asyncHandler(async (req, res) => {
  const [addresses, orders, cart, notifications, reviews] = await Promise.all([
    Address.find({ user: req.user._id }).lean(),
    Order.find({ customer: req.user._id }).lean(),
    Cart.findOne({ user: req.user._id }).lean(),
    Notification.find({ user: req.user._id }).lean(),
    Review.find({ user: req.user._id }).lean()
  ]);
  const data = {
    exportedAt: new Date().toISOString(),
    profile: { ...publicUser(req.user), consent: req.user.consent, adultConfirmedAt: req.user.adultConfirmedAt, createdAt: req.user.createdAt },
    addresses, orders, cart, notifications, reviews
  };
  res.setHeader('Content-Disposition', 'attachment; filename="my-fooddelivery-data.json"');
  res.json(data);
});

// DPDP right: withdraw consent — account band ho jata hai, data delete alag se kar sakte ho.
export const withdrawConsent = asyncHandler(async (req, res) => {
  req.user.consent = { ...(req.user.consent?.toObject?.() || req.user.consent || {}), withdrawnAt: new Date() };
  req.user.isActive = false;
  req.user.refreshTokenHash = null;
  await req.user.save({ validateBeforeSave: false });
  res.clearCookie('refreshToken', { path: '/api/auth' });
  res.clearCookie('csrfToken', { path: '/api/auth' });
  res.json({ success: true, message: `Consent withdrawn. Your account is deactivated. To erase your data or restore access, contact ${grievanceEmail()}.` });
});

// DPDP right: erasure — personal data delete, order/payment legal record anonymised.
export const deleteMyAccount = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (user.password) {
    if (!(await bcrypt.compare(req.body.password || '', user.password))) throw new ApiError(400, 'Password is wrong. Account not deleted.');
  } else if (req.body.confirm !== 'DELETE') {
    throw new ApiError(400, 'Type DELETE to confirm account deletion.');
  }
  await Promise.all([
    Address.deleteMany({ user: user._id }),
    Cart.deleteMany({ user: user._id }),
    Notification.deleteMany({ user: user._id }),
    Review.deleteMany({ user: user._id }),
    // Legal/tax record: totals/status rehte hain, pehchan hat jati hai.
    Order.updateMany({ customer: user._id }, {
      $set: { address: { anonymised: true }, notes: '' },
      $unset: { couponCode: '' }
    }),
    Payment.updateMany({ user: user._id }, { $unset: { razorpaySignature: '' } })
  ]);
  await User.findByIdAndDelete(user._id);
  res.clearCookie('refreshToken', { path: '/api/auth' });
  res.clearCookie('csrfToken', { path: '/api/auth' });
  res.json({ success: true, message: 'Your account and personal data have been deleted. Anonymised order/payment records are retained for legal purposes.' });
});

// Admin: personal data breach par sab users ko email notice (DPDP: bina der batana).
export const sendBreachNotice = asyncHandler(async (req, res) => {
  const { subject, description, affectedData, actionTaken } = req.body;
  if (!description || !affectedData) throw new ApiError(400, 'description and affectedData are required');
  const users = await User.find({ isActive: true }).select('email name');
  let sent = 0;
  for (const u of users) {
    const ok = await sendMail({
      to: u.email,
      subject: subject || 'Important: personal data breach notice',
      html: `<p>Dear ${u.name},</p><p>We are writing to inform you of a personal data breach.</p>
        <p><b>What happened:</b> ${description}</p>
        <p><b>Data affected:</b> ${affectedData}</p>
        <p><b>What we have done:</b> ${actionTaken || 'We have contained the incident and are investigating.'}</p>
        <p>Please change your password and stay alert for suspicious messages. For questions, contact ${grievanceEmail()}.</p>`
    }).catch(() => false);
    if (ok) sent += 1;
  }
  res.json({ success: true, message: `Breach notice attempted for ${users.length} user(s), ${sent} email(s) sent via SMTP. Also notify the Data Protection Board within 72 hours with a detailed report (see DPDP-COMPLIANCE.md).` });
});
