import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ShoppingCart, LogOut, Settings, Archive, Search, Truck, Warehouse, ChevronDown, Mail, Key, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, Product, CartItem, OrderDetails, Category } from '../lib/supabase';
import { ProductCard } from '../components/ProductCard';
import { CartDrawer } from '../components/CartDrawer';
import { OrderForm } from '../components/OrderForm';
import { UserAvatar } from '../components/UserAvatar';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const CART_STORAGE_KEY = 'raicommerce_cart';
const PAGE_SIZE = 24;

function loadCartFromStorage(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

export function Catalog() {
  const navigate = useNavigate();
  const { user, profile, signOut, isAdmin, isLogistics, isWarehouse } = useAuth();

  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const adminMenuRef = useRef<HTMLDivElement>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cartItems, setCartItems] = useState<CartItem[]>(loadCartFromStorage);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const offsetRef = useRef(0);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [orderDetails, setOrderDetails] = useState<OrderDetails>({
    direction: '',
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

  const isFilterActive = (filterValue: string): boolean => {
    return !!(filterValue && filterValue !== 'all' && filterValue.trim() !== '');
  };

  useEffect(() => {
    loadFilters();
  }, []);

  useEffect(() => {
    if (!adminMenuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (adminMenuRef.current && !adminMenuRef.current.contains(e.target as Node)) {
        setAdminMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [adminMenuOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // localStorage quota или private mode — игнорираме
    }
  }, [cartItems]);

  useEffect(() => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      offsetRef.current = 0;
      loadProducts(controller.signal, true);
    }, 300);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [searchQuery, selectedCategory]);

  useEffect(() => {
    if (!sentinelRef.current || !hasMore || loadingMore || searching) return;
    const observer = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) loadProducts(undefined, false); },
      { rootMargin: '400px' }
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, searching]);

  async function loadProducts(signal?: AbortSignal, reset = false) {
    try {
      if (reset) {
        setSearching(true);
      } else {
        setLoadingMore(true);
      }

      const from = offsetRef.current;
      const to = from + PAGE_SIZE - 1;

      let query = supabase
        .from('products')
        .select('*')
        .range(from, to)
        .order('code_bora');

      if (signal) query = query.abortSignal(signal);

      if (isFilterActive(selectedCategory)) {
        query = query.eq('category_id', selectedCategory);
      }

      const trimmedQuery = searchQuery.trim();
      if (trimmedQuery) {
        query = query.or(
          `code_bora.ilike.%${trimmedQuery}%,name.ilike.%${trimmedQuery}%,code_sv.ilike.%${trimmedQuery}%,name_sv.ilike.%${trimmedQuery}%`
        );
      }

      const { data, error } = await query;

      if (error) {
        if ((error as any).name === 'AbortError') return;
        throw error;
      }

      const results = data || [];

      // При активно търсене — BORA съвпаденията излизат преди СВ съвпаденията
      if (trimmedQuery) {
        const lq = trimmedQuery.toLowerCase();
        results.sort((a, b) => {
          const aBoraMatch =
            a.code_bora.toLowerCase().includes(lq) || a.name.toLowerCase().includes(lq);
          const bBoraMatch =
            b.code_bora.toLowerCase().includes(lq) || b.name.toLowerCase().includes(lq);
          if (aBoraMatch === bBoraMatch) return 0;
          return aBoraMatch ? -1 : 1;
        });
      }

      if (reset) {
        setFilteredProducts(results);
      } else {
        setFilteredProducts(prev => [...prev, ...results]);
      }
      offsetRef.current = from + results.length;
      setHasMore(results.length === PAGE_SIZE);
    } catch (error: any) {
      if (error?.name === 'AbortError') return;
      console.error('Error loading products:', error);
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
        setSearching(false);
        setLoadingMore(false);
      }
    }
  }

  async function loadFilters() {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        return;
      }

      const cacheBuster = `cacheBuster=${Date.now()}`;
      const apiUrl = `${SUPABASE_URL}/functions/v1/get-filters?${cacheBuster}`;

      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Error loading filters:', errorText);
        throw new Error(errorText || 'Грешка при зареждане на филтрите');
      }

      const result = await response.json();

      setCategories(result.categories || []);
    } catch (error: any) {
      console.error('Error loading filters:', error);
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
    if (!orderDetails.direction || !orderDetails.applicantFullName || !orderDetails.applicantPosition || !orderDetails.technicalContact || !orderDetails.receivingContact || !orderDetails.projectNameOrNumber || !orderDetails.desiredDate || !orderDetails.deliveryAddress) {
      toast.error('Моля, попълнете всички задължителни полета!');
      return;
    }

    if (cartItems.length === 0) {
      toast.error('Моля, добавете поне един материал в количката!');
      return;
    }

    try {
      const orderRequest = {
        companyName: profile?.company_name || '',
        email: profile?.email || user?.email || '',
        phone: profile?.phone || '',
        direction: orderDetails.direction,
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
        toast.error('Моля, влезте отново в профила си.');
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

      // Sync to SharePoint via Power Automate (fire-and-forget — does not block the order flow)
      const sharepointPayload = {
        materials: cartItems.map(item => ({
          codeBora: item.code_bora || '',
          name: item.name || '',
          unit: item.unit || '',
          qty: item.quantity,
          codeSV: item.code_sv || '',
          nameSV: item.name_sv || '',
        })),
        meta: {
          company: profile?.company_name || '',
          applicantFullName: orderDetails.applicantFullName,
          direction: orderDetails.direction,
          projectNameOrNumber: orderDetails.projectNameOrNumber,
          desiredDate: orderDetails.desiredDate,
          deliveryAddress: orderDetails.deliveryAddress,
        },
      };
      fetch(`${SUPABASE_URL}/functions/v1/sync-to-sharepoint`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(sharepointPayload),
      }).catch(e => console.warn('SharePoint sync failed:', e));

      // Send each cart item to Power Automate webhook (fire-and-forget)
      const flowUrl = import.meta.env.VITE_FLOW_SHAREPOINT_PO_URL;
      if (flowUrl) {
        const orderDate = new Date().toISOString();
        const orderId = `PO-${new Date().toISOString().slice(0,10)}-${Date.now().toString().slice(-6)}`;
        cartItems.forEach(item => {
          try {
            fetch(flowUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'x-api-key': import.meta.env.VITE_FLOW_SHAREPOINT_API_KEY },
              body: JSON.stringify({
                orderId,
                orderDate,
                company: profile?.company_name || '',
                direction: orderDetails.direction,
                applicant: orderDetails.applicantFullName,
                projectNameOrNumber: orderDetails.projectNameOrNumber,
                desiredDate: orderDetails.desiredDate,
                deliveryAddress: orderDetails.deliveryAddress,
                codeBORA: item.code_bora || '',
                materialName: item.name || '',
                unit: item.unit || '',
                quantity: item.quantity,
                codeSV: item.code_sv || '',
                nameSV: item.name_sv || '',
              }),
            }).catch(e => console.warn('Power Automate webhook failed:', e));
          } catch (e) {
            console.warn('Power Automate webhook error:', e);
          }
        });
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

      toast.success(result.message || 'Заявката е изпратена успешно!');
      clearCart();
      setOrderDetails({
        direction: '',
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
      toast.error('Грешка при изпращане на заявката: ' + error.message);
    }
  }

  const cartItemCount = cartItems.length;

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
                <h1 className="text-2xl font-bold text-white">Продуктов каталог</h1>
                {profile && (
                  <p className="text-sm text-gray-200 mt-1">
                    {profile.company_name}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isAdmin && (
                <div className="relative" ref={adminMenuRef}>
                  <button
                    onClick={() => setAdminMenuOpen(o => !o)}
                    className="bg-white/10 text-white px-3 py-2 rounded-lg font-semibold hover:bg-white/20 transition flex items-center gap-1.5 text-sm"
                  >
                    <Settings className="w-4 h-4" />
                    Админ
                    <ChevronDown className={`w-4 h-4 transition-transform ${adminMenuOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {adminMenuOpen && (
                    <div
                      className="absolute right-0 mt-1 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-50"
                      onMouseLeave={() => setAdminMenuOpen(false)}
                    >
                      <button
                        onClick={() => { setAdminMenuOpen(false); navigate('/admin/products'); }}
                        className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                      >
                        <Settings className="w-4 h-4 text-gray-500" />
                        Администриране
                      </button>
                      <button
                        onClick={() => { setAdminMenuOpen(false); navigate('/admin/orders'); }}
                        className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                      >
                        <Archive className="w-4 h-4 text-gray-500" />
                        Архив
                      </button>
                      <button
                        onClick={() => { setAdminMenuOpen(false); navigate('/admin/smtp'); }}
                        className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                      >
                        <Mail className="w-4 h-4 text-gray-500" />
                        SMTP
                      </button>
                      <button
                        onClick={() => { setAdminMenuOpen(false); navigate('/admin/password'); }}
                        className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                      >
                        <Key className="w-4 h-4 text-gray-500" />
                        Парола
                      </button>
                      <button
                        onClick={() => { setAdminMenuOpen(false); navigate('/admin/users'); }}
                        className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                      >
                        <Users className="w-4 h-4 text-gray-500" />
                        Потребители
                      </button>
                    </div>
                  )}
                </div>
              )}
              {isLogistics && (
                <button
                  onClick={() => navigate('/logistics')}
                  className="bg-white/10 text-white px-3 py-2 rounded-lg font-semibold hover:bg-white/20 transition flex items-center gap-1.5 text-sm"
                  title="Логистика"
                >
                  <Truck className="w-4 h-4" />
                  Логистика
                </button>
              )}
              {isWarehouse && (
                <button
                  onClick={() => navigate('/warehouse')}
                  className="bg-white/10 text-white px-3 py-2 rounded-lg font-semibold hover:bg-white/20 transition flex items-center gap-1.5 text-sm"
                  title="Склад"
                >
                  <Warehouse className="w-4 h-4" />
                  Склад
                </button>
              )}
              <button
                onClick={() => setIsCartOpen(true)}
                className="relative btn-3d btn-gradient-accent text-white px-4 py-2 rounded-lg font-semibold transition flex items-center gap-2"
              >
                <ShoppingCart className="w-5 h-5" />
                <span className="hidden sm:inline">Количка</span>
                {cartItemCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                    {cartItemCount}
                  </span>
                )}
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
              <div className="flex items-center gap-3">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">
                  Категория:
                </label>
                <div className="relative">
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="appearance-none pl-4 pr-10 py-2.5 bg-white border-2 border-gray-200 rounded-xl text-sm font-medium text-gray-700 cursor-pointer transition focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 hover:border-primary/50 shadow-sm min-w-[180px]"
                  >
                    <option value="">Всички категории</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
                    <svg className="w-4 h-4 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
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
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAddToCart={addToCart}
                  />
                ))}
              </div>
              <div ref={sentinelRef} className="flex justify-center py-8">
                {loadingMore && (
                  <div className="flex items-center gap-2 text-gray-500">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-accent"></div>
                    <span className="text-sm">Зареждане на още продукти...</span>
                  </div>
                )}
              </div>
            </>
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