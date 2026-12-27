import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Check, MapPin, Phone, User as UserIcon, Trash2, Pencil, Star } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg, getSocket } from '../services/api.js';
import { setUser, logout } from '../redux/store.js';
import { money, statusLabel, statusColor } from '../utils/format.js';
import { EmptyState } from '../components/Cards.jsx';

const STEPS = ['pending', 'confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'delivered'];
export function Orders() {
  const [orders, setOrders] = useState(null);
  useEffect(() => { api.get('/orders/my').then(({ data }) => setOrders(data.orders)).catch(() => setOrders([])); }, []);
  if (!orders) return <div className="mx-auto max-w-5xl px-4 py-10"><div className="skeleton h-40" /></div>;
  if (!orders.length) return <main className="px-4 py-16"><EmptyState title="No orders yet" text="Your order history will appear here." action={<Link className="btn mt-4" to="/shop">Order Food</Link>} /></main>;
  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-extrabold">My Orders</h1>
      <div className="space-y-4">
        {orders.map((o) => (
          <Link key={o._id} to={`/orders/${o._id}`} className="card block p-5 transition hover:ring-orange-300">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <b>{o.orderNumber}</b>
              <span className={`badge ${statusColor(o.status)}`}>{statusLabel(o.status)}</span>
            </div>
            <div className="mt-2 text-sm text-gray-500">{o.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')}</div>
            <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm"><span>{new Date(o.createdAt).toLocaleString('en-IN')}</span><b>{money(o.total)} • {o.paymentMethod.toUpperCase()} • {statusLabel(o.paymentStatus)}</b></div>
          </Link>
        ))}
      </div>
    </main>
  );
}
export function OrderDetails() {
  const { id } = useParams(); const [order, setOrder] = useState(null);
  const load = () => api.get(`/orders/${id}`).then(({ data }) => setOrder(data.order)).catch(() => setOrder(false));
  useEffect(() => {
    load();
    const socket = getSocket();
    socket.on('connect', () => socket.emit('joinOrder', id, (res) => { if (res && !res.ok) toast.error(res.message || 'Live updates unavailable'); }));
    socket.on('orderUpdated', (o) => { if (o._id === id) { setOrder((prev) => ({ ...prev, ...o })); toast(`Order status: ${statusLabel(o.status)}`); } });
    return () => socket.disconnect();
  }, [id]);
  if (order === null) return <div className="mx-auto max-w-4xl px-4 py-10"><div className="skeleton h-64" /></div>;
  if (order === false) return <main className="px-4 py-16"><EmptyState title="Order not found" text="This order does not exist or is not yours." action={<Link className="btn mt-4" to="/orders">My Orders</Link>} /></main>;
  const stepIndex = STEPS.indexOf(order.status);
  const cancel = async () => {
    if (!confirm('Cancel this order?')) return;
    try { const { data } = await api.put(`/orders/${id}/cancel`); setOrder(data.order); toast.success('Order cancelled'); }
    catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-extrabold">{order.orderNumber}</h1>
        <span className={`badge px-3 py-1 text-sm ${statusColor(order.status)}`}>{statusLabel(order.status)}</span>
      </div>
      <p className="text-gray-500">{new Date(order.createdAt).toLocaleString('en-IN')} • Live updates on</p>
      {order.status !== 'cancelled' && (
        <div className="card mt-6 p-6">
          <div className="flex items-start">
            {STEPS.map((step, i) => (
              <div key={step} className="relative flex-1 text-center">
                {i > 0 && <div className={`absolute right-1/2 top-4 h-1 w-full ${i <= stepIndex ? 'bg-orange-500' : 'bg-gray-200'}`} />}
                <div className={`relative z-10 mx-auto grid h-8 w-8 place-items-center rounded-full ${i <= stepIndex ? 'bg-orange-500 text-white' : 'bg-gray-200 text-gray-500'}`}>{i < stepIndex ? <Check size={16} /> : i + 1}</div>
                <div className="mt-2 hidden text-xs font-semibold sm:block">{statusLabel(step)}</div>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="mb-4 text-xl font-extrabold">Items</h2>
          {order.items.map((i, idx) => (
            <div key={idx} className="flex items-center gap-3 border-b py-3 last:border-0">
              <img src={i.image} alt="" className="h-14 w-14 rounded-xl object-cover" />
              <div className="flex-1"><b>{i.name}</b><div className="text-sm text-gray-500">{[i.variantName, ...(i.optionNames || [])].filter(Boolean).join(' • ')} ×{i.quantity}</div></div>
              <b>{money(i.unitPrice * i.quantity)}</b>
            </div>
          ))}
          <div className="mt-4 space-y-1 text-[15px]">
            <div className="flex justify-between"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
            {order.discount > 0 && <div className="flex justify-between text-green-600"><span>Discount</span><span>-{money(order.discount)}</span></div>}
            <div className="flex justify-between"><span>Delivery</span><span>{order.deliveryFee === 0 ? 'FREE' : money(order.deliveryFee)}</span></div>
            <div className="flex justify-between"><span>Tax</span><span>{money(order.tax)}</span></div>
            <div className="flex justify-between border-t pt-2 text-lg font-extrabold"><span>Total</span><span>{money(order.total)}</span></div>
            <div className="flex justify-between"><span>Payment</span><span className={`badge ${statusColor(order.paymentStatus)}`}>{order.paymentMethod.toUpperCase()} • {statusLabel(order.paymentStatus)}</span></div>
          </div>
          {['pending', 'confirmed'].includes(order.status) && <button onClick={cancel} className="btn-outline mt-5 w-full !border-red-300 !text-red-600">Cancel Order</button>}
        </section>
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="mb-3 flex items-center gap-2 text-xl font-extrabold"><MapPin className="text-orange-500" />Delivery Address</h2>
            <p className="text-gray-600">{order.address.fullName}<br />{order.address.line1}{order.address.line2 ? `, ${order.address.line2}` : ''}<br />{order.address.city} - {order.address.pincode}<br />{order.address.phone}</p>
            {order.deliveryPartner && <p className="mt-3 flex items-center gap-2 font-semibold"><Phone size={16} className="text-orange-500" />Rider: {order.deliveryPartner.name} • {order.deliveryPartner.phone}</p>}
          </section>
          <section className="card p-6">
            <h2 className="mb-3 text-xl font-extrabold">Status History</h2>
            {order.statusHistory?.map((h, i) => <div key={i} className="flex justify-between border-b py-2 text-sm last:border-0"><b>{statusLabel(h.status)}</b><span className="text-gray-500">{new Date(h.at).toLocaleString('en-IN')}</span></div>)}
          </section>
        </div>
      </div>
    </main>
  );
}
export function Profile() {
  const user = useSelector((s) => s.auth.user); const dispatch = useDispatch();
  const [form, setForm] = useState({ name: user?.name || '', phone: user?.phone || '' });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [addresses, setAddresses] = useState([]);
  const [addr, setAddr] = useState({ label: 'Home', fullName: '', phone: '', line1: '', city: '', state: '', pincode: '', isDefault: false });
  const [editingId, setEditingId] = useState(null);
  const loadAddresses = () => api.get('/addresses').then(({ data }) => setAddresses(data.addresses)).catch(() => {});
  useEffect(() => { loadAddresses(); }, []);
  const saveProfile = async (e) => {
    e.preventDefault();
    const fd = new FormData(); fd.append('name', form.name); fd.append('phone', form.phone);
    const file = e.target.avatar.files[0]; if (file) fd.append('avatar', file);
    try { const { data } = await api.put('/auth/profile', fd); dispatch(setUser(data.user)); toast.success('Profile updated'); }
    catch (err) { toast.error(errMsg(err)); }
  };
  const [deletePassword, setDeletePassword] = useState('');
  const downloadData = async () => {
    try {
      const { data } = await api.get('/auth/export-data');
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = 'my-fooddelivery-data.json'; a.click();
      URL.revokeObjectURL(url); toast.success('Your data downloaded');
    } catch (err) { toast.error(errMsg(err)); }
  };
  const withdrawConsent = async () => {
    if (!confirm('Withdraw consent? Your account will be deactivated and you will be logged out.')) return;
    try { const { data } = await api.post('/auth/consent/withdraw'); toast.success(data.message); dispatch(logout()); }
    catch (err) { toast.error(errMsg(err)); }
  };
  const deleteAccount = async () => {
    if (!confirm('Delete your account and personal data permanently? This cannot be undone.')) return;
    try {
      const { data } = await api.delete('/auth/account', { data: { password: deletePassword, confirm: 'DELETE' } });
      toast.success(data.message); dispatch(logout());
    } catch (err) { toast.error(errMsg(err)); }
  };
  const changePassword = async (e) => {
    e.preventDefault();
    try { await api.put('/auth/change-password', passwords); toast.success('Password changed'); setPasswords({ currentPassword: '', newPassword: '' }); }
    catch (err) { toast.error(errMsg(err)); }
  };
  const saveAddress = async (e) => {
    e.preventDefault();
    try {
      if (editingId) await api.put(`/addresses/${editingId}`, addr);
      else await api.post('/addresses', addr);
      toast.success('Address saved'); setAddr({ label: 'Home', fullName: '', phone: '', line1: '', city: '', state: '', pincode: '', isDefault: false }); setEditingId(null); loadAddresses();
    } catch (err) { toast.error(errMsg(err)); }
  };
  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 flex items-center gap-2 text-3xl font-extrabold"><UserIcon className="text-orange-500" />My Profile</h1>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <form onSubmit={saveProfile} className="card p-6">
            <div className="flex items-center gap-4">
              {user.avatar ? <img src={user.avatar} alt="" className="h-20 w-20 rounded-full object-cover" /> : <span className="grid h-20 w-20 place-items-center rounded-full bg-orange-100 text-3xl font-extrabold text-orange-600">{user.name[0]}</span>}
              <div><b className="text-xl">{user.name}</b><div className="text-gray-500">{user.email}</div><span className="badge mt-1 bg-orange-100 text-orange-700">{user.role}</span></div>
            </div>
            <div className="mt-5 space-y-3">
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Name" className="input" />
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone" className="input" />
              <label className="block text-sm font-semibold">Profile photo<input name="avatar" type="file" accept="image/*" className="input mt-1" /></label>
              <button className="btn w-full">Save Profile</button>
            </div>
          </form>
          <div className="card p-6">
            <h2 className="mb-2 text-xl font-extrabold">Your Data & Privacy</h2>
            <p className="mb-4 text-sm text-gray-500">Download your data, withdraw consent, or delete your account. See the <Link to="/privacy" className="font-bold text-orange-600">Privacy Notice</Link> for details and the grievance contact.</p>
            <div className="space-y-3">
              <button type="button" onClick={downloadData} className="btn-outline w-full">Download My Data (JSON)</button>
              <button type="button" onClick={withdrawConsent} className="btn-outline w-full">Withdraw Consent</button>
              <input type="password" placeholder="Password (to delete account)" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} className="input" />
              <button type="button" onClick={deleteAccount} className="w-full rounded-xl bg-red-600 px-4 py-2.5 font-bold text-white hover:bg-red-700">Delete My Account & Data</button>
            </div>
          </div>
          <form onSubmit={changePassword} className="card p-6">
            <h2 className="mb-4 text-xl font-extrabold">Change Password</h2>
            <div className="space-y-3">
              <input required type="password" placeholder="Current password" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} className="input" />
              <input required type="password" minLength={8} pattern="(?=.*[A-Z])(?=.*\d).{8,}" title="At least 8 characters, 1 uppercase letter and 1 number" placeholder="New password (8+ chars, 1 uppercase, 1 number)" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} className="input" />
              <button className="btn w-full">Change Password</button>
            </div>
          </form>
        </div>
        <div className="space-y-6">
          <form onSubmit={saveAddress} className="card p-6">
            <h2 className="mb-4 text-xl font-extrabold">{editingId ? 'Edit Address' : 'Add Address'}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {[['label', 'Label (Home/Office)'], ['fullName', 'Full name'], ['phone', 'Phone'], ['line1', 'Address line'], ['city', 'City'], ['state', 'State'], ['pincode', 'Pincode']].map(([k, label]) => (
                <input key={k} required={k !== 'state'} placeholder={label} value={addr[k]} onChange={(e) => setAddr({ ...addr, [k]: e.target.value })} className="input" />
              ))}
              <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={addr.isDefault} onChange={(e) => setAddr({ ...addr, isDefault: e.target.checked })} className="h-5 w-5 accent-orange-500" />Default address</label>
            </div>
            <button className="btn mt-4 w-full">{editingId ? 'Update Address' : 'Add Address'}</button>
            {editingId && <button type="button" className="btn-outline mt-2 w-full" onClick={() => setEditingId(null)}>Cancel edit</button>}
          </form>
          <div className="space-y-3">
            {addresses.map((a) => (
              <div key={a._id} className="card flex items-start justify-between p-4">
                <div><b>{a.label}</b>{a.isDefault && <span className="badge ml-2 bg-green-100 text-green-700"><Star size={11} className="mr-1" />Default</span>}
                  <div className="text-sm text-gray-600">{a.fullName}, {a.line1}, {a.city} - {a.pincode}<br />{a.phone}</div></div>
                <div className="flex gap-2">
                  <button className="text-orange-600" onClick={() => { setEditingId(a._id); setAddr(a); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Pencil size={18} /></button>
                  <button className="text-red-600" onClick={async () => { if (confirm('Delete address?')) { await api.delete(`/addresses/${a._id}`); loadAddresses(); } }}><Trash2 size={18} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
