import { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Login } from './pages/Login';
import { SignUp } from './pages/SignUp';
import { ResetPassword } from './pages/ResetPassword';
import { Catalog } from './pages/Catalog';
import { AdminProducts } from './pages/AdminProducts';
import { OrdersArchive } from './pages/OrdersArchive';
import AdminSMTPSettings from './pages/AdminSMTPSettings';
import AdminPassword from './pages/AdminPassword';
import { AdminUsers } from './pages/AdminUsers';

function AppContent() {
  const { user, loading } = useAuth();
  const [showSignUp, setShowSignUp] = useState(false);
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

  const isRecoveryMode =
    currentHash.startsWith('#/reset-password') ||
    currentHash.includes('type=recovery') ||
    currentHash.includes('access_token=');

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
    return showSignUp ? (
      <SignUp onSwitchToLogin={() => setShowSignUp(false)} />
    ) : (
      <Login onSwitchToSignUp={() => setShowSignUp(true)} />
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

// fallback (ако нещо е грешно)
return <Catalog onNavigateToAdmin={() => setCurrentPage('admin')} /* ... */ />;

}



function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
