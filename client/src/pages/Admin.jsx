import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutDashboard, Users, FolderTree, UtensilsCrossed, Images, TicketPercent, ShoppingBag, CreditCard, Star, Layers, PlusCircle, Search, Pencil, Trash2, X, IndianRupee, Bike } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar } from 'recharts';
import toast from 'react-hot-toast';
import api, { errMsg } from '../services/api.js';
import { money, statusLabel, statusColor } from '../utils/format.js';

const ENTITIES = {
  categories: { label: 'Categories', icon: FolderTree, fields: [['name', 'Name', 'text', true], ['description', 'Description'], ['image', 'Image URL'], ['order', 'Order', 'number'], ['isActive', 'Active', 'checkbox']], cols: ['name', 'order', 'isActive'] },
  products: { label: 'Products', icon: UtensilsCrossed, fields: [['name', 'Name', 'text', true], ['description', 'Description', 'textarea', true], ['category', 'Category ID', 'text', true], ['images', 'Image URLs (comma separated)'], ['basePrice', 'Base price', 'number', true], ['discountPrice', 'Discount price', 'number'], ['stock', 'Stock', 'number'], ['restaurant', 'Restaurant'], ['tags', 'Tags (comma separated)'], ['isVeg', 'Veg', 'checkbox'], ['isAvailable', 'Available', 'checkbox'], ['isFeatured', 'Featured', 'checkbox'], ['isBestSeller', 'Best seller', 'checkbox'], ['isPopular', 'Popular', 'checkbox']], cols: ['name', 'basePrice', 'stock', 'isAvailable'] },
  variants: { label: 'Variants', icon: Layers, fields: [['product', 'Product ID', 'text', true], ['name', 'Name (Regular/Large)', 'text', true], ['size', 'Size'], ['priceDelta', 'Price delta', 'number'], ['isActive', 'Active', 'checkbox']], cols: ['name', 'size', 'priceDelta', 'isActive'] },
  options: { label: 'Add-ons', icon: PlusCircle, fields: [['product', 'Product ID', 'text', true], ['name', 'Name', 'text', true], ['price', 'Price', 'number', true], ['isActive', 'Active', 'checkbox']], cols: ['name', 'price', 'isActive'] },
  sliders: { label: 'Sliders', icon: Images, fields: [['title', 'Title', 'text', true], ['subtitle', 'Subtitle'], ['image', 'Image URL', 'text', true], ['link', 'Link'], ['order', 'Order', 'number'], ['isActive', 'Active', 'checkbox']], cols: ['title', 'order', 'isActive'] },
  coupons: { label: 'Coupons', icon: TicketPercent, fields: [['code', 'Code', 'text', true], ['description', 'Description'], ['discountType', 'Type (percent/flat)'], ['discountValue', 'Value', 'number', true], ['minOrder', 'Min order', 'number'], ['maxDiscount', 'Max discount', 'number'], ['usageLimit', 'Usage limit', 'number'], ['isActive', 'Active', 'checkbox']], cols: ['code', 'discountType', 'discountValue', 'usedCount', 'isActive'] },
  users: { label: 'Users', icon: Users, fields: [['name', 'Name', 'text', true], ['email', 'Email', 'email', true], ['phone', 'Phone'], ['password', 'Password (blank = unchanged)'], ['role', 'Role (customer/admin/delivery)'], ['isActive', 'Active', 'checkbox']], cols: ['name', 'email', 'role', 'isActive'] },
  reviews: { label: 'Reviews', icon: Star, fields: [['rating', 'Rating', 'number'], ['comment', 'Comment', 'textarea'], ['isApproved', 'Approved', 'checkbox']], cols: ['rating', 'comment', 'isApproved'] },
  payments: { label: 'Payments', icon: CreditCard, fields: [], cols: ['razorpayOrderId', 'method', 'amount', 'status', 'razorpayPaymentId'], readOnly: true }
};
function CrudTable({ entity }) {
  const cfg = ENTITIES[entity];
  const [items, setItems] = useState([]); const [search, setSearch] = useState(''); const [page, setPage] = useState(1); const [pages, setPages] = useState(1);
  const [editing, setEditing] = useState(null); const [form, setForm] = useState({});
  const load = () => api.get(`/admin/${entity}?page=${page}&limit=10&search=${encodeURIComponent(search)}`).then(({ data }) => { setItems(data.items); setPages(data.pagination.pages); }).catch((e) => toast.error(errMsg(e)));
  useEffect(() => { load(); }, [entity, page]);
  const openForm = (item) => {
    setEditing(item || {});
    const initial = {};
    cfg.fields.forEach(([k, , type]) => { initial[k] = type === 'checkbox' ? item?.[k] !== false : (Array.isArray(item?.[k]) ? item[k].join(', ') : item?.[k] ?? ''); });
    if (entity === 'products' && item?.category) initial.category = item.category._id || item.category;
    setForm(initial);
  };
  const submit = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => { if (v !== '' && v !== undefined) fd.append(k, v); });
      const file = e.target.imageFile?.files?.[0];
      if (file) fd.append('image', file);
      if (editing?._id) await api.put(`/admin/${entity}/${editing._id}`, fd);
      else await api.post(`/admin/${entity}`, fd);
      toast.success('Saved'); setEditing(null); load();
    } catch (err) { toast.error(errMsg(err)); }
  };
  const refund = async (p) => {
    const reason = prompt('Refund reason:', 'Customer request');
    if (reason === null) return;
    try { await api.post(`/admin/payments/${p._id}/refund`, { reason }); toast.success('Refund processed'); load(); }
    catch (err) { toast.error(errMsg(err)); }
  };
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-extrabold">{cfg.label}</h2>
        <div className="relative ml-auto"><Search className="absolute left-3 top-2.5 text-gray-400" size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} placeholder="Search + Enter" className="input pl-9" /></div>
        {!cfg.readOnly && <button className="btn" onClick={() => openForm(null)}>+ Add</button>}
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-orange-50"><tr>{cfg.cols.map((c) => <th key={c} className="px-4 py-3 capitalize">{c}</th>)}<th className="px-4 py-3">Actions</th></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item._id} className="border-t">
                {cfg.cols.map((c) => <td key={c} className="max-w-[220px] truncate px-4 py-3">{c === 'status' ? <span className={`badge ${statusColor(item[c])}`}>{statusLabel(item[c])}</span> : c === 'amount' || c === 'basePrice' ? money(item[c]) : String(item[c] ?? '—')}</td>)}
                <td className="px-4 py-3"><div className="flex gap-2">
                  {entity === 'payments' && item.status === 'paid' && <button className="font-semibold text-orange-600" onClick={() => refund(item)}>Refund</button>}
                  {!cfg.readOnly && <button className="text-orange-600" onClick={() => openForm(item)}><Pencil size={17} /></button>}
                  {!cfg.readOnly && <button className="text-red-600" onClick={async () => { if (confirm('Delete this record?')) { await api.delete(`/admin/${entity}/${item._id}`); load(); } }}><Trash2 size={17} /></button>}
                </div></td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={cfg.cols.length + 1} className="px-4 py-10 text-center text-gray-500">No records found</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && <div className="mt-4 flex justify-center gap-2"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn-outline disabled:opacity-40">Prev</button><span className="py-2 font-bold">{page} / {pages}</span><button disabled={page >= pages} onClick={() => setPage(page + 1)} className="btn-outline disabled:opacity-40">Next</button></div>}
      {editing && (
        <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-black/50 p-4">
          <form onSubmit={submit} className="my-8 w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex justify-between"><h3 className="text-xl font-extrabold">{editing._id ? 'Edit' : 'Add'} {cfg.label.slice(0, -1)}</h3><button type="button" onClick={() => setEditing(null)}><X /></button></div>
            <div className="space-y-3">
              {cfg.fields.map(([k, label, type = 'text', req]) => type === 'checkbox'
                ? <label key={k} className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={!!form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.checked })} className="h-5 w-5 accent-orange-500" />{label}</label>
                : type === 'textarea'
                  ? <textarea key={k} required={req} placeholder={label} value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="input" rows={3} />
                  : <input key={k} required={req && !editing._id} type={type} placeholder={label} value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="input" />)}
              {['products', 'categories', 'sliders'].includes(entity) && <label className="block text-sm font-semibold">Or upload image<input name="imageFile" type="file" accept="image/*" className="input mt-1" /></label>}
              {entity === 'products' && <p className="text-xs text-gray-500">Tip: Category ID is visible in Categories list (copy from browser dev tools / API). Seed data already links products.</p>}
            </div>
            <button className="btn mt-5 w-full py-3">Save</button>
          </form>
        </div>
      )}
    </div>
  );
}
function OrdersAdmin() {
  const [orders, setOrders] = useState([]); const [partners, setPartners] = useState([]); const [status, setStatus] = useState('');
  const load = () => api.get(`/admin/orders?limit=50${status ? `&status=${status}` : ''}`).then(({ data }) => setOrders(data.items)).catch((e) => toast.error(errMsg(e)));
  useEffect(() => { load(); api.get('/admin/users?role=delivery&limit=50').then(({ data }) => setPartners(data.items)).catch(() => {}); }, [status]);
  const setOrderStatus = async (o, value) => { try { await api.put(`/admin/orders/${o._id}/status`, { status: value }); toast.success('Status updated'); load(); } catch (e) { toast.error(errMsg(e)); } };
  const assign = async (o, partnerId) => { if (!partnerId) return; try { await api.put(`/admin/orders/${o._id}/assign`, { partnerId }); toast.success('Delivery partner assigned'); load(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3"><h2 className="text-2xl font-extrabold">Orders</h2>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input ml-auto w-52">
          <option value="">All statuses</option>{['pending', 'confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'cancelled'].map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
        </select></div>
      <div className="space-y-3">
        {orders.map((o) => (
          <div key={o._id} className="card p-4">
            <div className="flex flex-wrap items-center gap-3">
              <Link to={`/orders/${o._id}`} className="font-extrabold text-orange-600">{o.orderNumber}</Link>
              <span className={`badge ${statusColor(o.status)}`}>{statusLabel(o.status)}</span>
              <span className="text-sm text-gray-500">{o.customer?.name} • {o.address?.city} • {new Date(o.createdAt).toLocaleString('en-IN')}</span>
              <b className="ml-auto">{money(o.total)} • {o.paymentMethod.toUpperCase()} • {statusLabel(o.paymentStatus)}</b>
            </div>
            <div className="mt-1 text-sm text-gray-500">{o.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')}</div>
            <div className="mt-3 flex flex-wrap gap-2">
              <select value={o.status} onChange={(e) => setOrderStatus(o, e.target.value)} className="input w-52">
                {['pending', 'confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'cancelled'].map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
              </select>
              <select defaultValue={o.deliveryPartner?._id || ''} onChange={(e) => assign(o, e.target.value)} className="input w-60">
                <option value="">Assign delivery partner</option>
                {partners.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.phone || p.email})</option>)}
              </select>
            </div>
          </div>
        ))}
        {orders.length === 0 && <div className="card p-10 text-center text-gray-500">No orders in this status</div>}
      </div>
    </div>
  );
}
function Analytics() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/admin/analytics').then(({ data }) => setData(data)).catch((e) => toast.error(errMsg(e))); }, []);
  if (!data) return <div className="skeleton h-80" />;
  const cards = [[IndianRupee, 'Total Revenue', money(data.stats.revenue)], [ShoppingBag, 'Total Orders', data.stats.orders], [Users, 'Customers', data.stats.customers], [UtensilsCrossed, 'Products', data.stats.products], [FolderTree, 'Categories', data.stats.categories]];
  return (
    <div>
      <h2 className="mb-4 text-2xl font-extrabold">Dashboard</h2>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {cards.map(([Icon, label, value]) => <div key={label} className="card p-5"><Icon className="text-orange-500" /><div className="mt-2 text-2xl font-extrabold">{value}</div><div className="text-sm text-gray-500">{label}</div></div>)}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="card p-5"><h3 className="mb-3 font-extrabold">Revenue (last days)</h3>
          {data.sales.length ? <ResponsiveContainer width="100%" height={260}><AreaChart data={data.sales}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="_id" fontSize={11} /><YAxis fontSize={11} /><Tooltip /><Area type="monotone" dataKey="revenue" stroke="#f97316" fill="#ffedd5" /></AreaChart></ResponsiveContainer> : <p className="py-16 text-center text-gray-400">No sales yet</p>}</div>
        <div className="card p-5"><h3 className="mb-3 font-extrabold">Popular Products (sold)</h3>
          <ResponsiveContainer width="100%" height={260}><BarChart data={data.popularProducts}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={10} interval={0} angle={-18} textAnchor="end" height={60} /><YAxis fontSize={11} /><Tooltip /><Bar dataKey="soldCount" fill="#f97316" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
      </div>
      <div className="card mt-6 p-5"><h3 className="mb-3 font-extrabold">Recent Orders</h3>
        {data.recentOrders.map((o) => <div key={o._id} className="flex flex-wrap justify-between gap-2 border-b py-2 text-sm last:border-0"><Link className="font-bold text-orange-600" to={`/orders/${o._id}`}>{o.orderNumber}</Link><span>{o.customer?.name}</span><span className={`badge ${statusColor(o.status)}`}>{statusLabel(o.status)}</span><b>{money(o.total)}</b></div>)}
        {data.recentOrders.length === 0 && <p className="text-gray-400">No orders yet</p>}</div>
    </div>
  );
}
export default function Admin() {
  const [tab, setTab] = useState('dashboard');
  const tabs = [['dashboard', 'Dashboard', LayoutDashboard], ['orders', 'Orders', ShoppingBag], ...Object.entries(ENTITIES).map(([k, v]) => [k, v.label, v.icon])];
  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="mb-6 flex items-center gap-2 text-3xl font-extrabold"><LayoutDashboard className="text-orange-500" />Admin Dashboard</h1>
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <aside className="card h-fit p-3">
          <div className="flex gap-1 overflow-x-auto lg:flex-col">
            {tabs.map(([key, label, Icon]) => <button key={key} onClick={() => setTab(key)} className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 font-semibold ${tab === key ? 'bg-orange-500 text-white' : 'hover:bg-orange-50'}`}><Icon size={18} />{label}</button>)}
          </div>
        </aside>
        <section className="min-w-0">
          {tab === 'dashboard' ? <Analytics /> : tab === 'orders' ? <OrdersAdmin /> : <CrudTable key={tab} entity={tab} />}
        </section>
      </div>
    </main>
  );
}
