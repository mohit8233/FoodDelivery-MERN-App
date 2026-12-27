import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import ProductVariant from '../models/ProductVariant.js';
import ProductOption from '../models/ProductOption.js';
import Slider from '../models/Slider.js';
import Coupon from '../models/Coupon.js';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import Review from '../models/Review.js';
import DeliveryAssignment from '../models/DeliveryAssignment.js';
import Notification from '../models/Notification.js';
import { ApiError, asyncHandler, slugify, paginate, pageMeta } from '../utils/helpers.js';
import { notify, uploadImage } from '../services/core.js';
import { escapeRegex, PASSWORD_REGEX, PASSWORD_MESSAGE } from '../middleware/security.js';

export const analytics = asyncHandler(async (req, res) => {
  const [revenue, orders, customers, products, categories, recentOrders, popularProducts, sales] = await Promise.all([
    Order.aggregate([{ $match: { status: { $ne: 'cancelled' } } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
    Order.countDocuments(), User.countDocuments({ role: 'customer' }), Product.countDocuments(), Category.countDocuments(),
    Order.find().populate('customer', 'name email').sort('-createdAt').limit(8),
    Product.find().sort('-soldCount').limit(6),
    Order.aggregate([{ $match: { status: { $ne: 'cancelled' } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, revenue: { $sum: '$total' }, orders: { $sum: 1 } } }, { $sort: { _id: 1 } }, { $limit: 14 }])
  ]);
  res.json({ success: true, stats: { revenue: revenue[0]?.total || 0, orders, customers, products, categories }, recentOrders, popularProducts, sales });
});
const crud = (Model, transform = (b) => b, populate = '') => ({
  list: asyncHandler(async (req, res) => {
    const { page, limit, skip } = paginate(req);
    const filter = {};
    if (req.query.search) filter.$or = [{ name: { $regex: escapeRegex(req.query.search), $options: 'i' } }, { title: { $regex: escapeRegex(req.query.search), $options: 'i' } }, { code: { $regex: escapeRegex(req.query.search), $options: 'i' } }, { email: { $regex: escapeRegex(req.query.search), $options: 'i' } }];
    if (req.query.role) filter.role = req.query.role;
    if (req.query.status) filter.status = req.query.status;
    let q = Model.find(filter).sort('-createdAt').skip(skip).limit(limit);
    if (populate) q = q.populate(populate);
    const [items, total] = await Promise.all([q, Model.countDocuments(filter)]);
    res.json({ success: true, items, pagination: pageMeta(total, page, limit) });
  }),
  create: asyncHandler(async (req, res) => {
    const body = { ...req.body };
    ['_id', '__v', 'createdAt', 'updatedAt', 'refreshTokenHash', 'emailOtpHash', 'resetPasswordTokenHash'].forEach((k) => delete body[k]);
    const data = await transform(body, req);
    const item = await Model.create(data);
    res.status(201).json({ success: true, item });
  }),
  update: asyncHandler(async (req, res) => {
    const body = { ...req.body };
    ['_id', '__v', 'createdAt', 'updatedAt', 'refreshTokenHash', 'emailOtpHash', 'resetPasswordTokenHash'].forEach((k) => delete body[k]);
    const data = await transform(body, req, true);
    const item = await Model.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
    if (!item) throw new ApiError(404, 'Record not found');
    res.json({ success: true, item });
  }),
  remove: asyncHandler(async (req, res) => {
    const item = await Model.findByIdAndDelete(req.params.id);
    if (!item) throw new ApiError(404, 'Record not found');
    res.json({ success: true, message: 'Deleted' });
  })
});
const withSlug = async (data, req) => {
  if (data.name) data.slug = slugify(data.name);
  if (req.file) { const url = await uploadImage(req.file); if ('images' in data || req.baseUrl.includes('products')) data.images = [url]; else data.image = url; }
  if (typeof data.images === 'string') data.images = data.images.split(',').map(s => s.trim()).filter(Boolean);
  if (typeof data.tags === 'string') data.tags = data.tags.split(',').map(s => s.trim()).filter(Boolean);
  ['basePrice','discountPrice','stock','order','discountValue','minOrder','maxDiscount','usageLimit','price','priceDelta'].forEach(k => { if (data[k] !== undefined && data[k] !== '') data[k] = Number(data[k]); if (data[k] === '') delete data[k]; });
  ['isActive','isAvailable','isFeatured','isBestSeller','isPopular','isVeg'].forEach(k => { if (data[k] !== undefined) data[k] = data[k] === true || data[k] === 'true'; });
  return data;
};
export const adminUsers = crud(User, async (data, req, isUpdate) => {
  if (data.password && !PASSWORD_REGEX.test(data.password)) throw new ApiError(400, PASSWORD_MESSAGE);
  if (data.password) data.password = await bcrypt.hash(data.password, 12);
  else delete data.password;
  if (!isUpdate) data.isEmailVerified = true; // admin-created accounts are trusted
  delete data.emailOtpHash; delete data.refreshTokenHash; delete data.failedLoginAttempts; delete data.lockUntil;
  if (data.isActive !== undefined) data.isActive = data.isActive === true || data.isActive === 'true';
  return data;
});
export const adminCategories = crud(Category, withSlug);
export const adminProducts = crud(Product, withSlug, 'category');
export const adminVariants = crud(ProductVariant, withSlug);
export const adminOptions = crud(ProductOption, withSlug);
export const adminSliders = crud(Slider, withSlug);
export const adminCoupons = crud(Coupon, withSlug);
export const adminReviews = crud(Review, (d) => { if (d.isApproved !== undefined) d.isApproved = d.isApproved === true || d.isApproved === 'true'; return d; }, 'user product');
export const adminPayments = crud(Payment, (d) => d, 'order user');
export const adminOrders = crud(Order, (d) => d, 'customer deliveryPartner');

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');
  order.status = req.body.status;
  if (req.body.paymentStatus) order.paymentStatus = req.body.paymentStatus;
  if (order.status === 'delivered' && order.paymentMethod === 'cod') order.paymentStatus = 'paid';
  order.statusHistory.push({ status: order.status, note: req.body.note || 'Updated by admin' });
  await order.save();
  if (order.status === 'delivered') {
    await DeliveryAssignment.findOneAndUpdate({ order: order._id }, { status: 'delivered', deliveredAt: new Date() });
    if (order.paymentMethod === 'cod') await Payment.findOneAndUpdate({ order: order._id }, { status: 'paid' });
  }
  req.app.get('io')?.to(`order:${order._id}`).emit('orderUpdated', order);
  await notify(req.app.get('io'), order.customer, 'Order update', `Order ${order.orderNumber} is now ${order.status.replaceAll('_', ' ')}`, `/orders/${order._id}`);
  res.json({ success: true, order });
});
export const assignDelivery = asyncHandler(async (req, res) => {
  const partner = await User.findOne({ _id: req.body.partnerId, role: 'delivery', isActive: true });
  if (!partner) throw new ApiError(404, 'Delivery partner not found');
  const order = await Order.findByIdAndUpdate(req.params.id, { deliveryPartner: partner._id }, { new: true });
  if (!order) throw new ApiError(404, 'Order not found');
  const assignment = await DeliveryAssignment.findOneAndUpdate({ order: order._id }, { partner: partner._id, status: 'assigned', earning: Number(req.body.earning || 40) }, { upsert: true, new: true });
  await notify(req.app.get('io'), partner._id, 'New delivery assigned', `Order ${order.orderNumber} assigned to you`, '/delivery');
  res.json({ success: true, assignment, order });
});
export const uploadAdminImage = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Image file required');
  res.json({ success: true, url: await uploadImage(req.file) });
});
// Delivery partner
export const deliveryAssignments = asyncHandler(async (req, res) => {
  const assignments = await DeliveryAssignment.find({ partner: req.user._id }).populate({ path: 'order', populate: { path: 'customer', select: 'name phone email' } }).sort('-createdAt');
  const delivered = assignments.filter(a => a.status === 'delivered');
  res.json({ success: true, assignments, earnings: { total: delivered.reduce((s, a) => s + a.earning, 0), deliveries: delivered.length } });
});
export const deliveryAction = asyncHandler(async (req, res) => {
  const assignment = await DeliveryAssignment.findOne({ _id: req.params.id, partner: req.user._id }).populate('order');
  if (!assignment) throw new ApiError(404, 'Assignment not found');
  const action = req.body.action;
  const order = assignment.order;
  if (action === 'accept') assignment.status = 'accepted';
  else if (action === 'reject') { assignment.status = 'rejected'; order.deliveryPartner = undefined; }
  else if (action === 'pickup') { assignment.status = 'picked_up'; order.status = 'out_for_delivery'; }
  else if (action === 'delivered') { assignment.status = 'delivered'; assignment.deliveredAt = new Date(); order.status = 'delivered'; if (order.paymentMethod === 'cod') order.paymentStatus = 'paid'; }
  else throw new ApiError(400, 'Invalid action');
  if (['pickup', 'delivered'].includes(action)) order.statusHistory.push({ status: order.status, note: 'Updated by delivery partner' });
  await Promise.all([assignment.save(), order.save()]);
  if (action === 'delivered' && order.paymentMethod === 'cod') await Payment.findOneAndUpdate({ order: order._id }, { status: 'paid' });
  req.app.get('io')?.to(`order:${order._id}`).emit('orderUpdated', order);
  await notify(req.app.get('io'), order.customer, 'Delivery update', `Order ${order.orderNumber}: ${order.status.replaceAll('_', ' ')}`, `/orders/${order._id}`);
  res.json({ success: true, assignment });
});
// Notifications
export const myNotifications = asyncHandler(async (req, res) => res.json({ success: true, notifications: await Notification.find({ user: req.user._id }).sort('-createdAt').limit(50) }));
export const markNotificationRead = asyncHandler(async (req, res) => {
  if (req.params.id === 'all') await Notification.updateMany({ user: req.user._id }, { isRead: true });
  else await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { isRead: true });
  res.json({ success: true });
});
