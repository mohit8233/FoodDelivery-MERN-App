import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  title: { type: String, required: true }, subtitle: String, image: { type: String, required: true },
  link: { type: String, default: '/shop' }, isActive: { type: Boolean, default: true }, order: { type: Number, default: 0 }
}, { timestamps: true });
export default mongoose.model('Slider', schema);

