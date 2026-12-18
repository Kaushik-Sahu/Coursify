import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Check, X, Loader2 } from 'lucide-react';
import api from '../api';
import { Cross } from '../icons/Cross';

export default function UsernameModal({ role, onClose, onSubmit, submitting = false, error = '' }) {
  const [username, setUsername] = useState('');
  const [isAvailable, setIsAvailable] = useState(null);
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    const trimmed = username.trim();
    if (trimmed.length < 3) {
      setIsAvailable(null);
      setIsChecking(false);
      return;
    }

    let cancelled = false;
    setIsChecking(true);

    const timer = setTimeout(async () => {
      try {
        const res = await api.post('/users/check-username', { username: trimmed });
        if (!cancelled) setIsAvailable(res.data.available);
      } catch {
        if (!cancelled) setIsAvailable(null);
      } finally {
        if (!cancelled) setIsChecking(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, submitting]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = username.trim();
    if (trimmed.length < 3 || isAvailable === false || isChecking || submitting) return;
    onSubmit(trimmed);
  };

  return createPortal(
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-[110] p-4 animate-fade-in"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-7 relative shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          aria-label="Close"
        >
          <Cross />
        </button>

        <h2 className="text-2xl font-bold text-center text-slate-900 dark:text-white tracking-tight">
          Pick a username
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 text-center mt-2 mb-6">
          Finish setting up your {role === 'admin' ? 'Creator' : 'Learner'} account.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Choose a username (min 3 chars)"
              autoFocus
              className="w-full h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl pl-4 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-slate-900 dark:text-white"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              {isChecking ? (
                <Loader2 className="h-4 w-4 text-indigo-500 animate-spin" />
              ) : username.trim().length >= 3 && isAvailable === true ? (
                <Check className="h-4 w-4 text-emerald-500" />
              ) : username.trim().length >= 3 && isAvailable === false ? (
                <X className="h-4 w-4 text-rose-500" />
              ) : null}
            </div>
          </div>

          {username.trim().length >= 3 && isAvailable === false && (
            <p className="text-xs text-rose-600 dark:text-rose-400">That username is already taken.</p>
          )}
          {error && (
            <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={username.trim().length < 3 || isAvailable === false || isChecking || submitting}
            className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold transition flex items-center justify-center gap-2 shadow-md shadow-indigo-600/20 disabled:opacity-50"
          >
            {submitting && <Loader2 size={16} className="animate-spin" />}
            {submitting ? 'Creating account...' : 'Complete Signup'}
          </button>
        </form>
      </div>
    </div>,
    document.body
  );
}
