import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, index: 'text' }, slug: { type: String, unique: true, index: true },
  description: { type: String, required: true }, category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
  images: [{ type: String }], basePrice: { type: Number, required: true, min: 0 }, discountPrice: { type: Number, min: 0 },
  restaurant: { type: String, default: 'FoodDelivery Kitchen' }, tags: [String], isVeg: { type: Boolean, default: true },
  isAvailable: { type: Boolean, default: true }, stock: { type: Number, default: 100, min: 0 },
  isFeatured: Boolean, isBestSeller: Boolean, isPopular: Boolean, ratingAverage: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 }, soldCount: { type: Number, default: 0 }, prepTimeMins: { type: Number, default: 25 }
}, { timestamps: true });
schema.index({ name: 'text', description: 'text', tags: 'text' });
export default mongoose.model('Product', schema);

