import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { Star, Plus, Minus, X, Trash2, ShoppingBag } from 'lucide-react';
import toast from 'react-hot-toast';
import { addItem, removeItem, setQuantity, setDrawer, lineKey, cartTotals } from '../redux/store.js';
import { money, productPrice } from '../utils/format.js';

export function ProductCard({ product }) {
  const dispatch = useDispatch();
  const price = productPrice(product);
  const off = product.discountPrice && product.discountPrice < product.basePrice ? Math.round((1 - product.discountPrice / product.basePrice) * 100) : 0;
  return (
    <motion.div layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card group overflow-hidden">
      <Link to={`/product/${product.slug}`} className="relative block">
        <img src={product.images?.[0]} alt={product.name} className="h-44 w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
        {off > 0 && <span className="badge absolute left-3 top-3 bg-orange-500 text-white">{off}% OFF</span>}
        {!product.isAvailable && <span className="badge absolute right-3 top-3 bg-red-600 text-white">Unavailable</span>}
      </Link>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <Link to={`/product/${product.slug}`} className="font-bold leading-snug hover:text-orange-600">{product.name}</Link>
          <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-sm border-2 ${product.isVeg ? 'border-green-600' : 'border-red-600'}`}><span className={`h-2 w-2 rounded-full ${product.isVeg ? 'bg-green-600' : 'bg-red-600'}`} /></span>
        </div>
        <p className="mt-1 line-clamp-2 text-sm text-gray-500">{product.description}</p>
        <div className="mt-2 flex items-center gap-2 text-sm"><span className="badge bg-green-600 text-white"><Star size={12} className="mr-1 fill-white" />{product.ratingAverage?.toFixed(1) || 'New'}</span><span className="text-gray-400">({product.ratingCount || 0}) • {product.prepTimeMins || 25} min</span></div>
        <div className="mt-3 flex items-center justify-between">
          <div><span className="text-lg font-extrabold">{money(price)}</span>{off > 0 && <span className="ml-2 text-sm text-gray-400 line-through">{money(product.basePrice)}</span>}</div>
          <button disabled={!product.isAvailable} onClick={() => { dispatch(addItem({ product: product._id, name: product.name, image: product.images?.[0], unitPrice: price })); toast.success(`${product.name} added to cart`); }} className="btn px-4 py-2"><Plus size={16} />Add</button>
        </div>
      </div>
    </motion.div>
  );
}
export function CartDrawer() {
  const { items, drawerOpen } = useSelector((s) => s.cart);
  const dispatch = useDispatch(); const navigate = useNavigate();
  const totals = cartTotals(items);
  return (
    <AnimatePresence>
      {drawerOpen && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => dispatch(setDrawer(false))} className="fixed inset-0 z-50 bg-black/40" />
          <motion.aside initial={{ x: 420 }} animate={{ x: 0 }} exit={{ x: 420 }} transition={{ type: 'spring', damping: 28 }} className="fixed right-0 top-0 z-50 flex h-full w-[92vw] max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b p-4"><h3 className="flex items-center gap-2 text-lg font-extrabold"><ShoppingBag className="text-orange-500" />Your Cart</h3><button onClick={() => dispatch(setDrawer(false))}><X /></button></div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {items.length === 0 ? <div className="py-16 text-center text-gray-500"><ShoppingBag className="mx-auto mb-3 text-orange-300" size={48} />Your cart is empty.<br /><button className="btn mt-4" onClick={() => { dispatch(setDrawer(false)); navigate('/shop'); }}>Browse Menu</button></div>
              : items.map((i) => (
                <div key={lineKey(i)} className="flex gap-3 rounded-2xl bg-orange-50 p-3">
                  <img src={i.image} alt="" className="h-16 w-16 rounded-xl object-cover" />
                  <div className="flex-1">
                    <div className="font-bold leading-tight">{i.name}</div>
                    {(i.variantName || i.optionNames?.length > 0) && <div className="text-xs text-gray-500">{[i.variantName, ...(i.optionNames || [])].filter(Boolean).join(' • ')}</div>}
                    <div className="mt-1 font-semibold text-orange-600">{money(i.unitPrice * i.quantity)}</div>
                  </div>
                  <div className="flex flex-col items-end justify-between">
                    <button onClick={() => dispatch(removeItem(lineKey(i)))} className="text-red-500"><Trash2 size={17} /></button>
                    <div className="flex items-center gap-2 rounded-full bg-white px-2 py-1 shadow-sm">
                      <button onClick={() => i.quantity > 1 ? dispatch(setQuantity({ key: lineKey(i), quantity: i.quantity - 1 })) : dispatch(removeItem(lineKey(i)))}><Minus size={15} /></button>
                      <b>{i.quantity}</b>
                      <button onClick={() => dispatch(setQuantity({ key: lineKey(i), quantity: i.quantity + 1 }))}><Plus size={15} /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {items.length > 0 && (
              <div className="border-t p-4">
                <div className="mb-3 flex justify-between font-bold"><span>Subtotal</span><span>{money(totals.subtotal)}</span></div>
                <button className="btn w-full py-3" onClick={() => { dispatch(setDrawer(false)); navigate('/checkout'); }}>Proceed to Checkout</button>
                <button className="btn-outline mt-2 w-full" onClick={() => { dispatch(setDrawer(false)); navigate('/cart'); }}>View Full Cart</button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
export function Skeletons({ count = 8 }) {
  return <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: count }).map((_, i) => <div key={i} className="skeleton h-72" />)}</div>;
}
export function EmptyState({ title, text, action }) {
  return <div className="card mx-auto max-w-md p-10 text-center"><div className="text-5xl">🍽️</div><h3 className="mt-3 text-xl font-extrabold">{title}</h3><p className="mt-1 text-gray-500">{text}</p>{action}</div>;
}
