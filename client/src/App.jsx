import { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { Toaster } from 'react-hot-toast';
import { Navbar, Footer } from './components/Layout.jsx';
import { CartDrawer } from './components/Cards.jsx';
import Home from './pages/Home.jsx';
import Shop from './pages/Shop.jsx';
import ProductDetails from './pages/ProductDetails.jsx';
import { Login, Register, ForgotPassword, ResetPassword } from './pages/Auth.jsx';
import { CartPage, Checkout } from './pages/CartCheckout.jsx';
import { Orders, OrderDetails, Profile } from './pages/OrdersProfile.jsx';
import Admin from './pages/Admin.jsx';
import Delivery from './pages/Delivery.jsx';
import Privacy from './pages/Privacy.jsx';
import api, { refreshSession } from './services/api.js';
import { setAuth, setUser, logout } from './redux/store.js';

function Protected({ children, roles }) {
  const user = useSelector((s) => s.auth.user);
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}
export default function App() {
  const user = useSelector((s) => s.auth.user);
  const items = useSelector((s) => s.cart.items);
  const couponCode = useSelector((s) => s.cart.couponCode);
  const dispatch = useDispatch();
  useEffect(() => {
    // Page reload par access token memory me nahi hota: httpOnly refresh
    // cookie se session restore karo, fir profile fresh karo.
    if (user) {
      refreshSession()
        .then((data) => { dispatch(setAuth(data)); return api.get('/auth/me'); })
        .then(({ data }) => dispatch(setUser(data.user)))
        .catch(() => dispatch(logout()));
    }
  }, []);
  // Keep the logged-in user's cart synced with MongoDB.
  useEffect(() => {
    if (!user) return;
    const t = setTimeout(() => api.put('/cart', { items, couponCode }).catch(() => {}), 800);
    return () => clearTimeout(t);
  }, [JSON.stringify(items), couponCode, user?.id]);
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/product/:id" element={<ProductDetails />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/orders" element={<Protected><Orders /></Protected>} />
          <Route path="/orders/:id" element={<Protected><OrderDetails /></Protected>} />
          <Route path="/profile" element={<Protected><Profile /></Protected>} />
          <Route path="/admin" element={<Protected roles={['admin']}><Admin /></Protected>} />
          <Route path="/delivery" element={<Protected roles={['delivery']}><Delivery /></Protected>} />
          <Route path="*" element={<div className="py-24 text-center"><h1 className="text-5xl font-extrabold">404</h1><p className="mt-2 text-gray-500">Page not found</p></div>} />
        </Routes>
      </div>
      <Footer />
      <CartDrawer />
      <Toaster position="top-center" toastOptions={{ style: { borderRadius: '14px', fontWeight: 600 } }} />
    </div>
  );
}
