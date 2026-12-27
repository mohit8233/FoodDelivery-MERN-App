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
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <h2 className="text-xl font-extrabold sm:text-2xl">{cfg.label}</h2>
        <div className="relative w-full sm:ml-auto sm:w-64"><Search className="absolute left-3 top-2.5 text-gray-400" size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} placeholder="Search + Enter" className="input w-full pl-9!" /></div>
        {!cfg.readOnly && <button className="btn w-full sm:w-auto" onClick={() => openForm(null)}>+ Add</button>}
      </div>
      <div className="space-y-3 sm:hidden">
        {items.map((item) => (
          <div key={item._id} className="card p-4">
            <div className="space-y-1.5 text-sm">
              {cfg.cols.map((c) => (
                <div key={c} className="flex items-start justify-between gap-3">
                  <span className="shrink-0 font-semibold capitalize text-gray-500">{c}</span>
                  <span className="min-w-0 break-all text-right">{c === 'status' ? <span className={`badge ${statusColor(item[c])}`}>{statusLabel(item[c])}</span> : c === 'amount' || c === 'basePrice' ? money(item[c]) : String(item[c] ?? '—')}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
              {entity === 'payments' && item.status === 'paid' && <button className="btn-outline flex-1 px-3 py-2 text-sm" onClick={() => refund(item)}>Refund</button>}
              {!cfg.readOnly && <button className="btn-outline flex-1 px-3 py-2 text-sm" onClick={() => openForm(item)}><Pencil size={16} /> Edit</button>}
              {!cfg.readOnly && <button className="btn-outline flex-1 px-3 py-2 text-sm !border-red-300 !text-red-600" onClick={async () => { if (confirm('Delete this record?')) { await api.delete(`/admin/${entity}/${item._id}`); load(); } }}><Trash2 size={16} /> Delete</button>}
            </div>
          </div>
        ))}
        {items.length === 0 && <div className="card px-4 py-10 text-center text-gray-500">No records found</div>}
      </div>
      <div className="card hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-orange-50"><tr>{cfg.cols.map((c) => <th key={c} className="px-4 py-3 capitalize">{c}</th>)}<th className="px-4 py-3">Actions</th></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item._id} className="border-t">
                {cfg.cols.map((c) => <td key={c} className="max-w-[220px] truncate px-4 py-3">{c === 'status' ? <span className={`badge ${statusColor(item[c])}`}>{statusLabel(item[c])}</span> : c === 'amount' || c === 'basePrice' ? money(item[c]) : String(item[c] ?? '—')}</td>)}
                <td className="whitespace-nowrap px-4 py-3"><div className="flex gap-1">
                  {entity === 'payments' && item.status === 'paid' && <button className="rounded-lg px-2 py-1.5 font-semibold text-orange-600 hover:bg-orange-50" onClick={() => refund(item)}>Refund</button>}
                  {!cfg.readOnly && <button className="rounded-lg p-2 text-orange-600 hover:bg-orange-50" onClick={() => openForm(item)}><Pencil size={17} /></button>}
                  {!cfg.readOnly && <button className="rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={async () => { if (confirm('Delete this record?')) { await api.delete(`/admin/${entity}/${item._id}`); load(); } }}><Trash2 size={17} /></button>}
                </div></td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={cfg.cols.length + 1} className="px-4 py-10 text-center text-gray-500">No records found</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && <div className="mt-4 flex flex-wrap items-center justify-center gap-2"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn-outline disabled:opacity-40">Prev</button><span className="py-2 font-bold">{page} / {pages}</span><button disabled={page >= pages} onClick={() => setPage(page + 1)} className="btn-outline disabled:opacity-40">Next</button></div>}
      {editing && (
        <div className="fixed inset-0 z-[60] grid items-start overflow-y-auto bg-black/50 p-2 sm:place-items-center sm:p-4">
          <form onSubmit={submit} className="my-2 max-h-[calc(100dvh-1rem)] w-full max-w-full overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:my-8 sm:max-w-lg sm:rounded-3xl sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3"><h3 className="text-lg font-extrabold sm:text-xl">{editing._id ? 'Edit' : 'Add'} {cfg.label.slice(0, -1)}</h3><button type="button" className="shrink-0 rounded-lg p-1.5 hover:bg-gray-100" onClick={() => setEditing(null)}><X /></button></div>
            <div className="space-y-3">
              {cfg.fields.map(([k, label, type = 'text', req]) => type === 'checkbox'
                ? <label key={k} className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={!!form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.checked })} className="h-5 w-5 accent-orange-500" />{label}</label>
                : type === 'textarea'
                  ? <textarea key={k} required={req} placeholder={label} value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="input" rows={3} />
                  : <input key={k} required={req && !editing._id} type={type} placeholder={label} value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="input" />)}
              {['products', 'categories', 'sliders'].includes(entity) && <label className="block text-sm font-semibold">Or upload image<input name="imageFile" type="file" accept="image/*" className="input mt-1 max-w-full text-sm file:mr-2 file:max-w-[55%] file:truncate" /></label>}
              {entity === 'products' && <p className="text-xs text-gray-500">Tip: Category ID is visible in Categories list (copy from browser dev tools / API). Seed data already links products.</p>}
            </div>
            <div className="sticky bottom-0 -mx-4 mt-5 bg-white px-4 pb-1 pt-3 sm:-mx-6 sm:px-6"><button className="btn w-full py-3">Save</button></div>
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
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center"><h2 className="text-xl font-extrabold sm:text-2xl">Orders</h2>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input w-full sm:ml-auto sm:w-52">
          <option value="">All statuses</option>{['pending', 'confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'cancelled'].map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
        </select></div>
      <div className="space-y-3">
        {orders.map((o) => (
          <div key={o._id} className="card p-3 sm:p-4">
            <div className="flex flex-wrap items-center gap-3">
              <Link to={`/orders/${o._id}`} className="font-extrabold text-orange-600">{o.orderNumber}</Link>
              <span className={`badge ${statusColor(o.status)}`}>{statusLabel(o.status)}</span>
              <span className="min-w-0 break-words text-sm text-gray-500">{o.customer?.name} • {o.address?.city} • {new Date(o.createdAt).toLocaleString('en-IN')}</span>
              <b className="w-full break-words sm:ml-auto sm:w-auto sm:text-right">{money(o.total)} • {o.paymentMethod.toUpperCase()} • {statusLabel(o.paymentStatus)}</b>
            </div>
            <div className="mt-1 break-words text-sm text-gray-500">{o.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')}</div>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <select value={o.status} onChange={(e) => setOrderStatus(o, e.target.value)} className="input w-full sm:w-52">
                {['pending', 'confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'cancelled'].map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
              </select>
              <select defaultValue={o.deliveryPartner?._id || ''} onChange={(e) => assign(o, e.target.value)} className="input w-full sm:w-60">
                <option value="">Assign delivery partner</option>
                {partners.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.phone || p.email})</option>)}
              </select>
            </div>
          </div>
        ))}
        {orders.length === 0 && <div className="card p-6 text-center text-gray-500 sm:p-10">No orders in this status</div>}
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
      <h2 className="mb-4 text-xl font-extrabold sm:text-2xl">Dashboard</h2>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {cards.map(([Icon, label, value]) => <div key={label} className="card min-w-0 p-3 sm:p-5"><Icon className="text-orange-500" /><div className="mt-2 break-all text-lg font-extrabold leading-tight sm:text-2xl">{value}</div><div className="text-xs text-gray-500 sm:text-sm">{label}</div></div>)}
      </div>
      <div className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-2">
        <div className="card min-w-0 overflow-hidden p-3 sm:p-5"><h3 className="mb-3 font-extrabold">Revenue (last days)</h3>
          {data.sales.length ? <div className="h-[200px] w-full sm:h-[260px]"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data.sales} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="_id" fontSize={10} interval="preserveStartEnd" minTickGap={24} /><YAxis fontSize={10} width={40} /><Tooltip /><Area type="monotone" dataKey="revenue" stroke="#f97316" fill="#ffedd5" /></AreaChart></ResponsiveContainer></div> : <p className="py-10 text-center text-gray-400 sm:py-16">No sales yet</p>}</div>
        <div className="card min-w-0 overflow-hidden p-3 sm:p-5"><h3 className="mb-3 font-extrabold">Popular Products (sold)</h3>
          <div className="h-[200px] w-full sm:h-[260px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.popularProducts} margin={{ top: 4, right: 4, bottom: 0, left: 24 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={10} interval="preserveStartEnd" minTickGap={16} angle={-25} textAnchor="end" height={52} /><YAxis fontSize={10} width={32} allowDecimals={false} /><Tooltip /><Bar dataKey="soldCount" fill="#f97316" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></div>
      </div>
      <div className="card mt-4 p-3 sm:mt-6 sm:p-5"><h3 className="mb-3 font-extrabold">Recent Orders</h3>
        {data.recentOrders.map((o) => <div key={o._id} className="flex flex-col items-start gap-1 border-b py-2.5 text-sm last:border-0 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2 sm:py-2"><Link className="break-all font-bold text-orange-600" to={`/orders/${o._id}`}>{o.orderNumber}</Link><span className="min-w-0 break-words">{o.customer?.name}</span><span className={`badge ${statusColor(o.status)}`}>{statusLabel(o.status)}</span><b>{money(o.total)}</b></div>)}
        {data.recentOrders.length === 0 && <p className="text-gray-400">No orders yet</p>}</div>
    </div>
  );
}
export default function Admin() {
  const [tab, setTab] = useState('dashboard');
  const tabs = [['dashboard', 'Dashboard', LayoutDashboard], ['orders', 'Orders', ShoppingBag], ...Object.entries(ENTITIES).map(([k, v]) => [k, v.label, v.icon])];
  return (
    <main className="mx-auto w-full max-w-7xl overflow-x-hidden px-3 py-4 sm:px-4 sm:py-8">
      <h1 className="mb-4 flex items-center gap-2 text-2xl font-extrabold sm:mb-6 sm:text-3xl"><LayoutDashboard className="shrink-0 text-orange-500" />Admin Dashboard</h1>
      <div className="grid min-w-0 gap-4 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-6">
        <aside className="card h-fit max-w-full overflow-hidden p-2 sm:p-3">
          <div className="flex gap-1.5 overflow-x-auto pb-1 [-webkit-overflow-scrolling:touch] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:flex-col lg:overflow-visible lg:pb-0">
            {tabs.map(([key, label, Icon]) => <button key={key} onClick={() => setTab(key)} className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-sm font-semibold sm:gap-2 sm:px-3 sm:py-2.5 sm:text-base lg:w-full ${tab === key ? 'bg-orange-500 text-white' : 'hover:bg-orange-50'}`}><Icon size={18} className="shrink-0" />{label}</button>)}
          </div>
        </aside>
        <section className="min-w-0 max-w-full">
          {tab === 'dashboard' ? <Analytics /> : tab === 'orders' ? <OrdersAdmin /> : <CrudTable key={tab} entity={tab} />}
        </section>
      </div>
    </main>
  );
}