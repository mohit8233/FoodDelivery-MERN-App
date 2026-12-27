import Category from '../models/Category.js';
import Product from '../models/Product.js';
import ProductVariant from '../models/ProductVariant.js';
import ProductOption from '../models/ProductOption.js';
import Slider from '../models/Slider.js';
import Review from '../models/Review.js';
import { ApiError, asyncHandler, slugify, paginate, pageMeta } from '../utils/helpers.js';
import { escapeRegex } from '../middleware/security.js';

export const homeData = asyncHandler(async (req, res) => {
  const [sliders, categories, popular, featured, bestSellers, latest, offers] = await Promise.all([
    Slider.find({ isActive: true }).sort('order'),
    Category.find({ isActive: true }).sort('order'),
    Product.find({ isAvailable: true, isPopular: true }).populate('category', 'name slug').limit(8),
    Product.find({ isAvailable: true, isFeatured: true }).populate('category', 'name slug').limit(8),
    Product.find({ isAvailable: true, isBestSeller: true }).populate('category', 'name slug').limit(8),
    Product.find({ isAvailable: true }).populate('category', 'name slug').sort('-createdAt').limit(8),
    Product.find({ isAvailable: true, discountPrice: { $exists: true, $ne: null } }).populate('category', 'name slug').limit(8)
  ]);
  res.json({ success: true, sliders, categories, popular, featured, bestSellers, latest, offers });
});
export const listCategories = asyncHandler(async (req, res) => res.json({ success: true, categories: await Category.find(req.user?.role === 'admin' ? {} : { isActive: true }).sort('order name') }));
export const listSliders = asyncHandler(async (req, res) => res.json({ success: true, sliders: await Slider.find().sort('order') }));

export const listProducts = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req);
  const filter = {};
  if (req.query.admin !== 'true') filter.isAvailable = true;
  if (req.query.search) filter.$text = { $search: req.query.search };
  if (req.query.category) {
    const cat = await Category.findOne({ $or: [{ slug: req.query.category }, ...(req.query.category.match(/^[a-f\d]{24}$/i) ? [{ _id: req.query.category }] : [])] });
    filter.category = cat?._id || null;
  }
  if (req.query.minPrice || req.query.maxPrice) filter.basePrice = { ...(req.query.minPrice ? { $gte: Number(req.query.minPrice) } : {}), ...(req.query.maxPrice ? { $lte: Number(req.query.maxPrice) } : {}) };
  if (req.query.veg === 'true') filter.isVeg = true;
  const sortMap = { priceLow: 'basePrice', priceHigh: '-basePrice', rating: '-ratingAverage', popular: '-soldCount', latest: '-createdAt' };
  const [products, total] = await Promise.all([
    Product.find(filter).populate('category', 'name slug').sort(sortMap[req.query.sort] || '-createdAt').skip(skip).limit(limit),
    Product.countDocuments(filter)
  ]);
  res.json({ success: true, products, pagination: pageMeta(total, page, limit) });
});
export const searchSuggestions = asyncHandler(async (req, res) => {
  const q = (req.query.q || '').trim();
  if (!q) return res.json({ success: true, suggestions: [] });
  const products = await Product.find({ name: { $regex: escapeRegex(q), $options: 'i' }, isAvailable: true }).select('name slug images basePrice').limit(6);
  res.json({ success: true, suggestions: products });
});
export const productDetails = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ $or: [{ slug: req.params.id }, ...(req.params.id.match(/^[a-f\d]{24}$/i) ? [{ _id: req.params.id }] : [])] }).populate('category', 'name slug');
  if (!product) throw new ApiError(404, 'Product not found');
  const [variants, options, reviews, related] = await Promise.all([
    ProductVariant.find({ product: product._id, isActive: true }),
    ProductOption.find({ product: product._id, isActive: true }),
    Review.find({ product: product._id, isApproved: true }).populate('user', 'name avatar').sort('-createdAt').limit(20),
    Product.find({ category: product.category._id, _id: { $ne: product._id }, isAvailable: true }).limit(4)
  ]);
  res.json({ success: true, product, variants, options, reviews, related });
});
// Reviews
const refreshRating = async (productId) => {
  const stats = await Review.aggregate([{ $match: { product: productId, isApproved: true } }, { $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } }]);
  await Product.findByIdAndUpdate(productId, { ratingAverage: stats[0] ? Math.round(stats[0].avg * 10) / 10 : 0, ratingCount: stats[0]?.count || 0 });
};
export const createReview = asyncHandler(async (req, res) => {
  const review = await Review.findOneAndUpdate({ user: req.user._id, product: req.params.productId }, { rating: req.body.rating, comment: req.body.comment, isApproved: true }, { upsert: true, new: true, runValidators: true });
  await refreshRating(review.product);
  res.status(201).json({ success: true, review });
});
export const updateReview = asyncHandler(async (req, res) => {
  const review = await Review.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { rating: req.body.rating, comment: req.body.comment }, { new: true, runValidators: true });
  if (!review) throw new ApiError(404, 'Review not found');
  await refreshRating(review.product);
  res.json({ success: true, review });
});
export const deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findOneAndDelete(req.user.role === 'admin' ? { _id: req.params.id } : { _id: req.params.id, user: req.user._id });
  if (!review) throw new ApiError(404, 'Review not found');
  await refreshRating(review.product);
  res.json({ success: true, message: 'Review deleted' });
});
export { slugify };
