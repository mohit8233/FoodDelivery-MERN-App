import mongoose from 'mongoose';

const item = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  variant: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductVariant' },
  options: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ProductOption' }],
  name: String, image: String, unitPrice: Number, quantity: { type: Number, default: 1, min: 1 }
}, { _id: true });
const schema = new mongoose.Schema({ user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true }, items: [item], couponCode: String }, { timestamps: true });
export default mongoose.model('Cart', schema);

