import { useState } from 'react';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Catalog } from './pages/Catalog';
import { AdminProducts } from './pages/AdminProducts';
import { OrdersArchive } from './pages/OrdersArchive';
import AdminSMTPSettings from './pages/AdminSMTPSettings';
import AdminPassword from './pages/AdminPassword';
import { AdminUsers } from './pages/AdminUsers';
import { Logistics } from './pages/Logistics';
import { Warehouse } from './pages/Warehouse';

function AppContent() {
  const { user, loading } = useAuth();

  const [currentPage, setCurrentPage] = useState<
    'dashboard' | 'catalog' | 'admin' | 'orders' | 'smtp' | 'password' | 'users' | 'logistics' | 'warehouse'
  >('dashboard');

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #1A3C6E 0%, #0F2548 50%, #2196F3 100%)' }}>
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-16 w-16 border-b-2 border-white mb-4"></div>
          <p className="text-white text-lg">Зареждане...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  if (currentPage === 'dashboard') {
    return (
      <Dashboard
        onNavigateToCatalog={() => setCurrentPage('catalog')}
        onNavigateToLogistics={() => setCurrentPage('logistics')}
        onNavigateToWarehouse={() => setCurrentPage('warehouse')}
      />
    );
  }

  if (currentPage === 'catalog') {
    return (
      <Catalog
        onNavigateToAdmin={() => setCurrentPage('admin')}
        onNavigateToOrders={() => setCurrentPage('orders')}
        onNavigateToSMTP={() => setCurrentPage('smtp')}
        onNavigateToPassword={() => setCurrentPage('password')}
        onNavigateToUsers={() => setCurrentPage('users')}
        onNavigateToLogistics={() => setCurrentPage('logistics')}
        onNavigateToWarehouse={() => setCurrentPage('warehouse')}
      />
    );
  }

  if (currentPage === 'logistics') {
    return <Logistics onNavigateToCatalog={() => setCurrentPage('catalog')} />;
  }

  if (currentPage === 'warehouse') {
    return <Warehouse onNavigateToCatalog={() => setCurrentPage('catalog')} />;
  }

  if (currentPage === 'admin') {
    return <AdminProducts onNavigateToCatalog={() => setCurrentPage('catalog')} />;
  }

  if (currentPage === 'smtp') {
    return <AdminSMTPSettings />;
  }

  if (currentPage === 'password') {
    return <AdminPassword onNavigateToCatalog={() => setCurrentPage('catalog')} />;
  }

  if (currentPage === 'users') {
    return <AdminUsers onNavigateBack={() => setCurrentPage('catalog')} />;
  }

  if (currentPage === 'orders') {
    return <OrdersArchive onNavigateToCatalog={() => setCurrentPage('catalog')} />;
  }

  // fallback
  return <Catalog onNavigateToAdmin={() => setCurrentPage('admin')} onNavigateToOrders={() => setCurrentPage('orders')} onNavigateToSMTP={() => setCurrentPage('smtp')} onNavigateToPassword={() => setCurrentPage('password')} onNavigateToUsers={() => setCurrentPage('users')} onNavigateToLogistics={() => setCurrentPage('logistics')} onNavigateToWarehouse={() => setCurrentPage('warehouse')} />;
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
      <Toaster position="top-right" richColors closeButton />
    </AuthProvider>
  );
}

export default App;
