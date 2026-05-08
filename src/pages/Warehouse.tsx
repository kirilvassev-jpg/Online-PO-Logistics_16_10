import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, LogOut, Save, RefreshCw, CheckCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, Order, OrderItem, OrderItemCheck } from '../lib/supabase';
import { UserAvatar } from '../components/UserAvatar';

interface WarehouseProps {
  onNavigateToCatalog: () => void;
}

type WarehouseStatus = 'Непроверено' | 'Налично в склада' | 'За поръчка';

const WAREHOUSE_STATUS_OPTIONS: WarehouseStatus[] = [
  'Непроверено',
  'Налично в склада',
  'За поръчка',
];

const WAREHOUSE_STATUS_COLORS: Record<WarehouseStatus, string> = {
  'Непроверено': 'bg-gray-50 text-gray-500 border border-gray-200',
  'Налично в склада': 'bg-green-50 text-green-700 border border-green-200',
  'За поръчка': 'bg-red-50 text-red-700 border border-red-200',
};

export function Warehouse({ onNavigateToCatalog }: WarehouseProps) {
  const { user, profile, signOut, isWarehouse } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [checksMap, setChecksMap] = useState<Record<string, OrderItemCheck[]>>({});
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [itemStatuses, setItemStatuses] = useState<Record<number, WarehouseStatus>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isWarehouse) {
      toast.error('Нямате права за достъп до тази страница.');
      onNavigateToCatalog();
      return;
    }
    loadData();
  }, [isWarehouse, onNavigateToCatalog]);

  async function loadData() {
    try {
      setLoading(true);
      const [ordersResult, checksResult] = await Promise.all([
        supabase.from('orders').select('*').order('created_at', { ascending: false }),
        supabase.from('order_item_checks').select('*'),
      ]);

      if (ordersResult.error) throw ordersResult.error;
      if (checksResult.error) throw checksResult.error;

      const orders = ordersResult.data || [];
      const checks = (checksResult.data || []) as OrderItemCheck[];

      // Group checks by order_id
      const map: Record<string, OrderItemCheck[]> = {};
      checks.forEach(c => {
        if (!map[c.order_id]) map[c.order_id] = [];
        map[c.order_id].push(c);
      });

      setOrders(orders);
      setChecksMap(map);
    } catch (err: any) {
      console.error('Error loading warehouse data:', err);
      toast.error('Грешка при зареждане: ' + err.message);
    } finally {
      setLoading(false);
    }
  }

  function openOrder(order: Order) {
    setSelectedOrder(order);
    const items = order.items || [];
    const existingChecks = checksMap[order.id] || [];
    const statuses: Record<number, WarehouseStatus> = {};
    items.forEach((_: OrderItem, idx: number) => {
      const existing = existingChecks.find(c => c.item_index === idx);
      statuses[idx] = (existing?.warehouse_status as WarehouseStatus) || 'Непроверено';
    });
    setItemStatuses(statuses);
  }

  function closeOrder() {
    setSelectedOrder(null);
    setItemStatuses({});
  }

  async function handleSave() {
    if (!selectedOrder) return;
    setSaving(true);
    const items = selectedOrder.items || [];
    const checkerName = profile?.contact_name || user?.email || '';
    const now = new Date().toISOString();

    try {
      const upserts = items.map((_: OrderItem, idx: number) => ({
        order_id: selectedOrder.id,
        item_index: idx,
        item_code: (items[idx] as any).code || (items[idx] as any).code_bora || '',
        warehouse_status: itemStatuses[idx] || 'Непроверено',
        checked_by: checkerName,
        checked_at: now,
        updated_at: now,
      }));

      const { error } = await supabase
        .from('order_item_checks')
        .upsert(upserts, { onConflict: 'order_id,item_index' });

      if (error) throw error;

      // Update local checksMap
      const updatedChecks = upserts.map(u => ({
        ...u,
        id: '',
        created_at: now,
      })) as OrderItemCheck[];
      setChecksMap(prev => ({ ...prev, [selectedOrder.id]: updatedChecks }));

      toast.success('Проверката е запазена успешно.');
      closeOrder();
    } catch (err: any) {
      console.error('Error saving checks:', err);
      toast.error('Грешка при запазване: ' + err.message);
    } finally {
      setSaving(false);
    }
  }

  function getOrderProgress(order: Order): { checked: number; total: number; available: number; toOrder: number } {
    const items = order.items || [];
    const checks = checksMap[order.id] || [];
    const total = items.length;
    const checked = checks.filter(c => c.warehouse_status !== 'Непроверено').length;
    const available = checks.filter(c => c.warehouse_status === 'Налично в склада').length;
    const toOrder = checks.filter(c => c.warehouse_status === 'За поръчка').length;
    return { checked, total, available, toOrder };
  }

  function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString('bg-BG', {
      day: '2-digit', month: '2-digit', year: 'numeric',
    });
  }

  // ─── Detail View ─────────────────────────────────────────────────────────────
  if (selectedOrder) {
    const items: OrderItem[] = selectedOrder.items || [];
    const checkedCount = Object.values(itemStatuses).filter(s => s !== 'Непроверено').length;
    const availableCount = Object.values(itemStatuses).filter(s => s === 'Налично в склада').length;
    const toOrderCount = Object.values(itemStatuses).filter(s => s === 'За поръчка').length;
    const uncheckedCount = Object.values(itemStatuses).filter(s => s === 'Непроверено').length;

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
                  <h1 className="text-2xl font-bold text-white">Склад - Проверка на наличност</h1>
                  <p className="text-sm text-gray-200 mt-1">Детайли за заявка</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <button
                  onClick={closeOrder}
                  className="bg-white/10 text-white px-4 py-2 rounded-lg font-semibold hover:bg-white/20 transition flex items-center gap-2"
                >
                  <ArrowLeft className="w-5 h-5" />
                  Назад
                </button>
                <div className="flex items-center gap-2 px-3 py-1.5 bg-white/10 rounded-lg">
                  <UserAvatar name={profile?.contact_name} email={user?.email} size="sm" />
                  <span className="text-sm font-medium text-white hidden lg:block">{profile?.contact_name || user?.email}</span>
                </div>
                <button onClick={() => signOut()} className="text-white hover:bg-white/10 p-2 rounded-lg transition" title="Изход">
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          {/* Order info */}
          <div className="bg-white rounded-xl shadow p-6 grid grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">Дата</p>
              <p className="text-gray-800">{formatDate(selectedOrder.created_at)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">Направление</p>
              <p className="text-gray-800">{selectedOrder.direction || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">Заявител</p>
              <p className="text-gray-800">{selectedOrder.applicant_full_name || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">Обект / Възлагане</p>
              <p className="text-gray-800">{selectedOrder.project_name_or_number || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">Фирма</p>
              <p className="text-gray-800">{selectedOrder.company_name || '—'}</p>
            </div>
          </div>

          {/* Progress summary */}
          <div className="bg-white rounded-xl shadow p-6 flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-gray-400" />
              <span className="text-sm text-gray-600">Прогрес: <strong>{checkedCount}/{items.length}</strong> проверени</span>
            </div>
            <span className="px-3 py-1 rounded-full text-sm font-semibold bg-green-100 text-green-700">{availableCount} налични</span>
            <span className="px-3 py-1 rounded-full text-sm font-semibold bg-red-100 text-red-700">{toOrderCount} за поръчка</span>
            <span className="px-3 py-1 rounded-full text-sm font-semibold bg-gray-100 text-gray-600">{uncheckedCount} непроверени</span>
            <div className="ml-auto">
              <button
                onClick={handleSave}
                disabled={saving}
                className="btn-3d btn-gradient-success text-white px-5 py-2 rounded-lg font-semibold transition flex items-center gap-2 disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Запазване...' : 'Запази проверката'}
              </button>
            </div>
          </div>

          {/* Materials table */}
          <div className="bg-white rounded-xl shadow overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-bold text-gray-800">Материали</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm table-striped">
                <thead className="bg-blue-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">#</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">Код</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">Наименование</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">М.Е.</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-blue-700 uppercase tracking-wider">Кол.</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">Статус склад</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {items.map((item: OrderItem, idx: number) => {
                    const status = itemStatuses[idx] || 'Непроверено';
                    return (
                      <tr key={idx} className="transition">
                        <td className="px-4 py-3 text-gray-400 text-xs">{idx + 1}</td>
                        <td className="px-4 py-3 font-mono text-gray-700">
                          {(item as any).code || (item as any).code_bora || '—'}
                        </td>
                        <td className="px-4 py-3 text-gray-800">{item.name}</td>
                        <td className="px-4 py-3 text-gray-600">{item.unit}</td>
                        <td className="px-4 py-3 text-right font-semibold text-gray-800">{item.quantity}</td>
                        <td className="px-4 py-3">
                          <div className="flex gap-1 flex-wrap">
                            <button
                              onClick={() => setItemStatuses(prev => ({ ...prev, [idx]: 'Налично в склада' }))}
                              className={`px-2 py-1 rounded-full text-xs font-semibold transition ${
                                status === 'Налично в склада'
                                  ? 'bg-green-500 text-white shadow-sm'
                                  : 'bg-green-50 text-green-700 hover:bg-green-100'
                              }`}
                            >
                              Налично
                            </button>
                            <button
                              onClick={() => setItemStatuses(prev => ({ ...prev, [idx]: 'За поръчка' }))}
                              className={`px-2 py-1 rounded-full text-xs font-semibold transition ${
                                status === 'За поръчка'
                                  ? 'bg-red-500 text-white shadow-sm'
                                  : 'bg-red-50 text-red-700 hover:bg-red-100'
                              }`}
                            >
                              За поръчка
                            </button>
                            <button
                              onClick={() => setItemStatuses(prev => ({ ...prev, [idx]: 'Непроверено' }))}
                              className={`px-2 py-1 rounded-full text-xs font-semibold transition ${
                                status === 'Непроверено'
                                  ? 'bg-gray-400 text-white shadow-sm'
                                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                              }`}
                            >
                              Непроверено
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ─── Orders List View ─────────────────────────────────────────────────────────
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
                <h1 className="text-2xl font-bold text-white">Склад - Проверка на наличност</h1>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button
                onClick={onNavigateToCatalog}
                className="bg-white/10 text-white px-4 py-2 rounded-lg font-semibold hover:bg-white/20 transition flex items-center gap-2"
              >
                <ArrowLeft className="w-5 h-5" />
                Каталог
              </button>
              <button
                onClick={loadData}
                className="bg-white/10 text-white px-4 py-2 rounded-lg hover:bg-white/20 transition"
                title="Обнови"
              >
                <RefreshCw className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 px-3 py-1.5 bg-white/10 rounded-lg">
                <UserAvatar name={profile?.contact_name} email={user?.email} size="sm" />
                <span className="text-sm font-medium text-white hidden lg:block">{profile?.contact_name || user?.email}</span>
              </div>
              <button onClick={() => signOut()} className="text-white hover:bg-white/10 p-2 rounded-lg transition" title="Изход">
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-accent mb-4"></div>
              <p className="text-gray-600">Зареждане...</p>
            </div>
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-20 text-gray-500">Няма намерени заявки.</div>
        ) : (
          <div className="bg-white rounded-xl shadow overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm table-striped">
                <thead className="bg-blue-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">OrderId</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">Дата</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">Направление</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">Заявител</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">Обект</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-blue-700 uppercase tracking-wider">Брой арт.</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-blue-700 uppercase tracking-wider">Статус проверка</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {orders.map(order => {
                    const { checked, total, available, toOrder } = getOrderProgress(order);
                    const allChecked = total > 0 && checked === total;
                    const borderColor = total === 0 ? '#9CA3AF'
                      : checked === 0 ? '#9CA3AF'
                      : allChecked && toOrder === 0 ? '#4CAF50'
                      : allChecked ? '#FF9800'
                      : '#FF9800';
                    return (
                      <tr
                        key={order.id}
                        className="transition cursor-pointer"
                        style={{ borderLeft: `4px solid ${borderColor}` }}
                      >
                        <td className="px-4 py-3 font-mono text-xs text-gray-500">{order.id.slice(0, 8)}…</td>
                        <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{formatDate(order.created_at)}</td>
                        <td className="px-4 py-3 text-gray-700">{order.direction || '—'}</td>
                        <td className="px-4 py-3 text-gray-700">{order.applicant_full_name || '—'}</td>
                        <td className="px-4 py-3 text-gray-700">{order.project_name_or_number || '—'}</td>
                        <td className="px-4 py-3 text-center text-gray-700">{total}</td>
                        <td className="px-4 py-3 min-w-[160px]">
                          {total === 0 ? (
                            <span className="text-gray-400 text-xs">—</span>
                          ) : (
                            <div className="space-y-1.5">
                              {/* Progress bar */}
                              <div className="flex items-center gap-2">
                                <div className="flex-1 bg-gray-100 rounded-full h-2 overflow-hidden">
                                  <div
                                    className="h-2 rounded-full transition-all duration-500"
                                    style={{
                                      width: total > 0 ? `${Math.round((checked / total) * 100)}%` : '0%',
                                      background: allChecked ? '#16A34A' : '#F59E0B',
                                    }}
                                  />
                                </div>
                                <span className="text-xs font-semibold text-gray-500 whitespace-nowrap">
                                  {checked}/{total}
                                </span>
                              </div>
                              {/* Status pills */}
                              {allChecked ? (
                                <div className="flex gap-1 flex-wrap">
                                  {available > 0 && (
                                    <span className="px-1.5 py-0.5 rounded-full text-xs font-semibold bg-green-50 text-green-700">
                                      ✓ {available} нал.
                                    </span>
                                  )}
                                  {toOrder > 0 && (
                                    <span className="px-1.5 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-700">
                                      {toOrder} за пор.
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <p className="text-xs text-gray-400">
                                  {checked === 0 ? 'Непроверена' : 'В процес'}
                                </p>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => openOrder(order)}
                            className="text-accent hover:text-accent/80 font-semibold flex items-center gap-1 ml-auto"
                          >
                            Провери <ArrowRight className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
