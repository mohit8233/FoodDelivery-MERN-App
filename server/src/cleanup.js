import 'dotenv/config';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import AuditLog from './models/AuditLog.js';

// Data-retention cleanup: run daily (cron/Render cron job): npm run cleanup
// - Expired OTPs and password-reset tokens are wiped.
// - Audit logs older than 400 days are deleted (TTL index also does this).
const run = async () => {
  await connectDB();
  const now = new Date();
  const otp = await User.updateMany(
    { emailOtpExpires: { $lt: now } },
    { $unset: { emailOtpHash: '', emailOtpExpires: '' }, $set: { emailOtpAttempts: 0 } }
  );
  const reset = await User.updateMany(
    { resetPasswordExpires: { $lt: now } },
    { $unset: { resetPasswordTokenHash: '', resetPasswordExpires: '' } }
  );
  const logs = await AuditLog.deleteMany({ createdAt: { $lt: new Date(Date.now() - 400 * 24 * 60 * 60 * 1000) } });
  console.log(`Cleanup done: OTP cleared=${otp.modifiedCount}, reset tokens cleared=${reset.modifiedCount}, old audit logs deleted=${logs.deletedCount}`);
  process.exit(0);
};
run().catch((e) => { console.error(e.message); process.exit(1); });
