import Product from '../models/Product.js';
import ProductVariant from '../models/ProductVariant.js';
import ProductOption from '../models/ProductOption.js';
import Coupon from '../models/Coupon.js';
import { ApiError } from '../utils/helpers.js';

const round = (n) => Math.round(n * 100) / 100;
// Rebuild every cart/order line from the database. Frontend prices are never trusted.
export const buildPricedItems = async (items = []) => {
  if (!Array.isArray(items) || !items.length) throw new ApiError(400, 'Cart is empty');
  const priced = [];
  for (const item of items) {
    const product = await Product.findById(item.product);
    if (!product || !product.isAvailable) throw new ApiError(400, 'One item is unavailable');
    const qty = Math.max(1, Math.min(20, Number(item.quantity) || 1));
    if (product.stock < qty) throw new ApiError(400, `${product.name} has only ${product.stock} left`);
    let unitPrice = product.discountPrice && product.discountPrice < product.basePrice ? product.discountPrice : product.basePrice;
    let variantName = '';
    if (item.variant) {
      const variant = await ProductVariant.findOne({ _id: item.variant, product: product._id, isActive: true });
      if (!variant) throw new ApiError(400, `Invalid variant for ${product.name}`);
      unitPrice += variant.priceDelta; variantName = variant.name;
    }
    const optionIds = item.options || [];
    const options = optionIds.length ? await ProductOption.find({ _id: { $in: optionIds }, product: product._id, isActive: true }) : [];
    if (options.length !== optionIds.length) throw new ApiError(400, `Invalid add-on for ${product.name}`);
    unitPrice += options.reduce((s, o) => s + o.price, 0);
    priced.push({ product: product._id, variant: item.variant || undefined, options: optionIds, name: product.name, image: product.images?.[0] || '', variantName, optionNames: options.map(o => o.name), unitPrice: round(unitPrice), quantity: qty });
  }
  return priced;
};
export const calculateTotals = async (pricedItems, couponCode) => {
  const subtotal = round(pricedItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0));
  let discount = 0; let coupon = null;
  if (couponCode) {
    coupon = await Coupon.findOne({ code: String(couponCode).toUpperCase(), isActive: true });
    if (!coupon) throw new ApiError(400, 'Invalid coupon code');
    if (coupon.expiryDate && coupon.expiryDate < new Date()) throw new ApiError(400, 'Coupon expired');
    if (subtotal < coupon.minOrder) throw new ApiError(400, `Coupon needs minimum order of ₹${coupon.minOrder}`);
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) throw new ApiError(400, 'Coupon usage limit reached');
    discount = coupon.discountType === 'percent' ? subtotal * coupon.discountValue / 100 : coupon.discountValue;
    if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
    discount = round(Math.min(discount, subtotal));
  }
  const deliveryFee = subtotal - discount >= 499 ? 0 : 40;
  const tax = round((subtotal - discount) * 0.05);
  const total = round(subtotal - discount + deliveryFee + tax);
  return { subtotal, discount, deliveryFee, tax, total, coupon };
};
