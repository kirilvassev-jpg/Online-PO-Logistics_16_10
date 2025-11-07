import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Search, Plus, Minus, Trash2, Check, ChevronDown } from 'lucide-react';
import { supabase, Product, Category } from '../lib/supabase';
import { useCart } from '../contexts/CartContext';

type MiniCartItem = { product: Product; qty: number };

export default function SelectMaterials() {
  const navigate = useNavigate();
  const { categoryId } = useParams<{ categoryId: string }>();
  const { addToCart } = useCart();

  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | undefined>(categoryId);
  const [materials, setMaterials] = useState<Product[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [miniCart, setMiniCart] = useState<Record<string, MiniCartItem>>({});
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from('categories').select('id, name').order('name');
      if (!error && data) setCategories(data as Category[]);
    })();
  }, []);

  useEffect(() => {
    if (categoryId && categoryId !== selectedCategory) {
      setSelectedCategory(categoryId);
    }
  }, [categoryId]);

  useEffect(() => {
    if (!selectedCategory) return;
    setLoading(true);
    (async () => {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('category_id', selectedCategory)
        .order('name', { ascending: true });
      if (!error && data) setMaterials(data as Product[]);
      setLoading(false);
    })();
  }, [selectedCategory]);

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    if (!q) return materials;
    return materials.filter(m => (m.name ?? '').toUpperCase().includes(q) || (m.code_bora ?? '').toUpperCase().includes(q));
  }, [materials, query]);

  const addOne = (p: Product) => setMiniCart(prev => ({
    ...prev,
    [p.id]: { product: p, qty: (prev[p.id]?.qty ?? 0) + 1 }
  }));

  const removeOne = (id: string) => setMiniCart(prev => {
    const next = { ...prev };
    if (!next[id]) return prev;
    next[id].qty -= 1;
    if (next[id].qty <= 0) delete next[id];
    return next;
  });

  const removeAll = (id: string) => setMiniCart(prev => {
    const n = { ...prev };
    delete n[id];
    return n;
  });

  const clearMiniCart = () => setMiniCart({});

  const itemsArray = Object.values(miniCart);
  const totalItems = itemsArray.reduce((s, i) => s + i.qty, 0);

  const confirmAndStay = () => {
    itemsArray.forEach(({ product, qty }) => addToCart(product, qty));
    clearMiniCart();
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 1500);
  };

  const confirmAndBackToCatalog = () => {
    itemsArray.forEach(({ product, qty }) => addToCart(product, qty));
    navigate('/');
  };

  const onCategoryChange = (id: string) => {
    if (!id) return;
    setSelectedCategory(id);
    navigate(`/select-materials/${id}`);
    clearMiniCart();
  };

  return (
    <div className="min-h-screen bg-gray-50 grid grid-rows-[auto_1fr]">
      <div className="bg-white border-b px-6 py-4 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold">Избор на материали</h1>
          {justSaved && (
            <span className="inline-flex items-center gap-1 text-sm text-green-700">
              <Check size={16} /> Записано
            </span>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          Категория
          <div className="relative">
            <select
              value={selectedCategory ?? ''}
              onChange={(e) => onCategoryChange(e.target.value)}
              className="appearance-none border rounded-xl px-3 py-2 pr-8 bg-white"
            >
              <option value="" disabled>Избери…</option>
              {categories.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
          </div>
        </label>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-0">
        <section className="lg:col-span-2 p-6">
          <div className="bg-white border rounded-2xl p-3 mb-4 flex items-center gap-2">
            <Search />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Търсене по име или код…"
              className="w-full outline-none"
            />
          </div>

          {!selectedCategory ? (
            <p className="text-center text-gray-500">Моля, изберете категория.</p>
          ) : loading ? (
            <p className="text-center">Зареждане…</p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-gray-500">Няма материали в тази категория.</p>
          ) : (
            <ul className="bg-white border rounded-2xl divide-y">
              {filtered.map(m => (
                <li key={m.id} className="flex items-center justify-between p-3 hover:bg-gray-50">
                  <div>
                    <div className="font-medium">{m.name}</div>
                    <div className="text-sm text-gray-500">
                      {m.code_bora} · {m.unit}
                      {(m.supplier || m.manufacturer) && ` · ${m.supplier || m.manufacturer}`}
                    </div>
                  </div>
                  <button
                    onClick={() => addOne(m)}
                    className="px-3 py-1 rounded-xl border hover:bg-gray-100 transition"
                  >
                    Добави
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="p-6 lg:border-l bg-white">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">Количка ({totalItems})</h2>
            {itemsArray.length > 0 && (
              <button onClick={clearMiniCart} className="text-sm text-gray-600 hover:underline">
                Изчисти
              </button>
            )}
          </div>
          {itemsArray.length === 0 ? (
            <p className="text-gray-500 text-sm">Все още няма добавени материали.</p>
          ) : (
            <ul className="space-y-2 mb-4">
              {itemsArray.map(({ product, qty }) => (
                <li key={product.id} className="border rounded-xl p-3">
                  <div className="mb-2">
                    <div className="font-medium text-sm">{product.name}</div>
                    <div className="text-xs text-gray-500">{product.code_bora} · {product.unit}</div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button
                        className="p-1 rounded-lg border hover:bg-gray-100 transition"
                        onClick={() => removeOne(product.id)}
                        aria-label="Минус"
                      >
                        <Minus size={16} />
                      </button>
                      <span className="w-8 text-center font-medium">{qty}</span>
                      <button
                        className="p-1 rounded-lg border hover:bg-gray-100 transition"
                        onClick={() => addOne(product)}
                        aria-label="Плюс"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                    <button
                      className="p-1 rounded-lg border hover:bg-red-50 hover:border-red-300 transition"
                      onClick={() => removeAll(product.id)}
                      aria-label="Премахни"
                    >
                      <Trash2 size={16} className="text-red-600" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 flex flex-col gap-2">
            <button
              className="px-4 py-2 rounded-xl bg-black text-white disabled:opacity-50 hover:bg-gray-800 transition"
              onClick={confirmAndStay}
              disabled={itemsArray.length === 0}
            >
              Добави и продължи
            </button>
            <button
              className="px-4 py-2 rounded-xl border hover:bg-gray-50 transition disabled:opacity-50"
              onClick={confirmAndBackToCatalog}
              disabled={itemsArray.length === 0}
            >
              Добави и към каталога
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
