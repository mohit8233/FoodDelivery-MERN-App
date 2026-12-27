import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Star, Plus, Minus, ShoppingCart, Clock, Store, Trash2, Pencil } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../services/api.js';
import { addItem } from '../redux/store.js';
import { money, productPrice } from '../utils/format.js';
import { ProductCard } from '../components/Cards.jsx';

export default function ProductDetails() {
  const { id } = useParams(); const dispatch = useDispatch();
  const user = useSelector((s) => s.auth.user);
  const [data, setData] = useState(null); const [image, setImage] = useState(0);
  const [variant, setVariant] = useState(null); const [options, setOptions] = useState([]); const [qty, setQty] = useState(1);
  const [review, setReview] = useState({ rating: 5, comment: '' }); const [editing, setEditing] = useState(null);
  const load = () => api.get(`/products/${id}`).then(({ data }) => { setData(data); setVariant(data.variants[0] || null); }).catch(() => setData(false));
  useEffect(() => { load(); window.scrollTo(0, 0); }, [id]);
  if (data === null) return <div className="mx-auto max-w-7xl px-4 py-10"><div className="skeleton h-96" /></div>;
  if (data === false) return <div className="py-20 text-center"><h2 className="text-2xl font-extrabold">Dish not found</h2><Link className="btn mt-4" to="/shop">Back to menu</Link></div>;
  const { product, variants, options: allOptions, reviews, related } = data;
  const unitPrice = productPrice(product) + (variant?.priceDelta || 0) + allOptions.filter((o) => options.includes(o._id)).reduce((s, o) => s + o.price, 0);
  const toggleOption = (oid) => setOptions(options.includes(oid) ? options.filter((o) => o !== oid) : [...options, oid]);
  const addToCart = () => {
    dispatch(addItem({ product: product._id, variant: variant?._id, variantName: variant?.name, options, optionNames: allOptions.filter((o) => options.includes(o._id)).map((o) => o.name), name: product.name, image: product.images?.[0], unitPrice, quantity: qty }));
    toast.success('Added to cart');
  };
  const submitReview = async (e) => {
    e.preventDefault();
    try {
      if (editing) await api.put(`/reviews/${editing}`, review);
      else await api.post(`/products/${product._id}/reviews`, review);
      toast.success('Review saved'); setReview({ rating: 5, comment: '' }); setEditing(null); load();
    } catch (err) { toast.error(errMsg(err)); }
  };
  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <img src={product.images?.[image]} alt={product.name} className="h-[380px] w-full rounded-3xl object-cover shadow" />
          {product.images?.length > 1 && <div className="mt-3 flex gap-3">{product.images.map((src, i) => <button key={i} onClick={() => setImage(i)}><img src={src} alt="" className={`h-20 w-24 rounded-xl object-cover ${i === image ? 'ring-4 ring-orange-500' : ''}`} /></button>)}</div>}
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2 text-sm"><span className="badge bg-orange-100 text-orange-700">{product.category?.name}</span><span className="badge bg-green-600 text-white"><Star size={12} className="mr-1 fill-white" />{product.ratingAverage?.toFixed(1)} ({product.ratingCount})</span><span className={`badge ${product.isAvailable ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>{product.isAvailable ? 'Available' : 'Unavailable'}</span></div>
          <h1 className="mt-3 text-4xl font-extrabold">{product.name}</h1>
          <p className="mt-2 flex flex-wrap gap-4 text-sm text-gray-500"><span className="flex items-center gap-1"><Store size={16} />{product.restaurant}</span><span className="flex items-center gap-1"><Clock size={16} />{product.prepTimeMins} min prep</span><span>{product.isVeg ? '🟢 Pure Veg' : '🔴 Non-Veg'}</span></p>
          <p className="mt-4 text-gray-600">{product.description}</p>
          {variants.length > 0 && <div className="mt-6"><h3 className="mb-2 font-extrabold">Size / Variant</h3><div className="flex flex-wrap gap-2">{variants.map((v) => <button key={v._id} onClick={() => setVariant(v)} className={`rounded-xl px-4 py-2 font-semibold ring-1 ${variant?._id === v._id ? 'bg-orange-500 text-white ring-orange-500' : 'bg-white ring-orange-200'}`}>{v.name}{v.priceDelta ? ` (+${money(v.priceDelta)})` : ''}</button>)}</div></div>}
          {allOptions.length > 0 && <div className="mt-6"><h3 className="mb-2 font-extrabold">Extra Add-ons</h3><div className="space-y-2">{allOptions.map((o) => <label key={o._id} className="card flex cursor-pointer items-center justify-between p-3"><span className="flex items-center gap-2"><input type="checkbox" checked={options.includes(o._id)} onChange={() => toggleOption(o._id)} className="h-5 w-5 accent-orange-500" />{o.name}</span><b>+{money(o.price)}</b></label>)}</div></div>}
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-3 rounded-full bg-white px-3 py-2 shadow-sm ring-1 ring-orange-100">
              <button onClick={() => setQty(Math.max(1, qty - 1))}><Minus /></button><b className="w-6 text-center">{qty}</b><button onClick={() => setQty(Math.min(20, qty + 1))}><Plus /></button>
            </div>
            <button disabled={!product.isAvailable} onClick={addToCart} className="btn flex-1 py-3 text-lg"><ShoppingCart />Add to Cart • {money(unitPrice * qty)}</button>
          </div>
        </div>
      </div>
      <section className="mt-14 grid gap-8 lg:grid-cols-2">
        <div>
          <h2 className="text-2xl font-extrabold">Customer Reviews</h2>
          <div className="mt-4 space-y-3">
            {reviews.length === 0 ? <p className="text-gray-500">No reviews yet. Be the first!</p> : reviews.map((r) => (
              <div key={r._id} className="card p-4">
                <div className="flex items-center justify-between"><b>{r.user?.name}</b><span className="badge bg-green-600 text-white"><Star size={12} className="mr-1 fill-white" />{r.rating}</span></div>
                <p className="mt-1 text-gray-600">{r.comment}</p>
                {user && (r.user?._id === user.id || user.role === 'admin') && (
                  <div className="mt-2 flex gap-3 text-sm">
                    {r.user?._id === user.id && <button className="flex items-center gap-1 text-orange-600" onClick={() => { setEditing(r._id); setReview({ rating: r.rating, comment: r.comment }); }}><Pencil size={14} />Edit</button>}
                    <button className="flex items-center gap-1 text-red-600" onClick={async () => { await api.delete(`/reviews/${r._id}`); toast.success('Review deleted'); load(); }}><Trash2 size={14} />Delete</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="card h-fit p-6">
          <h3 className="text-xl font-extrabold">{editing ? 'Edit your review' : 'Write a review'}</h3>
          {user ? (
            <form onSubmit={submitReview} className="mt-4 space-y-3">
              <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} onClick={() => setReview({ ...review, rating: n })}><Star size={28} className={n <= review.rating ? 'fill-orange-500 text-orange-500' : 'text-gray-300'} /></button>)}</div>
              <textarea required value={review.comment} onChange={(e) => setReview({ ...review, comment: e.target.value })} placeholder="How was the food?" className="input" rows={3} />
              <button className="btn w-full">{editing ? 'Update Review' : 'Submit Review'}</button>
            </form>
          ) : <p className="mt-3 text-gray-500">Please <Link className="font-bold text-orange-600" to="/login">login</Link> to write a review.</p>}
        </div>
      </section>
      {related.length > 0 && <section className="mt-14"><h2 className="mb-5 text-2xl font-extrabold">You may also like</h2><div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">{related.map((p) => <ProductCard key={p._id} product={p} />)}</div></section>}
    </main>
  );
}
