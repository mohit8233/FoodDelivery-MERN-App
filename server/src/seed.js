import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import Category from './models/Category.js';
import Product from './models/Product.js';
import ProductVariant from './models/ProductVariant.js';
import ProductOption from './models/ProductOption.js';
import Slider from './models/Slider.js';
import Coupon from './models/Coupon.js';
import { slugify } from './utils/helpers.js';

const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`;
const categories = [
  ['Pizza', 'photo-1513104890138-7c749659a591'], ['Burger', 'photo-1568901346375-23c9450c58cd'],
  ['North Indian', 'photo-1585937421612-70a008356fbe'], ['Chinese', 'photo-1585032226651-759b368d7246'],
  ['South Indian', 'photo-1630383249896-424e482df921'], ['Desserts', 'photo-1551024506-0bccd828d307']
];
const products = [
  ['Margherita Pizza', 'Pizza', 299, 249, 'Classic tomato, mozzarella and basil on hand-tossed crust.', 'photo-1574071318508-1cdbab80d002', true, true, true],
  ['Paneer Tikka Pizza', 'Pizza', 399, 349, 'Smoky paneer tikka, capsicum, onion and mint drizzle.', 'photo-1565299624946-b28f40a0ae38', true, true, false],
  ['Cheese Burst Burger', 'Burger', 199, 159, 'Molten cheese core, crispy patty and house sauce.', 'photo-1568901346375-23c9450c58cd', false, true, true],
  ['Peri Peri Burger', 'Burger', 179, null, 'Spicy peri peri patty with crunchy slaw.', 'photo-1553979459-d2229ba7433b', true, false, true],
  ['Butter Chicken', 'North Indian', 349, 299, 'Creamy tomato makhani with tandoori chicken pieces.', 'photo-1603894584373-5ac82b2ae398', false, true, true],
  ['Paneer Butter Masala', 'North Indian', 289, null, 'Rich makhani gravy, soft paneer, kasuri methi.', 'photo-1631452180519-c014fe946bc7', true, true, false],
  ['Dal Makhani Combo', 'North Indian', 249, 199, 'Slow-cooked dal with butter naan combo.', 'photo-1546833999-b9f581a1996d', true, false, false],
  ['Hakka Noodles', 'Chinese', 219, 179, 'Wok-tossed noodles, crunchy veggies, schezwan kick.', 'photo-1585032226651-759b368d7246', true, true, true],
  ['Veg Manchurian', 'Chinese', 229, null, 'Crisp veg dumplings in garlic soy sauce.', 'photo-1512058564366-18510be2db19', true, false, false],
  ['Masala Dosa', 'South Indian', 149, 119, 'Golden crisp dosa, spiced potato, sambar and chutney.', 'photo-1630383249896-424e482df921', true, true, true],
  ['Idli Sambar', 'South Indian', 99, null, 'Soft idlis with hot sambar and coconut chutney.', 'photo-1589301760014-d929f3979dbc', true, false, true],
  ['Choco Lava Cake', 'Desserts', 129, 99, 'Warm cake with molten chocolate centre.', 'photo-1606313564200-e75d5e30476c', true, true, false]
];
const run = async () => {
  await connectDB();
  await Promise.all([ProductVariant.deleteMany(), ProductOption.deleteMany(), Product.deleteMany(), Category.deleteMany(), Slider.deleteMany(), Coupon.deleteMany()]);
  const catMap = {};
  for (const [i, [name, photo]] of categories.entries()) {
    catMap[name] = await Category.create({ name, slug: slugify(name), image: img(photo), description: `Fresh ${name} favourites`, order: i });
  }
  for (const [name, cat, price, discount, desc, photo, veg, featured, best] of products) {
    const product = await Product.create({
      name, slug: slugify(name), description: desc, category: catMap[cat]._id,
      images: [img(photo)], basePrice: price, discountPrice: discount || undefined, isVeg: veg,
      isFeatured: featured, isBestSeller: best, isPopular: best || featured,
      ratingAverage: 4.2 + Math.random() * 0.7, ratingCount: 40 + Math.floor(Math.random() * 300),
      soldCount: 100 + Math.floor(Math.random() * 900), stock: 100, tags: [cat.toLowerCase(), 'food']
    });
    await ProductVariant.create([
      { product: product._id, name: 'Regular', size: 'Regular', priceDelta: 0 },
      { product: product._id, name: 'Large', size: 'Large', priceDelta: Math.round(price * 0.4) }
    ]);
    await ProductOption.create([
      { product: product._id, name: 'Extra Cheese', price: 49 },
      { product: product._id, name: 'Extra Sauce', price: 29 },
      { product: product._id, name: 'Coke (250ml)', price: 40 }
    ]);
  }
  await Slider.create([
    { title: '50% OFF on First Order', subtitle: 'Use code FIRST50', image: img('photo-1504674900247-0877df9cc836'), link: '/shop', order: 0 },
    { title: 'Hot & Fresh, 30 Mins', subtitle: 'From our kitchen to your door', image: img('photo-1517248135467-4c7edcad34c4'), link: '/shop', order: 1 },
    { title: 'Weekend Feast Deals', subtitle: 'Family combos from ₹499', image: img('photo-1414235077428-338989a2e8c0'), link: '/shop', order: 2 }
  ]);
  await Coupon.create([
    { code: 'FIRST50', description: '50% off up to ₹150 on first order', discountType: 'percent', discountValue: 50, minOrder: 199, maxDiscount: 150, expiryDate: new Date(Date.now() + 90 * 864e5) },
    { code: 'FREEDEL', description: '₹40 off (delivery covered)', discountType: 'flat', discountValue: 40, minOrder: 299, expiryDate: new Date(Date.now() + 90 * 864e5) },
    { code: 'FEAST20', description: '20% off up to ₹200', discountType: 'percent', discountValue: 20, minOrder: 499, maxDiscount: 200, expiryDate: new Date(Date.now() + 90 * 864e5) }
  ]);
  const usersToSeed = [];
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    usersToSeed.push({ name: process.env.ADMIN_NAME || 'Admin', email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD, role: 'admin' });
  } else {
    console.log('ADMIN_EMAIL/ADMIN_PASSWORD not set: skipping admin creation. Set them in server/.env (or run npm run create-admin).');
  }
  if (process.env.SEED_DEMO === 'true') {
    if (process.env.DEMO_CUSTOMER_EMAIL && process.env.DEMO_CUSTOMER_PASSWORD)
      usersToSeed.push({ name: 'Demo Customer', email: process.env.DEMO_CUSTOMER_EMAIL, password: process.env.DEMO_CUSTOMER_PASSWORD, role: 'customer', phone: '9876543210' });
    if (process.env.DEMO_DELIVERY_EMAIL && process.env.DEMO_DELIVERY_PASSWORD)
      usersToSeed.push({ name: 'Demo Delivery', email: process.env.DEMO_DELIVERY_EMAIL, password: process.env.DEMO_DELIVERY_PASSWORD, role: 'delivery', phone: '9876543211', vehicle: 'Bike' });
  }
  for (const u of usersToSeed) {
    await User.findOneAndUpdate({ email: u.email }, { ...u, isEmailVerified: true, failedLoginAttempts: 0, lockUntil: null, password: await bcrypt.hash(u.password, 12) }, { upsert: true });
  }
  console.log(`Seed complete: categories, products, sliders, coupons and ${usersToSeed.length} user(s) from env.`);
  process.exit(0);
};
run().catch((e) => { console.error(e); process.exit(1); });
