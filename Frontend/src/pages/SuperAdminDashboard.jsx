import { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSetRecoilState } from 'recoil';
import {
  Users,
  UserCog,
  Trash2,
  RefreshCw,
  BookOpen,
  AlertCircle,
  Clock,
  Search,
  ChevronLeft,
  ChevronRight,
  ShieldPlus,
  X,
  LogOut,
  ShieldAlert,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '../api';
import { userState } from '../store/atoms';
import ConfirmModal from '../components/ConfirmModal';
import { formatBytes, formatDate, getErrorMessage } from '../utils/format';

const ITEMS_PER_PAGE = 15;

export default function SuperAdminDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const setUser = useSetRecoilState(userState);

  const getTab = useCallback(() => {
    if (location.pathname.includes('/users')) return 'users';
    if (location.pathname.includes('/creators')) return 'creators';
    if (location.pathname.includes('/reports')) return 'reports';
    return 'overview';
  }, [location.pathname]);
  const [activeTab, setActiveTab] = useState(() => getTab());

  const [stats, setStats] = useState({ users: 0, creators: 0, courses: 0, newReports: 0, inProgressReports: 0 });
  const [loadingStats, setLoadingStats] = useState(false);

  const [users, setUsers] = useState([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [usersPage, setUsersPage] = useState(1);
  const [usersTotalPages, setUsersTotalPages] = useState(1);
  const [usersSearch, setUsersSearch] = useState('');
  const [usersLoading, setUsersLoading] = useState(false);

  const [creators, setCreators] = useState([]);
  const [creatorsTotal, setCreatorsTotal] = useState(0);
  const [creatorsPage, setCreatorsPage] = useState(1);
  const [creatorsTotalPages, setCreatorsTotalPages] = useState(1);
  const [creatorsSearch, setCreatorsSearch] = useState('');
  const [creatorsLoading, setCreatorsLoading] = useState(false);

  const [reports, setReports] = useState([]);
  const [reportsTotal, setReportsTotal] = useState(0);
  const [reportsPage, setReportsPage] = useState(1);
  const [reportsTotalPages, setReportsTotalPages] = useState(1);
  const [reportsStatusFilter, setReportsStatusFilter] = useState('Open');
  const [reportsLoading, setReportsLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [reportEmailTarget, setReportEmailTarget] = useState('reporter');
  const [reportEmailMessage, setReportEmailMessage] = useState('');
  const [reportEmailLoading, setReportEmailLoading] = useState(false);
  const [videoActionLoading, setVideoActionLoading] = useState(false);

  const [actionLoading, setActionLoading] = useState(null);
  const [elevateTarget, setElevateTarget] = useState(null);
  const [elevateLoading, setElevateLoading] = useState(false);
  const [confirmState, setConfirmState] = useState(null); // { type: 'user'|'creator'|'video', id?, label }
  const [confirmLoading, setConfirmLoading] = useState(false);

  const usersDebounceRef = useRef(null);
  const creatorsDebounceRef = useRef(null);

  useEffect(() => {
    setActiveTab(getTab());
  }, [getTab]);

  const fetchStats = useCallback(async (forceRefresh = false) => {
    setLoadingStats(true);
    try {
      const res = await api.get(`/superadmin/stats${forceRefresh ? '?refresh=true' : ''}`);
      setStats(res.data.stats);
      if (forceRefresh) toast.success('Statistics refreshed.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to fetch statistics.'));
    } finally {
      setLoadingStats(false);
    }
  }, []);

  const fetchUsers = useCallback(async (page = 1, search = '') => {
    setUsersLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: ITEMS_PER_PAGE });
      if (search) params.set('search', search);
      const res = await api.get(`/superadmin/users?${params}`);
      setUsers(res.data.users || []);
      setUsersTotal(res.data.total || 0);
      setUsersPage(res.data.page || 1);
      setUsersTotalPages(res.data.totalPages || 1);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to fetch users.'));
    } finally {
      setUsersLoading(false);
    }
  }, []);

  const fetchCreators = useCallback(async (page = 1, search = '') => {
    setCreatorsLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: ITEMS_PER_PAGE });
      if (search) params.set('search', search);
      const res = await api.get(`/superadmin/creators?${params}`);
      setCreators(res.data.creators || []);
      setCreatorsTotal(res.data.total || 0);
      setCreatorsPage(res.data.page || 1);
      setCreatorsTotalPages(res.data.totalPages || 1);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to fetch creators.'));
    } finally {
      setCreatorsLoading(false);
    }
  }, []);

  const fetchReports = useCallback(async (page = 1, status = 'Open') => {
    setReportsLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: ITEMS_PER_PAGE });
      if (status) params.set('status', status);
      const res = await api.get(`/superadmin/reports?${params}`);
      setReports(res.data.reports || []);
      setReportsTotal(res.data.total || 0);
      setReportsPage(res.data.page || 1);
      setReportsTotalPages(res.data.totalPages || 1);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to fetch reports.'));
    } finally {
      setReportsLoading(false);
    }
  }, []);

  // Load only the data needed for the currently visible tab.
  useEffect(() => {
    if (activeTab === 'overview') fetchStats();
    else if (activeTab === 'users') fetchUsers(1, '');
    else if (activeTab === 'creators') fetchCreators(1, '');
    else if (activeTab === 'reports') fetchReports(1, 'Open');
  }, [activeTab, fetchStats, fetchUsers, fetchCreators, fetchReports]);

  const handleUsersSearchChange = (value) => {
    setUsersSearch(value);
    clearTimeout(usersDebounceRef.current);
    usersDebounceRef.current = setTimeout(() => fetchUsers(1, value), 350);
  };

  const handleCreatorsSearchChange = (value) => {
    setCreatorsSearch(value);
    clearTimeout(creatorsDebounceRef.current);
    creatorsDebounceRef.current = setTimeout(() => fetchCreators(1, value), 350);
  };

  const handleConfirmAction = async () => {
    if (!confirmState) return;
    setConfirmLoading(true);
    try {
      if (confirmState.type === 'user' || confirmState.type === 'creator') {
        await api.delete(`/superadmin/${confirmState.type}/${confirmState.id}`);
        toast.success(`${confirmState.type === 'user' ? 'User' : 'Creator'} deleted.`);
        if (confirmState.type === 'user') fetchUsers(usersPage, usersSearch);
        else fetchCreators(creatorsPage, creatorsSearch);
        fetchStats(true);
      } else if (confirmState.type === 'video' && selectedReport) {
        await api.delete(`/superadmin/reports/${selectedReport._id}/video`);
        toast.success('Video permanently deleted.');
        setSelectedReport(null);
        fetchReports(reportsPage, reportsStatusFilter);
      }
      setConfirmState(null);
    } catch (err) {
      toast.error(getErrorMessage(err, `Failed to delete ${confirmState.type}.`));
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleUpdateReportStatus = async (id, newStatus) => {
    setActionLoading(id);
    try {
      await api.put(`/superadmin/reports/${id}/status`, { status: newStatus });
      toast.success(`Report marked as ${newStatus}.`);
      fetchReports(reportsPage, reportsStatusFilter);
      fetchStats();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update report status.'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleSendReportEmail = async (e) => {
    e.preventDefault();
    if (!reportEmailMessage.trim() || !selectedReport) return;
    setReportEmailLoading(true);
    try {
      await api.post(`/superadmin/reports/${selectedReport._id}/email`, {
        target: reportEmailTarget,
        subject: `Coursify Support: Re: ${selectedReport.subject}`,
        message: reportEmailMessage.trim(),
      });
      toast.success('Email sent successfully.');
      setReportEmailMessage('');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to send email.'));
    } finally {
      setReportEmailLoading(false);
    }
  };

  const handleToggleBlockVideo = async () => {
    if (!selectedReport?.videoId) return;
    setVideoActionLoading(true);
    try {
      const res = await api.put(`/superadmin/reports/${selectedReport._id}/video/toggle-block`);
      toast.success(res.data.message);
      const nextHidden = res.data.hidden;
      setSelectedReport((prev) =>
        prev ? { ...prev, videoId: { ...prev.videoId, hidden: nextHidden } } : null
      );
      setReports((prev) =>
        prev.map((r) =>
          r._id === selectedReport._id && r.videoId
            ? { ...r, videoId: { ...r.videoId, hidden: nextHidden } }
            : r
        )
      );
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update video visibility.'));
    } finally {
      setVideoActionLoading(false);
    }
  };

  const handleElevate = async () => {
    if (!elevateTarget) return;
    setElevateLoading(true);
    try {
      const res = await api.post('/superadmin/elevate', {
        userId: elevateTarget._id,
        role: elevateTarget.type,
      });
      toast.success(res.data.message || `${elevateTarget.username} elevated to SuperAdmin.`);
      setElevateTarget(null);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to elevate account.'));
    } finally {
      setElevateLoading(false);
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'overview') navigate('/superadmin/dashboard');
    else navigate(`/superadmin/${tab}`);
  };

  const handleLogout = async () => {
    try {
      await api.post('/superadmin/logout');
    } catch {
      // Clear local session regardless.
    } finally {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('type');
      setUser(null);
      toast.success('Signed out.');
      navigate('/superadmin/login');
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col animate-fade-in text-left">
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">SuperAdmin Console</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Platform metrics, accounts, and content moderation
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fetchStats(true)}
            disabled={loadingStats}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 rounded-xl text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition disabled:opacity-50"
          >
            <RefreshCw size={14} className={loadingStats ? 'animate-spin' : ''} />
            Refresh Stats
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-900/50 transition"
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 px-5 sm:px-6 flex gap-1 overflow-x-auto">
        {[
          { key: 'overview', label: 'Overview', icon: BookOpen },
          { key: 'users', label: 'Users', icon: Users },
          { key: 'creators', label: 'Creators', icon: UserCog },
          { key: 'reports', label: 'Reports', icon: ShieldAlert },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleTabChange(tab.key)}
              className={`inline-flex items-center gap-2 px-4 py-3 text-xs font-bold whitespace-nowrap border-b-2 transition ${
                active
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Icon size={15} />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="flex-grow p-5 sm:p-6">
        {activeTab === 'overview' && (
          <div className="max-w-6xl mx-auto space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {[
                { label: 'Total Users', value: stats.users, icon: Users, color: 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400' },
                { label: 'Total Creators', value: stats.creators, icon: UserCog, color: 'bg-violet-50 dark:bg-violet-950/40 text-violet-600 dark:text-violet-400' },
                { label: 'Total Courses', value: stats.courses, icon: BookOpen, color: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400' },
                { label: 'Open Reports', value: stats.newReports, icon: AlertCircle, color: 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400' },
                { label: 'In Progress', value: stats.inProgressReports, icon: Clock, color: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400' },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.label}
                    className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm"
                  >
                    <div className="flex items-center gap-2.5 mb-3">
                      <div className={`p-2 rounded-xl ${card.color}`}>
                        <Icon size={18} />
                      </div>
                      <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        {card.label}
                      </span>
                    </div>
                    <p className="text-3xl font-extrabold text-slate-900 dark:text-white">{card.value}</p>
                  </div>
                );
              })}
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Quick Actions</h3>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/superadmin/manage/users')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 rounded-xl text-xs font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/40 transition"
                >
                  <Users size={14} /> Manage Users
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/superadmin/manage/creators')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 rounded-xl text-xs font-semibold hover:bg-violet-100 dark:hover:bg-violet-900/40 transition"
                >
                  <UserCog size={14} /> Manage Creators
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/superadmin/manage/courses')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 rounded-xl text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition"
                >
                  <BookOpen size={14} /> Manage Courses
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('reports')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-900/40 transition"
                >
                  <ShieldAlert size={14} /> Review Reports
                </button>
              </div>
            </div>
          </div>
        )}

        {(activeTab === 'users' || activeTab === 'creators') && (() => {
          const isUsers = activeTab === 'users';
          const items = isUsers ? users : creators;
          const total = isUsers ? usersTotal : creatorsTotal;
          const page = isUsers ? usersPage : creatorsPage;
          const totalPages = isUsers ? usersTotalPages : creatorsTotalPages;
          const searchVal = isUsers ? usersSearch : creatorsSearch;
          const loading = isUsers ? usersLoading : creatorsLoading;
          const onSearch = isUsers ? handleUsersSearchChange : handleCreatorsSearchChange;
          const onPage = isUsers
            ? (p) => fetchUsers(p, usersSearch)
            : (p) => fetchCreators(p, creatorsSearch);

          return (
            <div className="max-w-6xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                <div>
                  <h2 className="text-xl font-bold">{isUsers ? 'Users' : 'Creators'}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{total} total accounts</p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchVal}
                    onChange={(e) => onSearch(e.target.value)}
                    placeholder="Search username or email..."
                    className="w-full h-10 pl-9 pr-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                  {searchVal && (
                    <button
                      type="button"
                      onClick={() => onSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
                {loading ? (
                  <div className="p-12 text-center text-sm text-slate-400 flex items-center justify-center gap-2">
                    <Loader2 size={16} className="animate-spin" /> Loading...
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[680px]">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200/70 dark:border-slate-800 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                          <th className="p-4">Username</th>
                          <th className="p-4">Email</th>
                          <th className="p-4">Auth</th>
                          <th className="p-4">Joined</th>
                          <th className="p-4">{isUsers ? 'Enrolled' : 'Storage'}</th>
                          <th className="p-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="p-12 text-center text-sm text-slate-400">
                              No {isUsers ? 'users' : 'creators'} found.
                            </td>
                          </tr>
                        ) : (
                          items.map((account) => (
                            <tr
                              key={account._id}
                              className="border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition"
                            >
                              <td className="p-4 text-sm font-semibold">{account.username}</td>
                              <td className="p-4 text-sm text-slate-500 dark:text-slate-400">{account.email}</td>
                              <td className="p-4">
                                <span
                                  className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${
                                    account.googleId
                                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                                  }`}
                                >
                                  {account.googleId ? 'Google' : 'Email'}
                                </span>
                              </td>
                              <td className="p-4 text-sm text-slate-500 dark:text-slate-400">
                                {formatDate(account.createdAt, account._id)}
                              </td>
                              <td className="p-4 text-xs font-bold">
                                {isUsers ? (
                                  <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                                    {account.enrolledCourses?.length || 0}
                                  </span>
                                ) : (
                                  <span className="bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 px-2 py-0.5 rounded-md">
                                    {formatBytes(account.storageUsed)}
                                  </span>
                                )}
                              </td>
                              <td className="p-4 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setElevateTarget({
                                        _id: account._id,
                                        username: account.username,
                                        email: account.email,
                                        type: isUsers ? 'user' : 'creator',
                                      })
                                    }
                                    className="p-2 rounded-lg text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition"
                                    title="Elevate to SuperAdmin"
                                  >
                                    <ShieldPlus size={16} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmState({
                                        type: isUsers ? 'user' : 'creator',
                                        id: account._id,
                                        label: account.username,
                                      })
                                    }
                                    className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                                    title="Delete account"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {totalPages > 1 && (
                  <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
                    <span className="text-xs text-slate-500">
                      Page {page} of {totalPages} · {total} total
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={page <= 1 || loading}
                        onClick={() => onPage(page - 1)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold disabled:opacity-40"
                      >
                        <ChevronLeft size={14} /> Prev
                      </button>
                      <button
                        type="button"
                        disabled={page >= totalPages || loading}
                        onClick={() => onPage(page + 1)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold disabled:opacity-40"
                      >
                        Next <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {activeTab === 'reports' && (
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="text-xl font-bold">Reports Management</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Review flagged courses and videos, contact parties, and update status.
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <select
                  value={reportsStatusFilter}
                  onChange={(e) => {
                    setReportsStatusFilter(e.target.value);
                    fetchReports(1, e.target.value);
                  }}
                  className="h-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold rounded-xl px-3.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                >
                  <option value="">All Statuses</option>
                  <option value="Open">Open</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                </select>
                <button
                  type="button"
                  onClick={() => fetchReports(reportsPage, reportsStatusFilter)}
                  className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800"
                  title="Refresh"
                >
                  <RefreshCw size={16} className={reportsLoading ? 'animate-spin' : ''} />
                </button>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
              {reportsLoading ? (
                <div className="p-12 text-center text-sm text-slate-400 flex items-center justify-center gap-2">
                  <Loader2 size={16} className="animate-spin" /> Loading reports...
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[780px]">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200/70 dark:border-slate-800 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        <th className="p-4">Reporter</th>
                        <th className="p-4">Target</th>
                        <th className="p-4">Issue</th>
                        <th className="p-4">Status</th>
                        <th className="p-4">Date</th>
                        <th className="p-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reports.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-12 text-center text-sm text-slate-400">
                            No reports found.
                          </td>
                        </tr>
                      ) : (
                        reports.map((report) => (
                          <tr
                            key={report._id}
                            className="border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition"
                          >
                            <td className="p-4 text-sm">
                              <div className="font-semibold">{report.reporterId?.username || 'Deleted'}</div>
                              <div className="text-xs text-slate-500">{report.reporterId?.email || ''}</div>
                            </td>
                            <td className="p-4 text-sm">
                              {report.videoId ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const cId = report.courseId?._id || report.courseId;
                                    if (cId) navigate(`/course/${cId}?videoId=${report.videoId._id || report.videoId}`);
                                  }}
                                  className="text-indigo-600 dark:text-indigo-400 hover:underline text-left"
                                >
                                  <span className="text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 px-1.5 py-0.5 rounded mr-1.5">
                                    Video
                                  </span>
                                  {report.videoId.title}
                                  {report.videoId.hidden && (
                                    <span className="ml-1.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                      (Hidden)
                                    </span>
                                  )}
                                </button>
                              ) : report.courseId ? (
                                <button
                                  type="button"
                                  onClick={() => navigate(`/course/${report.courseId._id || report.courseId}`, { state: { preview: true } })}
                                  className="text-emerald-600 dark:text-emerald-400 hover:underline text-left"
                                >
                                  <span className="text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded mr-1.5">
                                    Course
                                  </span>
                                  {report.courseId.title}
                                </button>
                              ) : (
                                <span className="text-slate-400 italic">Removed</span>
                              )}
                            </td>
                            <td className="p-4 max-w-xs">
                              <div className="text-sm font-bold text-rose-600 dark:text-rose-400">{report.subject}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{report.description}</div>
                            </td>
                            <td className="p-4">
                              <span
                                className={`px-2 py-0.5 text-[10px] font-bold rounded-md whitespace-nowrap ${
                                  report.status === 'Resolved'
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                    : report.status === 'In Progress'
                                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                                    : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                                }`}
                              >
                                {report.status}
                              </span>
                            </td>
                            <td className="p-4 text-xs text-slate-500 whitespace-nowrap">
                              {formatDate(report.createdAt, report._id)}
                            </td>
                            <td className="p-4 text-right whitespace-nowrap">
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedReport(report)}
                                  className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 rounded-lg text-xs font-semibold hover:bg-indigo-100"
                                >
                                  Details
                                </button>
                                {report.status === 'Open' && (
                                  <button
                                    type="button"
                                    disabled={actionLoading === report._id}
                                    onClick={() => handleUpdateReportStatus(report._id, 'In Progress')}
                                    className="px-2.5 py-1 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 rounded-lg text-xs font-semibold disabled:opacity-40"
                                  >
                                    In Progress
                                  </button>
                                )}
                                {report.status !== 'Resolved' && (
                                  <button
                                    type="button"
                                    disabled={actionLoading === report._id}
                                    onClick={() => handleUpdateReportStatus(report._id, 'Resolved')}
                                    className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 rounded-lg text-xs font-semibold disabled:opacity-40"
                                  >
                                    Resolve
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {reportsTotalPages > 1 && (
                <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
                  <span className="text-xs text-slate-500">
                    Page {reportsPage} of {reportsTotalPages} · {reportsTotal} total
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={reportsPage <= 1 || reportsLoading}
                      onClick={() => fetchReports(reportsPage - 1, reportsStatusFilter)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold disabled:opacity-40"
                    >
                      <ChevronLeft size={14} /> Prev
                    </button>
                    <button
                      type="button"
                      disabled={reportsPage >= reportsTotalPages || reportsLoading}
                      onClick={() => fetchReports(reportsPage + 1, reportsStatusFilter)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold disabled:opacity-40"
                    >
                      Next <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Elevate Modal */}
      {elevateTarget && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[200] flex items-center justify-center p-4 animate-fade-in"
          onClick={() => !elevateLoading && setElevateTarget(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl p-6 w-full max-w-md border border-slate-200 dark:border-slate-800 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 text-amber-600 rounded-xl">
                <ShieldPlus size={20} />
              </div>
              <h3 className="text-lg font-bold">Elevate to SuperAdmin</h3>
            </div>
            <div className="bg-slate-50 dark:bg-slate-950/60 rounded-xl p-3.5 mb-4 border border-slate-200/70 dark:border-slate-800">
              <p className="text-sm font-bold">{elevateTarget.username}</p>
              <p className="text-xs text-slate-500">{elevateTarget.email}</p>
              <p className="text-[10px] text-slate-400 uppercase font-bold mt-1">
                Role: {elevateTarget.type === 'creator' ? 'Creator' : 'User'}
              </p>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-5 leading-relaxed">
              Creates a SuperAdmin account with this user&apos;s existing password hash. Google-only accounts without a password cannot be elevated.
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setElevateTarget(null)}
                className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={elevateLoading}
                onClick={handleElevate}
                className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-semibold disabled:opacity-50"
              >
                {elevateLoading ? 'Elevating...' : 'Confirm Elevation'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Detail Modal */}
      {selectedReport && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[200] flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setSelectedReport(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl p-6 w-full max-w-xl border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <ShieldAlert size={18} className="text-indigo-500" />
                Report Details
              </h3>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X size={16} />
              </button>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950/60 rounded-2xl p-4 mb-5 border border-slate-200/70 dark:border-slate-800 space-y-3 text-sm">
              <div>
                <p className="text-[11px] text-slate-400 font-bold uppercase">Subject</p>
                <p className="font-bold">{selectedReport.subject}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400 font-bold uppercase">Description</p>
                <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{selectedReport.description}</p>
              </div>
              <div className="flex flex-wrap gap-6 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-xs">
                <div>
                  <span className="text-slate-400 block">Reporter</span>
                  <span className="font-semibold">
                    {selectedReport.reporterId?.username || 'Deleted'} ({selectedReport.reporterId?.email || '—'})
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Target</span>
                  <span className="font-semibold">
                    {selectedReport.courseId?.title || 'Unknown'}
                    {selectedReport.videoId ? ` › ${selectedReport.videoId.title}` : ''}
                  </span>
                </div>
              </div>
            </div>

            <form onSubmit={handleSendReportEmail} className="space-y-3 mb-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Send Email Update</h4>
              <div className="flex gap-4 text-xs">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="emailTarget"
                    checked={reportEmailTarget === 'reporter'}
                    onChange={() => setReportEmailTarget('reporter')}
                    className="accent-indigo-600"
                  />
                  Reporter
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="emailTarget"
                    checked={reportEmailTarget === 'creator'}
                    onChange={() => setReportEmailTarget('creator')}
                    className="accent-indigo-600"
                  />
                  Course Creator
                </label>
              </div>
              <textarea
                value={reportEmailMessage}
                onChange={(e) => setReportEmailMessage(e.target.value)}
                rows={4}
                placeholder={`Write a message to the ${reportEmailTarget}...`}
                className="w-full p-3 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-y"
              />
              <button
                type="submit"
                disabled={reportEmailLoading || !reportEmailMessage.trim()}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold disabled:opacity-50"
              >
                {reportEmailLoading ? 'Sending...' : 'Send Email'}
              </button>
            </form>

            {selectedReport.videoId && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Video Moderation · Currently {selectedReport.videoId.hidden ? 'Hidden' : 'Visible'}
                </h4>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={videoActionLoading}
                    onClick={handleToggleBlockVideo}
                    className="px-4 py-2 bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 rounded-xl text-xs font-semibold disabled:opacity-50"
                  >
                    {selectedReport.videoId.hidden ? 'Restore Video' : 'Hide Video'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmState({
                        type: 'video',
                        label: selectedReport.videoId.title,
                      })
                    }
                    className="px-4 py-2 bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-semibold"
                  >
                    Delete Video Permanently
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmState)}
        title={`Delete ${confirmState?.type === 'creator' ? 'Creator' : confirmState?.type === 'video' ? 'Video' : 'User'}`}
        message={
          confirmState?.type === 'creator' ? (
            <>
              Permanently delete creator <strong className="text-slate-900 dark:text-white">{confirmState.label}</strong> and
              all of their courses and videos?
            </>
          ) : (
            <>
              Permanently delete <strong className="text-slate-900 dark:text-white">{confirmState?.label}</strong>? This action cannot be undone.
            </>
          )
        }
        confirmLabel="Permanently Delete"
        loading={confirmLoading}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
