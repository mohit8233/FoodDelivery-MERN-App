import mongoose from 'mongoose';

export const ORDER_STATUSES = ['pending','confirmed','preparing','ready_for_pickup','out_for_delivery','delivered','cancelled'];
const item = new mongoose.Schema({ product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' }, name: String, image: String, variantName: String, optionNames: [String], unitPrice: Number, quantity: Number }, { _id: true });
const schema = new mongoose.Schema({
  orderNumber: { type: String, unique: true, index: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  items: [item], address: { type: Object, required: true },
  subtotal: Number, deliveryFee: Number, tax: Number, discount: { type: Number, default: 0 }, total: Number, couponCode: String,
  paymentMethod: { type: String, enum: ['cod','razorpay'], default: 'cod' },
  paymentStatus: { type: String, enum: ['pending','paid','failed','refunded'], default: 'pending' },
  status: { type: String, enum: ORDER_STATUSES, default: 'pending', index: true },
  statusHistory: [{ status: String, at: { type: Date, default: Date.now }, note: String }],
  deliveryPartner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, notes: String
}, { timestamps: true });
export default mongoose.model('Order', schema);

