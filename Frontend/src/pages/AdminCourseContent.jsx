import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  ChevronLeft,
  ChevronDown,
  Plus,
  Play,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Upload,
  Video,
  FolderOpen,
  MessageSquare,
  Loader2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '../api';
import ConfirmModal from '../components/ConfirmModal';
import { formatBytes, formatDate, formatDuration, getErrorMessage } from '../utils/format';

export default function AdminCourseContent() {
  const { courseId } = useParams();
  const navigate = useNavigate();

  const [course, setCourse] = useState(null);
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedSections, setExpandedSections] = useState({});

  const [showSectionModal, setShowSectionModal] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [creatingSection, setCreatingSection] = useState(false);

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadSectionId, setUploadSectionId] = useState(null);
  const [videoTitle, setVideoTitle] = useState('');
  const [videoDescription, setVideoDescription] = useState('');
  const [videoFile, setVideoFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [editingVideo, setEditingVideo] = useState(null);
  const [editSectionId, setEditSectionId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editHidden, setEditHidden] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmState, setConfirmState] = useState(null); // { type: 'section'|'video', sectionId, videoId?, label }
  const [confirmLoading, setConfirmLoading] = useState(false);

  const [previewVideo, setPreviewVideo] = useState(null);
  const [previewSectionId, setPreviewSectionId] = useState(null);
  const [comments, setComments] = useState([]);
  const [totalComments, setTotalComments] = useState(0);
  const [commentsPage, setCommentsPage] = useState(1);
  const [hasMoreComments, setHasMoreComments] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [newCommentText, setNewCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [isPlayerFullscreen, setIsPlayerFullscreen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/admin/courses/${courseId}/content`)
      .then((res) => {
        if (cancelled) return;
        const fetchedSections = res.data.sections || [];
        setCourse(res.data.course);
        setSections(fetchedSections);
        if (fetchedSections.length > 0) {
          setExpandedSections({ [fetchedSections[0]._id]: true });
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, 'Failed to fetch course content.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [courseId]);

  useEffect(() => {
    if (!previewVideo || !previewSectionId) {
      setComments([]);
      setTotalComments(0);
      setHasMoreComments(false);
      return;
    }

    let cancelled = false;
    setCommentsLoading(true);
    api
      .get(`/admin/courses/${courseId}/sections/${previewSectionId}/videos/${previewVideo._id}/comments?page=1&limit=10`)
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
  }, [previewVideo, previewSectionId, courseId]);

  useEffect(() => {
    const onFullscreen = () => {
      setIsPlayerFullscreen(Boolean(document.fullscreenElement || document.webkitFullscreenElement));
    };
    const onKey = (e) => {
      if (e.key === 'Escape' && previewVideo && !document.fullscreenElement) {
        setPreviewVideo(null);
      }
    };
    document.addEventListener('fullscreenchange', onFullscreen);
    document.addEventListener('webkitfullscreenchange', onFullscreen);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreen);
      document.removeEventListener('webkitfullscreenchange', onFullscreen);
      window.removeEventListener('keydown', onKey);
    };
  }, [previewVideo]);

  const loadMoreComments = async () => {
    if (!hasMoreComments || commentsLoading) return;
    setCommentsLoading(true);
    try {
      const nextPage = commentsPage + 1;
      const res = await api.get(
        `/admin/courses/${courseId}/sections/${previewSectionId}/videos/${previewVideo._id}/comments?page=${nextPage}&limit=10`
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

  const handleAddComment = async (e) => {
    e.preventDefault();
    const text = newCommentText.trim();
    if (!text || !previewVideo || postingComment) return;

    setPostingComment(true);
    try {
      const res = await api.post(
        `/admin/courses/${courseId}/sections/${previewSectionId}/videos/${previewVideo._id}/comments`,
        { text }
      );
      const created = res.data.comment;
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

  const handleCreateSection = async (e) => {
    e.preventDefault();
    if (!newSectionTitle.trim()) return;

    setCreatingSection(true);
    try {
      const res = await api.post(`/admin/courses/${courseId}/sections`, {
        title: newSectionTitle.trim(),
      });
      const created = { ...res.data.section, videos: [] };
      setSections((prev) => [...prev, created]);
      setExpandedSections((prev) => ({ ...prev, [created._id]: true }));
      setNewSectionTitle('');
      setShowSectionModal(false);
      toast.success('Section created.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create section.'));
    } finally {
      setCreatingSection(false);
    }
  };

  const openUploadModal = (sectionId) => {
    setUploadSectionId(sectionId);
    setVideoTitle('');
    setVideoDescription('');
    setVideoFile(null);
    setUploadProgress(0);
    setUploading(false);
    setShowUploadModal(true);
  };

  const handleVideoUpload = async (e) => {
    e.preventDefault();
    if (!videoFile || !videoTitle.trim()) {
      toast.error('Please provide a video title and file.');
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    try {
      const sigRes = await api.post('/admin/upload-signature', { resourceType: 'video' });
      const { signature, timestamp, type, api_key, cloud_name, folder, max_file_size } = sigRes.data;

      if (videoFile.size > max_file_size) {
        throw new Error(`File exceeds maximum size of ${Math.round(max_file_size / (1024 * 1024))} MB.`);
      }

      const formData = new FormData();
      formData.append('file', videoFile);
      formData.append('api_key', api_key);
      formData.append('timestamp', timestamp);
      formData.append('signature', signature);
      formData.append('folder', folder);
      formData.append('type', type);
      formData.append('eager', 'sp_auto');

      const uploadRes = await axios.post(
        `https://api.cloudinary.com/v1_1/${cloud_name}/video/upload`,
        formData,
        {
          onUploadProgress: (evt) => {
            if (evt.total) setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
          },
        }
      );

      const { public_id, bytes, duration } = uploadRes.data;

      const saveRes = await api.post(
        `/admin/courses/${courseId}/sections/${uploadSectionId}/videos`,
        {
          publicId: public_id,
          title: videoTitle.trim(),
          description: videoDescription.trim(),
          bytes,
          duration: Math.round(duration || 0),
        }
      );

      setSections((prev) =>
        prev.map((sec) =>
          sec._id === uploadSectionId
            ? { ...sec, videos: [...(sec.videos || []), saveRes.data.video] }
            : sec
        )
      );

      setShowUploadModal(false);
      toast.success('Video uploaded and ready to preview!');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to upload video.'));
    } finally {
      setUploading(false);
    }
  };

  const openEditModal = (sectionId, video) => {
    setEditingVideo(video);
    setEditSectionId(sectionId);
    setEditTitle(video.title);
    setEditDescription(video.description || '');
    setEditHidden(Boolean(video.hidden));
  };

  const handleUpdateVideo = async (e) => {
    e.preventDefault();
    if (!editTitle.trim() || !editingVideo) return;

    setSavingEdit(true);
    try {
      const res = await api.put(
        `/admin/courses/${courseId}/sections/${editSectionId}/videos/${editingVideo._id}`,
        {
          title: editTitle.trim(),
          description: editDescription.trim(),
          hidden: editHidden,
        }
      );
      setSections((prev) =>
        prev.map((sec) =>
          sec._id === editSectionId
            ? {
                ...sec,
                videos: sec.videos.map((v) =>
                  v._id === editingVideo._id ? res.data.video : v
                ),
              }
            : sec
        )
      );
      setEditingVideo(null);
      toast.success('Lesson updated.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update lesson.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleHideVideo = async (sectionId, video) => {
    try {
      const res = await api.put(
        `/admin/courses/${courseId}/sections/${sectionId}/videos/${video._id}`,
        { hidden: !video.hidden }
      );
      setSections((prev) =>
        prev.map((sec) =>
          sec._id === sectionId
            ? {
                ...sec,
                videos: sec.videos.map((v) => (v._id === video._id ? res.data.video : v)),
              }
            : sec
        )
      );
      toast.success(!video.hidden ? 'Lesson hidden from students.' : 'Lesson is visible to students.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update visibility.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmState) return;
    setConfirmLoading(true);
    try {
      if (confirmState.type === 'section') {
        await api.delete(`/admin/courses/${courseId}/sections/${confirmState.sectionId}`);
        setSections((prev) => prev.filter((s) => s._id !== confirmState.sectionId));
        toast.success('Section deleted.');
      } else {
        await api.delete(
          `/admin/courses/${courseId}/sections/${confirmState.sectionId}/videos/${confirmState.videoId}`
        );
        setSections((prev) =>
          prev.map((s) =>
            s._id === confirmState.sectionId
              ? { ...s, videos: s.videos.filter((v) => v._id !== confirmState.videoId) }
              : s
          )
        );
        toast.success('Video deleted.');
      }
      setConfirmState(null);
    } catch (err) {
      toast.error(getErrorMessage(err, `Failed to delete ${confirmState.type}.`));
    } finally {
      setConfirmLoading(false);
    }
  };

  const totalVideos = sections.reduce((sum, s) => sum + (s.videos?.length || 0), 0);
  const totalDuration = sections.reduce(
    (sum, s) => sum + (s.videos || []).reduce((vSum, v) => vSum + (v.duration || 0), 0),
    0
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-slate-500 gap-2">
        <Loader2 size={18} className="animate-spin text-indigo-600" />
        Loading course content...
      </div>
    );
  }

  if (error) {
    return <div className="text-center py-24 text-rose-600 dark:text-rose-400 text-sm">{error}</div>;
  }

  return (
    <div className="min-h-screen pb-16 animate-fade-in text-left">
      <div className="bg-white dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 py-7 px-5 sm:px-8 mb-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/admin/your-courses')}
              className="p-2 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl text-slate-600 dark:text-slate-300 transition shrink-0"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                {course?.title || 'Course Content'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                {sections.length} section{sections.length === 1 ? '' : 's'} · {totalVideos} lesson
                {totalVideos === 1 ? '' : 's'}
                {totalDuration > 0 ? ` · ${formatDuration(totalDuration)}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowSectionModal(true)}
            className="inline-flex items-center justify-center gap-2 px-4 h-10 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-md shadow-indigo-600/20 transition shrink-0"
          >
            <Plus size={16} /> New Section
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        {sections.length === 0 ? (
          <div className="text-center py-16 px-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-lg mx-auto">
            <div className="w-14 h-14 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <FolderOpen size={26} />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
              No sections yet
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              Create your first section to start organizing and uploading video lessons.
            </p>
            <button
              type="button"
              onClick={() => setShowSectionModal(true)}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition"
            >
              Create First Section
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {sections.map((section, idx) => {
              const isExpanded = Boolean(expandedSections[section._id]);
              return (
                <div
                  key={section._id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm"
                >
                  <div
                    onClick={() =>
                      setExpandedSections((prev) => ({ ...prev, [section._id]: !prev[section._id] }))
                    }
                    className="flex items-center justify-between gap-3 p-4 sm:p-5 bg-slate-50/70 dark:bg-slate-950/40 hover:bg-slate-100/70 dark:hover:bg-slate-800/40 cursor-pointer transition select-none"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-xs font-bold text-slate-400 w-6 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                          {section.title}
                        </h2>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {section.videos?.length || 0} lesson{section.videos?.length === 1 ? '' : 's'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => openUploadModal(section._id)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition"
                      >
                        <Upload size={13} /> <span className="hidden sm:inline">Add Video</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            type: 'section',
                            sectionId: section._id,
                            label: section.title,
                          })
                        }
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                        title="Delete section"
                      >
                        <Trash2 size={15} />
                      </button>
                      <ChevronDown
                        size={17}
                        onClick={() =>
                          setExpandedSections((prev) => ({
                            ...prev,
                            [section._id]: !prev[section._id],
                          }))
                        }
                        className={`text-slate-400 transition-transform cursor-pointer ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 space-y-3">
                      {!section.videos?.length ? (
                        <div className="text-center py-8 text-sm text-slate-500 dark:text-slate-400">
                          No videos in this section yet. Click &ldquo;Add Video&rdquo; to upload one.
                        </div>
                      ) : (
                        section.videos.map((video) => (
                          <div
                            key={video._id}
                            className={`flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl border transition ${
                              video.hidden
                                ? 'bg-slate-50 dark:bg-slate-950/40 border-slate-200/70 dark:border-slate-800 opacity-75'
                                : 'bg-white dark:bg-slate-950/20 border-slate-200/70 dark:border-slate-800'
                            }`}
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <div className="p-2.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-xl shrink-0">
                                <Video size={17} />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                    {video.title}
                                  </h3>
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                      video.hidden
                                        ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                                        : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                    }`}
                                  >
                                    {video.hidden ? 'Hidden' : 'Visible'}
                                  </span>
                                </div>
                                {video.description && (
                                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                                    {video.description}
                                  </p>
                                )}
                                <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400">
                                  <span>{formatDuration(video.duration)}</span>
                                  <span>{formatBytes(video.bytes)}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setPreviewVideo(video);
                                  setPreviewSectionId(section._id);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition"
                              >
                                <Play size={12} /> Play
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleHideVideo(section._id, video)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold transition"
                              >
                                {video.hidden ? <Eye size={13} /> : <EyeOff size={13} />}
                                {video.hidden ? 'Show' : 'Hide'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(section._id, video)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold transition"
                              >
                                <Pencil size={12} /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmState({
                                    type: 'video',
                                    sectionId: section._id,
                                    videoId: video._id,
                                    label: video.title,
                                  })
                                }
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                                title="Delete video"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Section Modal */}
      {showSectionModal && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in"
          onClick={() => !creatingSection && setShowSectionModal(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 relative shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowSectionModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X size={18} />
            </button>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-1">New Section</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
              Group related video lessons under a section title.
            </p>
            <form onSubmit={handleCreateSection} className="space-y-4">
              <input
                type="text"
                value={newSectionTitle}
                onChange={(e) => setNewSectionTitle(e.target.value)}
                placeholder="e.g. Getting Started"
                required
                autoFocus
                className="w-full h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowSectionModal(false)}
                  className="px-4 h-10 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingSection}
                  className="px-5 h-10 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-2 disabled:opacity-50"
                >
                  {creatingSection && <Loader2 size={14} className="animate-spin" />}
                  Create Section
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Video Modal */}
      {showUploadModal && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in"
          onClick={() => !uploading && setShowUploadModal(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 relative shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {!uploading && (
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            )}
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-1">Upload Video</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
              Videos upload directly to Cloudinary as protected assets.
            </p>
            <form onSubmit={handleVideoUpload} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={videoTitle}
                  onChange={(e) => setVideoTitle(e.target.value)}
                  placeholder="e.g. 1.1 Auth Flow Overview"
                  required
                  disabled={uploading}
                  className="w-full h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Description (Optional)
                </label>
                <textarea
                  value={videoDescription}
                  onChange={(e) => setVideoDescription(e.target.value)}
                  rows={2}
                  disabled={uploading}
                  className="w-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl p-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Video File
                </label>
                <input
                  type="file"
                  accept="video/*"
                  required
                  disabled={uploading}
                  onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 dark:file:bg-indigo-950/60 dark:file:text-indigo-300 file:cursor-pointer"
                />
              </div>

              {uploading ? (
                <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    <span>{uploadProgress < 100 ? 'Uploading video...' : 'Finalizing...'}</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-2 text-center">
                    Please keep this tab open until upload finishes.
                  </p>
                </div>
              ) : (
                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowUploadModal(false)}
                    className="px-4 h-10 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 h-10 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    Start Upload
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Edit Video Modal */}
      {editingVideo && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in"
          onClick={() => !savingEdit && setEditingVideo(null)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 relative shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setEditingVideo(null)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X size={18} />
            </button>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-4">Edit Lesson</h3>
            <form onSubmit={handleUpdateVideo} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required
                  className="w-full h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Description
                </label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={3}
                  className="w-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl p-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-none"
                />
              </div>

              <div className="py-3 border-y border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Hide from students</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Hidden lessons won&apos;t appear in the classroom.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editHidden}
                    onChange={(e) => setEditHidden(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 rounded-full peer peer-checked:bg-indigo-600 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
                </label>
              </div>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingVideo(null)}
                  className="px-4 h-10 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 h-10 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-2 disabled:opacity-50"
                >
                  {savingEdit && <Loader2 size={14} className="animate-spin" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Video Preview & Comments Modal */}
      {previewVideo && (
        <div
          className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in"
          onClick={() => setPreviewVideo(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 relative shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewVideo(null)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X size={18} />
            </button>
            <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white pr-8 mb-3">
              {previewVideo.title}
            </h3>

            <div className="bg-black rounded-2xl overflow-hidden aspect-video w-full border border-slate-800 shrink-0">
              <video
                src={previewVideo.videoUrl}
                className="w-full h-full object-contain"
                controls
                controlsList="nodownload"
                onContextMenu={(e) => e.preventDefault()}
              />
            </div>

            {!isPlayerFullscreen && (
              <div className="flex-1 overflow-y-auto mt-5 pr-1 custom-scrollbar">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                  <MessageSquare size={15} className="text-indigo-500" />
                  Comments ({totalComments})
                </h4>

                <form onSubmit={handleAddComment} className="flex gap-2.5 mb-5 items-start">
                  <textarea
                    value={newCommentText}
                    onChange={(e) => setNewCommentText(e.target.value)}
                    placeholder="Reply to students or add a note..."
                    rows={2}
                    className="flex-1 text-sm p-3 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-slate-900 dark:text-white resize-y"
                  />
                  <button
                    type="submit"
                    disabled={postingComment || !newCommentText.trim()}
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold disabled:opacity-50"
                  >
                    {postingComment ? 'Posting...' : 'Post'}
                  </button>
                </form>

                {commentsLoading && comments.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-400">Loading comments...</div>
                ) : comments.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-500 bg-slate-50 dark:bg-slate-950/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                    No comments on this lesson yet.
                  </div>
                ) : (
                  <div className="space-y-3 pb-2">
                    {comments.map((comment) => (
                      <div key={comment._id} className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 flex items-center justify-center font-bold text-xs shrink-0">
                          {(comment.userId?.username || 'A').charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                              {comment.userId?.username || 'Deleted User'}
                            </span>
                            {(comment.userModel === 'Admin' || comment.userModel === 'SuperAdmin') && (
                              <span className="text-[9px] bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 px-1.5 py-0.5 rounded font-bold uppercase">
                                {comment.userModel === 'SuperAdmin' ? 'Official' : 'Instructor'}
                              </span>
                            )}
                            <span className="text-[10px] text-slate-400 ml-auto">
                              {formatDate(comment.createdAt, null, true)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap bg-slate-50 dark:bg-slate-950/40 border border-slate-100 dark:border-slate-800 rounded-xl px-3 py-2 mt-1">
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
                        className="w-full py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold disabled:opacity-50"
                      >
                        {commentsLoading ? 'Loading...' : 'Load more comments'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.type === 'section' ? 'Delete Section' : 'Delete Video'}
        message={
          confirmState?.type === 'section' ? (
            <>
              Delete section <strong className="text-slate-900 dark:text-white">{confirmState.label}</strong> and
              all videos inside it? This cannot be undone.
            </>
          ) : (
            <>
              Permanently delete <strong className="text-slate-900 dark:text-white">{confirmState?.label}</strong> from
              the course and cloud storage?
            </>
          )
        }
        confirmLabel="Delete"
        loading={confirmLoading}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
