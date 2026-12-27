import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal } from 'lucide-react';
import api from '../services/api.js';
import { ProductCard, Skeletons, EmptyState } from '../components/Cards.jsx';

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState([]); const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true); const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const search = params.get('search') || ''; const category = params.get('category') || '';
  const sort = params.get('sort') || 'latest'; const page = Number(params.get('page') || 1);
  const maxPrice = params.get('maxPrice') || ''; const veg = params.get('veg') === 'true';
  const update = (patch) => { const next = new URLSearchParams(params); Object.entries(patch).forEach(([k, v]) => v ? next.set(k, v) : next.delete(k)); if (!patch.page) next.delete('page'); setParams(next); };
  useEffect(() => { api.get('/categories').then(({ data }) => setCategories(data.categories)).catch(() => {}); }, []);
  useEffect(() => {
    setLoading(true);
    const q = new URLSearchParams({ page, limit: 12, sort });
    if (search) q.set('search', search); if (category) q.set('category', category);
    if (maxPrice) q.set('maxPrice', maxPrice); if (veg) q.set('veg', 'true');
    api.get(`/products?${q}`).then(({ data }) => { setProducts(data.products); setPagination(data.pagination); }).catch(() => setProducts([])).finally(() => setLoading(false));
  }, [search, category, sort, page, maxPrice, veg]);
  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-3xl font-extrabold">Our Menu</h1>
      <p className="text-gray-500">{pagination.total} dishes available</p>
      <div className="card mt-6 flex flex-col gap-3 p-4 md:flex-row md:items-center">
        <div className="relative flex-1"><Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
          <input defaultValue={search} onKeyDown={(e) => e.key === 'Enter' && update({ search: e.target.value })} placeholder="Search dishes and press Enter" className="input pl-10" /></div>
        <select value={sort} onChange={(e) => update({ sort: e.target.value })} className="input md:w-52">
          <option value="latest">Latest first</option><option value="popular">Most popular</option><option value="rating">Top rated</option>
          <option value="priceLow">Price: low to high</option><option value="priceHigh">Price: high to low</option>
        </select>
        <select value={maxPrice} onChange={(e) => update({ maxPrice: e.target.value })} className="input md:w-44">
          <option value="">Any price</option><option value="149">Under ₹149</option><option value="249">Under ₹249</option><option value="349">Under ₹349</option>
        </select>
        <label className="flex cursor-pointer items-center gap-2 font-semibold"><input type="checkbox" checked={veg} onChange={(e) => update({ veg: e.target.checked ? 'true' : '' })} className="h-5 w-5 accent-green-600" />Veg only</label>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <button onClick={() => update({ category: '' })} className={`rounded-full px-4 py-2 font-semibold ${!category ? 'bg-orange-500 text-white' : 'bg-white ring-1 ring-orange-200'}`}>All</button>
        {categories.map((c) => <button key={c._id} onClick={() => update({ category: c.slug })} className={`rounded-full px-4 py-2 font-semibold ${category === c.slug ? 'bg-orange-500 text-white' : 'bg-white ring-1 ring-orange-200'}`}>{c.name}</button>)}
      </div>
      <div className="mt-6">
        {loading ? <Skeletons /> : products.length === 0
          ? <EmptyState title="No dishes found" text="Try a different search or category." action={<button className="btn mt-4" onClick={() => setParams({})}>Clear filters</button>} />
          : <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">{products.map((p) => <ProductCard key={p._id} product={p} />)}</div>}
      </div>
      {pagination.pages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-2">
          <button disabled={page <= 1} onClick={() => update({ page: page - 1 })} className="btn-outline disabled:opacity-40">Prev</button>
          {Array.from({ length: pagination.pages }).map((_, i) => <button key={i} onClick={() => update({ page: i + 1 })} className={`h-10 w-10 rounded-xl font-bold ${page === i + 1 ? 'bg-orange-500 text-white' : 'bg-white ring-1 ring-orange-200'}`}>{i + 1}</button>)}
          <button disabled={page >= pagination.pages} onClick={() => update({ page: page + 1 })} className="btn-outline disabled:opacity-40">Next</button>
        </div>
      )}
    </main>
  );
}
