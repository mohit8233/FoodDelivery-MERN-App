import { configureStore, createSlice } from '@reduxjs/toolkit';
import { setAccessToken, setCsrfToken, clearSessionTokens } from '../services/api.js';

const savedUser = JSON.parse(localStorage.getItem('user') || 'null');
const authSlice = createSlice({
  name: 'auth',
  initialState: { user: savedUser },
  reducers: {
    setAuth: (state, action) => {
      state.user = action.payload.user;
      // Token memory me hi rehta hai, localStorage me nahi (XSS safety).
      setAccessToken(action.payload.accessToken);
      setCsrfToken(action.payload.csrfToken);
      localStorage.removeItem('accessToken');
      localStorage.setItem('user', JSON.stringify(action.payload.user));
    },
    setUser: (state, action) => { state.user = action.payload; localStorage.setItem('user', JSON.stringify(action.payload)); },
    logout: (state) => { state.user = null; clearSessionTokens(); localStorage.removeItem('user'); }
  }
});
// Cart line identity = product + variant + sorted options, so different variants never merge.
export const lineKey = (i) => `${i.product}|${i.variant || ''}|${[...(i.options || [])].sort().join(',')}`;
const savedCart = JSON.parse(localStorage.getItem('cart') || '{"items":[],"couponCode":""}');
const persist = (state) => localStorage.setItem('cart', JSON.stringify({ items: state.items, couponCode: state.couponCode }));
const cartSlice = createSlice({
  name: 'cart',
  initialState: { items: savedCart.items || [], couponCode: savedCart.couponCode || '', drawerOpen: false },
  reducers: {
    addItem: (state, action) => {
      const key = lineKey(action.payload);
      const existing = state.items.find((i) => lineKey(i) === key);
      if (existing) existing.quantity += action.payload.quantity || 1;
      else state.items.push({ ...action.payload, quantity: action.payload.quantity || 1 });
      state.drawerOpen = true; persist(state);
    },
    removeItem: (state, action) => { state.items = state.items.filter((i) => lineKey(i) !== action.payload); persist(state); },
    setQuantity: (state, action) => {
      const item = state.items.find((i) => lineKey(i) === action.payload.key);
      if (item) item.quantity = Math.max(1, action.payload.quantity);
      persist(state);
    },
    setCoupon: (state, action) => { state.couponCode = action.payload; persist(state); },
    clearCart: (state) => { state.items = []; state.couponCode = ''; persist(state); },
    setDrawer: (state, action) => { state.drawerOpen = action.payload; }
  }
});
export const { setAuth, setUser, logout } = authSlice.actions;
export const { addItem, removeItem, setQuantity, setCoupon, clearCart, setDrawer } = cartSlice.actions;
export const cartTotals = (items, discount = 0) => {
  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const deliveryFee = items.length ? (subtotal - discount >= 499 ? 0 : 40) : 0;
  const tax = Math.round((subtotal - discount) * 0.05 * 100) / 100;
  return { subtotal, discount, deliveryFee, tax, total: Math.round((subtotal - discount + deliveryFee + tax) * 100) / 100 };
};
export const store = configureStore({ reducer: { auth: authSlice.reducer, cart: cartSlice.reducer } });
