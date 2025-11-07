import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase, Product } from '../lib/supabase';
import { X, Search, CheckSquare, Square } from 'lucide-react';

export default function SelectMaterials() {
  const { categoryId } = useParams<{ categoryId: string }>();
  const [loading, setLoading] = useState(false);
  const [materials, setMaterials] = useState<Product[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');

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

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelectedIds(next);
  };

  const confirm = () => {
    const picked = materials.filter(m => selectedIds.has(m.id));
    window.opener?.postMessage({ type: 'ADD_MATERIALS', items: picked }, '*');
    window.close();
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="flex items-center justify-between bg-white px-6 py-4 border-b">
        <h3 className="text-lg font-semibold">Избор на материали</h3>
        <button onClick={() => window.close()} className="p-2 rounded-lg hover:bg-gray-100">
          <X />
        </button>
      </header>

      <div className="p-4 border-b bg-white">
        <div className="flex items-center gap-2 border rounded-xl px-3 py-2">
          <Search />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Търсене по име или код…"
            className="w-full outline-none"
          />
        </div>
      </div>

      <main className="flex-1 overflow-auto p-4">
        {loading ? (
          <p className="text-center">Зареждане…</p>
        ) : filtered.length === 0 ? (
          <p className="text-center text-gray-500">Няма материали в тази категория.</p>
        ) : (
          <ul className="divide-y">
            {filtered.map((m) => {
              const checked = selectedIds.has(m.id);
              return (
                <li
                  key={m.id}
                  className="flex items-center justify-between py-3 cursor-pointer hover:bg-gray-50 px-2 rounded-lg"
                  onClick={() => toggleSelect(m.id)}
                >
                  <div className="flex items-center gap-3">
                    {checked ? <CheckSquare className="text-accent" /> : <Square />}
                    <div>
                      <div className="font-medium">{m.name}</div>
                      <div className="text-sm text-gray-500">{m.code_bora} · {m.unit}</div>
                    </div>
                  </div>
                  <div className="text-sm text-gray-600">{m.supplier || m.manufacturer}</div>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      <footer className="flex items-center justify-between gap-3 p-4 bg-white border-t">
        <div className="text-sm text-gray-500">Избрани: {selectedIds.size}</div>
        <div className="flex gap-3">
          <button className="px-4 py-2 rounded-xl border" onClick={() => window.close()}>
            Отказ
          </button>
          <button
            className="px-4 py-2 rounded-xl bg-black text-white disabled:opacity-50"
            onClick={confirm}
            disabled={selectedIds.size === 0}
          >
            Добави избраните
          </button>
        </div>
      </footer>
    </div>
  );
}
