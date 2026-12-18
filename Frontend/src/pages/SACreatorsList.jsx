import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ChevronLeft, ChevronRight, X, UserX, UserCheck, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '../api';
import { formatBytes, formatDate, getErrorMessage } from '../utils/format';

export default function SACreatorsList() {
  const navigate = useNavigate();
  const [creators, setCreators] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const debounceRef = useRef(null);

  const fetchCreators = async (p = 1, s = '') => {
    setLoading(true);
    try {
      const res = await api.get('/superadmin/creators', { params: { page: p, limit: 15, search: s } });
      setCreators(res.data.creators || []);
      setTotal(res.data.total || 0);
      setPage(res.data.page || 1);
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load creators.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCreators(1, '');
  }, []);

  const handleSearchChange = (value) => {
    setSearch(value);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchCreators(1, value), 350);
  };

  return (
    <div className="min-h-screen p-5 sm:p-8 animate-fade-in text-left">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Manage Creators
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Monitor creator accounts, storage usage, and courses ({total} total).
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/30">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search by username or email..."
                className="w-full h-10 pl-10 pr-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => handleSearchChange('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-12 text-center text-sm text-slate-400 flex items-center justify-center gap-2">
                <Loader2 size={16} className="animate-spin" /> Loading creators...
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200/70 dark:border-slate-800 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="p-4">Username</th>
                    <th className="p-4">Email</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Courses</th>
                    <th className="p-4">Storage</th>
                    <th className="p-4">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {creators.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-12 text-center text-sm text-slate-400">
                        {search ? 'No creators match your search.' : 'No creators found.'}
                      </td>
                    </tr>
                  ) : (
                    creators.map((creator) => (
                      <tr
                        key={creator._id}
                        onClick={() => navigate(`/superadmin/manage/creators/${creator._id}`)}
                        className="border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition cursor-pointer"
                      >
                        <td className="p-4 font-semibold text-sm">{creator.username}</td>
                        <td className="p-4 text-sm text-slate-500 dark:text-slate-400">{creator.email}</td>
                        <td className="p-4">
                          {creator.blocked ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-md bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">
                              <UserX size={12} /> Blocked
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                              <UserCheck size={12} /> Active
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-xs font-bold">
                          <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                            {creator.coursesCount || 0}
                          </span>
                        </td>
                        <td className="p-4 text-sm text-slate-500 dark:text-slate-400">
                          {formatBytes(creator.storageUsed)}
                        </td>
                        <td className="p-4 text-sm text-slate-500 dark:text-slate-400">
                          {formatDate(creator.createdAt, creator._id)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
              <span className="text-xs text-slate-500">
                Page {page} of {totalPages} · {total} total
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => fetchCreators(page - 1, search)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold disabled:opacity-40"
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages || loading}
                  onClick={() => fetchCreators(page + 1, search)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold disabled:opacity-40"
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
