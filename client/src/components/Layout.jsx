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
  const doLogout = async () => { try { await api.post('/auth/logout'); } catch {} dispatch(logout()); setOpen(false); navigate('/'); toast.success('Logged out'); };
  const unread = notifications.filter((n) => !n.isRead).length;
  const searchBox = (
    <div className="relative w-full min-w-0">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
      <input value={q} onChange={(e) => search(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { setSuggestions([]); setOpen(false); navigate(`/shop?search=${encodeURIComponent(q)}`); } }} placeholder="Search pizza, burger, dosa..." className="input w-full pl-10!" />
      {suggestions.length > 0 && (
        <div className="absolute inset-x-0 top-full z-50 mt-1 max-h-72 overflow-y-auto overflow-x-hidden rounded-xl bg-white shadow-lg ring-1 ring-orange-100">
          {suggestions.map((s) => <button key={s._id} onClick={() => { setSuggestions([]); setOpen(false); navigate(`/product/${s.slug}`); }} className="block w-full truncate px-4 py-2.5 text-left hover:bg-orange-50">{s.name}</button>)}
        </div>
      )}
    </div>
  );
  const menuLink = 'flex min-h-11 items-center rounded-xl px-3 py-2.5 hover:bg-orange-50';
  return (
    <header className="sticky top-0 z-40 bg-white/95 shadow-sm backdrop-blur">
      <div className="mx-auto max-w-7xl px-3 sm:px-4">
        <div className="flex items-center gap-2 py-2.5 sm:gap-3 sm:py-3">
          <Link to="/" className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-lg font-extrabold text-charcoal sm:gap-2 sm:text-xl"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-orange-500 text-white sm:h-9 sm:w-9"><Flame size={20} /></span>Food<span className="-ml-1.5 text-orange-500 sm:-ml-2">Delivery</span></Link>
          <div className="mx-2 hidden min-w-0 flex-1 md:block">{searchBox}</div>
          <nav className="hidden shrink-0 items-center gap-5 font-medium lg:flex">
            <NavLink to="/" className="hover:text-orange-600">Home</NavLink>
            <NavLink to="/shop" className="hover:text-orange-600">Menu</NavLink>
            {user && <NavLink to="/orders" className="hover:text-orange-600">My Orders</NavLink>}
            {user?.role === 'admin' && <NavLink to="/admin" className="flex items-center gap-1 text-orange-600"><LayoutDashboard size={17} />Admin</NavLink>}
            {user?.role === 'delivery' && <NavLink to="/delivery" className="flex items-center gap-1 text-orange-600"><Bike size={17} />Deliveries</NavLink>}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
            {user && (
              <div className="static sm:relative">
                <button aria-label="Notifications" onClick={() => setShowBell(!showBell)} className="relative grid h-10 w-10 place-items-center rounded-full hover:bg-orange-50"><Bell size={21} />{unread > 0 && <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold leading-none text-white">{unread}</span>}</button>
                {showBell && (
                  <div className="absolute inset-x-3 top-full z-50 mt-1 max-h-[70dvh] overflow-y-auto rounded-2xl bg-white p-3 shadow-xl ring-1 ring-orange-100 sm:inset-x-auto sm:right-0 sm:mt-2 sm:w-80">
                    <div className="mb-2 flex items-center justify-between gap-3 font-bold">Notifications<button className="shrink-0 text-sm text-orange-600" onClick={async () => { await api.put('/notifications/all/read'); setNotifications(notifications.map((n) => ({ ...n, isRead: true }))); }}>Mark all read</button></div>
                    {notifications.length === 0 ? <p className="text-sm text-gray-500">No notifications yet</p> : notifications.slice(0, 8).map((n) => (
                      <button key={n._id} onClick={() => { setShowBell(false); if (n.link) navigate(n.link); }} className={`block w-full break-words rounded-xl p-2.5 text-left text-sm hover:bg-orange-50 ${n.isRead ? 'opacity-60' : 'bg-orange-50'}`}><b>{n.title}</b><br />{n.message}</button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <button aria-label="Cart" onClick={() => dispatch(setDrawer(true))} className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-orange-50"><ShoppingCart size={22} />{count > 0 && <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-orange-500 px-1 text-[11px] font-bold leading-none text-white">{count}</span>}</button>
            {user ? (
              <div className="hidden shrink-0 items-center gap-1 sm:flex">
                <Link to="/profile" className="flex items-center gap-2 font-semibold hover:text-orange-600">{user.avatar ? <img src={user.avatar} className="h-8 w-8 shrink-0 rounded-full object-cover" alt="" /> : <User size={20} />}<span className="max-w-28 truncate">{user.name.split(' ')[0]}</span></Link>
                <button onClick={doLogout} title="Logout" className="grid h-10 w-10 place-items-center rounded-full hover:bg-orange-50"><LogOut size={19} /></button>
              </div>
            ) : <Link to="/login" className="btn hidden shrink-0 sm:inline-flex">Login</Link>}
            <button aria-label="Menu" className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-orange-50 lg:hidden" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
          </div>
        </div>
        <div className="pb-3 md:hidden">{searchBox}</div>
      </div>
      {open && (
        <nav className="border-t px-3 py-2 font-medium lg:hidden">
          <Link className={menuLink} to="/" onClick={() => setOpen(false)}>Home</Link>
          <Link className={menuLink} to="/shop" onClick={() => setOpen(false)}>Menu</Link>
          {user && <Link className={menuLink} to="/orders" onClick={() => setOpen(false)}>My Orders</Link>}
          {user?.role === 'admin' && <Link className={`${menuLink} text-orange-600`} to="/admin" onClick={() => setOpen(false)}>Admin Dashboard</Link>}
          {user?.role === 'delivery' && <Link className={`${menuLink} text-orange-600`} to="/delivery" onClick={() => setOpen(false)}>Delivery Dashboard</Link>}
          {user ? <><Link className={menuLink} to="/profile" onClick={() => setOpen(false)}>Profile</Link><button className={`${menuLink} w-full text-left`} onClick={doLogout}>Logout</button></> : <Link className={`${menuLink} mt-1 justify-center bg-orange-500 font-bold text-white hover:bg-orange-600`} to="/login" onClick={() => setOpen(false)}>Login / Register</Link>}
        </nav>
      )}
    </header>
  );
}
export function Footer() {
  const [email, setEmail] = useState('');
  return (
    <footer className="mt-12 bg-charcoal text-gray-200 sm:mt-16">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-2 sm:py-12 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1"><div className="whitespace-nowrap text-xl font-extrabold text-white">Food<span className="text-orange-400">Delivery</span></div><p className="mt-2 max-w-md text-sm">Hot & fresh food from the best kitchens near you, delivered in minutes with live tracking.</p></div>
        <div><h4 className="mb-3 font-bold text-white">Explore</h4><Link className="block w-fit py-1.5 hover:text-orange-300" to="/shop">Full Menu</Link><Link className="block w-fit py-1.5 hover:text-orange-300" to="/orders">Track Order</Link><Link className="block w-fit py-1.5 hover:text-orange-300" to="/profile">My Profile</Link><Link className="block w-fit py-1.5 hover:text-orange-300" to="/privacy">Privacy Notice</Link></div>
        <div><h4 className="mb-3 font-bold text-white">Restaurant</h4><p className="break-words text-sm leading-6">FoodDelivery Kitchen<br />MG Road, Ahmedabad<br />Open 9 AM – 11 PM, every day<br /><span className="break-all">support@fooddelivery.local</span></p></div>
        <div className="min-w-0"><h4 className="mb-3 font-bold text-white">Newsletter</h4><p className="mb-3 text-sm">Offers and new dishes, weekly. No spam.</p>
          <form onSubmit={(e) => { e.preventDefault(); toast.success('Subscribed! Welcome to the feast.'); setEmail(''); }} className="flex w-full gap-2">
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" className="min-w-0 flex-1 rounded-xl px-3 py-2.5 text-gray-900 outline-none" />
            <button className="btn shrink-0 px-4!">Join</button>
          </form></div>
      </div>
      <div className="border-t border-white/10 px-4 py-4 text-center text-sm">© {new Date().getFullYear()} FoodDelivery. Made with MERN.</div>
    </footer>
  );
}