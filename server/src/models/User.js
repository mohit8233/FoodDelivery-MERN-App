import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  phone: { type: String, trim: true },
  password: { type: String, select: false },
  role: { type: String, enum: ['customer', 'admin', 'delivery'], default: 'customer', index: true },
  avatar: { type: String, default: '' },
  googleId: { type: String, sparse: true, unique: true },
  // Default true keeps pre-existing/seed/admin accounts working; public register sets false until OTP verified.
  isEmailVerified: { type: Boolean, default: true },
  emailOtpHash: { type: String, select: false },
  emailOtpExpires: Date,
  emailOtpAttempts: { type: Number, default: 0, select: false },
  failedLoginAttempts: { type: Number, default: 0, select: false },
  lockUntil: { type: Date, select: false },
  refreshTokenHash: { type: String, select: false },
  resetPasswordTokenHash: { type: String, select: false },
  resetPasswordExpires: Date,
  isActive: { type: Boolean, default: true },
  // DPDP consent record: kab, kis privacy-policy version par haan bola.
  consent: {
    givenAt: Date,
    policyVersion: String,
    purposes: [String],
    withdrawnAt: Date
  },
  adultConfirmedAt: Date, // 18+ confirmation (children's data obligations)
  vehicle: String,
  isAvailable: { type: Boolean, default: true }
}, { timestamps: true });
export default mongoose.model('User', userSchema);

