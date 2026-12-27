import { useEffect, useState } from 'react';
import { Bike, MapPin, Phone, IndianRupee, PackageCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg, getSocket } from '../services/api.js';
import { money, statusLabel, statusColor } from '../utils/format.js';
import { EmptyState } from '../components/Cards.jsx';

export default function Delivery() {
  const [assignments, setAssignments] = useState(null); const [earnings, setEarnings] = useState({ total: 0, deliveries: 0 });
  const load = () => api.get('/delivery/assignments').then(({ data }) => { setAssignments(data.assignments); setEarnings(data.earnings); }).catch((e) => toast.error(errMsg(e)));
  useEffect(() => {
    load();
    const socket = getSocket();
    socket.on('notification', () => load());
    return () => socket.disconnect();
  }, []);
  const act = async (a, action) => {
    try { await api.put(`/delivery/assignments/${a._id}`, { action }); toast.success(`Delivery ${action} done`); load(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  if (!assignments) return <div className="mx-auto max-w-5xl px-4 py-10"><div className="skeleton h-64" /></div>;
  const active = assignments.filter((a) => ['assigned', 'accepted', 'picked_up'].includes(a.status));
  const history = assignments.filter((a) => ['delivered', 'rejected', 'cancelled'].includes(a.status));
  const Card = ({ a }) => (
    <div className="card p-5">
      <div className="flex flex-wrap items-center gap-2">
        <b className="text-lg">{a.order?.orderNumber}</b>
        <span className={`badge ${statusColor(a.order?.status)}`}>{statusLabel(a.order?.status)}</span>
        <span className="badge bg-orange-100 text-orange-700">{statusLabel(a.status)}</span>
        <span className="ml-auto font-extrabold">{money(a.order?.total)} • {a.order?.paymentMethod?.toUpperCase()}{a.order?.paymentMethod === 'cod' ? ' (collect cash)' : ''}</span>
      </div>
      <div className="mt-2 text-sm text-gray-600">{a.order?.items?.map((i) => `${i.name} ×${i.quantity}`).join(', ')}</div>
      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <p className="flex gap-2"><Phone size={16} className="shrink-0 text-orange-500" />{a.order?.customer?.name} • {a.order?.address?.phone}</p>
        <p className="flex gap-2"><MapPin size={16} className="shrink-0 text-orange-500" />{a.order?.address?.line1}, {a.order?.address?.city} - {a.order?.address?.pincode}{a.order?.address?.landmark ? ` (${a.order.address.landmark})` : ''}</p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {a.status === 'assigned' && <><button className="btn" onClick={() => act(a, 'accept')}>Accept Delivery</button><button className="btn-outline !border-red-300 !text-red-600" onClick={() => act(a, 'reject')}>Reject</button></>}
        {a.status === 'accepted' && <button className="btn" onClick={() => act(a, 'pickup')}>Picked Up — Out for Delivery</button>}
        {a.status === 'picked_up' && <button className="btn" onClick={() => act(a, 'delivered')}><PackageCheck size={18} />Mark Delivered</button>}
        {a.status === 'delivered' && <span className="font-semibold text-green-600">Delivered • Earned {money(a.earning)}</span>}
      </div>
    </div>
  );
  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="flex items-center gap-2 text-3xl font-extrabold"><Bike className="text-orange-500" />Delivery Dashboard</h1>
      <div className="mt-6 grid grid-cols-2 gap-4">
        <div className="card p-5"><IndianRupee className="text-orange-500" /><div className="mt-2 text-3xl font-extrabold">{money(earnings.total)}</div><div className="text-sm text-gray-500">Total earnings</div></div>
        <div className="card p-5"><PackageCheck className="text-orange-500" /><div className="mt-2 text-3xl font-extrabold">{earnings.deliveries}</div><div className="text-sm text-gray-500">Deliveries completed</div></div>
      </div>
      <h2 className="mb-3 mt-8 text-2xl font-extrabold">Active Deliveries</h2>
      {active.length ? <div className="space-y-4">{active.map((a) => <Card key={a._id} a={a} />)}</div>
        : <EmptyState title="No active deliveries" text="New assignments from admin will appear here instantly." />}
      <h2 className="mb-3 mt-8 text-2xl font-extrabold">Delivery History</h2>
      {history.length ? <div className="space-y-4">{history.map((a) => <Card key={a._id} a={a} />)}</div> : <p className="text-gray-500">No completed deliveries yet.</p>}
    </main>
  );
}
