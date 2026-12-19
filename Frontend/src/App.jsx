import { useEffect } from 'react';
import { useRecoilState, useRecoilValue, useSetRecoilState } from 'recoil';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { sidebarState, darkModeState, userState, authModalState } from './store/atoms';
import { Header } from './components/Header';
import { Sidebar } from './ui/Sidebar';
import AuthModal from './components/AuthModal';
import AppRoutes from './routes';

const PROTECTED_PREFIXES = ['/purchased', '/wishlist', '/profile', '/settings', '/admin', '/superadmin'];

function isProtectedPath(pathname) {
  if (pathname === '/superadmin/login') return false;
  return PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function App() {
  const [open, setOpen] = useRecoilState(sidebarState);
  const darkMode = useRecoilValue(darkModeState);
  const setUser = useSetRecoilState(userState);
  const setAuthModal = useSetRecoilState(authModalState);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('darkMode', String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    const handleAuthExpired = (event) => {
      const { isSuperAdmin, suspended } = event.detail || {};
      setUser(null);

      if (isProtectedPath(location.pathname) || suspended) {
        toast.info(
          suspended
            ? 'Your account has been suspended.'
            : 'Please sign in again to continue.',
          { id: 'session-expired' }
        );

        if (isSuperAdmin) {
          if (location.pathname !== '/superadmin/login') {
            navigate('/superadmin/login', { replace: true });
          }
        } else {
          navigate('/', { replace: true });
          if (!suspended) {
            setAuthModal({ mode: 'login', role: 'user' });
          }
        }
      }
    };

    const handleStorage = (event) => {
      if (event.key === 'accessToken' && !event.newValue) {
        setUser(null);
      } else if (event.key === 'type' && localStorage.getItem('accessToken')) {
        setUser(event.newValue || null);
      }
    };

    window.addEventListener('auth:expired', handleAuthExpired);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('auth:expired', handleAuthExpired);
      window.removeEventListener('storage', handleStorage);
    };
  }, [location.pathname, navigate, setUser, setAuthModal]);

  const isFullScreenRoute = location.pathname === '/superadmin/login';

  if (isFullScreenRoute) {
    return (
      <>
        <AppRoutes />
        <AuthModal />
      </>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50 transition-colors duration-200">
      <Header />
      <div className="flex-grow relative overflow-hidden">
        <Sidebar />
        {open && (
          <div
            onClick={() => setOpen(false)}
            className="md:hidden fixed inset-0 bg-slate-950/50 backdrop-blur-[1px] z-20"
          />
        )}
        <div
          className={`h-full overflow-y-auto transition-all duration-300 ${
            open ? 'md:ml-60' : 'ml-0'
          }`}
        >
          <AppRoutes />
        </div>
      </div>
      <AuthModal />
    </div>
  );
}

export default App;
