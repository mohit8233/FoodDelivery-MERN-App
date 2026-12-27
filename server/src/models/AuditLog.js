import mongoose from 'mongoose';
// Access/audit logs retained >1 year (TTL 400 days), no request bodies,
// no passwords/tokens, IP stored only as a salted hash.
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  role: String,
  action: { type: String, index: true },
  method: String,
  path: String,
  statusCode: Number,
  ipHash: String,
  createdAt: { type: Date, default: Date.now, expires: 400 * 24 * 60 * 60 }
});
export default mongoose.model('AuditLog', schema);
