import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useRecoilState, useSetRecoilState } from 'recoil';
import { toast } from 'sonner';
import { authModalState, userState } from '../store/atoms';
import api from '../api';
import { Cross } from '../icons/Cross';
import { getErrorMessage } from '../utils/format';
import Login from './Login';
import Register from './Register';
import OtpModal from './OtpModal';
import UsernameModal from './UsernameModal';

export default function AuthModal() {
  const [modal, setModal] = useRecoilState(authModalState);
  const setUser = useSetRecoilState(userState);

  const [role, setRole] = useState('user');
  const [otpState, setOtpState] = useState(null); // { email, role }
  const [googlePending, setGooglePending] = useState(null); // { token, role }
  const [googleError, setGoogleError] = useState('');
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  useEffect(() => {
    if (modal?.role) {
      setRole(modal.role);
    }
  }, [modal?.role, modal?.mode]);

  useEffect(() => {
    if (!modal) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, setModal]);

  const handleAuthenticated = (accessToken, finalRole) => {
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('type', finalRole);
    setUser(finalRole);
    setOtpState(null);
    setGooglePending(null);
    setGoogleError('');
    setModal(null);
  };

  const handleGoogleUsernameSubmit = async (username) => {
    if (!googlePending) return;
    setGoogleError('');
    setGoogleSubmitting(true);
    try {
      const res = await api.post('/auth/google', {
        token: googlePending.token,
        role: googlePending.role,
        username,
      });
      toast.success('Account created! Welcome to Coursify.');
      handleAuthenticated(res.data.accessToken, res.data.role || googlePending.role);
    } catch (err) {
      setGoogleError(getErrorMessage(err, 'Could not finish Google signup.'));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  if (otpState) {
    return (
      <OtpModal
        email={otpState.email}
        role={otpState.role}
        onClose={() => setOtpState(null)}
        onVerified={handleAuthenticated}
      />
    );
  }

  if (googlePending) {
    return (
      <UsernameModal
        role={googlePending.role}
        onClose={() => { setGooglePending(null); setGoogleError(''); }}
        onSubmit={handleGoogleUsernameSubmit}
        submitting={googleSubmitting}
        error={googleError}
      />
    );
  }

  if (!modal) return null;

  return createPortal(
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-fade-in"
      onClick={() => setModal(null)}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-7 sm:p-8 relative shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setModal(null)}
          className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          aria-label="Close"
        >
          <Cross />
        </button>

        {modal.mode === 'signup' ? (
          <Register
            role={role}
            setRole={setRole}
            onAuthenticated={handleAuthenticated}
            onNeedsOtp={(email, pendingRole) => {
              setModal(null);
              setOtpState({ email, role: pendingRole });
            }}
            onGoogleNeedsUsername={(token, pendingRole) => {
              setModal(null);
              setGoogleError('');
              setGooglePending({ token, role: pendingRole });
            }}
            onSwitchToLogin={(nextRole) => setModal({ mode: 'login', role: nextRole || role })}
          />
        ) : (
          <Login
            role={role}
            setRole={setRole}
            onAuthenticated={handleAuthenticated}
            onGoogleNeedsUsername={(token, pendingRole) => {
              setModal(null);
              setGoogleError('');
              setGooglePending({ token, role: pendingRole });
            }}
            onSwitchToSignup={() => setModal({ mode: 'signup', role })}
          />
        )}
      </div>
    </div>,
    document.body
  );
}
