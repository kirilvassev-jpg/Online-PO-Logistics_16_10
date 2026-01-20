import { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { supabase } from './lib/supabase';
import { Login } from './pages/Login';
import { SignUp } from './pages/SignUp';
import { ResetPassword } from './pages/ResetPassword';
import { Catalog } from './pages/Catalog';
import { AdminProducts } from './pages/AdminProducts';
import { OrdersArchive } from './pages/OrdersArchive';
import AdminSMTPSettings from './pages/AdminSMTPSettings';
import AdminPassword from './pages/AdminPassword';

function AppContent() {
  const { user, loading } = useAuth();
  const [showSignUp, setShowSignUp] = useState(false);
  const [currentPage, setCurrentPage] = useState<'catalog' | 'admin' | 'orders' | 'smtp' | 'password'>('catalog');
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);

  useEffect(() => {
    const handleRecovery = async () => {
      const search = window.location.search || '';
      const hash = window.location.hash || '';
      const path = window.location.pathname || '';

      const explicitReset =
        hash.startsWith('#reset-password') || path === '/reset-password';

      const hasTokens =
        hash.includes('access_token=') && hash.includes('refresh_token=');

      if (explicitReset || hasTokens) {
        setIsRecoveryMode(true);
        return;
      }

      if (search.includes('code=')) {
        const { error } = await supabase.auth.exchangeCodeForSession(
          window.location.href
        );
        if (!error) {
          setIsRecoveryMode(true);
        }
      }
    };

    handleRecovery();
  }, []);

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

  return <OrdersArchive onNavigateToCatalog={() => setCurrentPage('catalog')} />;
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
