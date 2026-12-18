import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ShieldAlert,
  ShieldPlus,
  Trash2,
  BookOpen,
  Flag,
  UserX,
  UserCheck,
  CheckCircle2,
  XCircle,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '../api';
import ConfirmModal from '../components/ConfirmModal';
import { formatDate, formatPrice, getErrorMessage } from '../utils/format';

export default function SAUserDetail() {
  const { userId } = useParams();
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [reports, setReports] = useState([]);
  const [allCourses, setAllCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [confirmState, setConfirmState] = useState(null); // { type: 'revoke'|'elevate'|'delete', courseId?, label? }

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [userRes, coursesRes] = await Promise.all([
        api.get(`/superadmin/users/${userId}`),
        api.get('/superadmin/courses/all'),
      ]);
      setUser(userRes.data.user);
      setReports(userRes.data.reports || []);
      setAllCourses(coursesRes.data.courses || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load user details.'));
      navigate('/superadmin/manage/users');
    } finally {
      setLoading(false);
    }
  }, [userId, navigate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleBlockToggle = async () => {
    setActionLoading(true);
    try {
      const res = await api.put(`/superadmin/users/${userId}/block`);
      toast.success(res.data.message);
      setUser((prev) => ({ ...prev, blocked: res.data.blocked }));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update status.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleGrantCourse = async () => {
    if (!selectedCourseId) return;
    setActionLoading(true);
    try {
      await api.post(`/superadmin/users/${userId}/grant-course`, { courseId: selectedCourseId });
      toast.success('Course access granted.');
      setSelectedCourseId('');
      fetchData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to grant course access.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!confirmState) return;
    setActionLoading(true);
    try {
      if (confirmState.type === 'revoke') {
        await api.delete(`/superadmin/users/${userId}/revoke-course/${confirmState.courseId}`);
        toast.success('Course access revoked.');
        fetchData();
      } else if (confirmState.type === 'elevate') {
        const res = await api.post('/superadmin/elevate', { userId: user._id, role: 'user' });
        toast.success(res.data.message);
      } else if (confirmState.type === 'delete') {
        await api.delete(`/superadmin/user/${userId}`);
        toast.success('User deleted.');
        navigate('/superadmin/manage/users');
      }
      setConfirmState(null);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Action failed.'));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-sm text-slate-500 gap-2">
        <Loader2 size={16} className="animate-spin" /> Loading user...
      </div>
    );
  }
  if (!user) return null;

  const enrolledIds = user.enrolledCourses?.map((c) => c._id) || [];
  const availableToGrant = allCourses.filter((c) => !enrolledIds.includes(c._id));

  return (
    <div className="min-h-screen p-5 sm:p-8 animate-fade-in text-left">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/superadmin/manage/users')}
            className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5 flex-wrap">
              {user.username}
              {user.blocked && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-bold rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">
                  <UserX size={13} /> Suspended
                </span>
              )}
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm">{user.email}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-5">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-3 text-sm">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Account Info</h2>
              <div>
                <span className="text-xs text-slate-500 block">Joined</span>
                <span className="font-medium">{formatDate(user.createdAt, user._id, true)}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block mb-1">Auth Method</span>
                <span
                  className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${
                    user.googleId
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                  }`}
                >
                  {user.googleId ? 'Google Sign-In' : 'Email / Password'}
                </span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-2.5">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Actions</h2>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleBlockToggle}
                className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border transition disabled:opacity-50 ${
                  user.blocked
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 border-emerald-200 dark:border-emerald-900'
                    : 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 border-amber-200 dark:border-amber-900'
                }`}
              >
                {user.blocked ? <UserCheck size={15} /> : <ShieldAlert size={15} />}
                {user.blocked ? 'Unblock Account' : 'Suspend Account'}
              </button>

              <button
                type="button"
                disabled={actionLoading || Boolean(user.googleId)}
                title={user.googleId ? 'Cannot elevate Google-only accounts without a password' : ''}
                onClick={() => setConfirmState({ type: 'elevate', label: user.username })}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 disabled:opacity-50"
              >
                <ShieldPlus size={15} /> Elevate to SuperAdmin
              </button>

              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setConfirmState({ type: 'delete', label: user.username })}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 disabled:opacity-50"
              >
                <Trash2 size={15} /> Delete User
              </button>
            </div>
          </div>

          <div className="md:col-span-2 space-y-5">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-950/30">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <BookOpen size={16} className="text-indigo-500" /> Enrolled Courses
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-xs font-bold">
                  {user.enrolledCourses?.length || 0}
                </span>
              </div>

              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2.5">
                <select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="flex-1 h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-sm"
                >
                  <option value="">Select a course to grant...</option>
                  {availableToGrant.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.title} {c.published ? '' : '(Draft)'}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedCourseId || actionLoading}
                  onClick={handleGrantCourse}
                  className="px-4 h-10 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs disabled:opacity-50"
                >
                  Grant Access
                </button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                {!user.enrolledCourses?.length ? (
                  <div className="p-8 text-center text-sm text-slate-400">Not enrolled in any courses.</div>
                ) : (
                  user.enrolledCourses.map((course) => (
                    <div key={course._id} className="flex items-center justify-between gap-3 p-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-8 rounded-md bg-slate-200 dark:bg-slate-800 overflow-hidden shrink-0">
                          {course.image && <img src={course.image} alt="" className="w-full h-full object-cover" />}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm truncate">{course.title}</p>
                          <p className="text-xs text-slate-500 flex items-center gap-2">
                            {course.published ? (
                              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 size={11} /> Published
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                                <XCircle size={11} /> Draft
                              </span>
                            )}
                            <span>· {formatPrice(course.price)}</span>
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() =>
                          setConfirmState({
                            type: 'revoke',
                            courseId: course._id,
                            label: course.title,
                          })
                        }
                        className="text-xs font-semibold text-rose-600 bg-rose-50 dark:bg-rose-950/40 px-3 py-1.5 rounded-lg shrink-0"
                      >
                        Revoke
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-950/30">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Flag size={16} className="text-rose-500" /> Reports Filed
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-xs font-bold">
                  {reports.length}
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                {reports.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-400">No reports filed by this user.</div>
                ) : (
                  reports.map((report) => (
                    <div key={report._id} className="p-4 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-sm">{report.subject}</h3>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
                          {report.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{report.description}</p>
                      <p className="text-[10px] text-slate-400">
                        {report.videoId ? `Video: ${report.videoId.title}` : `Course: ${report.courseId?.title || '—'}`} ·{' '}
                        {formatDate(report.createdAt, report._id)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(confirmState)}
        tone={confirmState?.type === 'elevate' ? 'warning' : 'danger'}
        title={
          confirmState?.type === 'revoke'
            ? 'Revoke Course Access'
            : confirmState?.type === 'elevate'
            ? 'Elevate to SuperAdmin'
            : 'Delete User'
        }
        message={
          confirmState?.type === 'revoke' ? (
            <>Revoke access to <strong>{confirmState.label}</strong>?</>
          ) : confirmState?.type === 'elevate' ? (
            <>Grant full SuperAdmin privileges to <strong>{confirmState.label}</strong>?</>
          ) : (
            <>Permanently delete user <strong>{confirmState?.label}</strong>?</>
          )
        }
        confirmLabel={
          confirmState?.type === 'elevate'
            ? 'Elevate'
            : confirmState?.type === 'revoke'
            ? 'Revoke'
            : 'Delete'
        }
        loading={actionLoading}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
