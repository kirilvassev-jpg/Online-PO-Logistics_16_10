import { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Login } from './pages/Login';
import { ResetPassword } from './pages/ResetPassword';
import { Catalog } from './pages/Catalog';
import { AdminProducts } from './pages/AdminProducts';
import { OrdersArchive } from './pages/OrdersArchive';
import AdminSMTPSettings from './pages/AdminSMTPSettings';
import AdminPassword from './pages/AdminPassword';
import { AdminUsers } from './pages/AdminUsers';
import { Invite } from './pages/Invite';

function AppContent() {
  const { user, loading } = useAuth();

  const [currentPage, setCurrentPage] = useState<
    'catalog' | 'admin' | 'orders' | 'smtp' | 'password' | 'users'
  >('catalog');

  const [currentHash, setCurrentHash] = useState(window.location.hash || '');

  useEffect(() => {
    const handleHashChange = () => {
      setCurrentHash(window.location.hash || '');
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Важно:
  // - Supabase invite линковете често идват с type=invite и/или /invite,
  //   и могат да съдържат access_token. Това НЕ е recovery.
  // - Recovery е само type=recovery или /reset-password
  const hash = currentHash || '';

  const isInviteMode =
    hash.startsWith('#/invite') ||
    hash.includes('/invite') ||
    hash.includes('type=invite');

  const isRecoveryMode =
    hash.startsWith('#/reset-password') ||
    hash.includes('type=recovery');

  // 1) Invite има приоритет пред Recovery (защото invite линкът може да съдържа access_token)
  if (isInviteMode) {
    return <Invite />;
  }

  // 2) Reset password само ако наистина е recovery/reset-password
  if (isRecoveryMode) {
    return <ResetPassword />;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-primary flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-16 w-16 border-b-2 border-accent mb-4"></div>
          <p className="text-white text-lg">Зареждане...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  if (currentPage === 'catalog') {
    return (
      <Catalog
        onNavigateToAdmin={() => setCurrentPage('admin')}
        onNavigateToOrders={() => setCurrentPage('orders')}
        onNavigateToSMTP={() => setCurrentPage('smtp')}
        onNavigateToPassword={() => setCurrentPage('password')}
        onNavigateToUsers={() => setCurrentPage('users')}
      />
    );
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
  return <Catalog onNavigateToAdmin={() => setCurrentPage('admin')} onNavigateToOrders={() => setCurrentPage('orders')} onNavigateToSMTP={() => setCurrentPage('smtp')} onNavigateToPassword={() => setCurrentPage('password')} onNavigateToUsers={() => setCurrentPage('users')} />;
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
