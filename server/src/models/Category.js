import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true }, slug: { type: String, unique: true, index: true },
  description: String, image: String, isActive: { type: Boolean, default: true }, order: { type: Number, default: 0 }
}, { timestamps: true });
export default mongoose.model('Category', schema);

