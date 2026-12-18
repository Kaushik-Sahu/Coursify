import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ChevronLeft, ChevronRight, X, Eye, EyeOff, MessageSquare, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '../api';
import ConfirmModal from '../components/ConfirmModal';
import CourseMessageModal from '../components/CourseMessageModal';
import { formatDate, formatPrice, getErrorMessage } from '../utils/format';

export default function SACoursesList() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [messageCourse, setMessageCourse] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const debounceRef = useRef(null);

  const fetchCourses = async (p = 1, s = '') => {
    setLoading(true);
    try {
      const res = await api.get('/superadmin/courses', { params: { page: p, limit: 15, search: s } });
      setCourses(res.data.courses || []);
      setTotal(res.data.total || 0);
      setPage(res.data.page || 1);
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load courses.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses(1, '');
  }, []);

  const handleSearchChange = (value) => {
    setSearch(value);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchCourses(1, value), 350);
  };

  const handleTogglePublish = async (course) => {
    setTogglingId(course._id);
    try {
      const res = await api.put(`/superadmin/courses/${course._id}/toggle-publish`);
      setCourses((prev) =>
        prev.map((c) => (c._id === course._id ? { ...c, published: res.data.published } : c))
      );
      toast.success(res.data.message);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update course visibility.'));
    } finally {
      setTogglingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/superadmin/courses/${deleteTarget._id}`);
      setCourses((prev) => prev.filter((c) => c._id !== deleteTarget._id));
      setTotal((prev) => Math.max(0, prev - 1));
      toast.success('Course deleted.');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete course.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen p-5 sm:p-8 animate-fade-in text-left">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Manage Courses
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Oversee lessons, toggle visibility, message creators or learners, or remove courses ({total} total).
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
                placeholder="Search by course title..."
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
                <Loader2 size={16} className="animate-spin" /> Loading courses...
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200/70 dark:border-slate-800 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="p-4">Title</th>
                    <th className="p-4">Creator</th>
                    <th className="p-4">Price</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Created</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {courses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-12 text-center text-sm text-slate-400">
                        {search ? 'No courses match your search.' : 'No courses found.'}
                      </td>
                    </tr>
                  ) : (
                    courses.map((course) => (
                      <tr
                        key={course._id}
                        className="border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition"
                      >
                        <td className="p-4 text-sm font-semibold">
                          <div className="flex items-center gap-3">
                            {course.image && (
                              <img
                                src={course.image}
                                alt={course.title}
                                className="w-12 h-8 rounded-md object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                              />
                            )}
                            <span className="truncate max-w-[190px]" title={course.title}>
                              {course.title}
                            </span>
                          </div>
                        </td>
                        <td className="p-4 text-sm">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {course.creator?.username || 'Deleted'}
                          </div>
                          <div className="text-xs text-slate-500">{course.creator?.email || ''}</div>
                        </td>
                        <td className="p-4 text-sm font-semibold text-slate-700 dark:text-slate-300">
                          {formatPrice(course.price)}
                        </td>
                        <td className="p-4">
                          {course.published ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
                              <Eye size={12} /> Published
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
                              <EyeOff size={12} /> Draft
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatDate(course.createdAt, course._id)}
                        </td>
                        <td className="p-4 text-right whitespace-nowrap">
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => navigate(`/course/${course._id}`, { state: { course } })}
                              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100"
                            >
                              Oversee
                            </button>
                            <button
                              type="button"
                              onClick={() => setMessageCourse(course)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                            >
                              <MessageSquare size={12} /> Message
                            </button>
                            <button
                              type="button"
                              disabled={togglingId === course._id}
                              onClick={() => handleTogglePublish(course)}
                              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 disabled:opacity-50"
                            >
                              {course.published ? 'Hide' : 'Publish'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(course)}
                              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100"
                            >
                              Delete
                            </button>
                          </div>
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
                  onClick={() => fetchCourses(page - 1, search)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold disabled:opacity-40"
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages || loading}
                  onClick={() => fetchCourses(page + 1, search)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold disabled:opacity-40"
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <CourseMessageModal course={messageCourse} onClose={() => setMessageCourse(null)} />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Course"
        message={
          <>
            Permanently delete <strong className="text-slate-900 dark:text-white">{deleteTarget?.title}</strong> and
            all associated lessons, comments, and Cloudinary media?
          </>
        }
        confirmLabel="Permanently Delete"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
