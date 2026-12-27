# FoodDelivery — Complete MERN Food Delivery System

Production-ready full-stack food delivery platform: customer website, admin dashboard and
delivery partner dashboard, with Razorpay online payments + Cash on Delivery, real-time
order tracking (Socket.IO), coupons, reviews and notifications.

**Stack:** React + Vite + Tailwind CSS + Redux Toolkit + React Router + Axios + Lucide +
Framer Motion + React Hot Toast · Node.js + Express (ES Modules) + MongoDB/Mongoose ·
JWT access token + httpOnly refresh cookie · bcryptjs · Multer + Cloudinary · Nodemailer ·
Google OAuth · Razorpay (orders, checkout, signature verification, webhooks, refunds).

## Features

- **Auth:** register, login, logout, Google login, forgot/reset password, change password,
  profile + avatar upload, protected routes, roles (customer / admin / delivery partner).
- **Customer:** hero slider, promo banners, categories, popular/featured/best-seller/latest/
  offers sections, search with suggestions, category + price + veg filters, sorting,
  pagination, product details with gallery, variants/sizes, add-ons, related products,
  reviews (add/edit/delete).
- **Cart & checkout:** cart drawer + cart page, Redux persistence, variant/add-on-aware cart
  lines, coupon validation, subtotal/delivery/tax/total, address management (add/edit/delete/
  default), COD + Razorpay checkout. All prices are re-verified on the backend from the
  database — frontend totals are never trusted.
- **Orders:** place, my orders, details, cancel, 7 statuses
  (pending → confirmed → preparing → ready for pickup → out for delivery → delivered /
  cancelled), live Socket.IO status updates, notifications.
- **Admin:** analytics (revenue, orders, customers, products, categories, sales chart,
  popular products, recent orders), full CRUD with search/filter/pagination for users,
  categories, products, variants, add-ons, sliders, coupons, orders (status + assign
  delivery partner), payments (incl. Razorpay refunds), reviews moderation. Every admin
  API is role-protected.
- **Delivery partner:** assigned orders, accept/reject, pickup → out for delivery →
  delivered, customer info + address, history, earnings dashboard.
- **Security:** Helmet, CORS allow-list, strict login/register/OTP rate limiting +
  account lockout, email OTP verification, password policy (8+ chars, 1 uppercase,
  1 number), NoSQL-injection/XSS sanitization, CSRF double-submit on cookie routes,
  access token in browser memory only (refresh token httpOnly cookie), socket
  order-room ownership check, upload magic-bytes check, timing-safe payment
  signature compare, audit logs (400-day retention). No raw card data ever touches
  this server — Razorpay hosts the checkout.
- **DPDP (India) readiness:** consent + 18+ checkbox with consent record, Privacy
  Notice page (`/privacy`), data download / consent withdrawal / account deletion,
  grievance email config, breach-notice admin route, retention cleanup
  (`npm run cleanup`). Full notes + breach process: `DPDP-COMPLIANCE.md`.
  Technical preparation only — get the privacy policy checked by a lawyer before
  running a real business. DPDP penalties apply from 13 May 2027.

## Project structure

```
FoodDeliverySystem/
  client/            React + Vite frontend (src: components, pages, redux, services, utils)
  server/            Express API (src: config, controllers, models, routes, middleware,
                     services, validators, utils) + seed.js + createAdmin.js
  render.yaml        Render deployment blueprint (backend)
  client/vercel.json Vercel SPA rewrite (frontend)
```

## Local setup

Prerequisites: Node.js 18+, a MongoDB database (Atlas free tier or local MongoDB).

```bash
# 1) Backend
cd server
cp .env.example .env        # fill MONGO_URI + JWT secrets (see below)
npm install
npm run seed                # categories, 12 products, variants, add-ons, sliders, coupons (seed users email-verified)
npm run dev                 # http://localhost:5000

# 2) Frontend (new terminal)
cd client
cp .env.example .env
npm install
npm run dev                 # http://localhost:5173
```

### Demo accounts (local only)

No credentials are hardcoded. To create demo users, set these in `server/.env` **before**
running the seed, with passwords of your choice:

```
ADMIN_NAME=Demo Admin
ADMIN_EMAIL=admin@fooddelivery.local
ADMIN_PASSWORD=Admin@123
SEED_DEMO=true
DEMO_CUSTOMER_EMAIL=customer@fooddelivery.local
DEMO_CUSTOMER_PASSWORD=Customer@123
DEMO_DELIVERY_EMAIL=delivery@fooddelivery.local
DEMO_DELIVERY_PASSWORD=Delivery@123
```

Then login with those emails/passwords. Admin lands on `/admin`, delivery on `/delivery`.
For a real deployment keep `SEED_DEMO=false` and use a strong `ADMIN_PASSWORD`
(or run `npm run create-admin` with `ADMIN_EMAIL`/`ADMIN_PASSWORD` set).

### Razorpay test mode (demo payments)

1. Create a free account at https://dashboard.razorpay.com and stay in **Test Mode**
   (toggle at the top of the dashboard).
2. Settings → API Keys → Generate Test Key. Put them in `server/.env`:
   `RAZORPAY_KEY_ID=rzp_test_...` and `RAZORPAY_KEY_SECRET=...`.
3. Restart the server, add items, checkout with **Pay Online (Razorpay)**.
4. Test payment details: card `4111 1111 1111 1111`, any future expiry, any CVV;
   UPI `success@razorpay`. No real money moves in test mode.
5. If keys are missing, checkout shows a clear "online payment is not configured"
   message and COD still works — payment is never faked.

### Optional integrations (all via env, graceful fallback)

- **Cloudinary** (`CLOUDINARY_*`): product/avatar image uploads. Without it, uploads are
  stored as data URIs (fine for local demo, use Cloudinary in production).
- **Google OAuth** (`GOOGLE_CLIENT_ID` on server + `VITE_GOOGLE_CLIENT_ID` on client):
  Google login button appears only when configured.
- **SMTP** (`SMTP_HOST/PORT/USER/PASS`, `MAIL_FROM`): order + password-reset emails.
  Without it, emails are logged/skipped and password reset returns a dev token locally.

## Client ko dene par live kaise kare (production go-live)

Ye project client ko dene ke liye ready hai. Live karne ke liye sirf env values badalni
hain, code change nahi karna padega:

1. **Razorpay live keys (sabse important):**
   - Client ke naam par Razorpay account banao, **KYC complete karo** (PAN, bank account,
     business details). KYC approve hone par hi live mode activate hota hai.
   - Dashboard me **Live Mode** on karke Settings → API Keys → Generate Live Key.
   - Server env me test keys hata kar live keys dalo:
     `RAZORPAY_KEY_ID=rzp_live_...`, `RAZORPAY_KEY_SECRET=...`.
   - **Webhook setup:** Razorpay Dashboard → Settings → Webhooks → Add New Webhook.
     URL: `https://<your-api-domain>/api/payments/razorpay/webhook`,
     events: `payment.captured`, `payment.failed`. Waha jo secret set karo, wahi
     `RAZORPAY_WEBHOOK_SECRET` me dalo. Webhook signature server par verify hota hai,
     isliye payment confirm hona browser band hone par bhi miss nahi hota.
   - Ek chhota real payment (₹1–10) karke test karo, fir admin panel se refund karke
     bhi check kar lo. Refund Razorpay API se hota hai.
2. **MongoDB Atlas:** free/paid cluster banao, database user + password set karo,
   Network Access me server ka IP (Render ke liye `0.0.0.0/0` ya Render ke outbound IPs)
   allow karo, connection string `MONGO_URI` me dalo.
3. **Cloudinary:** account banao, `CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET` dalo taaki
   product images CDN par rahen.
4. **Google OAuth:** Google Cloud Console → Credentials → OAuth Client ID (Web).
   Authorized JavaScript origins me apna domain dalo
   (`https://your-domain.com`, local ke liye `http://localhost:5173`).
   Client ID server (`GOOGLE_CLIENT_ID`) aur client (`VITE_GOOGLE_CLIENT_ID`) dono me dalo.
5. **SMTP:** Gmail app password ya kisi mail service (Brevo/SES) ke credentials
   `SMTP_*` me dalo taaki order/reset emails jayen.
6. **Backend deploy (Render):** repo connect karo, `render.yaml` blueprint use karo ya
   manually Web Service banao (root `server`, build `npm install`, start `npm start`).
   Saare env vars Render dashboard me dalo (`server/.env.production.example` dekho).
   `CLIENT_URL` me apna frontend domain dalo (comma se multiple domains).
   `NODE_ENV=production` rakho — refresh cookie tabhi `Secure` + `SameSite=None` hogi.
7. **Frontend deploy (Vercel):** root directory `client`, build `npm run build`,
   output `dist`. Env: `VITE_API_URL=https://<api-domain>/api`,
   `VITE_SOCKET_URL=https://<api-domain>`, `VITE_GOOGLE_CLIENT_ID=...`.
   `client/vercel.json` SPA routing ke liye already hai.
8. **Admin password:** pehle login ke baad Profile → Change Password se admin password
   badal do. `SEED_DEMO=false` rakho taaki demo users production me na banein.
   Seed sirf ek baar chalao (menu data ke liye), fir admin panel se menu edit karo.
9. **Domain + HTTPS:** Vercel/Render par custom domain jodo; HTTPS auto milta hai.
   Razorpay live checkout ke liye HTTPS zaroori hai.

## API overview

Base: `/api` — `GET /health`, `/home`, `/categories`, `/products` (+`/suggestions`, `/:id`),
`/auth/*`, `/addresses`, `/cart`, `/coupons` (+`/validate`), `/orders` (+`/my`, `/:id`,
`/:id/cancel`), `/payments/razorpay/verify`, `/payments/razorpay/webhook`,
`/notifications`, `/delivery/assignments`, `/admin/*` (analytics + CRUD + order
status/assign + payment refund).

## Notes & honest limitations

- Razorpay/Cloudinary/Google/SMTP need real credentials to work live; without them the
  app still runs (COD, local uploads, email/password login) and shows clear messages.
- Delivery fee rule: free above ₹499 (after discount), else ₹40. Tax: 5%. Change in
  `server/src/services/pricing.js`.
- Seed images are Unsplash URLs; replace with client photos via admin panel/Cloudinary.

## Security + DPDP update notes (chalane me kya badla)

- **Register:** ab consent + 18+ checkbox tick karna padega, fir email par 6-digit
  OTP aayega — OTP verify kiye bina login nahi hoga. SMTP set nahi hai to dev mode
  me OTP screen par hi dikh jayega (production me nahi).
- **Password:** naye password 8+ character, 1 bada letter (A-Z), 1 number hona chahiye.
  Purane/demo seed login waise hi chalenge (seed users verified hain); demo password
  bhi strong rakho, jaise `Demo@1234` type ka.
- **Login:** 5 galat password par account 15 minute lock (`LOGIN_MAX_ATTEMPTS`,
  `LOGIN_LOCK_MINUTES` env se badal sakte ho).
- **Session:** page reload par login refresh cookie se restore hota hai; access
  token localStorage me nahi rehta.
- **Naye env (optional):** `OTP_EXPIRES_MINUTES`, `LOGIN_MAX_ATTEMPTS`,
  `LOGIN_LOCK_MINUTES`, `PRIVACY_POLICY_VERSION`, `GRIEVANCE_EMAIL` (asli email dalo),
  `DATA_FIDUCIARY_NAME` (business ka naam).
- **Cleanup:** server me `npm run cleanup` roz cron se chalao (expired OTP/token/logs).
