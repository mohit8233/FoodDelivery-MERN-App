import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  partner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  status: { type: String, enum: ['assigned','accepted','rejected','picked_up','delivered','cancelled'], default: 'assigned' },
  earning: { type: Number, default: 40 }, assignedAt: { type: Date, default: Date.now }, deliveredAt: Date
}, { timestamps: true });
export default mongoose.model('DeliveryAssignment', schema);

