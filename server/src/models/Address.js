import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  label: { type: String, default: 'Home' }, fullName: { type: String, required: true },
  phone: { type: String, required: true }, line1: { type: String, required: true }, line2: String,
  city: { type: String, required: true }, state: String, pincode: { type: String, required: true },
  landmark: String, isDefault: { type: Boolean, default: false }
}, { timestamps: true });
export default mongoose.model('Address', schema);

