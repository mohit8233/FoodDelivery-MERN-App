import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Truck, ShieldCheck, Clock, BadgePercent } from 'lucide-react';
import api from '../services/api.js';
import { ProductCard, Skeletons } from '../components/Cards.jsx';

function Section({ title, subtitle, products }) {
  if (!products?.length) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-5 flex items-end justify-between"><div><h2 className="text-2xl font-extrabold md:text-3xl">{title}</h2><p className="text-gray-500">{subtitle}</p></div><Link to="/shop" className="font-semibold text-orange-600">View all →</Link></div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">{products.slice(0, 4).map((p) => <ProductCard key={p._id} product={p} />)}</div>
    </section>
  );
}
export default function Home() {
  const [data, setData] = useState(null); const [slide, setSlide] = useState(0); const [error, setError] = useState('');
  useEffect(() => { api.get('/home').then(({ data }) => setData(data)).catch(() => setError('Could not load menu. Is the server running and seeded?')); }, []);
  useEffect(() => {
    if (!data?.sliders?.length) return;
    const t = setInterval(() => setSlide((s) => (s + 1) % data.sliders.length), 4500);
    return () => clearInterval(t);
  }, [data]);
  if (error) return <div className="mx-auto max-w-2xl px-4 py-20 text-center"><h2 className="text-2xl font-extrabold">Oops!</h2><p className="mt-2 text-gray-500">{error}</p></div>;
  if (!data) return <div className="mx-auto max-w-7xl px-4 py-10"><div className="skeleton mb-8 h-80" /><Skeletons /></div>;
  const current = data.sliders[slide];
  return (
    <main>
      <section className="relative overflow-hidden">
        <AnimatePresence mode="wait">
          {current && (
            <motion.div key={current._id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative">
              <img src={current.image} alt={current.title} className="h-[340px] w-full object-cover md:h-[460px]" />
              <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent" />
              <div className="absolute inset-0 mx-auto flex max-w-7xl flex-col justify-center px-4 text-white">
                <motion.h1 initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="max-w-xl text-4xl font-extrabold md:text-6xl">{current.title}</motion.h1>
                <p className="mt-3 text-lg text-orange-100">{current.subtitle}</p>
                <Link to={current.link || '/shop'} className="btn mt-6 w-fit px-7 py-3 text-lg">Order Now</Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {data.sliders.length > 1 && <>
          <button aria-label="Previous" onClick={() => setSlide((slide - 1 + data.sliders.length) % data.sliders.length)} className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow"><ChevronLeft /></button>
          <button aria-label="Next" onClick={() => setSlide((slide + 1) % data.sliders.length)} className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow"><ChevronRight /></button>
          <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2">{data.sliders.map((s, i) => <button key={s._id} aria-label={`Slide ${i + 1}`} onClick={() => setSlide(i)} className={`h-2.5 rounded-full transition-all ${i === slide ? 'w-8 bg-orange-500' : 'w-2.5 bg-white/70'}`} />)}</div>
        </>}
      </section>
      <section className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 py-8 lg:grid-cols-4">
        {[[Truck, '30-min Delivery', 'Hot at your door'], [BadgePercent, 'Daily Offers', 'Coupons up to 50% off'], [ShieldCheck, 'Secure Payments', 'UPI, Cards, COD via Razorpay'], [Clock, 'Live Tracking', 'Real-time order status']].map(([Icon, t, s]) => (
          <div key={t} className="card flex items-center gap-3 p-4"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-orange-100 text-orange-600"><Icon /></span><div><b>{t}</b><div className="text-sm text-gray-500">{s}</div></div></div>
        ))}
      </section>
      <section className="mx-auto max-w-7xl px-4 py-4">
        <h2 className="mb-5 text-2xl font-extrabold md:text-3xl">What are you craving?</h2>
        <div className="grid grid-cols-3 gap-4 md:grid-cols-6">
          {data.categories.map((c) => (
            <Link key={c._id} to={`/shop?category=${c.slug}`} className="group text-center">
              <img src={c.image} alt={c.name} className="mx-auto h-24 w-24 rounded-full object-cover ring-4 ring-orange-100 transition group-hover:ring-orange-400 md:h-28 md:w-28" loading="lazy" />
              <div className="mt-2 font-bold group-hover:text-orange-600">{c.name}</div>
            </Link>
          ))}
        </div>
      </section>
      <Section title="Popular Right Now" subtitle="Most loved by our customers" products={data.popular} />
      <Section title="Special Offers" subtitle="Discounted favourites, limited time" products={data.offers} />
      <Section title="Featured Dishes" subtitle="Chef's handpicked specials" products={data.featured} />
      <Section title="Best Sellers" subtitle="Ordered again and again" products={data.bestSellers} />
      <Section title="Latest Additions" subtitle="Fresh on the menu" products={data.latest} />
      <section className="mx-auto max-w-7xl px-4 py-8">
        <div className="overflow-hidden rounded-3xl bg-charcoal text-white md:grid md:grid-cols-2">
          <img src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=80" alt="Restaurant" className="h-64 w-full object-cover md:h-full" />
          <div className="p-8 md:p-12">
            <h2 className="text-3xl font-extrabold">FoodDelivery Kitchen</h2>
            <p className="mt-3 text-gray-300">Our chefs prepare every order fresh — hand-tossed pizzas, wok-fired noodles, slow-cooked curries and crisp dosas. Hygienic kitchen, sealed packaging, and a rider at your door in about 30 minutes.</p>
            <div className="mt-5 grid grid-cols-3 gap-4 text-center">
              <div><div className="text-2xl font-extrabold text-orange-400">4.6★</div><div className="text-xs text-gray-400">Avg rating</div></div>
              <div><div className="text-2xl font-extrabold text-orange-400">30 min</div><div className="text-xs text-gray-400">Avg delivery</div></div>
              <div><div className="text-2xl font-extrabold text-orange-400">50k+</div><div className="text-xs text-gray-400">Orders served</div></div>
            </div>
            <Link to="/shop" className="btn mt-6">Explore Full Menu</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
