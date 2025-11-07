import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { X, Search, Plus, Minus, Trash2, Check } from 'lucide-react';
import { supabase, Product } from '../lib/supabase';

type CartItem = { product: Product; qty: number };

const getParentOrigin = (): string => {
  try {
    return window.opener ? new URL(window.opener.location.href).origin : '*';
  } catch {
    return '*';
  }
};

export default function SelectMaterials() {
  const { categoryId } = useParams<{ categoryId: string }>();
  const [loading, setLoading] = useState(false);
  const [materials, setMaterials] = useState<Product[]>([]);
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<Record<string, CartItem>>({});
  const [justSaved, setJustSaved] = useState(false);
  const PARENT_ORIGIN = getParentOrigin();

  useEffect(() => {
    if (!categoryId) return;
    setLoading(true);
    (async () => {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('category_id', categoryId)
        .order('name', { ascending: true });
      if (!error && data) setMaterials(data as Product[]);
      setLoading(false);
    })();
  }, [categoryId]);

  const filtered = useMemo(() => {
    const q = query.trim().toUpperCase();
    if (!q) return materials;
    return materials.filter(m => (m.name ?? '').toUpperCase().includes(q) || (m.code_bora ?? '').toUpperCase().includes(q));
  }, [materials, query]);

  const addOne = (p: Product) => setCart(prev => {
    const cur = prev[p.id]?.qty ?? 0;
    return { ...prev, [p.id]: { product: p, qty: cur + 1 } };
  });

  const removeOne = (id: string) => setCart(prev => {
    const next = { ...prev };
    if (!next[id]) return prev;
    next[id].qty -= 1;
    if (next[id].qty <= 0) delete next[id];
    return next;
  });

  const removeAll = (id: string) => setCart(prev => {
    const next = { ...prev };
    delete next[id];
    return next;
  });

  const clearCart = () => setCart({});

  const itemsArray = Object.values(cart);
  const totalItems = itemsArray.reduce((s, i) => s + i.qty, 0);

  const postToParent = () => {
    if (!window.opener) return;
    const payload = itemsArray.map(({ product, qty }) => ({ ...product, __qty: qty }));
    window.opener.postMessage({ type: 'ADD_MATERIALS', items: payload }, PARENT_ORIGIN || '*');
  };

  const confirmAndClose = () => {
    postToParent();
    window.close();
  };

  const confirmAndStay = () => {
    postToParent();
    clearCart();
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 1500);
  };

  return (
    <div className="min-h-screen bg-gray-50 grid grid-rows-[auto_1fr]">
      <div className="bg-white border-b px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <h1 className="text-lg font-semibold">Избор на материали</h1>
        <div className="flex items-center gap-3">
          {justSaved && (
            <span className="inline-flex items-center gap-1 text-sm text-green-700">
              <Check size={16} /> Записано
            </span>
          )}
          <button onClick={() => window.close()} className="p-2 rounded-lg hover:bg-gray-100" aria-label="Затвори">
            <X />
          </button>
        </div>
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

          {loading ? (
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
              <button onClick={clearCart} className="text-sm text-gray-600 hover:underline">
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
              onClick={confirmAndClose}
              disabled={itemsArray.length === 0}
            >
              Добави в количката и затвори
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
