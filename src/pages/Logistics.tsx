import { useState, useEffect } from 'react';
import { ArrowLeft, ArrowRight, LogOut, User, Download, Save, RefreshCw } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, Order, OrderItem, OrderItemCheck } from '../lib/supabase';
import ExcelJS from 'exceljs';

interface LogisticsProps {
  onNavigateToCatalog: () => void;
}

type LogisticsStatus = 'Нова' | 'В обработка' | 'Заявена към доставчик' | 'Приключена';

const STATUS_OPTIONS: LogisticsStatus[] = [
  'Нова',
  'В обработка',
  'Заявена към доставчик',
  'Приключена',
];

const STATUS_COLORS: Record<LogisticsStatus, string> = {
  'Нова': 'bg-blue-100 text-blue-800',
  'В обработка': 'bg-yellow-100 text-yellow-800',
  'Заявена към доставчик': 'bg-orange-100 text-orange-800',
  'Приключена': 'bg-green-100 text-green-800',
};

interface ItemState {
  toOrder: boolean;
  inStock: boolean;
}

const WAREHOUSE_STATUS_COLORS: Record<string, string> = {
  'Непроверено': 'bg-gray-100 text-gray-500',
  'Налично в склада': 'bg-green-100 text-green-700',
  'За поръчка': 'bg-red-100 text-red-700',
};

export function Logistics({ onNavigateToCatalog }: LogisticsProps) {
  const { user, profile, signOut, isLogistics } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [itemStates, setItemStates] = useState<Record<number, ItemState>>({});
  const [orderChecks, setOrderChecks] = useState<OrderItemCheck[]>([]);
  const [currentStatus, setCurrentStatus] = useState<string>('');
  const [savingStatus, setSavingStatus] = useState(false);

  useEffect(() => {
    if (!isLogistics) {
      alert('Нямате права за достъп до тази страница.');
      onNavigateToCatalog();
      return;
    }
    loadOrders();
  }, [isLogistics, onNavigateToCatalog]);

  async function loadOrders() {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Supabase error details:', JSON.stringify(error));
        throw error;
      }

      console.log('Orders loaded:', data);
      setOrders(data || []);
    } catch (err) {
      console.error('Full error:', JSON.stringify(err));
      alert('Грешка при зареждане на заявките');
    } finally {
      setLoading(false);
    }
  }

  function openOrder(order: Order) {
    setSelectedOrder(order);
    const items = order.items || [];
    const states: Record<number, ItemState> = {};
    items.forEach((_: OrderItem, idx: number) => {
      states[idx] = { toOrder: true, inStock: false };
    });
    setItemStates(states);
    setCurrentStatus(mapStatusToLogistics(order.status));
    // Load warehouse checks for this order
    supabase
      .from('order_item_checks')
      .select('*')
      .eq('order_id', order.id)
      .then(({ data }) => setOrderChecks((data || []) as OrderItemCheck[]));
  }

  function closeOrder() {
    setSelectedOrder(null);
    setItemStates({});
    setOrderChecks([]);
  }

  function mapStatusToLogistics(status: string): LogisticsStatus {
    switch (status) {
      case 'pending': return 'Нова';
      case 'processing': return 'В обработка';
      case 'completed': return 'Приключена';
      case 'cancelled': return 'Приключена';
      default:
        if (STATUS_OPTIONS.includes(status as LogisticsStatus)) {
          return status as LogisticsStatus;
        }
        return 'Нова';
    }
  }

  function mapStatusFromLogistics(status: string): string {
    switch (status) {
      case 'Нова': return 'pending';
      case 'В обработка': return 'processing';
      case 'Заявена към доставчик': return 'processing';
      case 'Приключена': return 'completed';
      default: return 'pending';
    }
  }

  async function handleSaveStatus() {
    if (!selectedOrder) return;
    setSavingStatus(true);
    try {
      const { error } = await supabase
        .from('orders')
        .update({
          status: mapStatusFromLogistics(currentStatus),
          updated_at: new Date().toISOString(),
        })
        .eq('id', selectedOrder.id);

      if (error) throw error;

      setOrders(prev =>
        prev.map(o =>
          o.id === selectedOrder.id
            ? { ...o, status: mapStatusFromLogistics(currentStatus) as Order['status'], updated_at: new Date().toISOString() }
            : o
        )
      );
      setSelectedOrder(prev => prev ? { ...prev, status: mapStatusFromLogistics(currentStatus) as Order['status'] } : null);
      alert('Статусът е запазен успешно.');
    } catch (error: any) {
      console.error('Error saving status:', error);
      alert('Грешка при запазване на статуса: ' + error.message);
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleGenerateExcel() {
    if (!selectedOrder) return;
    const items = selectedOrder.items || [];

    // Filter: if warehouse checks exist, use only "За поръчка" items;
    // otherwise fall back to the "За заявяване" checkbox
    const hasChecks = orderChecks.length > 0;
    const checkedItems = items.filter((_: OrderItem, idx: number) => {
      if (hasChecks) {
        const check = orderChecks.find(c => c.item_index === idx);
        return check?.warehouse_status === 'За поръчка';
      }
      return itemStates[idx]?.toOrder;
    });

    if (checkedItems.length === 0) {
      alert(hasChecks
        ? 'Няма материали със статус "За поръчка" от склада.'
        : 'Няма маркирани материали за заявяване.');
      return;
    }

    try {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Заявка към доставчик');

      sheet.columns = [
        { header: 'Код БОРА', key: 'code_bora', width: 16 },
        { header: 'Наименование', key: 'name', width: 40 },
        { header: 'Мерна единица', key: 'unit', width: 14 },
        { header: 'Количество', key: 'quantity', width: 12 },
        { header: 'Код СВ', key: 'code_sv', width: 14 },
        { header: 'Наименование СВ', key: 'name_sv', width: 40 },
        { header: 'Налично в склада', key: 'in_stock', width: 18 },
      ];

      // Style header row
      const headerRow = sheet.getRow(1);
      headerRow.eachCell(cell => {
        cell.font = { bold: true };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1A3C6E' } };
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      });

      checkedItems.forEach((item: OrderItem) => {
        // Find original index
        const inStockIdx = items.indexOf(item);
        sheet.addRow({
          code_bora: (item as any).code || (item as any).code_bora || '',
          name: item.name || '',
          unit: item.unit || '',
          quantity: item.quantity || '',
          code_sv: (item as any).code_sv || '',
          name_sv: (item as any).name_sv || '',
          in_stock: itemStates[inStockIdx]?.inStock ? 'Да' : 'Не',
        });
      });

      // Meta info on a second sheet
      const metaSheet = workbook.addWorksheet('Информация за заявка');
      metaSheet.addRow(['OrderId', selectedOrder.id]);
      metaSheet.addRow(['Дата', new Date(selectedOrder.created_at).toLocaleDateString('bg-BG')]);
      metaSheet.addRow(['Направление', selectedOrder.direction || '']);
      metaSheet.addRow(['Обект/Възлагане', selectedOrder.project_name_or_number || '']);
      metaSheet.addRow(['Заявител', selectedOrder.applicant_full_name || '']);
      metaSheet.addRow(['Фирма', selectedOrder.company_name || '']);
      metaSheet.addRow(['Статус', currentStatus]);

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Заявка-към-доставчик-${selectedOrder.id.slice(0, 8)}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('Excel generation error:', err);
      alert('Грешка при генериране на Excel: ' + err.message);
    }
  }

  function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString('bg-BG', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  // ─── Detail View ────────────────────────────────────────────────────────────
  if (selectedOrder) {
    const items: OrderItem[] = selectedOrder.items || [];
    return (
      <div className="min-h-screen bg-gray-50">
        <header className="bg-primary shadow-lg sticky top-0 z-30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="bg-white rounded-lg px-3 py-1 flex items-center justify-center" style={{ height: '50px' }}>
                  <img src="/raicommerce-logo.webp" alt="Raicommerce Construction" style={{ height: '40px', width: 'auto' }} className="object-contain" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-white">Обработка на заявки</h1>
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
                <div className="flex items-center gap-3 px-4 py-2 bg-white/10 rounded-lg">
                  <User className="w-5 h-5 text-white" />
                  <span className="text-sm font-medium text-white">
                    {profile?.contact_name || user?.email}
                  </span>
                </div>
                <button
                  onClick={() => signOut()}
                  className="text-white hover:bg-white/10 p-3 rounded-lg transition"
                  title="Изход"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          {/* Order summary */}
          <div className="bg-white rounded-xl shadow p-6 grid grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">OrderId</p>
              <p className="font-mono text-sm text-gray-800 break-all">{selectedOrder.id}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">Дата</p>
              <p className="text-gray-800">{formatDate(selectedOrder.created_at)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">Направление</p>
              <p className="text-gray-800">{selectedOrder.direction || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">Обект / Възлагане</p>
              <p className="text-gray-800">{selectedOrder.project_name_or_number || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">Заявител</p>
              <p className="text-gray-800">{selectedOrder.applicant_full_name || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">Фирма</p>
              <p className="text-gray-800">{selectedOrder.company_name || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">Брой артикули</p>
              <p className="text-gray-800">{items.length}</p>
            </div>
          </div>

          {/* Status + actions */}
          <div className="bg-white rounded-xl shadow p-6 flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-3">
              <label className="text-sm font-semibold text-gray-700">Статус:</label>
              <select
                value={currentStatus}
                onChange={e => setCurrentStatus(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent bg-white"
              >
                {STATUS_OPTIONS.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <button
              onClick={handleSaveStatus}
              disabled={savingStatus}
              className="bg-primary text-white px-5 py-2 rounded-lg font-semibold hover:bg-primary/90 transition flex items-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {savingStatus ? 'Запазване...' : 'Запази статус'}
            </button>
            <button
              onClick={handleGenerateExcel}
              className="bg-accent text-white px-5 py-2 rounded-lg font-semibold hover:bg-accent/90 transition flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Генерирай към доставчик
            </button>
          </div>

          {/* Warehouse summary */}
          {orderChecks.length > 0 && (() => {
            const available = orderChecks.filter(c => c.warehouse_status === 'Налично в склада').length;
            const toOrder = orderChecks.filter(c => c.warehouse_status === 'За поръчка').length;
            const unchecked = items.length - orderChecks.filter(c => c.warehouse_status !== 'Непроверено').length;
            return (
              <div className="bg-white rounded-xl shadow p-4 flex flex-wrap gap-4 items-center">
                <span className="text-sm font-semibold text-gray-600">Склад:</span>
                <span className="px-3 py-1 rounded-full text-sm font-semibold bg-green-100 text-green-700">{available} налични</span>
                <span className="px-3 py-1 rounded-full text-sm font-semibold bg-red-100 text-red-700">{toOrder} за поръчка</span>
                <span className="px-3 py-1 rounded-full text-sm font-semibold bg-gray-100 text-gray-500">{unchecked} непроверени</span>
              </div>
            );
          })()}

          {/* Materials table */}
          <div className="bg-white rounded-xl shadow overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-bold text-gray-800">Материали</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">За заявяване</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Статус склад</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Код</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Наименование</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Мерна единица</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Количество</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {items.map((item: OrderItem, idx: number) => {
                    const check = orderChecks.find(c => c.item_index === idx);
                    const warehouseStatus = check?.warehouse_status || 'Непроверено';
                    return (
                      <tr key={idx} className={itemStates[idx]?.toOrder ? '' : 'opacity-50'}>
                        <td className="px-4 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={itemStates[idx]?.toOrder ?? true}
                            onChange={e =>
                              setItemStates(prev => ({
                                ...prev,
                                [idx]: { ...prev[idx], toOrder: e.target.checked },
                              }))
                            }
                            className="w-4 h-4 accent-accent cursor-pointer"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded-full text-xs font-semibold ${WAREHOUSE_STATUS_COLORS[warehouseStatus] || 'bg-gray-100 text-gray-500'}`}>
                            {warehouseStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-gray-700">
                          {(item as any).code || (item as any).code_bora || '—'}
                        </td>
                        <td className="px-4 py-3 text-gray-800">{item.name}</td>
                        <td className="px-4 py-3 text-gray-600">{item.unit}</td>
                        <td className="px-4 py-3 text-right font-semibold text-gray-800">{item.quantity}</td>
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

  // ─── Orders List View ────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-primary shadow-lg sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="bg-white rounded-lg px-3 py-1 flex items-center justify-center" style={{ height: '50px' }}>
                <img src="/raicommerce-logo.webp" alt="Raicommerce Construction" style={{ height: '40px', width: 'auto' }} className="object-contain" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white">Обработка на заявки</h1>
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
                onClick={loadOrders}
                className="bg-white/10 text-white px-4 py-2 rounded-lg hover:bg-white/20 transition"
                title="Обнови"
              >
                <RefreshCw className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-3 px-4 py-2 bg-white/10 rounded-lg">
                <User className="w-5 h-5 text-white" />
                <span className="text-sm font-medium text-white">
                  {profile?.contact_name || user?.email}
                </span>
              </div>
              <button
                onClick={() => signOut()}
                className="text-white hover:bg-white/10 p-3 rounded-lg transition"
                title="Изход"
              >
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
              <p className="text-gray-600">Зареждане на заявки...</p>
            </div>
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-20 text-gray-500">Няма намерени заявки.</div>
        ) : (
          <div className="bg-white rounded-xl shadow overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">OrderId</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Дата</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Направление</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Обект / Възлагане</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Заявител</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Брой артикули</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Статус</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {orders.map(order => {
                    const logStatus = mapStatusToLogistics(order.status);
                    return (
                      <tr key={order.id} className="hover:bg-gray-50 transition">
                        <td className="px-4 py-3 font-mono text-xs text-gray-500">{order.id.slice(0, 8)}…</td>
                        <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{formatDate(order.created_at)}</td>
                        <td className="px-4 py-3 text-gray-700">{order.direction || '—'}</td>
                        <td className="px-4 py-3 text-gray-700">{order.project_name_or_number || '—'}</td>
                        <td className="px-4 py-3 text-gray-700">{order.applicant_full_name || '—'}</td>
                        <td className="px-4 py-3 text-center text-gray-700">{(order.items || []).length}</td>
                        <td className="px-4 py-3 text-center">
                          <span className={`px-2 py-1 rounded-full text-xs font-semibold ${STATUS_COLORS[logStatus]}`}>
                            {logStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => openOrder(order)}
                            className="text-accent hover:text-accent/80 font-semibold flex items-center gap-1 ml-auto"
                          >
                            Отвори <ArrowRight className="w-4 h-4" />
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
