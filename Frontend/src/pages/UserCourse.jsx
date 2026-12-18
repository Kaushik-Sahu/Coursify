import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useRecoilValue, useSetRecoilState } from 'recoil';
import {
  ChevronLeft,
  ChevronDown,
  Play,
  Flag,
  Send,
  AlertCircle,
  MessageSquare,
  Share2,
  Video,
  Smartphone,
  ShieldCheck,
  X,
  Loader2,
  Eye,
  EyeOff,
  Heart,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '../api';
import CourseMessageModal from '../components/CourseMessageModal';
import { userState, authModalState } from '../store/atoms';
import {
  FALLBACK_COURSE_IMAGE,
  formatBytes,
  formatDate,
  formatDuration,
  formatPrice,
  getErrorMessage,
} from '../utils/format';

export function UserCourse() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useRecoilValue(userState);
  const setAuthModal = useSetRecoilState(authModalState);

  const [course, setCourse] = useState(location.state?.course || null);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [isCreator, setIsCreator] = useState(false);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [togglingPublish, setTogglingPublish] = useState(false);
  const [togglingVideoId, setTogglingVideoId] = useState(null);
  const [sections, setSections] = useState([]);
  const [activeVideo, setActiveVideo] = useState(null);
  const [activeSectionId, setActiveSectionId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [expandedSections, setExpandedSections] = useState({});
  const [isPreview, setIsPreview] = useState(Boolean(location.state?.preview));

  const [comments, setComments] = useState([]);
  const [totalComments, setTotalComments] = useState(0);
  const [commentsPage, setCommentsPage] = useState(1);
  const [hasMoreComments, setHasMoreComments] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [newCommentText, setNewCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [isPlayerFullscreen, setIsPlayerFullscreen] = useState(false);
  const videoRef = useRef(null);

  const [showReportModal, setShowReportModal] = useState(false);
  const [reportTarget, setReportTarget] = useState('course');
  const [reportSubject, setReportSubject] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [reportLoading, setReportLoading] = useState(false);

  const loadContent = useCallback(async (targetVideoId = null) => {
    const contentRes = await api.get(`/users/courses/${courseId}/content`);
    const fetchedSections = contentRes.data.sections || [];
    setSections(fetchedSections);

    if (fetchedSections.length === 0) return;

    if (targetVideoId) {
      for (const section of fetchedSections) {
        const match = section.videos?.find((v) => v._id === targetVideoId);
        if (match) {
          setExpandedSections({ [section._id]: true });
          setActiveVideo(match);
          setActiveSectionId(section._id);
          return;
        }
      }
    }

    const firstSection = fetchedSections[0];
    setExpandedSections({ [firstSection._id]: true });
    if (firstSection.videos?.length > 0) {
      setActiveVideo(firstSection.videos[0]);
      setActiveSectionId(firstSection._id);
    }
  }, [courseId]);

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/users/courses/${courseId}`);
        if (cancelled) return;

        const fetchedCourse = res.data.course;
        setCourse(fetchedCourse);
        setIsCreator(Boolean(fetchedCourse.isCreator));
        setIsWishlisted(Boolean(fetchedCourse.isWishlisted));

        const hasToken = Boolean(localStorage.getItem('accessToken'));
        const userType = localStorage.getItem('type');
        const enrolled =
          hasToken && (userType === 'superadmin' || Boolean(fetchedCourse.isPurchased));

        setIsEnrolled(enrolled);

        if (!hasToken) {
          setIsPreview(true);
        } else if (enrolled) {
          const targetVideoId = new URLSearchParams(location.search).get('videoId');
          await loadContent(targetVideoId);
        } else {
          setSections([]);
          setActiveVideo(null);
        }
      } catch (err) {
        console.error('Failed to load course:', err);
        if (!cancelled) setCourse(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    init();
    return () => {
      cancelled = true;
    };
  }, [courseId, user, location.search, loadContent]);

  useEffect(() => {
    if (!activeVideo || !activeSectionId || !isEnrolled) {
      setComments([]);
      setTotalComments(0);
      setHasMoreComments(false);
      return;
    }

    let cancelled = false;
    setCommentsLoading(true);
    api
      .get(`/admin/courses/${courseId}/sections/${activeSectionId}/videos/${activeVideo._id}/comments?page=1&limit=10`)
      .then((res) => {
        if (cancelled) return;
        setComments(res.data.comments || []);
        setTotalComments(res.data.totalComments ?? (res.data.comments || []).length);
        setCommentsPage(1);
        setHasMoreComments(Boolean(res.data.hasMore));
      })
      .catch((err) => {
        console.error('Failed to fetch comments:', err);
      })
      .finally(() => {
        if (!cancelled) setCommentsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeVideo, activeSectionId, courseId, isEnrolled]);

  useEffect(() => {
    const onFullscreen = () => {
      setIsPlayerFullscreen(Boolean(document.fullscreenElement || document.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreen);
    document.addEventListener('webkitfullscreenchange', onFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreen);
      document.removeEventListener('webkitfullscreenchange', onFullscreen);
    };
  }, []);

  const loadMoreComments = async () => {
    if (!hasMoreComments || commentsLoading) return;
    setCommentsLoading(true);
    try {
      const nextPage = commentsPage + 1;
      const res = await api.get(
        `/admin/courses/${courseId}/sections/${activeSectionId}/videos/${activeVideo._id}/comments?page=${nextPage}&limit=10`
      );
      setComments((prev) => [...prev, ...(res.data.comments || [])]);
      setCommentsPage(nextPage);
      setHasMoreComments(Boolean(res.data.hasMore));
    } catch {
      toast.error('Failed to load more comments.');
    } finally {
      setCommentsLoading(false);
    }
  };

  const handlePurchase = async () => {
    if (!localStorage.getItem('accessToken')) {
      toast.info('Sign in to enroll in this course.');
      setAuthModal({ mode: 'login', role: 'user' });
      return;
    }

    setPurchasing(true);
    try {
      await api.post(`/users/courses/${courseId}`);
      setIsEnrolled(true);
      setIsWishlisted(false);
      setIsPreview(false);
      await loadContent();
      toast.success('Enrolled! Welcome to the classroom.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to enroll in this course.'));
    } finally {
      setPurchasing(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (!localStorage.getItem('accessToken')) {
      toast.info('Sign in to save courses to your wishlist.');
      setAuthModal({ mode: 'login', role: 'user' });
      return;
    }

    setWishlistLoading(true);
    try {
      const res = await api.post(`/users/wishlist/${courseId}`);
      setIsWishlisted(res.data.wishlisted);
      toast.success(res.data.message);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update wishlist.'));
    } finally {
      setWishlistLoading(false);
    }
  };

  const handleTogglePublish = async () => {
    setTogglingPublish(true);
    try {
      const res = await api.put(`/superadmin/courses/${courseId}/toggle-publish`);
      setCourse((prev) => (prev ? { ...prev, published: res.data.published } : prev));
      toast.success(res.data.message);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update course visibility.'));
    } finally {
      setTogglingPublish(false);
    }
  };

  const handleToggleHideVideo = async (video) => {
    setTogglingVideoId(video._id);
    try {
      const res = await api.put(`/superadmin/videos/${video._id}/toggle-hide`);
      const nextHidden = res.data.hidden;
      setSections((prev) =>
        prev.map((sec) => ({
          ...sec,
          videos: (sec.videos || []).map((v) =>
            v._id === video._id ? { ...v, hidden: nextHidden } : v
          ),
        }))
      );
      setActiveVideo((prev) => (prev?._id === video._id ? { ...prev, hidden: nextHidden } : prev));
      toast.success(res.data.message);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update video visibility.'));
    } finally {
      setTogglingVideoId(null);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Course link copied to clipboard.');
    } catch {
      toast.error('Could not copy link.');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    const text = newCommentText.trim();
    if (!text || !activeVideo || postingComment) return;

    setPostingComment(true);
    try {
      const res = await api.post(
        `/admin/courses/${courseId}/sections/${activeSectionId}/videos/${activeVideo._id}/comments`,
        { text }
      );
      const created = res.data.comment;
      // Keep a pinned instructor comment at index 0 when inserting a new comment.
      setComments((prev) => {
        if (prev.length > 0 && ['Admin', 'SuperAdmin'].includes(prev[0].userModel)) {
          return [prev[0], created, ...prev.slice(1)];
        }
        return [created, ...prev];
      });
      setTotalComments((c) => c + 1);
      setNewCommentText('');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to post comment.'));
    } finally {
      setPostingComment(false);
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!reportSubject || !reportDescription.trim()) {
      toast.error('Please select a subject and describe the issue.');
      return;
    }

    setReportLoading(true);
    try {
      await api.post('/users/report', {
        subject: reportSubject,
        description: reportDescription.trim(),
        videoId: reportTarget === 'video' && activeVideo ? activeVideo._id : undefined,
        courseId,
      });
      toast.success('Report submitted. Thank you for letting us know.');
      setShowReportModal(false);
      setReportSubject('');
      setReportDescription('');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to submit report.'));
    } finally {
      setReportLoading(false);
    }
  };

  const openReport = (target = 'course') => {
    if (!localStorage.getItem('accessToken')) {
      toast.info('Please sign in to submit a report.');
      setAuthModal({ mode: 'login', role: 'user' });
      return;
    }
    setReportTarget(target === 'video' && activeVideo ? 'video' : 'course');
    setShowReportModal(true);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500 dark:text-slate-400 text-sm gap-2">
        <Loader2 size={18} className="animate-spin text-indigo-600" />
        Loading course...
      </div>
    );
  }

  if (!course) {
    return (
      <div className="flex flex-col items-center justify-center py-24 px-4 text-center">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Course not found</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          This course may have been removed or is not yet published.
        </p>
        <button
          type="button"
          onClick={() => navigate('/courses')}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition"
        >
          Back to Courses
        </button>
      </div>
    );
  }

  const reportModal = showReportModal && (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[200] flex items-center justify-center p-4 animate-fade-in"
      onClick={() => !reportLoading && setShowReportModal(false)}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 w-full max-w-md shadow-2xl relative text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setShowReportModal(false)}
          className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200 transition"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
          <Flag size={18} className="text-rose-500" />
          Submit a Report
        </h3>

        <form onSubmit={handleReportSubmit} className="space-y-4">
          {activeVideo && (
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                What are you reporting?
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { value: 'video', label: 'Current Video' },
                  { value: 'course', label: 'Entire Course' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setReportTarget(opt.value)}
                    className={`py-2 rounded-xl text-xs font-semibold border transition ${
                      reportTarget === opt.value
                        ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              Subject
            </label>
            <select
              value={reportSubject}
              onChange={(e) => setReportSubject(e.target.value)}
              required
              className="w-full h-11 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="" disabled>Select an issue type...</option>
              <option value="Bug / Technical Issue">Bug / Technical Issue</option>
              <option value="Inappropriate Content">Inappropriate Content</option>
              <option value="Billing / Payment Issue">Billing / Payment Issue</option>
              <option value="Misleading Information">Misleading Information</option>
              <option value="General Feedback">General Feedback</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              Details
            </label>
            <textarea
              value={reportDescription}
              onChange={(e) => setReportDescription(e.target.value)}
              rows={4}
              required
              placeholder="Explain what happened so our team can review it..."
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-none"
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 gap-3">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <AlertCircle size={13} className="shrink-0" />
              Reviewed by SuperAdmin
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reportLoading}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 disabled:opacity-50"
              >
                {reportLoading ? <Loader2 size={14} className="animate-spin" /> : <Send size={13} />}
                Submit
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );

  // Classroom view for enrolled learners and SuperAdmins
  if (isEnrolled && !isPreview) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-slate-950 text-slate-100 flex flex-col animate-fade-in text-left">
        <div className="bg-slate-900 border-b border-slate-800 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() =>
                navigate(user === 'superadmin' ? '/superadmin/manage/courses' : '/purchased')
              }
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition shrink-0"
              title="Back"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate text-white">{course.title}</h2>
              <p className="text-[11px] text-slate-400">Course Classroom</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            {user === 'superadmin' && (
              <>
                <button
                  type="button"
                  onClick={() => setShowMessageModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition"
                >
                  <MessageSquare size={13} /> Message
                </button>
                <button
                  type="button"
                  disabled={togglingPublish}
                  onClick={handleTogglePublish}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-amber-300 transition disabled:opacity-50"
                >
                  {course.published ? <EyeOff size={13} /> : <Eye size={13} />}
                  {course.published ? 'Unpublish' : 'Publish'}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setIsPreview(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
            >
              <Eye size={13} /> Overview
            </button>
            <span className="text-[11px] bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 px-2.5 py-1 rounded-full font-semibold">
              {user === 'superadmin' ? 'Admin Oversight' : 'Enrolled'}
            </span>
          </div>
        </div>

        <div className="flex-grow flex flex-col lg:flex-row lg:overflow-hidden lg:max-h-[calc(100vh-8.25rem)]">
          {/* Player + discussion */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar">
            {activeVideo ? (
              <div>
                <div className="bg-black rounded-2xl overflow-hidden aspect-video w-full border border-slate-800">
                  <video
                    ref={videoRef}
                    key={activeVideo._id}
                    src={activeVideo.videoUrl}
                    className="w-full h-full object-contain"
                    controls
                    controlsList="nodownload"
                    onContextMenu={(e) => e.preventDefault()}
                  />
                </div>

                {!isPlayerFullscreen && (
                  <>
                    <div className="mt-5 flex flex-wrap gap-3 justify-between items-start">
                      <div className="min-w-0 flex-1">
                        <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                          {activeVideo.title}
                        </h1>
                        <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
                          <span>{formatDuration(activeVideo.duration)}</span>
                          {activeVideo.bytes > 0 && <span>{formatBytes(activeVideo.bytes)}</span>}
                        </div>
                      </div>
                      {user === 'superadmin' ? (
                        <button
                          type="button"
                          disabled={togglingVideoId === activeVideo._id}
                          onClick={() => handleToggleHideVideo(activeVideo)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition disabled:opacity-50 ${
                            activeVideo.hidden
                              ? 'bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border-emerald-800'
                              : 'bg-amber-950/60 hover:bg-amber-900/60 text-amber-300 border-amber-800'
                          }`}
                        >
                          {activeVideo.hidden ? <Eye size={13} /> : <EyeOff size={13} />}
                          {activeVideo.hidden ? 'Restore Video' : 'Hide Video'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openReport('video')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-rose-400 rounded-lg text-xs font-semibold border border-slate-800 transition"
                        >
                          <Flag size={13} /> Report
                        </button>
                      )}
                    </div>

                    {activeVideo.description && (
                      <p className="text-sm text-slate-300 mt-3 bg-slate-900/70 p-4 rounded-xl border border-slate-800 leading-relaxed">
                        {activeVideo.description}
                      </p>
                    )}

                    {/* Discussion */}
                    <div className="border-t border-slate-800 mt-6 pt-6">
                      <h3 className="font-bold text-white mb-4 flex items-center gap-2 text-base">
                        <MessageSquare size={17} className="text-indigo-400" />
                        Discussion ({totalComments})
                      </h3>

                      <form onSubmit={handleAddComment} className="flex gap-2.5 mb-6 items-start">
                        <textarea
                          value={newCommentText}
                          onChange={(e) => setNewCommentText(e.target.value)}
                          placeholder="Ask a question or share a takeaway..."
                          rows={2}
                          className="flex-grow text-sm p-3 border border-slate-800 bg-slate-900 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-slate-100 placeholder:text-slate-500 resize-y"
                        />
                        <button
                          type="submit"
                          disabled={postingComment || !newCommentText.trim()}
                          className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold transition disabled:opacity-50"
                        >
                          {postingComment ? 'Posting...' : 'Post'}
                        </button>
                      </form>

                      {commentsLoading && comments.length === 0 ? (
                        <div className="text-center py-6 text-xs text-slate-500">Loading discussion...</div>
                      ) : comments.length === 0 ? (
                        <div className="text-center py-8 text-sm text-slate-400 bg-slate-900/40 rounded-2xl border border-dashed border-slate-800">
                          No comments yet. Start the discussion!
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {comments.map((comment) => (
                            <div key={comment._id} className="flex items-start gap-3">
                              <div className="w-8 h-8 rounded-full bg-indigo-950 text-indigo-300 flex items-center justify-center font-bold text-xs shrink-0 border border-indigo-800/60">
                                {comment.userModel === 'SuperAdmin'
                                  ? 'C'
                                  : (comment.userId?.username || 'A').charAt(0).toUpperCase()}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm font-semibold text-slate-200">
                                    {comment.userModel === 'SuperAdmin'
                                      ? 'Coursify Team'
                                      : comment.userId?.username || 'Deleted User'}
                                  </span>
                                  {comment.userModel === 'Admin' && (
                                    <span className="text-[10px] bg-indigo-950 text-indigo-300 border border-indigo-700/60 px-1.5 py-0.5 rounded font-bold uppercase">
                                      Instructor
                                    </span>
                                  )}
                                  {comment.userModel === 'SuperAdmin' && (
                                    <span className="text-[10px] bg-rose-950 text-rose-300 border border-rose-700/60 px-1.5 py-0.5 rounded font-bold uppercase">
                                      Official
                                    </span>
                                  )}
                                  <span className="text-[11px] text-slate-500 ml-auto">
                                    {formatDate(comment.createdAt, null, true)}
                                  </span>
                                </div>
                                <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap bg-slate-900/60 border border-slate-800 rounded-xl px-3.5 py-2.5 mt-1.5">
                                  {comment.text}
                                </p>
                              </div>
                            </div>
                          ))}

                          {hasMoreComments && (
                            <button
                              type="button"
                              onClick={loadMoreComments}
                              disabled={commentsLoading}
                              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-xl text-xs font-semibold border border-slate-800 transition disabled:opacity-50"
                            >
                              {commentsLoading ? 'Loading...' : 'Load more comments'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-24 text-slate-400 text-center">
                <Video size={36} className="mb-3 text-slate-600" />
                <p className="text-sm font-medium">No visible lessons in this course yet.</p>
              </div>
            )}
          </div>

          {/* Syllabus sidebar */}
          <div className="w-full lg:w-[340px] bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col shrink-0 lg:overflow-y-auto custom-scrollbar">
            <div className="p-4 border-b border-slate-800">
              <h4 className="font-bold text-white text-sm">Course Syllabus</h4>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {sections.length} section{sections.length === 1 ? '' : 's'}
              </p>
            </div>

            {sections.length === 0 ? (
              <div className="text-center py-10 text-slate-500 text-xs">No sections added yet.</div>
            ) : (
              sections.map((section, idx) => {
                const isExpanded = Boolean(expandedSections[section._id]);
                return (
                  <div key={section._id} className="border-b border-slate-800">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSections((prev) => ({
                          ...prev,
                          [section._id]: !prev[section._id],
                        }))
                      }
                      className="w-full p-4 flex justify-between items-center text-left hover:bg-slate-800/60 transition"
                    >
                      <div className="pr-3 min-w-0">
                        <h5 className="text-xs font-bold text-slate-100 truncate">{section.title}</h5>
                        <span className="text-[11px] text-slate-400 mt-0.5 block">
                          Section {idx + 1} · {section.videos?.length || 0} lesson
                          {section.videos?.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <ChevronDown
                        size={16}
                        className={`text-slate-400 shrink-0 transition-transform ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {isExpanded && (
                      <div className="bg-slate-950/60 border-t border-slate-800/70">
                        {!section.videos?.length ? (
                          <div className="px-5 py-3 text-[11px] text-slate-500 italic">
                            No lessons in this section.
                          </div>
                        ) : (
                          section.videos.map((video) => {
                            const isActive = activeVideo?._id === video._id;
                            return (
                              <button
                                key={video._id}
                                type="button"
                                onClick={() => {
                                  setActiveVideo(video);
                                  setActiveSectionId(section._id);
                                }}
                                className={`w-full text-left px-5 py-3 flex items-start gap-3 transition border-b border-slate-900 last:border-0 ${
                                  isActive
                                    ? 'bg-indigo-600/15 text-indigo-300 border-l-2 border-l-indigo-500'
                                    : 'text-slate-300 hover:bg-slate-800/40 hover:text-white'
                                }`}
                              >
                                <Play
                                  size={14}
                                  className={`mt-0.5 shrink-0 ${
                                    isActive ? 'text-indigo-400' : 'text-slate-500'
                                  }`}
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold truncate flex items-center gap-1.5">
                                    <span className="truncate">{video.title}</span>
                                    {video.hidden && (
                                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 shrink-0">
                                        Hidden
                                      </span>
                                    )}
                                  </p>
                                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                                    {formatDuration(video.duration)}
                                  </span>
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {reportModal}
        <CourseMessageModal
          course={showMessageModal ? course : null}
          onClose={() => setShowMessageModal(false)}
        />
      </div>
    );
  }

  // Course overview / checkout page
  return (
    <div className="min-h-screen py-8 sm:py-10 px-5 sm:px-8 animate-fade-in text-left">
      <div className="max-w-6xl mx-auto">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white mb-6 transition"
        >
          <ChevronLeft size={16} /> Back
        </button>

        <div className="flex flex-col lg:flex-row gap-8 items-start">
          <div className="flex-1 min-w-0 w-full space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-2 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
              <img
                src={course.image || FALLBACK_COURSE_IMAGE}
                alt={course.title}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = FALLBACK_COURSE_IMAGE;
                }}
                className="rounded-2xl object-cover w-full aspect-video max-h-[460px]"
              />
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                {course.creator?.username && (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300">
                    By {course.creator.username}
                  </span>
                )}
                {!course.published && (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300">
                    Draft
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-4">
                {course.title}
              </h1>

              <h3 className="text-base font-bold text-slate-800 dark:text-slate-200 mb-2">
                About this course
              </h3>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line text-sm sm:text-base">
                {course.description || 'No description provided yet. Enroll to explore the lessons inside.'}
              </p>
            </div>
          </div>

          <div className="w-full lg:w-[360px] shrink-0 lg:sticky lg:top-8">
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 shadow-lg shadow-slate-200/50 dark:shadow-none border border-slate-200 dark:border-slate-800">
              <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                {formatPrice(course.price)}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-6">
                One-time enrollment · Full lifetime access
              </p>

              <div className="space-y-3">
                {user === 'superadmin' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsPreview(false)}
                      className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-md shadow-indigo-600/20 transition"
                    >
                      Oversee Classroom
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMessageModal(true)}
                      className="w-full h-11 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 font-semibold text-sm rounded-xl transition flex items-center justify-center gap-2 border border-indigo-200 dark:border-indigo-800"
                    >
                      <MessageSquare size={15} /> Message Creator / Learners
                    </button>
                    <button
                      type="button"
                      disabled={togglingPublish}
                      onClick={handleTogglePublish}
                      className="w-full h-11 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-700 dark:text-amber-300 font-semibold text-sm rounded-xl transition flex items-center justify-center gap-2 border border-amber-200 dark:border-amber-800 disabled:opacity-50"
                    >
                      {course.published ? <EyeOff size={15} /> : <Eye size={15} />}
                      {course.published ? 'Unpublish Course' : 'Publish Course'}
                    </button>
                  </>
                ) : isEnrolled ? (
                  <button
                    type="button"
                    onClick={() => setIsPreview(false)}
                    className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-md shadow-indigo-600/20 transition"
                  >
                    Start Learning
                  </button>
                ) : isCreator ? (
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/course/${courseId}/content`, { state: { course } })}
                    className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-md shadow-indigo-600/20 transition"
                  >
                    Manage Course Content
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handlePurchase}
                      disabled={purchasing}
                      className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-md shadow-indigo-600/20 transition flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      {purchasing && <Loader2 size={16} className="animate-spin" />}
                      {purchasing ? 'Enrolling...' : 'Enroll Now'}
                    </button>
                    <button
                      type="button"
                      disabled={wishlistLoading}
                      onClick={handleToggleWishlist}
                      className={`w-full h-11 font-semibold text-sm rounded-xl transition flex items-center justify-center gap-2 border disabled:opacity-60 ${
                        isWishlisted
                          ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800 hover:bg-rose-100'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-transparent hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      <Heart size={15} className={isWishlisted ? 'fill-current' : ''} />
                      {isWishlisted ? 'Saved in Wishlist' : 'Add to Wishlist'}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleShare}
                  className="w-full h-11 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm rounded-xl transition flex items-center justify-center gap-2"
                >
                  <Share2 size={15} /> Share Course Link
                </button>
              </div>

              <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-3 text-sm text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-2.5">
                  <Video size={16} className="text-indigo-500 shrink-0" />
                  <span>Protected cloud video lessons</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Smartphone size={16} className="text-indigo-500 shrink-0" />
                  <span>Responsive across desktop &amp; mobile</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <ShieldCheck size={16} className="text-indigo-500 shrink-0" />
                  <span>Direct Q&amp;A with the instructor</span>
                </div>
              </div>

              {user && user !== 'superadmin' && !isCreator && (
                <button
                  type="button"
                  onClick={() => openReport('course')}
                  className="mt-5 w-full text-xs text-slate-400 hover:text-rose-500 flex items-center justify-center gap-1.5 transition"
                >
                  <Flag size={12} /> Report this course
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {reportModal}
      <CourseMessageModal
        course={showMessageModal ? course : null}
        onClose={() => setShowMessageModal(false)}
      />
    </div>
  );
}
