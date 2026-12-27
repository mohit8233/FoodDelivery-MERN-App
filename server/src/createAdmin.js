import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDB } from './config/db.js';
import User from './models/User.js';

const run = async () => {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env');
  await connectDB();
  await User.findOneAndUpdate({ email: ADMIN_EMAIL }, { name: ADMIN_NAME || 'Admin', email: ADMIN_EMAIL, role: 'admin', isEmailVerified: true, failedLoginAttempts: 0, lockUntil: null, password: await bcrypt.hash(ADMIN_PASSWORD, 12) }, { upsert: true });
  console.log(`Admin ready: ${ADMIN_EMAIL}`);
  process.exit(0);
};
run().catch((e) => { console.error(e.message); process.exit(1); });
