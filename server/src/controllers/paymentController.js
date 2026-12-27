import crypto from 'crypto';
import Payment from '../models/Payment.js';
import Order from '../models/Order.js';
import { ApiError, asyncHandler } from '../utils/helpers.js';
import { notify } from '../services/core.js';
import { getRazorpay, razorpayConfigured } from '../config/integrations.js';
import { timingSafeEqualStr } from '../middleware/security.js';

// Called by order creation. Amount comes only from the server-verified order total.
export const createPaymentForOrder = async (order, userId, method) => {
  if (method === 'cod') {
    const payment = await Payment.create({ order: order._id, user: userId, method, amount: order.total, status: 'created' });
    return { payment, razorpayOrder: null };
  }
  if (!razorpayConfigured()) throw new ApiError(501, 'Online payment is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env, or choose Cash on Delivery.');
  const razorpayOrder = await getRazorpay().orders.create({
    amount: Math.round(order.total * 100), currency: 'INR', receipt: order.orderNumber
  });
  const payment = await Payment.create({
    order: order._id, user: userId, method, amount: order.total, status: 'created', razorpayOrderId: razorpayOrder.id
  });
  return { payment, razorpayOrder };
};

const markPaid = async (req, payment, razorpayPaymentId, signature) => {
  payment.status = 'paid';
  payment.razorpayPaymentId = razorpayPaymentId;
  if (signature) payment.razorpaySignature = signature;
  await payment.save();
  const order = await Order.findById(payment.order);
  if (order && order.paymentStatus !== 'paid') {
    order.paymentStatus = 'paid';
    if (order.status === 'pending') {
      order.status = 'confirmed';
      order.statusHistory.push({ status: 'confirmed', note: 'Razorpay payment verified' });
    }
    await order.save();
    req.app.get('io')?.to(`order:${order._id}`).emit('orderUpdated', order);
    await notify(req.app.get('io'), payment.user, 'Payment successful', `₹${payment.amount} paid for ${order.orderNumber}`, `/orders/${order._id}`);
  }
  return order;
};

// Frontend sends Razorpay's response here; success only after HMAC signature check.
export const verifyRazorpayPayment = asyncHandler(async (req, res) => {
  const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  const order = await Order.findOne({ _id: orderId, customer: req.user._id });
  if (!order) throw new ApiError(404, 'Order not found');
  const payment = await Payment.findOne({ order: order._id, razorpayOrderId: razorpay_order_id });
  if (!payment) throw new ApiError(404, 'Payment record not found');
  if (payment.status === 'paid') return res.json({ success: true, order, message: 'Already paid' });
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '')
    .update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
  if (!timingSafeEqualStr(expected, razorpay_signature || '')) {
    payment.status = 'failed'; await payment.save();
    order.paymentStatus = 'failed'; await order.save();
    throw new ApiError(400, 'Payment signature verification failed');
  }
  const updated = await markPaid(req, payment, razorpay_payment_id, razorpay_signature);
  res.json({ success: true, order: updated, message: 'Payment verified' });
});

// Razorpay server-to-server webhook. Signature verified against the raw body.
export const razorpayWebhook = asyncHandler(async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return res.status(501).json({ success: false, message: 'Webhook secret not configured' });
  const signature = req.headers['x-razorpay-signature'];
  const expected = crypto.createHmac('sha256', secret).update(req.rawBody || Buffer.from(JSON.stringify(req.body))).digest('hex');
  if (!timingSafeEqualStr(expected, signature || '')) return res.status(400).json({ success: false, message: 'Invalid webhook signature' });
  const event = req.body.event;
  const entity = req.body.payload?.payment?.entity;
  if (entity?.order_id) {
    const payment = await Payment.findOne({ razorpayOrderId: entity.order_id });
    if (payment) {
      if (event === 'payment.captured' && payment.status !== 'paid') await markPaid(req, payment, entity.id);
      else if (event === 'payment.failed' && payment.status === 'created') {
        payment.status = 'failed'; await payment.save();
        await Order.findByIdAndUpdate(payment.order, { paymentStatus: 'failed' });
      }
    }
  }
  res.json({ success: true });
});

// Admin refund through Razorpay API.
export const refundPayment = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw new ApiError(404, 'Payment not found');
  if (payment.status !== 'paid') throw new ApiError(400, 'Only paid payments can be refunded');
  const amount = Number(req.body.amount || payment.amount);
  if (amount <= 0 || amount > payment.amount) throw new ApiError(400, 'Invalid refund amount');
  if (payment.method === 'razorpay') {
    if (!razorpayConfigured()) throw new ApiError(501, 'Razorpay keys not configured, cannot process refund');
    const refund = await getRazorpay().payments.refund(payment.razorpayPaymentId, { amount: Math.round(amount * 100) });
    payment.refundId = refund.id;
  }
  payment.status = 'refunded'; payment.refundAmount = amount; payment.refundReason = req.body.reason || 'Admin refund';
  await payment.save();
  const order = await Order.findByIdAndUpdate(payment.order, { paymentStatus: 'refunded' }, { new: true });
  await notify(req.app.get('io'), payment.user, 'Refund processed', `₹${amount} refunded for order ${order?.orderNumber || ''}`, `/orders/${payment.order}`);
  res.json({ success: true, payment, message: 'Refund processed' });
});
