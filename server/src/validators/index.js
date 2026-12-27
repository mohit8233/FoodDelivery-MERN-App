import { body, validationResult } from 'express-validator';
import { ApiError } from '../utils/helpers.js';
import { PASSWORD_REGEX, PASSWORD_MESSAGE } from '../middleware/security.js';

export const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return next(new ApiError(400, errors.array().map(e => e.msg).join(', ')));
  next();
};
export const registerRules = [body('consent').custom((v) => v === true || v === 'true').withMessage('Please accept the Privacy Notice to register'), body('adultConfirmed').custom((v) => v === true || v === 'true').withMessage('You must confirm you are 18 or above'), body('name').trim().notEmpty().withMessage('Name is required'), body('email').isEmail().withMessage('Valid email is required'), body('password').matches(PASSWORD_REGEX).withMessage(PASSWORD_MESSAGE)];
export const loginRules = [body('email').isEmail().withMessage('Valid email is required'), body('password').notEmpty().withMessage('Password is required')];
export const productRules = [body('name').trim().notEmpty().withMessage('Product name is required'), body('basePrice').isFloat({ min: 0 }).withMessage('Valid price is required'), body('category').notEmpty().withMessage('Category is required')];
export const orderRules = [body('items').isArray({ min: 1 }).withMessage('Cart is empty'), body('paymentMethod').optional().isIn(['cod', 'razorpay']).withMessage('Invalid payment method')];

export const otpRules = [body('email').isEmail().withMessage('Valid email is required'), body('otp').isLength({ min: 6, max: 6 }).isNumeric().withMessage('Enter the 6-digit OTP')];
