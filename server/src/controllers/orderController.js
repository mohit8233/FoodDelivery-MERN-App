import Cart from '../models/Cart.js';
import Coupon from '../models/Coupon.js';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import Address from '../models/Address.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { ApiError, asyncHandler } from '../utils/helpers.js';
import { buildPricedItems, calculateTotals } from '../services/pricing.js';
import { notify } from '../services/core.js';
import { sendMail } from '../config/integrations.js';
import { createPaymentForOrder } from './paymentController.js';

export const getCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id }) || { items: [], couponCode: '' };
  res.json({ success: true, cart });
});
export const syncCart = asyncHandler(async (req, res) => {
  const items = req.body.items?.length ? await buildPricedItems(req.body.items) : [];
  const cart = await Cart.findOneAndUpdate({ user: req.user._id }, { items, couponCode: req.body.couponCode || '' }, { upsert: true, new: true });
  const totals = items.length ? await calculateTotals(items, req.body.couponCode).catch(() => null) : null;
  res.json({ success: true, cart, totals });
});
export const validateCoupon = asyncHandler(async (req, res) => {
  const items = await buildPricedItems(req.body.items);
  const totals = await calculateTotals(items, req.body.code);
  res.json({ success: true, totals: { subtotal: totals.subtotal, discount: totals.discount, deliveryFee: totals.deliveryFee, tax: totals.tax, total: totals.total }, message: 'Coupon applied' });
});
export const listCoupons = asyncHandler(async (req, res) => res.json({ success: true, coupons: await Coupon.find({ isActive: true }) }));

export const createOrder = asyncHandler(async (req, res) => {
  const items = await buildPricedItems(req.body.items);
  const totals = await calculateTotals(items, req.body.couponCode);
  let address = req.body.address;
  if (req.body.addressId) {
    const saved = await Address.findOne({ _id: req.body.addressId, user: req.user._id });
    if (!saved) throw new ApiError(404, 'Address not found');
    address = saved.toObject();
  }
  if (!address?.fullName || !address?.phone || !address?.line1 || !address?.city || !address?.pincode) throw new ApiError(400, 'Complete delivery address is required');
  const paymentMethod = req.body.paymentMethod || 'cod';
  const { razorpayConfigured } = await import('../config/integrations.js');
  if (paymentMethod === 'razorpay' && !razorpayConfigured()) throw new ApiError(501, 'Online payment is not configured. Add Razorpay keys in server/.env or choose Cash on Delivery.');
  const order = await Order.create({
    orderNumber: `FD${Date.now()}`, customer: req.user._id, items, address,
    subtotal: totals.subtotal, discount: totals.discount, deliveryFee: totals.deliveryFee, tax: totals.tax, total: totals.total,
    couponCode: req.body.couponCode || '', paymentMethod, notes: req.body.notes || '',
    statusHistory: [{ status: 'pending', note: 'Order placed' }]
  });
  if (totals.coupon) await Coupon.findByIdAndUpdate(totals.coupon._id, { $inc: { usedCount: 1 } });
  for (const item of items) await Product.findByIdAndUpdate(item.product, { $inc: { stock: -item.quantity, soldCount: item.quantity } });
  await Cart.findOneAndUpdate({ user: req.user._id }, { items: [], couponCode: '' });
  const { payment, razorpayOrder } = await createPaymentForOrder(order, req.user._id, paymentMethod);
  const io = req.app.get('io');
  await notify(io, req.user._id, 'Order placed', `Order ${order.orderNumber} placed successfully`, `/orders/${order._id}`);
  const admins = await User.find({ role: 'admin' }).select('_id');
  for (const a of admins) await notify(io, a._id, 'New order', `New order ${order.orderNumber} of ₹${order.total}`, '/admin/orders');
  sendMail({ to: req.user.email, subject: `Order ${order.orderNumber} confirmed`, html: `<p>Your order total is ₹${order.total}. Track it in My Orders.</p>` }).catch(() => {});
  res.status(201).json({ success: true, order, payment: { id: payment._id, method: payment.method, amount: payment.amount, status: payment.status }, razorpayOrder, razorpayKeyId: process.env.RAZORPAY_KEY_ID || '' });
});
export const myOrders = asyncHandler(async (req, res) => res.json({ success: true, orders: await Order.find({ customer: req.user._id }).sort('-createdAt') }));
export const orderDetails = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'admin' ? { _id: req.params.id } : { _id: req.params.id, customer: req.user._id };
  const order = await Order.findOne(filter).populate('customer', 'name email phone').populate('deliveryPartner', 'name phone');
  if (!order) throw new ApiError(404, 'Order not found');
  res.json({ success: true, order });
});
export const cancelOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, customer: req.user._id });
  if (!order) throw new ApiError(404, 'Order not found');
  if (!['pending', 'confirmed'].includes(order.status)) throw new ApiError(400, 'Order cannot be cancelled now');
  order.status = 'cancelled'; order.statusHistory.push({ status: 'cancelled', note: 'Cancelled by customer' });
  await order.save();
  for (const item of order.items) await Product.findByIdAndUpdate(item.product, { $inc: { stock: item.quantity } });
  req.app.get('io')?.to(`order:${order._id}`).emit('orderUpdated', order);
  res.json({ success: true, order });
});
