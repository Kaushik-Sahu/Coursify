import { useEffect } from 'react';
import { useRecoilState, useRecoilValue } from 'recoil';
import { useLocation } from 'react-router-dom';
import { sidebarState, darkModeState } from './store/atoms';
import { Header } from './components/Header';
import { Sidebar } from './ui/Sidebar';
import AuthModal from './components/AuthModal';
import AppRoutes from './routes';

function App() {
  const [open, setOpen] = useRecoilState(sidebarState);
  const darkMode = useRecoilValue(darkModeState);
  const location = useLocation();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('darkMode', String(darkMode));
  }, [darkMode]);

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
