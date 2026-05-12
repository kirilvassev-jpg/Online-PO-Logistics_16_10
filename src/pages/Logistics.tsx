import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, LogOut, Download, Save, RefreshCw, X, Check, Bell } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, Order, OrderItem, OrderItemCheck, OrderStatusHistory } from '../lib/supabase';
import { UserAvatar } from '../components/UserAvatar';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

const LOG_PAGE_SIZE = 30;

type LogisticsStatus = 'Нова' | 'В обработка' | 'Заявена към доставчик' | 'Доставена' | 'Приключена';

const STATUS_OPTIONS: LogisticsStatus[] = [
  'Нова',
  'В обработка',
  'Заявена към доставчик',
  'Доставена',
  'Приключена',
];

const STATUS_COLORS: Record<LogisticsStatus, string> = {
  'Нова': 'bg-blue-50 text-blue-700 border border-blue-200',
  'В обработка': 'bg-orange-50 text-orange-700 border border-orange-200',
  'Заявена към доставчик': 'bg-purple-50 text-purple-700 border border-purple-200',
  'Доставена': 'bg-teal-50 text-teal-700 border border-teal-200',
  'Приключена': 'bg-green-50 text-green-700 border border-green-200',
};

const STATUS_LEFT_BORDER: Record<LogisticsStatus, string> = {
  'Нова': '#2196F3',
  'В обработка': '#FF9800',
  'Заявена към доставчик': '#9C27B0',
  'Доставена': '#0D9488',
  'Приключена': '#4CAF50',
};

interface ItemState {
  toOrder: boolean;
  inStock: boolean;
}

const WAREHOUSE_STATUS_COLORS: Record<string, string> = {
  'Непроверено': 'bg-gray-50 text-gray-500 border border-gray-200',
  'Налично в склада': 'bg-green-50 text-green-700 border border-green-200',
  'За поръчка': 'bg-red-50 text-red-700 border border-red-200',
};

export function Logistics() {
  const navigate = useNavigate();
  const { user, profile, signOut, isLogistics } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [itemStates, setItemStates] = useState<Record<number, ItemState>>({});
  const [orderChecks, setOrderChecks] = useState<OrderItemCheck[]>([]);
  const [currentStatus, setCurrentStatus] = useState<string>('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [generatingExcel, setGeneratingExcel] = useState(false);
  const [showPoModal, setShowPoModal] = useState(false);
  const [logisticsStaff, setLogisticsStaff] = useState<{id:string,contact_name:string,email:string,phone:string}[]>([]);
  const [assignedTo, setAssignedTo] = useState<string>('');
  const [poDeliveryDate, setPoDeliveryDate] = useState('');
  const [poDesiredDate, setPoDesiredDate] = useState('');
  const [poPaymentTerms, setPoPaymentTerms] = useState('съгласно договор');

  // PO form fields
  const [poSupplierContact, setPoSupplierContact] = useState('');
  const [poSupplierGender, setPoSupplierGender] = useState<'г-н' | 'г-жа'>('г-н');
  const [poSupplierPhone, setPoSupplierPhone] = useState('');
  const [poSupplierEmail, setPoSupplierEmail] = useState('');
  const [poSupplierCompany, setPoSupplierCompany] = useState('');
  const [poSupplierRef, setPoSupplierRef] = useState('');
  const [poLogisticsContact, setPoLogisticsContact] = useState('');
  const [poLogisticsTitle, setPoLogisticsTitle] = useState('');
  const [poLogisticsPhone, setPoLogisticsPhone] = useState('');
  const [poLogisticsEmail, setPoLogisticsEmail] = useState('');
  const [statusHistory, setStatusHistory] = useState<OrderStatusHistory[]>([]);
  const [actualDeliveryDate, setActualDeliveryDate] = useState('');

  async function handleAssignedTo(staffId: string) {
    setAssignedTo(staffId);
    await supabase.from('orders').update({ assigned_to: staffId || null }).eq('id', selectedOrder!.id);
    setOrders(prev => prev.map(o => o.id === selectedOrder!.id ? { ...o, assigned_to: staffId } : o));
  }

  function openPoModal() {
    setPoLogisticsContact(profile?.contact_name || '');
    setPoLogisticsTitle(profile?.position || '');
    setPoLogisticsPhone(profile?.phone || '');
    setPoLogisticsEmail(user?.email || '');
    setPoDeliveryDate(selectedOrder?.delivery_date?.split('T')[0] || '');
    setPoDesiredDate(selectedOrder?.desired_date || '');
    setPoPaymentTerms(selectedOrder?.payment_terms || 'съгласно договор');
    setShowPoModal(true);
  }

  const [todayChecked, setTodayChecked] = useState(0);
  const [todayGenerated, setTodayGenerated] = useState(0);
  const [statusFilter, setStatusFilter] = useState<LogisticsStatus | 'pending' | null>(null);
  const [allOrderChecks, setAllOrderChecks] = useState<Record<string, string[]>>({});
  const [newOrdersBadge, setNewOrdersBadge] = useState(0);
  const knownOrderIdsRef = useRef<Set<string> | null>(null);
  const offsetRef = useRef(0);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [orderStats, setOrderStats] = useState({ total: 0, pending: 0, ordered: 0, completed: 0 });
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // Зареди служители от логистиката
  useEffect(() => {
    supabase
      .from('profiles')
      .select('id, contact_name, email, phone')
      .in('role', ['admin', 'logistics'])
      .order('contact_name')
      .then(({ data }) => { if (data) setLogisticsStaff(data); });
  }, []);

  // Задай assigned_to при отваряне на заявка
  useEffect(() => {
    if (selectedOrder) setAssignedTo(selectedOrder.assigned_to || '');
  }, [selectedOrder]);

  useEffect(() => {
    if (!isLogistics) {
      toast.error('Нямате права за достъп до тази страница.');
      navigate('/catalog');
      return;
    }
    loadStats();
  }, [isLogistics]);

  // Reload orders when isLogistics becomes true or statusFilter changes (server-side filter)
  useEffect(() => {
    if (!isLogistics) return;
    offsetRef.current = 0;
    loadOrders(true);
  }, [isLogistics, statusFilter]);

  // IntersectionObserver for infinite scroll
  useEffect(() => {
    if (!sentinelRef.current || !hasMore || loadingMore) return;
    const observer = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) loadOrders(false); },
      { rootMargin: '300px' }
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, loadingMore]);

  // Request notification permission and subscribe to new orders
  useEffect(() => {
    if (!isLogistics) return;

    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    const channel = supabase
      .channel('logistics-new-orders')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'orders' },
        (payload) => {
          const newOrder = payload.new as Order;
          if (knownOrderIdsRef.current && !knownOrderIdsRef.current.has(newOrder.id)) {
            knownOrderIdsRef.current.add(newOrder.id);
            setNewOrdersBadge(prev => prev + 1);
            if ('Notification' in window && Notification.permission === 'granted') {
              const items = (newOrder.items || []).length;
              const notif = new Notification('Нова заявка!', {
                body: `${newOrder.applicant_full_name || 'Непознат'} — ${items} арт. | ${newOrder.project_name_or_number || ''}`,
                icon: '/raicommerce-logo.webp',
                badge: '/raicommerce-logo.webp',
                tag: `order-${newOrder.id}`,
              } as NotificationOptions);
              notif.onclick = () => {
                window.focus();
                setNewOrdersBadge(0);
              };
            }
            loadStats();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isLogistics]);

  // Update document title with badge count
  useEffect(() => {
    if (newOrdersBadge > 0) {
      document.title = `(${newOrdersBadge}) Нова заявка | Логистика`;
    } else {
      document.title = 'Логистика';
    }
    return () => { document.title = 'Логистика'; };
  }, [newOrdersBadge]);

  function getWarehouseSubStatus(orderId: string): string | null {
    const statuses = allOrderChecks[orderId];
    if (!statuses || statuses.length === 0) return null;
    const checked = statuses.filter(s => s !== 'Непроверено');
    if (checked.length === 0) return null;
    const hasInStock = checked.some(s => s === 'Налично в склада');
    const hasToOrder = checked.some(s => s === 'За поръчка');
    if (hasInStock && hasToOrder) return 'Склад + поръчка';
    if (hasInStock) return 'Налични от склад';
    if (hasToOrder) return 'За поръчка към доставчик';
    return null;
  }

  async function loadStats() {
    try {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const [allOrdersRes, checksRes, allChecksRes] = await Promise.all([
        supabase.from('orders').select('id, status'),
        supabase.from('order_item_checks').select('order_id').gte('checked_at', todayStart.toISOString()),
        supabase.from('order_item_checks').select('order_id, warehouse_status'),
      ]);

      if (allOrdersRes.error) throw allOrdersRes.error;

      const allOrders = allOrdersRes.data || [];

      // Keep knownOrderIdsRef up to date for realtime new-order detection
      if (knownOrderIdsRef.current === null) {
        knownOrderIdsRef.current = new Set(allOrders.map((o: any) => o.id));
      } else {
        allOrders.forEach((o: any) => knownOrderIdsRef.current!.add(o.id));
      }

      // Compute dashboard stats
      const pending = allOrders.filter((o: any) => {
        const s = mapStatusToLogistics(o.status);
        return s === 'Нова' || s === 'В обработка';
      }).length;
      const ordered = allOrders.filter((o: any) =>
        mapStatusToLogistics(o.status) === 'Заявена към доставчик'
      ).length;
      const completed = allOrders.filter((o: any) =>
        mapStatusToLogistics(o.status) === 'Приключена'
      ).length;

      setOrderStats({ total: allOrders.length, pending, ordered, completed });
      setTodayGenerated(ordered);

      // Today's checked
      const checkedOrderIds = new Set((checksRes.data || []).map((r: any) => r.order_id));
      setTodayChecked(checkedOrderIds.size);

      // All warehouse checks grouped by order_id
      const checksMap: Record<string, string[]> = {};
      for (const row of (allChecksRes.data || [])) {
        if (!checksMap[row.order_id]) checksMap[row.order_id] = [];
        checksMap[row.order_id].push(row.warehouse_status);
      }
      setAllOrderChecks(checksMap);
    } catch (err) {
      console.error('Error loading stats:', JSON.stringify(err));
    }
  }

  async function loadOrders(reset = false) {
    try {
      if (reset) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      const from = offsetRef.current;
      const to = from + LOG_PAGE_SIZE - 1;

      let query = supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false })
        .range(from, to);

      // Server-side status filter
      if (statusFilter === 'pending') {
        // Exclude known "done" statuses — covers old ('pending','processing') AND BG string variants
        query = query.not('status', 'in', '("completed","cancelled","Заявена към доставчик","Приключена")');
      } else if (statusFilter === 'Заявена към доставчик') {
        query = query.eq('status', 'Заявена към доставчик');
      } else if (statusFilter === 'Приключена') {
        query = query.in('status', ['completed', 'cancelled', 'Приключена']);
      }

      const { data, error } = await query;
      if (error) throw error;

      const results = data || [];
      if (reset) {
        setOrders(results);
      } else {
        setOrders(prev => [...prev, ...results]);
      }
      offsetRef.current = from + results.length;
      setHasMore(results.length === LOG_PAGE_SIZE);
    } catch (err) {
      console.error('Full error:', JSON.stringify(err));
      toast.error('Грешка при зареждане на заявките');
    } finally {
      setLoading(false);
      setLoadingMore(false);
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
    setActualDeliveryDate(order.actual_delivery_date || '');
    // Load warehouse checks and status history for this order
    supabase
      .from('order_item_checks')
      .select('*')
      .eq('order_id', order.id)
      .then(({ data }) => setOrderChecks((data || []) as OrderItemCheck[]));
    supabase
      .from('order_status_history')
      .select('*')
      .eq('order_id', order.id)
      .order('changed_at', { ascending: true })
      .then(({ data }) => setStatusHistory((data || []) as OrderStatusHistory[]));
  }

  function closeOrder() {
    setSelectedOrder(null);
    setItemStates({});
    setOrderChecks([]);
    setStatusHistory([]);
    setActualDeliveryDate('');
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
      case 'Заявена към доставчик': return 'Заявена към доставчик';
      case 'Доставена': return 'Доставена';
      case 'Приключена': return 'completed';
      default: return 'pending';
    }
  }

  async function handleSaveStatus() {
    if (!selectedOrder) return;
    setSavingStatus(true);
    const fromStatus = mapStatusToLogistics(selectedOrder.status);
    const toStatus = currentStatus;
    const newDbStatus = mapStatusFromLogistics(currentStatus);
    try {
      const updatePayload: Record<string, any> = {
        status: newDbStatus,
        updated_at: new Date().toISOString(),
      };
      if (currentStatus === 'Доставена' && actualDeliveryDate) {
        updatePayload.actual_delivery_date = actualDeliveryDate;
      }
      const { error } = await supabase
        .from('orders')
        .update(updatePayload)
        .eq('id', selectedOrder.id);

      if (error) throw error;

      // Record status history
      if (fromStatus !== toStatus) {
        const { data: historyRow, error: histError } = await supabase
          .from('order_status_history')
          .insert({
            order_id: selectedOrder.id,
            from_status: fromStatus,
            to_status: toStatus,
            changed_by: user?.id || null,
            changed_by_name: profile?.contact_name || user?.email || '',
          })
          .select()
          .single();
        if (!histError && historyRow) {
          setStatusHistory(prev => [...prev, historyRow as OrderStatusHistory]);
        }
      }

      const updatedOrder = {
        ...selectedOrder,
        status: newDbStatus as Order['status'],
        updated_at: new Date().toISOString(),
        ...(currentStatus === 'Доставена' && actualDeliveryDate ? { actual_delivery_date: actualDeliveryDate } : {}),
      };
      setOrders(prev => prev.map(o => o.id === selectedOrder.id ? updatedOrder : o));
      setSelectedOrder(updatedOrder);
      toast.success('Статусът е запазен успешно.');

      // Send email notification to client when status is 'Доставена'
      if (currentStatus === 'Доставена') {
        fetch(`${SUPABASE_URL}/functions/v1/notify-status-change`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            order_id: selectedOrder.id,
            new_status: 'Доставена',
            actual_delivery_date: actualDeliveryDate || undefined,
          }),
        }).catch(e => console.warn('Notify email failed (non-critical):', e));
      }
    } catch (error: any) {
      console.error('Error saving status:', error);
      toast.error('Грешка при запазване на статуса: ' + error.message);
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleGenerateExcel() {
    if (!selectedOrder) return;
    const items = selectedOrder.items || [];

    const hasChecks = orderChecks.length > 0;
    const checkedItems = items.filter((_: OrderItem, idx: number) => {
      if (hasChecks) {
        const check = orderChecks.find(c => c.item_index === idx);
        return check?.warehouse_status === 'За поръчка';
      }
      return itemStates[idx]?.toOrder;
    });

    if (checkedItems.length === 0) {
      toast.error(hasChecks
        ? 'Няма материали със статус "За поръчка" от склада.'
        : 'Няма маркирани материали за заявяване.');
      return;
    }

    setGeneratingExcel(true);
    setShowPoModal(false);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { toast.error('Моля, влезте отново.'); return; }

      const payload = {
        order_id: selectedOrder.id,
        supplier_contact: poSupplierContact,
        supplier_gender: poSupplierGender,
        supplier_phone: poSupplierPhone,
        supplier_email: poSupplierEmail,
        supplier_company: poSupplierCompany,
        supplier_ref: poSupplierRef,
        logistics_contact: poLogisticsContact,
        logistics_title: poLogisticsTitle,
        logistics_phone: poLogisticsPhone,
        logistics_email: poLogisticsEmail,
        items: checkedItems.map((item: OrderItem) => ({
          name: item.name || '',
          unit: item.unit || '',
          quantity: item.quantity || 0,
        })),
        delivery_address: selectedOrder.delivery_address || '',
        delivery_date: poDeliveryDate || '',
        payment_terms: poPaymentTerms || '',
        desired_date: poDesiredDate || '',
      };

      const response = await fetch(`${SUPABASE_URL}/functions/v1/generate-po`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Грешка при генериране');

      // Save supplier company on the order if provided
      if (poSupplierCompany) {
        await supabase
          .from('orders')
          .update({ supplier_company: poSupplierCompany })
          .eq('id', selectedOrder.id);
        setOrders(prev => prev.map(o =>
          o.id === selectedOrder.id ? { ...o, supplier_company: poSupplierCompany } : o
        ));
        setSelectedOrder(prev => prev ? { ...prev, supplier_company: poSupplierCompany } : null);
      }

      const byteChars = atob(result.excelFile);
      const byteArr = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) byteArr[i] = byteChars.charCodeAt(i);
      const blob = new Blob([byteArr], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = result.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('Excel generation error:', err);
      toast.error('Грешка при генериране на Excel: ' + err.message);
    } finally {
      setGeneratingExcel(false);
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
      <div className="min-h-screen bg-page-bg">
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
                <div className="flex items-center gap-2 px-3 py-1.5 bg-white/10 rounded-lg">
                  <UserAvatar name={profile?.contact_name} email={user?.email} size="sm" />
                  <span className="text-sm font-medium text-white hidden lg:block">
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
            <div className="col-span-2 md:col-span-3">
              <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Служител поел заявката</p>
              <select
                value={assignedTo}
                onChange={e => handleAssignedTo(e.target.value)}
                className="w-full md:w-72 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-accent bg-white"
              >
                <option value="">— Не е избран —</option>
                {logisticsStaff.map(s => (
                  <option key={s.id} value={s.id}>{s.contact_name}</option>
                ))}
              </select>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">Брой артикули</p>
              <p className="text-gray-800">{items.length}</p>
            </div>
          </div>

          {/* Order Timeline */}
          {(() => {
            const timelineSteps = [
              { label: 'Нова', color: '#2196F3' },
              { label: 'Проверена от склад', color: '#F59E0B' },
              { label: 'Заявена към доставчик', color: '#8B5CF6' },
              { label: 'Доставена', color: '#0D9488' },
              { label: 'Приключена', color: '#16A34A' },
            ];
            const warehouseDone = orderChecks.length > 0;
            const currentStepMap: Record<string, number> = {
              'Нова': warehouseDone ? 1 : 0,
              'В обработка': warehouseDone ? 1 : 0,
              'Заявена към доставчик': 2,
              'Доставена': 3,
              'Приключена': 4,
            };
            const current = currentStepMap[currentStatus] ?? 0;
            return (
              <div className="bg-white rounded-xl shadow p-6">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-5">Прогрес на заявката</p>
                <div className="flex items-center">
                  {timelineSteps.map((step, idx) => {
                    const isCompleted = idx < current;
                    const isCurrent = idx === current;
                    const color = isCompleted ? step.color : isCurrent ? step.color : '#D1D5DB';
                    return (
                      <div key={step.label} className="flex items-center flex-1 last:flex-none">
                        {/* circle */}
                        <div className="flex flex-col items-center">
                          <div
                            className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 transition-all"
                            style={{
                              backgroundColor: isCompleted || isCurrent ? color : '#F3F4F6',
                              border: `2px solid ${color}`,
                              color: isCompleted || isCurrent ? '#fff' : '#9CA3AF',
                            }}
                          >
                            {isCompleted ? <Check className="w-4 h-4" /> : idx + 1}
                          </div>
                          <p
                            className="text-xs font-medium mt-2 text-center max-w-[80px] leading-tight"
                            style={{ color: isCompleted || isCurrent ? '#1F2937' : '#9CA3AF' }}
                          >
                            {step.label}
                          </p>
                        </div>
                        {/* connector line (not after last) */}
                        {idx < timelineSteps.length - 1 && (
                          <div
                            className="flex-1 h-0.5 mx-2 mb-6 transition-all rounded-full"
                            style={{ backgroundColor: idx < current ? timelineSteps[idx].color : '#E5E7EB' }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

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
            {currentStatus === 'Доставена' && (
              <div className="flex items-center gap-2">
                <label className="text-sm font-semibold text-gray-700">Дата на доставка:</label>
                <input
                  type="date"
                  value={actualDeliveryDate}
                  onChange={e => setActualDeliveryDate(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-accent"
                />
              </div>
            )}
            <button
              onClick={handleSaveStatus}
              disabled={savingStatus}
              className="btn-3d btn-gradient-success text-white px-5 py-2 rounded-lg font-semibold transition flex items-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {savingStatus ? 'Запазване...' : 'Запази статус'}
            </button>
            <button
              onClick={openPoModal}
              disabled={generatingExcel}
              className="btn-3d btn-gradient-accent text-white px-5 py-2 rounded-lg font-semibold transition flex items-center gap-2 disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              {generatingExcel ? 'Генериране...' : 'Генерирай поръчка към доставчик'}
            </button>
          </div>

          {/* Status History */}
          {statusHistory.length > 0 && (
            <div className="bg-white rounded-xl shadow p-6">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">История на статусите</p>
              <div className="space-y-2">
                {statusHistory.map((h) => (
                  <div key={h.id} className="flex items-start gap-3 text-sm">
                    <div className="w-2 h-2 rounded-full bg-gray-300 mt-1.5 flex-shrink-0" />
                    <div className="flex-1">
                      <span className="text-gray-500 text-xs">{new Date(h.changed_at).toLocaleString('bg-BG')}</span>
                      <span className="mx-2 text-gray-400">·</span>
                      <span className="font-semibold text-gray-700">{h.changed_by_name}</span>
                      <span className="mx-2 text-gray-400">смени</span>
                      <span className="px-1.5 py-0.5 rounded text-xs font-semibold bg-gray-100 text-gray-600">{h.from_status || 'Нова'}</span>
                      <span className="mx-1 text-gray-400">→</span>
                      <span className={`px-1.5 py-0.5 rounded text-xs font-semibold ${STATUS_COLORS[h.to_status as LogisticsStatus] || 'bg-gray-100 text-gray-600'}`}>{h.to_status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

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
                <thead className="bg-blue-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">За заявяване</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">Статус склад</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">Код</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">Наименование</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">Мерна единица</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-blue-700 uppercase tracking-wider">Количество</th>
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

        {/* PO Preview Modal */}
        {showPoModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
                <h2 className="text-xl font-bold text-gray-800">Генериране на поръчка към доставчик</h2>
                <button onClick={() => setShowPoModal(false)} className="text-gray-400 hover:text-gray-600 transition">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-6 space-y-6">
                {/* Delivery and payment fields */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Място на доставка</label>
                    <input
                      type="text"
                      value={selectedOrder?.delivery_address || ''}
                      readOnly
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Дата на доставка</label>
                    <input
                      type="date"
                      value={poDeliveryDate}
                      onChange={e => setPoDeliveryDate(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-accent"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Срок на доставка</label>
                    <input
                      type="date"
                      value={poDesiredDate}
                      onChange={e => setPoDesiredDate(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-accent"
                    />
                  </div>
                </div>
                {/* Two-column contact section */}
                <div className="grid grid-cols-2 gap-6">
                  {/* LEFT: До (доставчик) */}
                  <div className="space-y-3">
                    <h3 className="font-bold text-gray-700 text-sm uppercase tracking-wide border-b pb-1">До (Доставчик)</h3>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Служител на доставчика</label>
                      <div className="flex gap-2">
                        <div className="flex rounded-lg border border-gray-300 overflow-hidden text-sm flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => setPoSupplierGender('г-н')}
                            className={`px-2.5 py-2 font-semibold transition ${
                              poSupplierGender === 'г-н'
                                ? 'bg-primary text-white'
                                : 'bg-white text-gray-600 hover:bg-gray-50'
                            }`}
                          >
                            г-н
                          </button>
                          <button
                            type="button"
                            onClick={() => setPoSupplierGender('г-жа')}
                            className={`px-2.5 py-2 font-semibold transition border-l border-gray-300 ${
                              poSupplierGender === 'г-жа'
                                ? 'bg-primary text-white'
                                : 'bg-white text-gray-600 hover:bg-gray-50'
                            }`}
                          >
                            г-жа
                          </button>
                        </div>
                        <input
                          type="text"
                          value={poSupplierContact}
                          onChange={e => setPoSupplierContact(e.target.value)}
                          placeholder="Иван Иванов"
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-accent focus:border-transparent"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Тел:</label>
                      <input
                        type="text"
                        value={poSupplierPhone}
                        onChange={e => setPoSupplierPhone(e.target.value)}
                        placeholder="+359 ..."
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-accent focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">E-поща:</label>
                      <input
                        type="email"
                        value={poSupplierEmail}
                        onChange={e => setPoSupplierEmail(e.target.value)}
                        placeholder="supplier@example.com"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-accent focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Фирма:</label>
                      <input
                        type="text"
                        value={poSupplierCompany}
                        onChange={e => setPoSupplierCompany(e.target.value)}
                        placeholder="Доставчик ООД"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-accent focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Ваш №:</label>
                      <input
                        type="text"
                        value={poSupplierRef}
                        onChange={e => setPoSupplierRef(e.target.value)}
                        placeholder="Референтен номер"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-accent focus:border-transparent"
                      />
                    </div>
                  </div>

                  {/* RIGHT: От (Логистика) */}
                  <div className="space-y-3">
                    <h3 className="font-bold text-gray-700 text-sm uppercase tracking-wide border-b pb-1">От (Логистика)</h3>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Служител Логистика</label>
                      <input
                        type="text"
                        value={poLogisticsContact}
                        readOnly
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-gray-50 text-gray-700 cursor-default"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Тел.:</label>
                      <input
                        type="text"
                        value={poLogisticsPhone}
                        onChange={e => setPoLogisticsPhone(e.target.value)}
                        placeholder="+359 ..."
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-accent focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">E-поща:</label>
                      <input
                        type="email"
                        value={poLogisticsEmail}
                        onChange={e => setPoLogisticsEmail(e.target.value)}
                        placeholder="logistics@example.com"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-accent focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Дата:</label>
                      <input
                        type="text"
                        value={new Date().toLocaleDateString('bg-BG', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                        readOnly
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-gray-50 text-gray-500 cursor-not-allowed"
                      />
                    </div>
                  </div>
                </div>

                {/* Preview: greeting + items */}
                <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                  <p className="text-sm text-gray-700 italic">
                    {poSupplierGender === 'г-н' ? 'Уважаеми' : 'Уважаема'}{' '}
                    {poSupplierGender}{' '}
                    {poSupplierContact ? poSupplierContact.trim().split(/\s+/).slice(-1)[0] + ',' : '[фамилия],'}
                  </p>
                  <p className="text-sm text-gray-700">Моля за доставка на следните стоки:</p>
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-primary text-white">
                        <th className="border border-gray-300 px-2 py-1 text-center">№</th>
                        <th className="border border-gray-300 px-2 py-1 text-left">Наименование на стоките</th>
                        <th className="border border-gray-300 px-2 py-1 text-center">Мярка</th>
                        <th className="border border-gray-300 px-2 py-1 text-center">Кол-во</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const allItems: OrderItem[] = selectedOrder.items || [];
                        const hasChecks = orderChecks.length > 0;
                        return allItems
                          .filter((_: OrderItem, idx: number) => {
                            if (hasChecks) {
                              const check = orderChecks.find(c => c.item_index === idx);
                              return check?.warehouse_status === 'За поръчка';
                            }
                            return itemStates[idx]?.toOrder;
                          })
                          .map((item: OrderItem, i: number) => (
                            <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-blue-50'}>
                              <td className="border border-gray-300 px-2 py-1 text-center">{i + 1}</td>
                              <td className="border border-gray-300 px-2 py-1">{item.name}</td>
                              <td className="border border-gray-300 px-2 py-1 text-center">{item.unit}</td>
                              <td className="border border-gray-300 px-2 py-1 text-center">{item.quantity}</td>
                            </tr>
                          ));
                      })()}
                    </tbody>
                  </table>
                  <div className="text-xs text-gray-600 space-y-0.5 pt-2">
                    <p>Необходими документи:</p>
                    <p className="pl-2">сертификати за качество и инструкции за експлоатация</p>
                    {poPaymentTerms && <p>Условия на плащане: {poPaymentTerms}</p>}
                    {poDesiredDate && <p>Срок на доставка: {poDesiredDate}</p>}
                    <p className="pt-1">Моля за потвърждение на поръчката по позиции.</p>
                    <p>Благодарим предварително!</p>
                    <p className="pt-1">С уважение,</p>
                    <p>{poLogisticsContact || '[Служител Логистика]'}</p>
                    <p>{poLogisticsTitle}</p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-200">
                <button
                  onClick={() => setShowPoModal(false)}
                  className="btn-3d btn-gradient-danger text-white px-5 py-2 rounded-lg transition text-sm font-semibold"
                >
                  Отказ
                </button>
                <button
                  onClick={handleGenerateExcel}
                  disabled={generatingExcel}
                  className="btn-3d btn-gradient-success text-white px-6 py-2 rounded-lg font-semibold transition flex items-center gap-2 disabled:opacity-60 text-sm"
                >
                  <Download className="w-4 h-4" />
                  {generatingExcel ? 'Генериране...' : 'Изтегли Excel'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ─── Orders List View ────────────────────────────────────────────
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
                <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                  Обработка на заявки
                  {!loading && (
                    <span className="bg-white/20 text-white text-sm font-semibold px-2.5 py-1 rounded-full">
                      {orderStats.total} заявки
                    </span>
                  )}
                  {newOrdersBadge > 0 && (
                    <button
                      onClick={() => setNewOrdersBadge(0)}
                      className="relative flex items-center gap-1.5 bg-red-500 hover:bg-red-600 text-white text-sm font-bold px-3 py-1 rounded-full animate-pulse transition"
                      title="Нови заявки — натисни за изчистване"
                    >
                      <Bell className="w-4 h-4" />
                      {newOrdersBadge} нов{newOrdersBadge === 1 ? 'а' : 'и'}
                    </button>
                  )}
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/dashboard')}
                className="bg-white/10 text-white px-4 py-2 rounded-lg font-semibold hover:bg-white/20 transition flex items-center gap-2"
              >
                <ArrowLeft className="w-5 h-5" />
                Върни
              </button>
              <button
                onClick={() => { offsetRef.current = 0; loadStats(); loadOrders(true); }}
                className="bg-white/10 text-white px-4 py-2 rounded-lg hover:bg-white/20 transition"
                title="Обнови"
              >
                <RefreshCw className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 px-3 py-1.5 bg-white/10 rounded-lg">
                <UserAvatar name={profile?.contact_name} email={user?.email} size="sm" />
                <span className="text-sm font-medium text-white hidden lg:block">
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

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Today's dashboard */}
        {!loading && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {/* All */}
            <button
              onClick={() => setStatusFilter(null)}
              className={`bg-white rounded-xl shadow p-5 flex items-center gap-4 text-left transition ring-2 ${statusFilter === null ? 'ring-blue-400' : 'ring-transparent hover:ring-blue-200'}`}
            >
              <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                <span className="text-2xl font-bold text-blue-700">{orderStats.total}</span>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase font-semibold">Общо заявки</p>
                <p className="text-sm font-semibold text-gray-800">всички</p>
              </div>
            </button>
            {/* Непреключени (Нова + В обработка) */}
            <button
              onClick={() => setStatusFilter(f => f === 'pending' ? null : 'pending')}
              className={`bg-white rounded-xl shadow p-5 flex items-center gap-4 text-left transition ring-2 ${statusFilter === 'pending' ? 'ring-orange-400' : 'ring-transparent hover:ring-orange-200'}`}
            >
              <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
                <span className="text-2xl font-bold text-orange-700">
                  {orderStats.pending}
                </span>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase font-semibold">Непреключени</p>
                <p className="text-sm font-semibold text-gray-800 flex items-center gap-1">
                  Преглед <ArrowRight className="w-3.5 h-3.5" />
                </p>
              </div>
            </button>
            {/* Warehouse checked today */}
            <div className="bg-white rounded-xl shadow p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-yellow-100 flex items-center justify-center flex-shrink-0">
                <span className="text-2xl font-bold text-yellow-700">{todayChecked}</span>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase font-semibold">Проверени от склад</p>
                <p className="text-sm font-semibold text-gray-800">днес</p>
              </div>
            </div>
            {/* Ordered to supplier */}
            <button
              onClick={() => setStatusFilter(f => f === 'Заявена към доставчик' ? null : 'Заявена към доставчик')}
              className={`bg-white rounded-xl shadow p-5 flex items-center gap-4 text-left transition ring-2 ${statusFilter === 'Заявена към доставчик' ? 'ring-purple-400' : 'ring-transparent hover:ring-purple-200'}`}
            >
              <div className="w-12 h-12 rounded-full bg-purple-100 flex items-center justify-center flex-shrink-0">
                <span className="text-2xl font-bold text-purple-700">{todayGenerated}</span>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase font-semibold">Заявени към доставчик</p>
                <p className="text-sm font-semibold text-gray-800 flex items-center gap-1">
                  Преглед <ArrowRight className="w-3.5 h-3.5" />
                </p>
              </div>
            </button>
            {/* Completed */}
            <button
              onClick={() => setStatusFilter(f => f === 'Приключена' ? null : 'Приключена')}
              className={`bg-white rounded-xl shadow p-5 flex items-center gap-4 text-left transition ring-2 ${statusFilter === 'Приключена' ? 'ring-green-400' : 'ring-transparent hover:ring-green-200'}`}
            >
              <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                <span className="text-2xl font-bold text-green-700">
                  {orderStats.completed}
                </span>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase font-semibold">Приключени</p>
                <p className="text-sm font-semibold text-gray-800 flex items-center gap-1">
                  Преглед <ArrowRight className="w-3.5 h-3.5" />
                </p>
              </div>
            </button>
          </div>
        )}

        {/* Active filter banner */}
        {statusFilter && (
          <div className="flex items-center gap-3 bg-white border border-gray-200 rounded-xl px-4 py-3 shadow-sm">
            <span className="text-sm text-gray-600">
              Показват се заявки со статус:
            </span>
            {statusFilter === 'pending' ? (
              <>
                <span className="px-2 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">Нова</span>
                <span className="text-xs text-gray-400">+</span>
                <span className="px-2 py-1 rounded-full text-xs font-semibold bg-orange-50 text-orange-700 border border-orange-200">В обработка</span>
              </>
            ) : (
              <span className={`px-2 py-1 rounded-full text-xs font-semibold ${STATUS_COLORS[statusFilter as LogisticsStatus]}`}>
                {statusFilter}
              </span>
            )}
            <button
              onClick={() => setStatusFilter(null)}
              className="ml-auto text-xs text-gray-500 hover:text-gray-800 underline"
            >
              Покажи всички
            </button>
          </div>
        )}

        {/* Orders table */}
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
              <table className="w-full text-sm table-striped">
                <thead className="bg-blue-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">OrderId</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">Дата</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">Направление</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">Обект / Възлагане</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-700 uppercase tracking-wider">Заявител</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-blue-700 uppercase tracking-wider">Брой артикули</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-blue-700 uppercase tracking-wider">Статус</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {orders.map(order => {
                      const logStatus = mapStatusToLogistics(order.status);
                      const warehouseSub = getWarehouseSubStatus(order.id);
                      const warehouseSubColor =
                        warehouseSub === 'Налични от склад' ? 'bg-green-50 text-green-700 border border-green-200' :
                        warehouseSub === 'За поръчка към доставчик' ? 'bg-red-50 text-red-700 border border-red-200' :
                        warehouseSub === 'Склад + поръчка' ? 'bg-amber-50 text-amber-700 border border-amber-200' : '';
                      return (
                        <tr
                          key={order.id}
                          className="transition cursor-pointer"
                          style={{ borderLeft: `4px solid ${STATUS_LEFT_BORDER[logStatus]}` }}
                        >
                          <td className="px-4 py-3 font-mono text-xs text-gray-500">{order.id.slice(0, 8)}…</td>
                          <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{formatDate(order.created_at)}</td>
                          <td className="px-4 py-3 text-gray-700">{order.direction || '—'}</td>
                          <td className="px-4 py-3 text-gray-700">{order.project_name_or_number || '—'}</td>
                          <td className="px-4 py-3 text-gray-700">{order.applicant_full_name || '—'}</td>
                          <td className="px-4 py-3 text-center text-gray-700">{(order.items || []).length}</td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <span className={`px-2 py-1 rounded-full text-xs font-semibold ${STATUS_COLORS[logStatus]}`}>
                                {logStatus}
                              </span>
                              {logStatus === 'Заявена към доставчик' && order.supplier_company && (
                                <span className="px-2 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                                  {order.supplier_company}
                                </span>
                              )}
                              {warehouseSub && (
                                <span className={`px-2 py-1 rounded-full text-xs font-semibold ${warehouseSubColor}`}>
                                  {warehouseSub}
                                </span>
                              )}
                            </div>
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
        {(hasMore || loadingMore) && (
          <div ref={sentinelRef} className="flex justify-center py-8">
            {loadingMore && (
              <div className="flex items-center gap-2 text-gray-500">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-accent"></div>
                <span className="text-sm">Зареждане на още заявки...</span>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
