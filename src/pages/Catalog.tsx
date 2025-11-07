/**
 * HARDCODED FILTER NORMALIZATION LOGIC
 * =====================================
 * This component implements strict, case-insensitive filtering with whitespace normalization.
 *
 * Column Names (HARDCODED):
 * - product.category_id (UUID reference to categories table)
 * - product.supplier (text field)
 * - product.manufacturer (text field)
 *
 * Filter Normalization Strategy:
 * 1. ALL filter values are converted: .toUpperCase().trim()
 * 2. ALL product field values are converted: .toUpperCase().trim()
 * 3. Comparison is exact match after normalization
 * 4. Empty/null values are treated as empty string ""
 *
 * Empty State Logic (Default Behavior):
 * - Filter is INACTIVE if: value is "", null, undefined, or "all"
 * - When INACTIVE: ALL products are shown (no filtering)
 * - When ACTIVE: Only products matching the normalized filter value are shown
 */
import { useState, useEffect, useRef } from 'react';
import { ShoppingCart, LogOut, User, Settings, Archive, Search } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, Product, CartItem, OrderDetails, Category } from '../lib/supabase';
import { ProductCard } from '../components/ProductCard';
import { CartDrawer } from '../components/CartDrawer';
import { OrderForm } from '../components/OrderForm';

interface CatalogProps {
  onNavigateToAdmin: () => void;
  onNavigateToOrders: () => void;
  onNavigateToSMTP?: () => void;
}

const ADMIN_EMAIL = 'k.vassev@raicommerce.bg';
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://wcsdjfsohqanxcppcvvk.supabase.co';

export function Catalog({ onNavigateToAdmin, onNavigateToOrders, onNavigateToSMTP }: CatalogProps) {
  const { user, profile, signOut } = useAuth();

  // CRITICAL: Filter state initialized as EMPTY arrays []
  // Data ONLY comes from loadFilters() API call to get-filters edge function
  // NO hardcoded fallback data exists anywhere in the codebase
  const [categories, setCategories] = useState<Category[]>([]);
  const [suppliers, setSuppliers] = useState<string[]>([]);
  const [manufacturers, setManufacturers] = useState<string[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedSupplier, setSelectedSupplier] = useState<string>('');
  const [selectedManufacturer, setSelectedManufacturer] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [orderDetails, setOrderDetails] = useState<OrderDetails>({
    applicantFullName: '',
    applicantPosition: '',
    technicalContact: '',
    receivingContact: '',
    projectNameOrNumber: '',
    requestType: 'delivery',
    desiredDate: '',
    deliveryAddress: '',
    additionalNotes: '',
  });

  const normalizeFilterValue = (value: string | null | undefined): string => {
    return (value || '').toUpperCase().trim();
  };

  const isFilterActive = (filterValue: string): boolean => {
    return !!(filterValue && filterValue !== 'all' && filterValue.trim() !== '');
  };

  useEffect(() => {
    console.log('🚀 Catalog mounted - loading filters with aggressive cache busting');
    loadFilters();
  }, []);

  const selectorWindowRef = useRef<Window | null>(null);

  useEffect(() => {
    const ORIGIN = window.location.origin;
    const handler = (e: MessageEvent) => {
      if (e.origin !== ORIGIN) return;
      if (e.data?.type === 'ADD_MATERIALS') {
        const items = (e.data.items as Array<any>) ?? [];
        items.forEach((p: any) => {
          const qty = typeof p.__qty === 'number' && p.__qty > 0 ? p.__qty : 1;
          for (let i = 0; i < qty; i++) {
            addToCart(p);
          }
        });
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  useEffect(() => {
    console.log('📊 Filter state changed:', {
      suppliers: suppliers.length,
      manufacturers: manufacturers.length,
      categories: categories.length,
      suppliersArray: suppliers,
      manufacturersArray: manufacturers,
      categoriesArray: categories,
    });
  }, [suppliers, manufacturers, categories]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      loadProducts();
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [searchQuery, selectedCategory, selectedSupplier, selectedManufacturer]);

  async function loadProducts() {
    try {
      setSearching(true);
      console.log('🔍 Loading products with filters:', {
        category: selectedCategory || '(none - showing all)',
        supplier: selectedSupplier || '(none - showing all)',
        manufacturer: selectedManufacturer || '(none - showing all)',
        search: searchQuery || '(none)',
      });
      console.log('📋 Hardcoded column names: product.supplier, product.manufacturer, product.category_id');
      console.log('🔧 Filter normalization: ALL values converted to UPPER + TRIM before comparison');

      let query = supabase
        .from('products')
        .select('*');

      if (isFilterActive(selectedCategory)) {
        query = query.eq('category_id', selectedCategory);
        console.log(`🔍 Category filter active: ${selectedCategory}`);
      }

      if (searchQuery.trim()) {
        query = query.or(`code_bora.ilike.%${searchQuery}%,name.ilike.%${searchQuery}%`);
      }

      query = query.order('code_bora');

      const { data, error } = await query;

      if (error) throw error;

      let filteredData = data || [];
      console.log(`📊 Initial query results: ${filteredData.length} products`);

      if (isFilterActive(selectedSupplier)) {
        const normalizedSupplierFilter = normalizeFilterValue(selectedSupplier);
        console.log(`🔍 Supplier filter active: original="${selectedSupplier}" normalized="${normalizedSupplierFilter}"`);

        const beforeCount = filteredData.length;
        filteredData = filteredData.filter(product => {
          const normalizedProductSupplier = normalizeFilterValue(product.supplier);
          return normalizedProductSupplier === normalizedSupplierFilter;
        });
        console.log(`✅ Supplier filter applied: ${beforeCount} → ${filteredData.length} products`);
      } else {
        console.log(`⏭️ Supplier filter INACTIVE (value: "${selectedSupplier || 'empty'}"), showing all ${filteredData.length} products`);
      }

      if (isFilterActive(selectedManufacturer)) {
        const normalizedManufacturerFilter = normalizeFilterValue(selectedManufacturer);
        console.log(`🔍 Manufacturer filter active: original="${selectedManufacturer}" normalized="${normalizedManufacturerFilter}"`);

        const beforeCount = filteredData.length;
        filteredData = filteredData.filter(product => {
          const normalizedProductManufacturer = normalizeFilterValue(product.manufacturer);
          return normalizedProductManufacturer === normalizedManufacturerFilter;
        });
        console.log(`✅ Manufacturer filter applied: ${beforeCount} → ${filteredData.length} products`);
      } else {
        console.log(`⏭️ Manufacturer filter INACTIVE (value: "${selectedManufacturer || 'empty'}"), showing all ${filteredData.length} products`);
      }

      console.log(`📦 Final product count: ${filteredData.length}`);
      setFilteredProducts(filteredData);
    } catch (error) {
      console.error('Error loading products:', error);
    } finally {
      setLoading(false);
      setSearching(false);
    }
  }

  async function loadFilters() {
    console.log('🔄 Loading filters with cache busting...');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        console.warn('No session found, skipping filter load');
        return;
      }

      const cacheBuster = `cacheBuster=${Date.now()}`;
      const apiUrl = `${SUPABASE_URL}/functions/v1/get-filters?${cacheBuster}`;

      console.log('📡 Fetching filters from:', apiUrl);

      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });

      console.log('📥 Response status:', response.status, response.statusText);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Response error:', errorText);
        throw new Error(errorText || 'Грешка при зареждане на филтрите');
      }

      const result = await response.json();

      console.log('✅ Raw filters data from Supabase:', result);
      console.log('📊 Filter counts:', {
        suppliers: result.suppliers?.length || 0,
        manufacturers: result.manufacturers?.length || 0,
        categories: result.categories?.length || 0,
        timestamp: result.timestamp,
      });

      if (result.suppliers && result.suppliers.length > 0) {
        console.log('🏢 First 3 suppliers:', result.suppliers.slice(0, 3));
      }
      if (result.manufacturers && result.manufacturers.length > 0) {
        console.log('🏭 First 3 manufacturers:', result.manufacturers.slice(0, 3));
      }
      if (result.categories && result.categories.length > 0) {
        console.log('📁 First 3 categories:', result.categories.slice(0, 3));
      }

      const finalSuppliers = result.suppliers || [];
      const finalManufacturers = result.manufacturers || [];
      const finalCategories = result.categories || [];

      console.log('🎯 Setting filter state:', {
        suppliers: finalSuppliers.length,
        manufacturers: finalManufacturers.length,
        categories: finalCategories.length,
      });

      setSuppliers(finalSuppliers);
      setManufacturers(finalManufacturers);
      setCategories(finalCategories);

      if (finalSuppliers.length === 0 && finalManufacturers.length === 0 && finalCategories.length === 0) {
        console.warn('⚠️ ALL FILTERS ARE EMPTY - No data returned from API');
      }
    } catch (error: any) {
      console.error('❌ Error loading filters:', error);
      console.error('❌ Error details:', error.message, error.stack);
      console.warn('🧹 CLEARING ALL FILTERS - Setting to empty arrays []');
      setSuppliers([]);
      setManufacturers([]);
      setCategories([]);
    }
  }

  function addToCart(product: Product) {
    setCartItems((prev) => {
      const existingItem = prev.find((item) => item.id === product.id);
      if (existingItem) {
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  }

  function updateQuantity(productId: string, quantity: number) {
    if (quantity < 1) return;
    setCartItems((prev) =>
      prev.map((item) =>
        item.id === productId ? { ...item, quantity } : item
      )
    );
  }

  function removeItem(productId: string) {
    setCartItems((prev) => prev.filter((item) => item.id !== productId));
  }

  function clearCart() {
    setCartItems([]);
  }

  async function sendOrder() {
    if (!orderDetails.applicantFullName || !orderDetails.applicantPosition || !orderDetails.technicalContact || !orderDetails.receivingContact || !orderDetails.projectNameOrNumber || !orderDetails.desiredDate || !orderDetails.deliveryAddress) {
      alert('Моля, попълнете всички задължителни полета!');
      return;
    }

    if (cartItems.length === 0) {
      alert('Моля, добавете поне един материал в количката!');
      return;
    }

    try {
      const orderRequest = {
        companyName: profile?.company_name || '',
        email: profile?.email || user?.email || '',
        phone: profile?.phone || '',
        applicantFullName: orderDetails.applicantFullName,
        applicantPosition: orderDetails.applicantPosition,
        technicalContact: orderDetails.technicalContact,
        receivingContact: orderDetails.receivingContact,
        projectNameOrNumber: orderDetails.projectNameOrNumber,
        requestType: orderDetails.requestType,
        desiredDate: orderDetails.desiredDate,
        deliveryAddress: orderDetails.deliveryAddress,
        additionalNotes: orderDetails.additionalNotes,
        items: cartItems.map(item => ({
          code: item.code_bora,
          name: item.name,
          unit: item.unit,
          quantity: item.quantity,
          notes: ''
        }))
      };

      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        alert('Моля, влезте отново в профила си.');
        return;
      }

      const apiUrl = `${SUPABASE_URL}/functions/v1/send-order-email`;

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(orderRequest)
      });

      let result;
      const contentType = response.headers.get('content-type');

      if (contentType && contentType.includes('application/json')) {
        result = await response.json();
      } else {
        const text = await response.text();
        console.error('Non-JSON response:', text);
        throw new Error(`Сървърът върна невалиден отговор: ${text.substring(0, 100)}`);
      }

      if (!response.ok) {
        throw new Error(result.error || 'Грешка при изпращане на заявката');
      }

      if (result.excelFile && result.fileName) {
        const byteCharacters = atob(result.excelFile);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });

        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = result.fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);

        console.log('Excel file downloaded:', result.fileName);
      }

      alert(result.message || 'Заявката е изпратена успешно!');
      clearCart();
      setOrderDetails({
        applicantFullName: '',
        applicantPosition: '',
        technicalContact: '',
        receivingContact: '',
        projectNameOrNumber: '',
        requestType: 'delivery',
        desiredDate: '',
        deliveryAddress: '',
        additionalNotes: '',
      });
      setIsCartOpen(false);
    } catch (error: any) {
      console.error('Error sending order:', error);
      alert('Грешка при изпращане на заявката: ' + error.message);
    }
  }

  const cartItemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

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
                <h1 className="text-2xl font-bold text-white">Продуктов каталог</h1>
                {profile && (
                  <p className="text-sm text-gray-200 mt-1">
                    {profile.company_name}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4">
              {user?.email === ADMIN_EMAIL && (
                <>
                  <button
                    onClick={onNavigateToAdmin}
                    className="bg-white/10 text-white px-4 py-2 rounded-lg font-semibold hover:bg-white/20 transition flex items-center gap-2"
                    title="Администриране на материали"
                  >
                    <Settings className="w-5 h-5" />
                    Администриране
                  </button>
                  <button
                    onClick={onNavigateToOrders}
                    className="bg-white/10 text-white px-4 py-2 rounded-lg font-semibold hover:bg-white/20 transition flex items-center gap-2"
                    title="Архив на заявките"
                  >
                    <Archive className="w-5 h-5" />
                    Архив
                  </button>
                  {onNavigateToSMTP && (
                    <button
                      onClick={onNavigateToSMTP}
                      className="bg-white/10 text-white px-4 py-2 rounded-lg font-semibold hover:bg-white/20 transition flex items-center gap-2"
                      title="SMTP Настройки"
                    >
                      <Settings className="w-5 h-5" />
                      SMTP
                    </button>
                  )}
                </>
              )}

              <button
                onClick={() => setIsCartOpen(true)}
                className="relative bg-accent text-white px-5 py-3 rounded-lg font-semibold hover:bg-accent-dark transition flex items-center gap-2 shadow-md transform hover:scale-105 active:scale-95"
              >
                <ShoppingCart className="w-5 h-5" />
                Количка
                {cartItemCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center">
                    {cartItemCount}
                  </span>
                )}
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

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <OrderForm
          orderDetails={orderDetails}
          onChange={setOrderDetails}
        />

        <div>
          <div className="mb-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-primary">Каталог продукти</h2>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <label className="text-sm font-semibold text-gray-700 whitespace-nowrap">
                  Категория:
                </label>
                <select
                  value={selectedCategory}
                  onChange={(e) => {
                    const value = e.target.value;
                    setSelectedCategory(value);
                    if (value) {
                      const url = `/select-materials/${value}`;
                      const name = 'material-selector';
                      if (!selectorWindowRef.current || selectorWindowRef.current.closed) {
                        selectorWindowRef.current = window.open(url, name, 'noopener,noreferrer') as Window | null;
                      } else {
                        selectorWindowRef.current.location.href = url;
                        selectorWindowRef.current.focus();
                      }
                    }
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition bg-white"
                >
                  <option value="">Всички</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-sm font-semibold text-gray-700 whitespace-nowrap">
                  Доставчик:
                </label>
                <select
                  value={selectedSupplier}
                  onChange={(e) => setSelectedSupplier(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition bg-white"
                >
                  <option value="">Всички</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier} value={supplier}>
                      {supplier}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-sm font-semibold text-gray-700 whitespace-nowrap">
                  Производител:
                </label>
                <select
                  value={selectedManufacturer}
                  onChange={(e) => setSelectedManufacturer(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition bg-white"
                >
                  <option value="">Всички</option>
                  {manufacturers.map((manufacturer) => (
                    <option key={manufacturer} value={manufacturer}>
                      {manufacturer}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="relative max-w-2xl">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-gray-400" />
              </div>
              <input
                type="text"
                placeholder="Търсене по код или име на материал..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition bg-white text-gray-900 placeholder-gray-500"
              />
              {searching && (
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-accent"></div>
                </div>
              )}
            </div>
          </div>
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="text-center">
                <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-accent mb-4"></div>
                <p className="text-gray-600">Зареждане на продукти...</p>
              </div>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="text-center py-20">
              <p className="text-gray-600 text-lg">
                {searchQuery.trim()
                  ? `Няма намерени материали за "${searchQuery}"`
                  : !selectedCategory || selectedCategory === ''
                  ? 'Няма налични продукти'
                  : 'Няма продукти в тази категория'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onAddToCart={addToCart}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartItems={cartItems}
        onUpdateQuantity={updateQuantity}
        onRemoveItem={removeItem}
        onExport={sendOrder}
        onBackToCatalog={() => setIsCartOpen(false)}
        onClearCart={clearCart}
      />
    </div>
  );
}