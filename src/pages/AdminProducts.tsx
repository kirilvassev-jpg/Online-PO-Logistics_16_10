import { useState, useEffect } from 'react';
import { Plus, CreditCard as Edit2, Trash2, Save, X, Package, ArrowLeft, LogOut, User, Upload, AlertTriangle } from 'lucide-react';
import { supabase, Product, Category } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

interface AdminProductsProps {
  onNavigateToCatalog: () => void;
}

const ADMIN_EMAIL = 'k.vassev@raicommerce.bg';
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://wcsdjfsohqanxcppcvvk.supabase.co';

export function AdminProducts({ onNavigateToCatalog }: AdminProductsProps) {
  const { user, profile, signOut } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [formData, setFormData] = useState({
    code_bora: '',
    name: '',
    unit: '',
    category_id: '',
    supplier: '',
    manufacturer: '',
  });

  useEffect(() => {
    if (user?.email !== ADMIN_EMAIL) {
      alert('Нямате права за достъп до тази страница.');
      onNavigateToCatalog();
      return;
    }
    loadProducts();
    loadCategories();
  }, [user, onNavigateToCatalog]);

  async function loadProducts() {
    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('code_bora');

      if (error) throw error;

      setProducts(data || []);
    } catch (error) {
      console.error('Error loading products:', error);
      alert('Грешка при зареждане на материалите');
    } finally {
      setLoading(false);
    }
  }

  async function loadCategories() {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('name');

      if (error) throw error;
      setCategories(data || []);
    } catch (error) {
      console.error('Error loading categories:', error);
      alert('Грешка при зареждане на категориите');
    }
  }

  function resetForm() {
    setFormData({ code_bora: '', name: '', unit: '', category_id: '', supplier: '', manufacturer: '' });
    setEditingId(null);
    setIsCreating(false);
  }

  function startEdit(product: Product) {
    setFormData({
      code_bora: product.code_bora,
      name: product.name,
      unit: product.unit,
      category_id: product.category_id || '',
      supplier: product.supplier || '',
      manufacturer: product.manufacturer || '',
    });
    setEditingId(product.id);
    setIsCreating(false);
  }

  function startCreate() {
    resetForm();
    setIsCreating(true);
  }

  async function handleSave() {
    if (!formData.code_bora || !formData.name || !formData.unit) {
      alert('Моля, попълнете всички полета');
      return;
    }

    try {
      const productData = {
        code_bora: formData.code_bora,
        name: formData.name,
        unit: formData.unit,
        category_id: formData.category_id || null,
        supplier: formData.supplier || null,
        manufacturer: formData.manufacturer || null,
      };

      if (editingId) {
        const { error } = await supabase
          .from('products')
          .update(productData)
          .eq('id', editingId);

        if (error) throw error;
        alert('Материалът е актуализиран успешно');
      } else {
        const { error } = await supabase
          .from('products')
          .insert(productData);

        if (error) throw error;
        alert('Материалът е създаден успешно');
      }

      resetForm();
      loadProducts();
    } catch (error: any) {
      console.error('Error saving product:', error);
      alert('Грешка при запазване: ' + error.message);
    }
  }

  async function handleDelete(id: string, code_bora: string) {
    if (!confirm(`Сигурни ли сте, че искате да изтриете материал "${code_bora}"?`)) {
      return;
    }

    console.log('=== DELETE OPERATION START ===');
    console.log('Material ID to delete:', id);
    console.log('Material Code:', code_bora);
    console.log('Current user:', user?.email);

    try {
      console.log('Checking authentication status...');
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();

      if (sessionError) {
        console.error('Session error:', sessionError);
        throw new Error('Грешка при проверка на сесията: ' + sessionError.message);
      }

      if (!session) {
        console.error('No active session found');
        throw new Error('Няма активна сесия. Моля, влезте отново.');
      }

      console.log('Session valid. User email:', session.user.email);
      console.log('Executing DELETE query...');

      const { data, error, status, statusText } = await supabase
        .from('products')
        .delete()
        .eq('id', id)
        .select();

      console.log('DELETE Response Status:', status);
      console.log('DELETE Response Status Text:', statusText);
      console.log('DELETE Response Data:', data);
      console.log('DELETE Response Error:', error);

      if (error) {
        console.error('DELETE failed with error:', error);
        console.error('Error details:', JSON.stringify(error, null, 2));
        throw error;
      }

      if (!data || data.length === 0) {
        console.warn('DELETE executed but no rows were affected. Possible causes:');
        console.warn('1. Product does not exist');
        console.warn('2. RLS policy is blocking the operation');
        console.warn('3. User does not have permission');
        throw new Error('Изтриването не успя. Възможно е да нямате права или материалът вече е изтрит.');
      }

      console.log('DELETE successful! Deleted product:', data[0]);
      console.log('Updating frontend state...');

      setProducts(prevProducts => {
        const filtered = prevProducts.filter(p => p.id !== id);
        console.log('Products before delete:', prevProducts.length);
        console.log('Products after delete:', filtered.length);
        return filtered;
      });

      console.log('=== DELETE OPERATION SUCCESS ===');
      alert('Материалът е изтрит успешно');
    } catch (error: any) {
      console.error('=== DELETE OPERATION FAILED ===');
      console.error('Error type:', error.constructor.name);
      console.error('Error message:', error.message);
      console.error('Full error:', error);

      let userMessage = 'Грешка при изтриване: ';

      if (error.message.includes('row-level security')) {
        userMessage += 'Нямате права за изтриване на този материал. Проверете дали сте логнати като администратор.';
      } else if (error.code) {
        userMessage += `${error.message} (Код: ${error.code})`;
      } else {
        userMessage += error.message;
      }

      alert(userMessage);
    }
  }

  async function handleClearMaterials() {
    setShowClearConfirm(false);
    setClearing(true);

    console.log('=== CLEAR MATERIALS START ===');

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Не сте оторизиран');
      }

      const apiUrl = `${SUPABASE_URL}/functions/v1/clear-materials`;

      console.log('Sending clear request to:', apiUrl);

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
      });

      console.log('Response status:', response.status);

      const result = await response.json();
      console.log('Response body:', result);

      if (!response.ok) {
        throw new Error(result.error || 'Грешка при изчистване на каталога');
      }

      console.log('=== CLEAR MATERIALS SUCCESS ===');
      alert(result.message);
      loadProducts();
    } catch (error: any) {
      console.error('=== CLEAR MATERIALS ERROR ===');
      console.error('Error:', error);
      alert('Грешка при изчистване: ' + (error.message || 'Неизвестна грешка'));
    } finally {
      setClearing(false);
      console.log('=== CLEAR MATERIALS END ===');
    }
  }

  async function handleImportExcel(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      alert('Моля, изберете валиден Excel файл (.xlsx или .xls)');
      event.target.value = '';
      return;
    }

    console.log('=== IMPORT START ===');
    console.log('File:', file.name, 'Size:', file.size);

    setImporting(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Не сте оторизиран');
      }

      const formData = new FormData();
      formData.append('file', file);

      const apiUrl = `${SUPABASE_URL}/functions/v1/import-products`;

      console.log('Sending request to:', apiUrl);

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: formData,
      });

      console.log('Response status:', response.status);
      console.log('Response headers:', Object.fromEntries(response.headers.entries()));

      let result;
      const contentType = response.headers.get('content-type');

      if (contentType?.includes('application/json')) {
        result = await response.json();
      } else {
        const text = await response.text();
        console.error('Non-JSON response:', text);
        throw new Error(`Сървърът върна невалиден отговор: ${text.substring(0, 200)}`);
      }

      console.log('Response body:', result);

      if (!response.ok) {
        console.error('=== IMPORT FAILED ===');
        console.error('Error:', result.error);
        console.error('Details:', result.details);
        console.error('Error details:', result.errorDetails);

        let errorMessage = '❌ ГРЕШКА ПРИ ИМПОРТ:\n\n';
        errorMessage += result.error || 'Неизвестна грешка';

        if (result.details) {
          errorMessage += '\n\nПодробности:\n' + result.details;
        }

        if (result.errorDetails && result.errorDetails.length > 0) {
          errorMessage += '\n\nДетайли за грешки в редовете:\n';
          errorMessage += result.errorDetails.slice(0, 20).join('\n');
          if (result.errorDetails.length > 20) {
            errorMessage += `\n... и още ${result.errorDetails.length - 20} грешки`;
          }
        }

        throw new Error(errorMessage);
      }

      console.log('=== IMPORT SUCCESS ===');
      console.log('Imported:', result.imported);
      console.log('Updated:', result.updated);
      console.log('Skipped:', result.skipped);

      let message = '✅ ' + result.message;

      if (result.errorDetails && result.errorDetails.length > 0) {
        message += '\n\n⚠️ Забележки при импорт:\n';
        message += result.errorDetails.slice(0, 20).join('\n');
        if (result.errorDetails.length > 20) {
          message += `\n... и още ${result.errorDetails.length - 20} забележки`;
        }
      }

      alert(message);
      loadProducts();
    } catch (error: any) {
      console.error('=== CRITICAL IMPORT ERROR ===');
      console.error('Error type:', error.constructor?.name);
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
      console.error('Full error:', error);

      alert(error.message || 'Критична грешка при импорт');
    } finally {
      setImporting(false);
      event.target.value = '';
      console.log('=== IMPORT END ===');
    }
  }

  if (!user || user.email !== ADMIN_EMAIL) {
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
    <div className="min-h-screen bg-gray-50">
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
                <h1 className="text-2xl font-bold text-white">Администриране на Материали</h1>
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
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Package className="w-8 h-8 text-accent" />
            <h2 className="text-3xl font-bold text-primary">Списък материали</h2>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowClearConfirm(true)}
              disabled={clearing}
              className={`bg-red-600 text-white px-5 py-3 rounded-lg font-bold hover:bg-red-700 transition flex items-center gap-2 shadow-lg transform hover:scale-105 active:scale-95 ${clearing ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <AlertTriangle className="w-5 h-5" />
              {clearing ? 'Изчистване...' : 'Изчисти списъка с материали'}
            </button>
            <label
              htmlFor="excel-import"
              className={`bg-blue-500 text-white px-5 py-3 rounded-lg font-semibold hover:bg-blue-600 transition flex items-center gap-2 shadow-md transform hover:scale-105 active:scale-95 cursor-pointer ${importing ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <Upload className="w-5 h-5" />
              {importing ? 'Импортиране...' : 'Импорт от Excel'}
            </label>
            <input
              id="excel-import"
              type="file"
              accept=".xlsx,.xls"
              onChange={handleImportExcel}
              disabled={importing}
              className="hidden"
            />
            <button
              onClick={startCreate}
              className="bg-accent text-white px-5 py-3 rounded-lg font-semibold hover:bg-accent-dark transition flex items-center gap-2 shadow-md transform hover:scale-105 active:scale-95"
            >
              <Plus className="w-5 h-5" />
              Нов материал
            </button>
          </div>
        </div>

      {(isCreating || editingId) && (
        <div className="bg-white rounded-xl shadow-lg p-6 border-2 border-accent">
          <h2 className="text-xl font-bold text-primary mb-4">
            {editingId ? 'Редактиране на материал' : 'Създаване на нов материал'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Код BORA *
              </label>
              <input
                type="text"
                value={formData.code_bora}
                onChange={(e) => setFormData({ ...formData, code_bora: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="ABC123"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Име *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="Име на материала"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Мерна единица *
              </label>
              <input
                type="text"
                value={formData.unit}
                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="бр., кг, л"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Категория
              </label>
              <select
                value={formData.category_id}
                onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
              >
                <option value="">Без категория</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Доставчик
              </label>
              <input
                type="text"
                value={formData.supplier}
                onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="Име на доставчик"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Производител
              </label>
              <input
                type="text"
                value={formData.manufacturer}
                onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="Име на производител"
              />
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleSave}
              className="bg-accent text-white px-5 py-2 rounded-lg font-semibold hover:bg-accent-dark transition flex items-center gap-2 shadow-md"
            >
              <Save className="w-4 h-4" />
              Запази
            </button>
            <button
              onClick={resetForm}
              className="bg-gray-500 text-white px-5 py-2 rounded-lg font-semibold hover:bg-gray-600 transition flex items-center gap-2 shadow-md"
            >
              <X className="w-4 h-4" />
              Отказ
            </button>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-lg overflow-hidden border-2 border-gray-200">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-primary text-white">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold">Код</th>
                <th className="px-6 py-4 text-left text-sm font-semibold">Име</th>
                <th className="px-6 py-4 text-left text-sm font-semibold">Мерна единица</th>
                <th className="px-6 py-4 text-right text-sm font-semibold">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {products.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                    Няма налични материали. Създайте първия материал.
                  </td>
                </tr>
              ) : (
                products.map((product) => (
                  <tr
                    key={product.id}
                    className="hover:bg-gray-50 transition"
                  >
                    <td className="px-6 py-4 text-sm font-medium text-accent">
                      {product.code_bora}
                    </td>
                    <td className="px-6 py-4 text-sm text-primary font-semibold">
                      {product.name}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-700">
                      {product.unit}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => startEdit(product)}
                          className="bg-accent text-white px-4 py-2 rounded-lg hover:bg-accent-dark transition flex items-center gap-2 text-sm font-semibold shadow-sm"
                        >
                          <Edit2 className="w-4 h-4" />
                          Редактирай
                        </button>
                        <button
                          onClick={() => handleDelete(product.id, product.code_bora)}
                          className="bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600 transition flex items-center gap-2 text-sm font-semibold shadow-sm"
                        >
                          <Trash2 className="w-4 h-4" />
                          Изтрий
                        </button>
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

      {showClearConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="bg-red-100 p-3 rounded-full">
                <AlertTriangle className="w-8 h-8 text-red-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900">Потвърждение</h2>
            </div>
            <p className="text-gray-700 mb-6 text-lg leading-relaxed">
              Сигурни ли сте, че искате да изтриете <span className="font-bold text-red-600">ВСИЧКИ материали</span> от каталога?
            </p>
            <p className="text-red-600 font-bold mb-6">
              ⚠️ Това действие е НЕОБРАТИМО!
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleClearMaterials}
                className="flex-1 bg-red-600 text-white px-5 py-3 rounded-lg font-bold hover:bg-red-700 transition shadow-md"
              >
                Да, изчисти всичко
              </button>
              <button
                onClick={() => setShowClearConfirm(false)}
                className="flex-1 bg-gray-500 text-white px-5 py-3 rounded-lg font-semibold hover:bg-gray-600 transition shadow-md"
              >
                Отказ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
