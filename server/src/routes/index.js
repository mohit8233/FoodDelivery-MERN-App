import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { upload } from '../middleware/common.js';
import { validate, registerRules, loginRules, productRules, orderRules, otpRules } from '../validators/index.js';
import { csrfProtect } from '../middleware/security.js';
import * as auth from '../controllers/authController.js';
import * as catalog from '../controllers/catalogController.js';
import * as orders from '../controllers/orderController.js';
import * as admin from '../controllers/adminController.js';
import * as payments from '../controllers/paymentController.js';
import * as privacy from '../controllers/privacyController.js';
import { rateLimit } from 'express-rate-limit';

const router = express.Router();
router.get('/health', (req, res) => res.json({ success: true, message: 'FoodDelivery API running' }));
// Auth + profile + addresses
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, skipSuccessfulRequests: true, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'Too many failed login attempts. Try again after 15 minutes.' } });
const registerLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'Too many registration attempts. Try again after 15 minutes.' } });
const otpLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'Too many OTP attempts. Try again after 15 minutes.' } });
const forgotLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'Too many password reset requests. Try again after 15 minutes.' } });
router.get('/auth/csrf', auth.csrfToken);
router.post('/auth/register', registerLimiter, registerRules, validate, auth.register);
router.post('/auth/verify-email', otpLimiter, otpRules, validate, auth.verifyEmail);
router.post('/auth/resend-otp', otpLimiter, auth.resendOtp);
router.post('/auth/login', loginLimiter, loginRules, validate, auth.login);
router.post('/auth/google', loginLimiter, auth.googleLogin);
router.post('/auth/refresh', csrfProtect, auth.refresh);
router.post('/auth/logout', csrfProtect, protect, auth.logout);
router.get('/auth/me', protect, auth.me);
// DPDP user rights
router.get('/privacy-notice', privacy.privacyNotice);
router.get('/auth/export-data', protect, privacy.exportMyData);
router.post('/auth/consent/withdraw', csrfProtect, protect, privacy.withdrawConsent);
router.delete('/auth/account', csrfProtect, protect, privacy.deleteMyAccount);
router.put('/auth/profile', protect, ...upload.single('avatar'), auth.updateProfile);
router.put('/auth/change-password', protect, auth.changePassword);
router.post('/auth/forgot-password', forgotLimiter, auth.forgotPassword);
router.post('/auth/reset-password/:token', auth.resetPassword);
router.route('/addresses').get(protect, auth.listAddresses).post(protect, auth.createAddress);
router.route('/addresses/:id').put(protect, auth.updateAddress).delete(protect, auth.deleteAddress);
// Catalog
router.get('/home', catalog.homeData);
router.get('/categories', catalog.listCategories);
router.get('/sliders', catalog.listSliders);
router.get('/products', catalog.listProducts);
router.get('/products/suggestions', catalog.searchSuggestions);
router.get('/products/:id', catalog.productDetails);
router.post('/products/:productId/reviews', protect, catalog.createReview);
router.route('/reviews/:id').put(protect, catalog.updateReview).delete(protect, catalog.deleteReview);
// Cart, coupons, orders, payments
router.route('/cart').get(protect, orders.getCart).put(protect, orders.syncCart);
router.get('/coupons', orders.listCoupons);
router.post('/coupons/validate', protect, orders.validateCoupon);
router.post('/orders', protect, orderRules, validate, orders.createOrder);
router.get('/orders/my', protect, orders.myOrders);
router.get('/orders/:id', protect, orders.orderDetails);
router.put('/orders/:id/cancel', protect, orders.cancelOrder);
const paymentLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false });
router.post('/payments/razorpay/verify', protect, paymentLimiter, payments.verifyRazorpayPayment);
router.post('/payments/razorpay/webhook', payments.razorpayWebhook);
// Notifications
router.get('/notifications', protect, admin.myNotifications);
router.put('/notifications/:id/read', protect, admin.markNotificationRead);
// Delivery partner
router.get('/delivery/assignments', protect, authorize('delivery'), admin.deliveryAssignments);
router.put('/delivery/assignments/:id', protect, authorize('delivery'), admin.deliveryAction);
// Admin
const A = [protect, authorize('admin')];
router.get('/admin/analytics', ...A, admin.analytics);
router.post('/admin/upload', ...A, ...upload.single('image'), admin.uploadAdminImage);
const mountCrud = (path, ctrl, rules = []) => {
  router.route(`/admin/${path}`).get(...A, ctrl.list).post(...A, ...upload.single('image'), ...rules, validate, ctrl.create);
  router.route(`/admin/${path}/:id`).put(...A, ...upload.single('image'), ctrl.update).delete(...A, ctrl.remove);
};
mountCrud('users', admin.adminUsers);
mountCrud('categories', admin.adminCategories);
mountCrud('products', admin.adminProducts, productRules);
mountCrud('variants', admin.adminVariants);
mountCrud('options', admin.adminOptions);
mountCrud('sliders', admin.adminSliders);
mountCrud('coupons', admin.adminCoupons);
mountCrud('reviews', admin.adminReviews);
mountCrud('payments', admin.adminPayments);
router.get('/admin/orders', ...A, admin.adminOrders.list);
router.put('/admin/orders/:id/status', ...A, admin.updateOrderStatus);
router.put('/admin/orders/:id/assign', ...A, admin.assignDelivery);
router.delete('/admin/orders/:id', ...A, admin.adminOrders.remove);
router.post('/admin/payments/:id/refund', ...A, payments.refundPayment);
router.post('/admin/breach-notice', ...A, privacy.sendBreachNotice);
export default router;
