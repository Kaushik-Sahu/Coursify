import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import api from '../api';
import { Cross } from '../icons/Cross';
import { getErrorMessage } from '../utils/format';

export default function OtpModal({ email, role, onClose, onVerified }) {
  const [otp, setOtp] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(30);
  const [error, setError] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const basePath = role === 'admin' ? '/admin' : '/users';

  const handleVerify = async (e) => {
    e.preventDefault();
    const cleanOtp = otp.trim();
    if (cleanOtp.length !== 6) {
      setError('Enter the 6-digit code sent to your email.');
      return;
    }

    setError('');
    setVerifying(true);
    try {
      const res = await api.post(`${basePath}/verify`, { email, otp: cleanOtp });
      toast.success('Email verified! Welcome to Coursify.');
      onVerified(res.data.accessToken, role);
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid or expired verification code.'));
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setError('');
    setResending(true);
    try {
      await api.post(`${basePath}/resend-otp`, { email });
      toast.success('A new verification code was sent.');
      setCooldown(30);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not resend code. Please sign up again.'));
    } finally {
      setResending(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-[110] p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-7 relative shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          aria-label="Close"
        >
          <Cross />
        </button>

        <h2 className="text-2xl font-bold text-center text-slate-900 dark:text-white tracking-tight">
          Check your email
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 text-center mt-2 mb-6">
          We sent a 6-digit code to <span className="font-medium text-slate-700 dark:text-slate-200">{email}</span>
        </p>

        <form onSubmit={handleVerify} className="space-y-4">
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
            placeholder="000000"
            autoFocus
            className="w-full h-13 text-center text-2xl font-bold tracking-[0.4em] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl px-4 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-slate-900 dark:text-white"
          />

          {error && (
            <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={verifying || otp.length !== 6}
            className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold transition flex items-center justify-center gap-2 shadow-md shadow-indigo-600/20 disabled:opacity-50"
          >
            {verifying && <Loader2 size={16} className="animate-spin" />}
            {verifying ? 'Verifying...' : 'Verify & Continue'}
          </button>
        </form>

        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={handleResend}
            disabled={cooldown > 0 || resending}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline disabled:text-slate-400 disabled:no-underline"
          >
            <RefreshCw size={12} className={resending ? 'animate-spin' : ''} />
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
