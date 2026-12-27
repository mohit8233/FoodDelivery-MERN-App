import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Plus, Minus, Trash2, TicketPercent, CreditCard, Banknote, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../services/api.js';
import { removeItem, setQuantity, setCoupon, clearCart, lineKey, cartTotals } from '../redux/store.js';
import { money } from '../utils/format.js';
import { EmptyState } from '../components/Cards.jsx';

export function useCouponTotals() {
  const { items, couponCode } = useSelector((s) => s.cart);
  const user = useSelector((s) => s.auth.user);
  const [discount, setDiscount] = useState(0);
  useEffect(() => {
    if (!couponCode || !items.length || !user) { setDiscount(0); return; }
    api.post('/coupons/validate', { code: couponCode, items }).then(({ data }) => setDiscount(data.totals.discount)).catch(() => setDiscount(0));
  }, [couponCode, JSON.stringify(items), user?.id]);
  return { totals: cartTotals(items, discount), discount };
}
export function CartItems() {
  const items = useSelector((s) => s.cart.items); const dispatch = useDispatch();
  return (
    <div className="space-y-3">
      {items.map((i) => (
        <div key={lineKey(i)} className="card flex gap-4 p-4">
          <img src={i.image} alt="" className="h-20 w-20 rounded-2xl object-cover" />
          <div className="flex-1">
            <div className="flex justify-between gap-2"><b>{i.name}</b><button onClick={() => dispatch(removeItem(lineKey(i)))} className="text-red-500"><Trash2 size={18} /></button></div>
            {(i.variantName || i.optionNames?.length > 0) && <div className="text-sm text-gray-500">{[i.variantName, ...(i.optionNames || [])].filter(Boolean).join(' • ')}</div>}
            <div className="mt-2 flex items-center justify-between">
              <div className="flex items-center gap-3 rounded-full bg-orange-50 px-3 py-1">
                <button onClick={() => i.quantity > 1 ? dispatch(setQuantity({ key: lineKey(i), quantity: i.quantity - 1 })) : dispatch(removeItem(lineKey(i)))}><Minus size={16} /></button>
                <b>{i.quantity}</b>
                <button onClick={() => dispatch(setQuantity({ key: lineKey(i), quantity: i.quantity + 1 }))}><Plus size={16} /></button>
              </div>
              <b className="text-orange-600">{money(i.unitPrice * i.quantity)}</b>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
export function Summary({ totals, couponCode }) {
  const dispatch = useDispatch(); const [code, setCode] = useState(couponCode || ''); const [coupons, setCoupons] = useState([]);
  useEffect(() => { api.get('/coupons').then(({ data }) => setCoupons(data.coupons)).catch(() => {}); }, []);
  return (
    <div className="card h-fit p-6">
      <h3 className="text-xl font-extrabold">Order Summary</h3>
      <div className="mt-4 space-y-2 text-[15px]">
        <div className="flex justify-between"><span>Subtotal</span><b>{money(totals.subtotal)}</b></div>
        {totals.discount > 0 && <div className="flex justify-between text-green-600"><span>Coupon discount</span><b>-{money(totals.discount)}</b></div>}
        <div className="flex justify-between"><span>Delivery fee</span><b>{totals.deliveryFee === 0 ? 'FREE' : money(totals.deliveryFee)}</b></div>
        <div className="flex justify-between"><span>Tax (5%)</span><b>{money(totals.tax)}</b></div>
        <div className="flex justify-between border-t pt-3 text-lg font-extrabold"><span>Total</span><span>{money(totals.total)}</span></div>
      </div>
      <div className="mt-5 flex gap-2">
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Coupon code" className="input" />
        <button className="btn shrink-0" onClick={() => { dispatch(setCoupon(code)); toast.success(code ? 'Coupon applied (if valid)' : 'Coupon removed'); }}><TicketPercent size={17} />Apply</button>
      </div>
      {coupons.length > 0 && <div className="mt-3 space-y-1 text-sm text-gray-500">{coupons.map((c) => <button key={c._id} onClick={() => { setCode(c.code); dispatch(setCoupon(c.code)); }} className="block hover:text-orange-600"><b className="text-orange-600">{c.code}</b> — {c.description}</button>)}</div>}
    </div>
  );
}
export function CartPage() {
  const items = useSelector((s) => s.cart.items); const couponCode = useSelector((s) => s.cart.couponCode);
  const { totals } = useCouponTotals();
  if (!items.length) return <main className="px-4 py-16"><EmptyState title="Your cart is empty" text="Add something delicious from the menu." action={<Link className="btn mt-4" to="/shop">Browse Menu</Link>} /></main>;
  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-extrabold">Your Cart</h1>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]"><CartItems /><div><Summary totals={totals} couponCode={couponCode} /><Link to="/checkout" className="btn mt-4 w-full py-3 text-lg">Proceed to Checkout</Link></div></div>
    </main>
  );
}
export function Checkout() {
  const { items, couponCode } = useSelector((s) => s.cart);
  const user = useSelector((s) => s.auth.user);
  const { totals } = useCouponTotals();
  const dispatch = useDispatch(); const navigate = useNavigate();
  const [addresses, setAddresses] = useState([]); const [addressId, setAddressId] = useState('');
  const [form, setForm] = useState({ label: 'Home', fullName: user?.name || '', phone: user?.phone || '', line1: '', line2: '', city: '', state: '', pincode: '', landmark: '', isDefault: false });
  const [method, setMethod] = useState('cod'); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!user) return;
    api.get('/addresses').then(({ data }) => { setAddresses(data.addresses); const def = data.addresses.find((a) => a.isDefault) || data.addresses[0]; if (def) setAddressId(def._id); }).catch(() => {});
    api.put('/cart', { items, couponCode }).catch(() => {});
  }, []);
  if (!user) return <main className="px-4 py-16"><EmptyState title="Login to checkout" text="Your cart is saved. Login to place the order." action={<Link className="btn mt-4" to="/login">Login</Link>} /></main>;
  if (!items.length) return <main className="px-4 py-16"><EmptyState title="Cart is empty" text="Add dishes before checkout." action={<Link className="btn mt-4" to="/shop">Browse Menu</Link>} /></main>;
  const loadRazorpayScript = () => new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
  const placeOrder = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const payload = { items, couponCode, paymentMethod: method, ...(addressId ? { addressId } : { address: form }) };
      const { data } = await api.post('/orders', payload);
      dispatch(clearCart());
      if (method === 'cod') { toast.success('Order placed! Pay on delivery.'); navigate(`/orders/${data.order._id}`); return; }
      // Razorpay checkout: server created the Razorpay order with the verified amount.
      if (!(await loadRazorpayScript())) { toast.error('Razorpay checkout could not load. Order saved, payment pending.'); navigate(`/orders/${data.order._id}`); return; }
      const rzp = new window.Razorpay({
        key: data.razorpayKeyId,
        amount: data.razorpayOrder.amount,
        currency: data.razorpayOrder.currency,
        name: 'FoodDelivery',
        description: `Order ${data.order.orderNumber}`,
        order_id: data.razorpayOrder.id,
        prefill: { name: user.name, email: user.email, contact: user.phone || '' },
        theme: { color: '#f97316' },
        handler: async (response) => {
          try {
            await api.post('/payments/razorpay/verify', { orderId: data.order._id, ...response });
            toast.success('Payment successful!');
          } catch (err) { toast.error(errMsg(err)); }
          navigate(`/orders/${data.order._id}`);
        },
        modal: { ondismiss: () => { toast('Payment cancelled. Order saved as payment pending.'); navigate(`/orders/${data.order._id}`); } }
      });
      rzp.open();
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  const methods = [
    ['cod', Banknote, 'Cash on Delivery', 'Pay when food arrives'],
    ['razorpay', CreditCard, 'Pay Online (Razorpay)', 'UPI, cards, netbanking, wallets']
  ];
  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-extrabold">Checkout</h1>
      <form onSubmit={placeOrder} className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="flex items-center gap-2 text-xl font-extrabold"><MapPin className="text-orange-500" />Delivery Address</h2>
            {addresses.length > 0 && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {addresses.map((a) => (
                  <label key={a._id} className={`cursor-pointer rounded-2xl border-2 p-4 ${addressId === a._id ? 'border-orange-500 bg-orange-50' : 'border-gray-100'}`}>
                    <input type="radio" className="mr-2 accent-orange-500" checked={addressId === a._id} onChange={() => setAddressId(a._id)} />
                    <b>{a.label}</b>{a.isDefault && <span className="badge ml-2 bg-green-100 text-green-700">Default</span>}
                    <div className="mt-1 text-sm text-gray-600">{a.fullName}, {a.line1}, {a.city} - {a.pincode}<br />{a.phone}</div>
                  </label>
                ))}
                <label className={`cursor-pointer rounded-2xl border-2 border-dashed p-4 font-semibold ${!addressId ? 'border-orange-500 bg-orange-50' : 'border-gray-200'}`}>
                  <input type="radio" className="mr-2 accent-orange-500" checked={!addressId} onChange={() => setAddressId('')} />Use a new address
                </label>
              </div>
            )}
            {!addressId && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {[['fullName', 'Full name', true], ['phone', 'Phone', true], ['line1', 'Address line 1', true], ['line2', 'Address line 2'], ['city', 'City', true], ['state', 'State'], ['pincode', 'Pincode', true], ['landmark', 'Landmark']].map(([k, label, req]) => (
                  <input key={k} required={req} placeholder={label} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="input" />
                ))}
                <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} className="h-5 w-5 accent-orange-500" />Save as default (add in Profile)</label>
              </div>
            )}
          </section>
          <section className="card p-6">
            <h2 className="text-xl font-extrabold">Payment Method</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {methods.map(([value, Icon, label, sub]) => (
                <label key={value} className={`cursor-pointer rounded-2xl border-2 p-4 ${method === value ? 'border-orange-500 bg-orange-50' : 'border-gray-100'}`}>
                  <input type="radio" className="mr-2 accent-orange-500" checked={method === value} onChange={() => setMethod(value)} />
                  <Icon className="mr-1 inline text-orange-500" size={19} /><b>{label}</b>
                  <div className="mt-1 text-sm text-gray-500">{sub}</div>
                </label>
              ))}
            </div>
            <p className="mt-3 text-xs text-gray-400">Online payments are processed securely by Razorpay. The amount is verified on our server and payment is confirmed only after signature verification.</p>
          </section>
          <CartItems />
        </div>
        <div><Summary totals={totals} couponCode={couponCode} />
          <button disabled={busy} className="btn mt-4 w-full py-3 text-lg">{busy ? 'Placing order...' : method === 'cod' ? `Place Order • ${money(totals.total)}` : `Place Order & Pay • ${money(totals.total)}`}</button>
        </div>
      </form>
    </main>
  );
}
