export const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
export const statusLabel = (s) => (s || '').replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
export const statusColor = (s) => ({
  pending: 'bg-yellow-100 text-yellow-800', confirmed: 'bg-blue-100 text-blue-800', preparing: 'bg-purple-100 text-purple-800',
  ready_for_pickup: 'bg-indigo-100 text-indigo-800', out_for_delivery: 'bg-orange-100 text-orange-800',
  delivered: 'bg-green-100 text-green-800', cancelled: 'bg-red-100 text-red-800',
  success: 'bg-green-100 text-green-800', paid: 'bg-green-100 text-green-800', failed: 'bg-red-100 text-red-800',
  refunded: 'bg-gray-200 text-gray-800', created: 'bg-yellow-100 text-yellow-800', processing: 'bg-blue-100 text-blue-800'
}[s] || 'bg-gray-100 text-gray-800');
export const productPrice = (p) => (p.discountPrice && p.discountPrice < p.basePrice ? p.discountPrice : p.basePrice);
