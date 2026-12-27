import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ShoppingCart, Search, Menu, X, Bell, User, LogOut, LayoutDashboard, Bike, Flame } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg, getSocket } from '../services/api.js';
import { logout, setDrawer } from '../redux/store.js';

export function Navbar() {
  const { user } = useSelector((s) => s.auth);
  const items = useSelector((s) => s.cart.items);
  const dispatch = useDispatch(); const navigate = useNavigate();
  const [open, setOpen] = useState(false); const [q, setQ] = useState(''); const [suggestions, setSuggestions] = useState([]);
  const [notifications, setNotifications] = useState([]); const [showBell, setShowBell] = useState(false);
  const count = items.reduce((s, i) => s + i.quantity, 0);
  useEffect(() => {
    if (!user) return;
    api.get('/notifications').then(({ data }) => setNotifications(data.notifications)).catch(() => {});
    const socket = getSocket();
    socket.on('notification', (n) => { setNotifications((prev) => [n, ...prev]); toast(n.title); });
    return () => socket.disconnect();
  }, [user?.id]);
  const search = async (value) => {
    setQ(value);
    if (value.length < 2) return setSuggestions([]);
    try { const { data } = await api.get(`/products/suggestions?q=${encodeURIComponent(value)}`); setSuggestions(data.suggestions); } catch { setSuggestions([]); }
  };
  const doLogout = async () => { try { await api.post('/auth/logout'); } catch {} dispatch(logout()); navigate('/'); toast.success('Logged out'); };
  const unread = notifications.filter((n) => !n.isRead).length;
  return (
    <header className="sticky top-0 z-40 bg-white/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-xl font-extrabold text-charcoal"><span className="grid h-9 w-9 place-items-center rounded-xl bg-orange-500 text-white"><Flame size={20} /></span>Food<span className="text-orange-500">Delivery</span></Link>
        <div className="relative mx-2 hidden flex-1 md:block">
          <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
          <input value={q} onChange={(e) => search(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && navigate(`/shop?search=${encodeURIComponent(q)}`)} placeholder="Search pizza, burger, dosa..." className="input pl-10" />
          {suggestions.length > 0 && (
            <div className="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-orange-100">
              {suggestions.map((s) => <button key={s._id} onClick={() => { setSuggestions([]); navigate(`/product/${s.slug}`); }} className="block w-full px-4 py-2 text-left hover:bg-orange-50">{s.name}</button>)}
            </div>
          )}
        </div>
        <nav className="ml-auto hidden items-center gap-5 font-medium lg:flex">
          <NavLink to="/" className="hover:text-orange-600">Home</NavLink>
          <NavLink to="/shop" className="hover:text-orange-600">Menu</NavLink>
          {user && <NavLink to="/orders" className="hover:text-orange-600">My Orders</NavLink>}
          {user?.role === 'admin' && <NavLink to="/admin" className="flex items-center gap-1 text-orange-600"><LayoutDashboard size={17} />Admin</NavLink>}
          {user?.role === 'delivery' && <NavLink to="/delivery" className="flex items-center gap-1 text-orange-600"><Bike size={17} />Deliveries</NavLink>}
        </nav>
        {user && (
          <div className="relative">
            <button onClick={() => setShowBell(!showBell)} className="relative rounded-full p-2 hover:bg-orange-50"><Bell size={21} />{unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 w-5 place-items-center rounded-full bg-red-500 text-[11px] font-bold text-white">{unread}</span>}</button>
            {showBell && (
              <div className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[90vw] rounded-2xl bg-white p-3 shadow-xl ring-1 ring-orange-100">
                <div className="mb-2 flex justify-between font-bold">Notifications<button className="text-sm text-orange-600" onClick={async () => { await api.put('/notifications/all/read'); setNotifications(notifications.map((n) => ({ ...n, isRead: true }))); }}>Mark all read</button></div>
                {notifications.length === 0 ? <p className="text-sm text-gray-500">No notifications yet</p> : notifications.slice(0, 8).map((n) => (
                  <button key={n._id} onClick={() => { setShowBell(false); if (n.link) navigate(n.link); }} className={`block w-full rounded-xl p-2 text-left text-sm hover:bg-orange-50 ${n.isRead ? 'opacity-60' : 'bg-orange-50'}`}><b>{n.title}</b><br />{n.message}</button>
                ))}
              </div>
            )}
          </div>
        )}
        <button onClick={() => dispatch(setDrawer(true))} className="relative rounded-full p-2 hover:bg-orange-50"><ShoppingCart size={22} />{count > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 w-5 place-items-center rounded-full bg-orange-500 text-[11px] font-bold text-white">{count}</span>}</button>
        {user ? (
          <div className="hidden items-center gap-2 sm:flex">
            <Link to="/profile" className="flex items-center gap-2 font-semibold hover:text-orange-600">{user.avatar ? <img src={user.avatar} className="h-8 w-8 rounded-full object-cover" alt="" /> : <User size={20} />}{user.name.split(' ')[0]}</Link>
            <button onClick={doLogout} title="Logout" className="rounded-full p-2 hover:bg-orange-50"><LogOut size={19} /></button>
          </div>
        ) : <Link to="/login" className="btn hidden sm:inline-flex">Login</Link>}
        <button className="rounded-full p-2 lg:hidden" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      </div>
      {open && (
        <nav className="space-y-1 border-t px-4 py-3 font-medium lg:hidden">
          <Link className="block py-1" to="/" onClick={() => setOpen(false)}>Home</Link>
          <Link className="block py-1" to="/shop" onClick={() => setOpen(false)}>Menu</Link>
          {user && <Link className="block py-1" to="/orders" onClick={() => setOpen(false)}>My Orders</Link>}
          {user?.role === 'admin' && <Link className="block py-1 text-orange-600" to="/admin" onClick={() => setOpen(false)}>Admin Dashboard</Link>}
          {user?.role === 'delivery' && <Link className="block py-1 text-orange-600" to="/delivery" onClick={() => setOpen(false)}>Delivery Dashboard</Link>}
          {user ? <><Link className="block py-1" to="/profile" onClick={() => setOpen(false)}>Profile</Link><button className="block py-1" onClick={doLogout}>Logout</button></> : <Link className="block py-1 text-orange-600" to="/login" onClick={() => setOpen(false)}>Login / Register</Link>}
        </nav>
      )}
    </header>
  );
}
export function Footer() {
  const [email, setEmail] = useState('');
  return (
    <footer className="mt-16 bg-charcoal text-gray-200">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 md:grid-cols-4">
        <div><div className="text-xl font-extrabold text-white">Food<span className="text-orange-400">Delivery</span></div><p className="mt-2 text-sm">Hot & fresh food from the best kitchens near you, delivered in minutes with live tracking.</p></div>
        <div><h4 className="mb-3 font-bold text-white">Explore</h4><Link className="block py-1 hover:text-orange-300" to="/shop">Full Menu</Link><Link className="block py-1 hover:text-orange-300" to="/orders">Track Order</Link><Link className="block py-1 hover:text-orange-300" to="/profile">My Profile</Link><Link className="block py-1 hover:text-orange-300" to="/privacy">Privacy Notice</Link></div>
        <div><h4 className="mb-3 font-bold text-white">Restaurant</h4><p className="text-sm">FoodDelivery Kitchen<br />MG Road, Ahmedabad<br />Open 9 AM – 11 PM, every day<br />support@fooddelivery.local</p></div>
        <div><h4 className="mb-3 font-bold text-white">Newsletter</h4><p className="mb-3 text-sm">Offers and new dishes, weekly. No spam.</p>
          <form onSubmit={(e) => { e.preventDefault(); toast.success('Subscribed! Welcome to the feast.'); setEmail(''); }} className="flex gap-2">
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" className="w-full rounded-xl px-3 py-2 text-gray-900 outline-none" />
            <button className="btn">Join</button>
          </form></div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-sm">© {new Date().getFullYear()} FoodDelivery. Made with MERN.</div>
    </footer>
  );
}
