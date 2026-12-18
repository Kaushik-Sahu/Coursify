import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useRecoilState, useSetRecoilState } from 'recoil';
import {
  Home,
  BookOpen,
  GraduationCap,
  Heart,
  FolderKanban,
  UserCircle,
  LayoutDashboard,
  Users,
  UserCog,
  LogOut,
  LogIn,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { sidebarState, userState, authModalState } from '../store/atoms';
import api from '../api';

const MENU_ITEMS = {
  common: [
    { title: 'Home', icon: Home, path: '/', match: (p) => p === '/' },
    { title: 'Courses', icon: BookOpen, path: '/courses', match: (p) => p.startsWith('/courses') },
  ],
  user: [
    { title: 'My Learning', icon: GraduationCap, path: '/purchased', match: (p) => p.startsWith('/purchased') },
    { title: 'Wishlist', icon: Heart, path: '/wishlist', match: (p) => p.startsWith('/wishlist') },
    { title: 'Profile & Settings', icon: UserCircle, path: '/profile', match: (p) => p === '/profile' || p === '/settings' },
  ],
  admin: [
    {
      title: 'Creator Hub',
      icon: FolderKanban,
      path: '/admin/your-courses',
      match: (p) => p.startsWith('/admin/'),
    },
    { title: 'My Learning', icon: GraduationCap, path: '/purchased', match: (p) => p.startsWith('/purchased') },
    { title: 'Wishlist', icon: Heart, path: '/wishlist', match: (p) => p.startsWith('/wishlist') },
    { title: 'Profile & Settings', icon: UserCircle, path: '/profile', match: (p) => p === '/profile' || p === '/settings' },
  ],
  superadmin: [
    {
      title: 'Dashboard',
      icon: LayoutDashboard,
      path: '/superadmin/dashboard',
      match: (p) =>
        p === '/superadmin/dashboard' ||
        p === '/superadmin/users' ||
        p === '/superadmin/creators' ||
        p === '/superadmin/reports',
    },
    { title: 'Manage Users', icon: Users, path: '/superadmin/manage/users', match: (p) => p.startsWith('/superadmin/manage/users') },
    { title: 'Manage Creators', icon: UserCog, path: '/superadmin/manage/creators', match: (p) => p.startsWith('/superadmin/manage/creators') },
    { title: 'Manage Courses', icon: BookOpen, path: '/superadmin/manage/courses', match: (p) => p.startsWith('/superadmin/manage/courses') },
    { title: 'Profile & Settings', icon: UserCircle, path: '/profile', match: (p) => p === '/profile' || p === '/settings' },
  ],
};

const ROLE_BADGE = {
  user: { label: 'Learner', className: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300' },
  admin: { label: 'Creator', className: 'bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300' },
  superadmin: { label: 'SuperAdmin', className: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300' },
};

export function Sidebar() {
  const [open, setOpen] = useRecoilState(sidebarState);
  const [user, setUser] = useRecoilState(userState);
  const setAuthModal = useSetRecoilState(authModalState);
  const location = useLocation();
  const navigate = useNavigate();

  const closeOnMobile = () => {
    if (window.innerWidth < 768) {
      setOpen(false);
    }
  };

  const handleLogout = async () => {
    const logoutPath =
      user === 'superadmin'
        ? '/superadmin/logout'
        : user === 'admin'
        ? '/admin/logout'
        : '/users/logout';

    try {
      await api.post(logoutPath);
    } catch {
      // Clear local session even if the server call fails.
    } finally {
      const wasSuperAdmin = user === 'superadmin';
      localStorage.removeItem('accessToken');
      localStorage.removeItem('type');
      setUser(null);
      closeOnMobile();
      toast.success('Signed out');
      navigate(wasSuperAdmin ? '/superadmin/login' : '/');
    }
  };

  let menu = MENU_ITEMS.common;
  if (user === 'user') menu = [...MENU_ITEMS.common, ...MENU_ITEMS.user];
  else if (user === 'admin') menu = [...MENU_ITEMS.common, ...MENU_ITEMS.admin];
  else if (user === 'superadmin') menu = MENU_ITEMS.superadmin;

  const badge = user ? ROLE_BADGE[user] : null;

  return (
    <aside
      className={`fixed md:absolute top-16 md:top-0 left-0 h-[calc(100vh-4rem)] md:h-full bg-white dark:bg-slate-950 border-r border-slate-200/80 dark:border-slate-800 z-30 flex flex-col overflow-hidden transition-all duration-300 ${
        open ? 'w-60 px-3 py-5 opacity-100' : 'w-0 px-0 py-5 opacity-0 pointer-events-none'
      }`}
    >
      <div className="flex flex-col h-full min-w-[216px]">
        <div className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Navigation
        </div>

        <nav className="flex flex-col gap-1">
          {menu.map((item) => {
            const Icon = item.icon;
            const active = item.match(location.pathname);
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={closeOnMobile}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon size={18} className={active ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'} />
                <span className="truncate">{item.title}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
          {user ? (
            <>
              {badge && (
                <div className="px-3 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-medium">Signed in as</span>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${badge.className}`}>
                    {badge.label}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
              >
                <LogOut size={18} />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  closeOnMobile();
                  setAuthModal({ mode: 'login', role: 'user' });
                }}
                className="w-full flex items-center justify-center gap-2 h-10 rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 transition"
              >
                <LogIn size={16} />
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  closeOnMobile();
                  setAuthModal({ mode: 'signup', role: 'user' });
                }}
                className="w-full flex items-center justify-center gap-2 h-10 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm shadow-indigo-600/20 transition"
              >
                <UserPlus size={16} />
                Create account
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
