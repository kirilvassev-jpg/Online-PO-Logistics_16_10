import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, LogOut } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, Order } from '../lib/supabase';
import { UserAvatar } from '../components/UserAvatar';

const MY_ORDERS_STEPS = [
  { label: 'Нова', color: '#2196F3' },
  { label: 'Проверена от склад', color: '#F59E0B' },
  { label: 'Заявена към доставчик', color: '#8B5CF6' },
  { label: 'Доставена', color: '#0D9488' },
  { label: 'Приключена', color: '#16A34A' },
];

function getOrderStep(status: string, hasWarehouseCheck: boolean): number {
  switch (status) {
    case 'pending': return hasWarehouseCheck ? 1 : 0;
    case 'processing': return hasWarehouseCheck ? 1 : 0;
    case 'Заявена към доставчик': return 2;
    case 'Доставена': return 3;
    case 'completed':
    case 'cancelled':
    case 'Приключена': return 4;
    default: return 0;
  }
}

export function MyOrders() {
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOrders();
  }, []);

  async function loadOrders() {
    try {
      const { data: ordersData } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });

      const loaded = (ordersData || []) as Order[];
      if (loaded.length > 0) {
        const ids = loaded.map(o => o.id);
        const { data: checks } = await supabase
          .from('order_item_checks')
          .select('order_id')
          .in('order_id', ids)
          .neq('warehouse_status', 'Непроверено');
        setCheckedIds(new Set((checks || []).map((c: any) => c.order_id)));
      }
      setOrders(loaded);
    } catch (e) {
      console.error('MyOrders load error:', e);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-page-bg">
      <header className="bg-primary shadow-lg sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="bg-white rounded-lg px-3 py-1 flex items-center justify-center" style={{ height: '50px' }}>
                <img src="/raicommerce-logo.webp" alt="Raicommerce Construction" style={{ height: '40px', width: 'auto' }} className="object-contain" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white">Моите заявки</h1>
                <p className="text-xs text-blue-200 mt-0.5 font-medium tracking-wide">СТАТУС НА ЗАЯВКИТЕ</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate('/dashboard')}
                className="bg-white/10 text-white px-4 py-2 rounded-lg font-semibold hover:bg-white/20 transition flex items-center gap-2"
              >
                <ArrowLeft className="w-5 h-5" />
                Назад
              </button>
              <div className="flex items-center gap-2 px-3 py-1.5 bg-white/10 rounded-lg">
                <UserAvatar name={profile?.contact_name} email={user?.email} size="sm" />
                <span className="text-sm font-medium text-white hidden sm:block">{profile?.contact_name || user?.email}</span>
              </div>
              <button onClick={() => signOut()} className="text-white hover:bg-white/10 p-2 rounded-lg transition" title="Изход">
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-100 p-12 text-center text-gray-500">
            Нямате подадени заявки все още.
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map(order => {
              const step = getOrderStep(order.status, checkedIds.has(order.id));
              return (
                <div key={order.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
                  {/* Header row */}
                  <div className="flex flex-wrap items-start justify-between gap-2 mb-5">
                    <div>
                      <p className="font-bold text-gray-800 text-base">{order.project_name_or_number || '—'}</p>
                      <p className="text-sm text-gray-500 mt-0.5">
                        {order.direction || '—'}
                        <span className="mx-2 text-gray-300">·</span>
                        {new Date(order.created_at).toLocaleDateString('bg-BG')}
                        {order.actual_delivery_date && (
                          <span className="ml-2 font-medium text-teal-600">
                            · Доставено: {new Date(order.actual_delivery_date).toLocaleDateString('bg-BG')}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-mono text-gray-400">{order.id.slice(0, 8)}…</p>
                      <p className="text-xs text-gray-500 mt-0.5">{(order.items || []).length} арт.</p>
                    </div>
                  </div>

                  {/* Progress steps */}
                  <div className="flex items-center">
                    {MY_ORDERS_STEPS.map((s, idx) => {
                      const isCompleted = idx < step;
                      const isCurrent = idx === step;
                      const color = isCompleted || isCurrent ? s.color : '#D1D5DB';
                      return (
                        <div key={s.label} className="flex items-center flex-1 last:flex-none">
                          <div className="flex flex-col items-center">
                            <div
                              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-all"
                              style={{
                                backgroundColor: isCompleted || isCurrent ? color : '#F3F4F6',
                                border: `2px solid ${color}`,
                                color: isCompleted || isCurrent ? '#fff' : '#9CA3AF',
                              }}
                            >
                              {isCompleted ? '✓' : idx + 1}
                            </div>
                            <p
                              className="text-xs mt-1.5 text-center leading-tight hidden sm:block"
                              style={{
                                color: isCompleted || isCurrent ? '#374151' : '#9CA3AF',
                                maxWidth: '72px',
                              }}
                            >
                              {s.label}
                            </p>
                          </div>
                          {idx < MY_ORDERS_STEPS.length - 1 && (
                            <div
                              className="flex-1 h-0.5 mx-2 mb-5 rounded-full transition-all"
                              style={{ backgroundColor: idx < step ? MY_ORDERS_STEPS[idx].color : '#E5E7EB' }}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
