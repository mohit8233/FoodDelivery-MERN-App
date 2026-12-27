import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  name: { type: String, required: true }, size: String, priceDelta: { type: Number, default: 0 }, isActive: { type: Boolean, default: true }
}, { timestamps: true });
export default mongoose.model('ProductVariant', schema);

