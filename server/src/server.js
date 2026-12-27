import 'dotenv/config';
import http from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import app from './app.js';
import { connectDB } from './config/db.js';
import mongoose from 'mongoose';
import Order from './models/Order.js';
import User from './models/User.js';

const port = process.env.PORT || 5000;
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map(s => s.trim()), credentials: true } });
io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (token) socket.user = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  } catch { /* guest socket allowed for public updates */ }
  next();
});
io.on('connection', (socket) => {
  if (socket.user?.id) socket.join(`user:${socket.user.id}`);
  // Ownership check: only the order's customer, its delivery partner, or an
  // admin may listen to that order's live updates.
  socket.on('joinOrder', async (orderId, ack) => {
    const deny = (message) => { socket.emit('joinOrderError', { orderId, message }); if (typeof ack === 'function') ack({ ok: false, message }); };
    try {
      if (!socket.user?.id) return deny('Login required for live order updates');
      if (!mongoose.isValidObjectId(orderId)) return deny('Invalid order id');
      const [order, user] = await Promise.all([
        Order.findById(orderId).select('customer deliveryPartner'),
        User.findById(socket.user.id).select('role isActive')
      ]);
      if (!order || !user?.isActive) return deny('Order not found');
      const uid = String(socket.user.id);
      const allowed = user.role === 'admin' || String(order.customer) === uid || String(order.deliveryPartner || '') === uid;
      if (!allowed) return deny('You do not have access to this order');
      socket.join(`order:${orderId}`);
      if (typeof ack === 'function') ack({ ok: true });
    } catch { deny('Could not join order updates'); }
  });
});
app.set('io', io);

connectDB()
  .then(() => server.listen(port, () => console.log(`Server running on http://localhost:${port}`)))
  .catch((err) => { console.error('Failed to start:', err.message); process.exit(1); });
