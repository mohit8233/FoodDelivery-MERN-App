import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  name: { type: String, required: true }, price: { type: Number, required: true, min: 0 }, isActive: { type: Boolean, default: true }
}, { timestamps: true });
export default mongoose.model('ProductOption', schema);

