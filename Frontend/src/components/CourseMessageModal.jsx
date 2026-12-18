import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { MessageSquare, Send, X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '../api';
import { getErrorMessage } from '../utils/format';

export default function CourseMessageModal({ course, onClose }) {
  const [target, setTarget] = useState('creator');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sendEmail, setSendEmail] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!course) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !sending) onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [course, sending, onClose]);

  if (!course) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) {
      toast.error('Please enter both a subject and a message.');
      return;
    }

    setSending(true);
    try {
      const res = await api.post(`/superadmin/courses/${course._id}/message`, {
        target,
        subject: subject.trim(),
        message: message.trim(),
        sendEmail,
      });
      toast.success(res.data.message || 'Message sent.');
      setSubject('');
      setMessage('');
      setSendEmail(false);
      onClose?.();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to send message.'));
    } finally {
      setSending(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[210] flex items-center justify-center p-4 animate-fade-in"
      onClick={() => !sending && onClose?.()}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 relative shadow-2xl text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={sending}
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2 pr-8">
          <MessageSquare size={19} className="text-indigo-500" />
          Message Course
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-5 truncate">
          {course.title}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Send To
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'creator', label: 'Creator' },
                { value: 'learners', label: 'Learners' },
                { value: 'both', label: 'Both' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTarget(opt.value)}
                  className={`py-2 rounded-xl text-xs font-semibold border transition ${
                    target === opt.value
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Policy review note or announcement"
              required
              autoFocus
              className="w-full h-11 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
              Message
            </label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              required
              placeholder="This will appear in their in-app notifications..."
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-y"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
              className="accent-indigo-600 rounded"
            />
            Also send by email (in addition to in-app notification)
          </label>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={sending}
              className="px-4 h-10 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending || !subject.trim() || !message.trim()}
              className="px-5 h-10 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 disabled:opacity-50"
            >
              {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={13} />}
              Send Message
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
