import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, LogOut, User, Download, RefreshCw, Search, Filter } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, Order, OrderItem } from '../lib/supabase';
import ExcelJS from 'exceljs';

interface OrdersArchiveProps {
  onNavigateToCatalog: () => void;
}

export function OrdersArchive({ onNavigateToCatalog }: OrdersArchiveProps) {
  const { user, profile, signOut, isAdmin } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [filteredOrders, setFilteredOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [companyFilter, setCompanyFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [changingStatusId, setChangingStatusId] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin) {
      toast.error('Нямате права за достъп до тази страница.');
      onNavigateToCatalog();
      return;
    }
    loadOrders();
  }, [isAdmin, onNavigateToCatalog]);

  useEffect(() => {
    applyFilters();
  }, [orders, companyFilter, statusFilter]);

  async function loadOrders() {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setOrders(data || []);
    } catch (error) {
      console.error('Error loading orders:', error);
      toast.error('Грешка при зареждане на заявките');
    } finally {
      setLoading(false);
    }
  }

  function applyFilters() {
    let filtered = [...orders];

    if (companyFilter) {
      filtered = filtered.filter(order =>
        order.company_name.toLowerCase().includes(companyFilter.toLowerCase())
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(order => order.status === statusFilter);
    }

    setFilteredOrders(filtered);
  }

  async function handleStatusChange(orderId: string, newStatus: string) {
    try {
      const { error } = await supabase
        .from('orders')
        .update({
          status: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', orderId);

      if (error) throw error;
      toast.success('Статусът е променен успешно');
      loadOrders();
      setChangingStatusId(null);
    } catch (error: any) {
      console.error('Error updating status:', error);
      toast.error('Грешка при промяна на статуса: ' + error.message);
    }
  }

  async function downloadOrder(order: Order) {
  const requestTypeText =
    order.request_type === 'delivery'
      ? 'Заявка за доставка'
      : 'Запитване за оферта';

  const statusText = {
    pending: 'Изчакваща',
    processing: 'В процес',
    completed: 'Завършена',
    cancelled: 'Отказана',
  }[order.status];

  const workbook = new ExcelJS.Workbook();

  // ===== Sheet 1: Заявка =====
  const orderSheet = workbook.addWorksheet('Заявка');

  orderSheet.addRow(['ДАННИ НА КЛИЕНТА']);
  orderSheet.addRow([]);
  orderSheet.addRow(['Име на фирма/направление:', order.company_name]);
  orderSheet.addRow(['Имейл:', order.email]);
  orderSheet.addRow(['Телефон:', order.phone]);
  orderSheet.addRow([]);
  orderSheet.addRow(['ДЕТАЙЛИ НА ЗАЯВКАТА']);
  orderSheet.addRow([]);
  orderSheet.addRow(['Име и Фамилия на Заявителя:', order.applicant_full_name]);
  orderSheet.addRow(['Длъжност на Заявителя:', order.applicant_position]);
  orderSheet.addRow(['Лице за контакт (Технически въпроси):', order.technical_contact]);
  orderSheet.addRow(['Лице за контакт (При получаване на стоки):', order.receiving_contact]);
  orderSheet.addRow(['Наименование на обект / № Възлагане:', order.project_name_or_number || '']);
  orderSheet.addRow(['Вид заявка:', requestTypeText]);
  orderSheet.addRow(['Желана дата на доставка:', order.desired_date]);
  orderSheet.addRow(['Адрес за доставка:', order.delivery_address]);
  orderSheet.addRow([]);
  orderSheet.addRow(['Допълнителни забележки:', order.additional_notes || '-']);
  orderSheet.addRow([]);
  orderSheet.addRow(['Статус:', statusText]);
  orderSheet.addRow(['Дата на подаване:', new Date(order.created_at).toLocaleString('bg-BG')]);

  orderSheet.getColumn(1).width = 40;
  orderSheet.getColumn(2).width = 50;

  // ===== Sheet 2: Материали (Excel Table) =====
  const materialsSheet = workbook.addWorksheet('Материали');

  // Данните за таблицата (само rows, без header)
  const tableRows = (order.items || []).map((item: OrderItem) => [
    item.code ?? '',
    item.name ?? '',
    item.unit ?? '',
    Number(item.quantity ?? 0),
  ]);

  const table = materialsSheet.addTable({
    name: 'tblMaterials',
    ref: 'A1',
    headerRow: true,
    totalsRow: false,
    style: {
      theme: 'TableStyleMedium2',
      showRowStripes: true,
    },
    columns: [
      { name: 'Код - BORA' },
      { name: 'Име' },
      { name: 'Мерна единица' },
      { name: 'Количество' },
    ],
    rows: tableRows.length > 0 ? tableRows : [['', '', '', 0]],
  });
  table.commit();

  // Форматиране
  materialsSheet.getColumn(1).width = 15;
  materialsSheet.getColumn(2).width = 50;
  materialsSheet.getColumn(3).width = 15;
  materialsSheet.getColumn(4).width = 12;
  materialsSheet.getColumn(4).numFmt = '0';

  // Уникално име (за да няма overwrite)
  const safeCompanyName = (order.company_name || '').replace(/[^a-zA-Z0-9_\-\u0400-\u04ff]/g, '_');
  const safeApplicantName = (order.applicant_full_name || '').replace(/[^a-zA-Z0-9_\-\u0400-\u04ff]/g, '_');

  const now = new Date();
  const orderDate = now.toISOString().split('T')[0];
  const hhmmss = `${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}-${String(now.getSeconds()).padStart(2, '0')}`;

  const fileName = `Zaiavka_${safeCompanyName}_${safeApplicantName}_${orderDate}_${hhmmss}.xlsx`;

  // Download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

  function getStatusBadgeColor(status: string) {
    const colors = {
      pending: 'bg-orange-50 text-orange-700 border border-orange-200',
      processing: 'bg-blue-50 text-blue-700 border border-blue-200',
      completed: 'bg-green-50 text-green-700 border border-green-200',
      cancelled: 'bg-red-50 text-red-700 border border-red-200'
    };
    return colors[status as keyof typeof colors] || 'bg-gray-50 text-gray-600 border border-gray-200';
  }

  function getStatusText(status: string) {
    const texts = {
      pending: 'Изчакваща',
      processing: 'В процес',
      completed: 'Завършена',
      cancelled: 'Отказана'
    };
    return texts[status as keyof typeof texts] || status;
  }

  if (!user || !isAdmin) {
    return null;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-accent mb-4"></div>
          <p className="text-gray-600">Зареждане...</p>
        </div>
      </div>
    );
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
              <button
                onClick={onNavigateToCatalog}
                className="text-white hover:bg-white/10 p-2 rounded-lg transition"
                title="Назад към каталога"
              >
                <ArrowLeft className="w-6 h-6" />
              </button>
              <div>
                <h1 className="text-2xl font-bold text-white">Административен Архив на Заявките</h1>
                {profile && (
                  <p className="text-sm text-gray-200 mt-1">
                    {profile.company_name}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4">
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
        <div className="bg-white rounded-xl shadow-lg p-6 border-2 border-gray-200">
          <div className="flex items-center gap-4 mb-6">
            <Filter className="w-6 h-6 text-accent" />
            <h2 className="text-xl font-bold text-primary">Филтри</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <Search className="w-4 h-4" />
                Име на фирма
              </label>
              <input
                type="text"
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="Търсене по име на фирма..."
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Статус
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
              >
                <option value="all">Всички</option>
                <option value="pending">Изчакваща</option>
                <option value="processing">В процес</option>
                <option value="completed">Завършена</option>
                <option value="cancelled">Отказана</option>
              </select>
            </div>
          </div>

          <div className="mt-4 text-sm text-gray-600">
            Показани: {filteredOrders.length} от {orders.length} заявки
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-lg overflow-hidden border-2 border-gray-200">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-primary text-white">
                <tr>
                  <th className="px-6 py-4 text-left text-sm font-semibold">Дата на подаване</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold">Име на фирмата</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold">Заявител</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold">Вид заявка</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold">Статус</th>
                  <th className="px-6 py-4 text-right text-sm font-semibold">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                      {orders.length === 0 ? 'Няма налични заявки.' : 'Няма заявки, отговарящи на филтрите.'}
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-gray-50 transition">
                      <td className="px-6 py-4 text-sm text-gray-700">
                        {new Date(order.created_at).toLocaleString('bg-BG')}
                      </td>
                      <td className="px-6 py-4 text-sm font-semibold text-primary">
                        {order.company_name}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-700">
                        {order.applicant_full_name}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-700">
                        {order.request_type === 'delivery' ? 'Доставка' : 'Оферта'}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadgeColor(order.status)}`}>
                          {getStatusText(order.status)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => downloadOrder(order)}
                            className="bg-accent text-white px-4 py-2 rounded-lg hover:bg-accent-dark transition flex items-center gap-2 text-sm font-semibold shadow-sm"
                            title="Свали заявка"
                          >
                            <Download className="w-4 h-4" />
                            Свали
                          </button>

                          {changingStatusId === order.id ? (
                            <select
                              value={order.status}
                              onChange={(e) => handleStatusChange(order.id, e.target.value)}
                              onBlur={() => setChangingStatusId(null)}
                              autoFocus
                              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-accent focus:border-transparent"
                            >
                              <option value="pending">Изчакваща</option>
                              <option value="processing">В процес</option>
                              <option value="completed">Завършена</option>
                              <option value="cancelled">Отказана</option>
                            </select>
                          ) : (
                            <button
                              onClick={() => setChangingStatusId(order.id)}
                              className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 transition flex items-center gap-2 text-sm font-semibold shadow-sm"
                              title="Промени статус"
                            >
                              <RefreshCw className="w-4 h-4" />
                              Промени статус
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
