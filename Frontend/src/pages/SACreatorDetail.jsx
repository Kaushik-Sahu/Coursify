import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ShieldAlert,
  Trash2,
  BookOpen,
  Flag,
  UserX,
  UserCheck,
  CheckCircle2,
  XCircle,
  HardDrive,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '../api';
import ConfirmModal from '../components/ConfirmModal';
import { formatBytes, formatDate, formatPrice, getErrorMessage } from '../utils/format';

export default function SACreatorDetail() {
  const { creatorId } = useParams();
  const navigate = useNavigate();

  const [creator, setCreator] = useState(null);
  const [courses, setCourses] = useState([]);
  const [reportsAgainst, setReportsAgainst] = useState([]);
  const [reportsFiled, setReportsFiled] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get(`/superadmin/creators/${creatorId}`)
      .then((res) => {
        if (cancelled) return;
        setCreator(res.data.creator);
        setCourses(res.data.courses || []);
        setReportsAgainst(res.data.reports || []);
        setReportsFiled(res.data.reportsFiled || []);
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(getErrorMessage(err, 'Failed to load creator details.'));
          navigate('/superadmin/manage/creators');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [creatorId, navigate]);

  const handleBlockToggle = async () => {
    setActionLoading(true);
    try {
      const res = await api.put(`/superadmin/creators/${creatorId}/block`);
      toast.success(res.data.message);
      setCreator((prev) => ({ ...prev, blocked: res.data.blocked }));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update status.'));
    } finally {
      setActionLoading(false);
    }
  };

  const confirmDelete = async () => {
    setActionLoading(true);
    try {
      await api.delete(`/superadmin/creator/${creatorId}`);
      toast.success('Creator and their courses deleted.');
      navigate('/superadmin/manage/creators');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete creator.'));
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-sm text-slate-500 gap-2">
        <Loader2 size={16} className="animate-spin" /> Loading creator...
      </div>
    );
  }
  if (!creator) return null;

  return (
    <div className="min-h-screen p-5 sm:p-8 animate-fade-in text-left">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/superadmin/manage/creators')}
            className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5 flex-wrap">
              {creator.username}
              {creator.blocked && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-bold rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">
                  <UserX size={13} /> Suspended
                </span>
              )}
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm">{creator.email}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-5">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-3 text-sm">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Account Info</h2>
              <div>
                <span className="text-xs text-slate-500 block">Joined</span>
                <span className="font-medium">{formatDate(creator.createdAt, creator._id, true)}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 flex items-center gap-1 mb-1">
                  <HardDrive size={13} /> Storage Used
                </span>
                <span className="bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 px-2 py-0.5 rounded-md text-xs font-bold">
                  {formatBytes(creator.storageUsed)}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block mb-1">Auth Method</span>
                <span
                  className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${
                    creator.googleId
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                  }`}
                >
                  {creator.googleId ? 'Google Sign-In' : 'Email / Password'}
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
                  creator.blocked
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 border-emerald-200 dark:border-emerald-900'
                    : 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 border-amber-200 dark:border-amber-900'
                }`}
              >
                {creator.blocked ? <UserCheck size={15} /> : <ShieldAlert size={15} />}
                {creator.blocked ? 'Unblock Account' : 'Suspend Account'}
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setShowDeleteModal(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 disabled:opacity-50"
              >
                <Trash2 size={15} /> Delete Creator
              </button>
            </div>
          </div>

          <div className="md:col-span-2 space-y-5">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-950/30">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <BookOpen size={16} className="text-indigo-500" /> Created Courses
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-xs font-bold">
                  {courses.length}
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                {courses.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-400">No courses created yet.</div>
                ) : (
                  courses.map((course) => (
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
                      <div className="text-right shrink-0">
                        <p className="text-[10px] text-slate-400 uppercase font-bold">Enrollments</p>
                        <p className="font-bold text-base">{course.enrollments || 0}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-950/30">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Flag size={16} className="text-rose-500" /> Reports Against Content
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-xs font-bold">
                  {reportsAgainst.length}
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
                {reportsAgainst.length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-400">No reports filed against this creator&apos;s courses.</div>
                ) : (
                  reportsAgainst.map((report) => (
                    <div key={report._id} className="p-4 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-sm">{report.subject}</h3>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
                          {report.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{report.description}</p>
                      <p className="text-[10px] text-slate-400">
                        {report.courseId?.title}
                        {report.videoId ? ` › ${report.videoId.title}` : ''} · {formatDate(report.createdAt, report._id)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {reportsFiled.length > 0 && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-950/30">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Flag size={16} className="text-amber-500" /> Reports Filed by Creator
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-xs font-bold">
                    {reportsFiled.length}
                  </span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
                  {reportsFiled.map((report) => (
                    <div key={report._id} className="p-4 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-sm">{report.subject}</h3>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
                          {report.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{report.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        open={showDeleteModal}
        title="Delete Creator"
        message={
          <>
            Permanently delete <strong className="text-slate-900 dark:text-white">{creator.username}</strong> and
            all of their courses, videos, and media?
          </>
        }
        confirmLabel="Permanently Delete"
        loading={actionLoading}
        onConfirm={confirmDelete}
        onCancel={() => setShowDeleteModal(false)}
      />
    </div>
  );
}
