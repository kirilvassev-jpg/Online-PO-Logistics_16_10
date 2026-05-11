import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Clock, Package, CheckCircle, ArrowRight, Truck, Warehouse, LogOut, Bell } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, Order } from '../lib/supabase';
import { UserAvatar } from '../components/UserAvatar';

interface OrderCounts {
  nova: number;
  vObrabotka: number;
  zayavena: number;
  dostavena: number;
  prikluchena: number;
}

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

export function Dashboard() {
  const navigate = useNavigate();
  const { user, profile, signOut, isLogistics, isWarehouse } = useAuth();
  const [counts, setCounts] = useState<OrderCounts>({ nova: 0, vObrabotka: 0, zayavena: 0, dostavena: 0, prikluchena: 0 });
  const [loading, setLoading] = useState(true);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [myOrdersChecked, setMyOrdersChecked] = useState<Set<string>>(new Set());
  const [loadingMyOrders, setLoadingMyOrders] = useState(true);

  useEffect(() => {
    loadCounts();
    loadMyOrders();
  }, []);

  async function loadCounts() {
    try {
      const { data } = await supabase.from('orders').select('status');
      if (data) {
        setCounts({
          nova: data.filter(o => o.status === 'pending').length,
          vObrabotka: data.filter(o => o.status === 'processing').length,
          zayavena: data.filter(o => o.status === 'Заявена към доставчик').length,
          dostavena: data.filter(o => o.status === 'Доставена').length,
          prikluchena: data.filter(o => o.status === 'completed' || o.status === 'cancelled' || o.status === 'Приключена').length,
        });
      }
    } catch (e) {
      console.error('Dashboard counts error:', e);
    } finally {
      setLoading(false);
    }
  }

  async function loadMyOrders() {
    try {
      const { data: orders } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(10);

      if (orders && orders.length > 0) {
        const orderIds = orders.map((o: Order) => o.id);
        const { data: checks } = await supabase
          .from('order_item_checks')
          .select('order_id')
          .in('order_id', orderIds)
          .neq('warehouse_status', 'Непроверено');

        const checkedIds = new Set((checks || []).map((c: any) => c.order_id));
        setMyOrders(orders as Order[]);
        setMyOrdersChecked(checkedIds);
      }
    } catch (e) {
      console.error('My orders error:', e);
    } finally {
      setLoadingMyOrders(false);
    }
  }

  const cards = [
    {
      label: 'Нови заявки',
      count: counts.nova,
      color: '#2196F3',
      bgColor: '#EFF6FF',
      borderColor: '#BFDBFE',
      Icon: FileText,
    },
    {
      label: 'В обработка',
      count: counts.vObrabotka,
      color: '#F59E0B',
      bgColor: '#FFFBEB',
      borderColor: '#FDE68A',
      Icon: Clock,
    },
    {
      label: 'Заявени към доставчик',
      count: counts.zayavena,
      color: '#8B5CF6',
      bgColor: '#F5F3FF',
      borderColor: '#DDD6FE',
      Icon: Package,
    },
    {
      label: 'Доставени',
      count: counts.dostavena,
      color: '#0D9488',
      bgColor: '#F0FDFA',
      borderColor: '#99F6E4',
      Icon: Truck,
    },
    {
      label: 'Приключени',
      count: counts.prikluchena,
      color: '#16A34A',
      bgColor: '#F0FDF4',
      borderColor: '#BBF7D0',
      Icon: CheckCircle,
    },
  ];

  const quickLinks = [
    {
      label: 'Каталог',
      description: 'Разгледайте продуктовия каталог',
      onClick: () => navigate('/catalog'),
      icon: FileText,
      iconBg: '#EFF6FF',
      iconColor: '#1A3C6E',
      always: true,
    },
    {
      label: 'Логистика',
      description: 'Обработка на заявки',
      onClick: () => navigate('/logistics'),
      icon: Truck,
      iconBg: '#F5F3FF',
      iconColor: '#8B5CF6',
      always: false,
      show: isLogistics,
    },
    {
      label: 'Склад',
      description: 'Проверка на наличност',
      onClick: () => navigate('/warehouse'),
      icon: Warehouse,
      iconBg: '#F0FDF4',
      iconColor: '#16A34A',
      always: false,
      show: isWarehouse,
    },
  ].filter(l => l.always || l.show);

  return (
    <div className="min-h-screen bg-page-bg">
      {/* Header */}
      <header className="bg-primary shadow-lg sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div
                className="bg-white rounded-lg px-3 py-1 flex items-center justify-center"
                style={{ height: '50px' }}
              >
                <img
                  src="/raicommerce-logo.webp"
                  alt="Raicommerce Construction"
                  style={{ height: '40px', width: 'auto' }}
                  className="object-contain"
                />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white">Начало</h1>
                <p className="text-xs text-blue-200 mt-0.5 font-medium tracking-wide">ОБЗОР НА ЗАЯВКИТЕ</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Notification bell for pending orders */}
              {counts.nova > 0 && (
                <button
                  onClick={() => navigate('/catalog')}
                  className="relative text-white hover:bg-white/10 p-2 rounded-lg transition"
                  title={`${counts.nova} нови заявки`}
                >
                  <Bell className="w-5 h-5" />
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold rounded-full w-4 h-4 flex items-center justify-center leading-none">
                    {counts.nova > 9 ? '9+' : counts.nova}
                  </span>
                </button>
              )}

              <div className="flex items-center gap-2 px-3 py-1.5 bg-white/10 rounded-lg">
                <UserAvatar name={profile?.contact_name} email={user?.email} />
                <span className="text-sm font-medium text-white hidden sm:block">
                  {profile?.contact_name || user?.email}
                </span>
              </div>

              <button
                onClick={() => signOut()}
                className="text-white hover:bg-white/10 p-2 rounded-lg transition"
                title="Изход"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">

        {/* Summary cards */}
        <section>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">Статистика на заявките</p>
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
              {cards.map(({ label, count, color, bgColor, borderColor, Icon }) => (
                <div
                  key={label}
                  className="bg-white rounded-xl shadow-sm card-hover p-6 flex flex-col gap-3"
                  style={{ border: `1px solid ${borderColor}` }}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center"
                      style={{ backgroundColor: bgColor }}
                    >
                      <Icon className="w-5 h-5" style={{ color }} />
                    </div>
                    <span
                      className="text-4xl font-extrabold tabular-nums leading-none"
                      style={{ color }}
                    >
                      {count}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-gray-600 leading-tight">{label}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Quick navigation */}
        <section>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">Бърз достъп</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {quickLinks.map(({ label, description, onClick, icon: Icon, iconBg, iconColor }) => (
              <button
                key={label}
                onClick={onClick ?? undefined}
                className="bg-white rounded-xl border border-gray-100 p-6 text-left hover:border-primary/50 hover:shadow-lg transition group"
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center mb-4 transition"
                  style={{ backgroundColor: iconBg }}
                >
                  <Icon className="w-5 h-5 transition" style={{ color: iconColor }} />
                </div>
                <p className="font-semibold text-gray-800 group-hover:text-primary transition">{label}</p>
                <p className="text-xs text-gray-500 mt-1 mb-3">{description}</p>
                <div className="flex items-center gap-1 text-xs font-semibold text-primary opacity-0 group-hover:opacity-100 transition">
                  Отвори <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* My orders tracking */}
        <section>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">Моите заявки</p>
          {loadingMyOrders ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : myOrders.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-gray-500 text-sm">
              Нямате подадени заявки все още.
            </div>
          ) : (
            <div className="space-y-4">
              {myOrders.map(order => {
                const step = getOrderStep(order.status, myOrdersChecked.has(order.id));
                return (
                  <div key={order.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
                      <div>
                        <p className="font-semibold text-gray-800">{order.project_name_or_number || '—'}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {order.direction || '—'} · {new Date(order.created_at).toLocaleDateString('bg-BG')}
                          {order.actual_delivery_date && (
                            <span className="ml-2 text-teal-600 font-medium">
                              · Доставено: {new Date(order.actual_delivery_date).toLocaleDateString('bg-BG')}
                            </span>
                          )}
                        </p>
                      </div>
                      <p className="text-xs font-mono text-gray-400">{order.id.slice(0, 8)}…</p>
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
                                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                                style={{
                                  backgroundColor: isCompleted || isCurrent ? color : '#F3F4F6',
                                  border: `2px solid ${color}`,
                                  color: isCompleted || isCurrent ? '#fff' : '#9CA3AF',
                                }}
                              >
                                {isCompleted ? '✓' : idx + 1}
                              </div>
                              <p className="text-xs mt-1 text-center max-w-[64px] leading-tight hidden sm:block"
                                style={{ color: isCompleted || isCurrent ? '#374151' : '#9CA3AF' }}>
                                {s.label}
                              </p>
                            </div>
                            {idx < MY_ORDERS_STEPS.length - 1 && (
                              <div className="flex-1 h-0.5 mx-1 mb-4 rounded-full"
                                style={{ backgroundColor: idx < step ? MY_ORDERS_STEPS[idx].color : '#E5E7EB' }} />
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
        </section>

      </main>
    </div>
  );
}
