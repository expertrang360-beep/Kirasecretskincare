import { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/apiClient';
import { applyPageSeo } from '../lib/seo';

export function LoginPage() {
  const { customer, loginCustomer, navigate, showToast } = useStore();
  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  useEffect(() => {
    applyPageSeo({
      title: 'Customer Sign In – Kira Secret Skincare',
      description: 'Sign in to your Kira Secret Skincare account to manage addresses and view order history.',
      canonicalPath: '/login',
      noIndex: true,
    });
  }, []);

  useEffect(() => {
    if (customer) {
      navigate('/my-account');
    }
  }, [customer, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetMessage(null);
    setBusy(true);

    try {
      if (mode === 'login') {
        await loginCustomer(email, password);
        navigate('/my-account');
      } else {
        const res = await apiRequest<{ message: string }>('/api/auth/password-reset', {
          method: 'POST',
          body: { email },
        });
        setResetMessage(res.message);
        showToast('Password reset request processed');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="bg-white border border-[#E6DFD5] rounded-xl p-8 space-y-6">
        <div>
          <p className="text-xs uppercase tracking-wider text-[#57534E]">Customer Account</p>
          <h1 className="mt-1 font-display text-3xl text-[#1C1917]">
            {mode === 'login' ? 'Sign In' : 'Reset Password'}
          </h1>
        </div>

        {error && (
          <div role="alert" className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs p-3 rounded-md">
            {error}
          </div>
        )}
        {resetMessage && (
          <div role="status" className="bg-[#F3EFE9] border border-[#E6DFD5] text-[#1C1917] text-xs p-3 rounded-md">
            {resetMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-identifier" className="block text-xs font-medium text-[#57534E] mb-1">
              {mode === 'login' ? 'Email Address or Username' : 'Email Address'}
            </label>
            <input
              id="login-identifier"
              type={mode === 'login' ? 'text' : 'email'}
              inputMode="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-[#E6DFD5] rounded-md px-3.5 py-2.5 text-sm"
            />
          </div>

          {mode === 'login' && (
            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-[#57534E] mb-1">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-[#E6DFD5] rounded-md px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 bg-[#1C1917] text-[#FAF8F5] text-sm font-medium rounded-md hover:bg-[#332E2A] transition-colors disabled:opacity-60"
          >
            {busy
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Send Reset Instructions'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#E6DFD5] flex items-center justify-between text-xs text-[#57534E]">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setResetMessage(null);
              setMode(mode === 'login' ? 'reset' : 'login');
            }}
            className="underline hover:text-[#1C1917]"
          >
            {mode === 'login' ? 'Forgot password?' : 'Back to sign in'}
          </button>
          <a
            href="/register"
            onClick={(e) => {
              e.preventDefault();
              navigate('/register');
            }}
            className="underline hover:text-[#1C1917]"
          >
            Create an account
          </a>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { customer, registerCustomerAccount, navigate } = useStore();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    applyPageSeo({
      title: 'Create Account – Kira Secret Skincare',
      description: 'Create your Kira Secret Skincare customer account.',
      canonicalPath: '/register',
      noIndex: true,
    });
  }, []);

  useEffect(() => {
    if (customer) {
      navigate('/my-account');
    }
  }, [customer, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await registerCustomerAccount({ firstName, lastName, email, password });
      navigate('/my-account');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="bg-white border border-[#E6DFD5] rounded-xl p-8 space-y-6">
        <div>
          <p className="text-xs uppercase tracking-wider text-[#57534E]">Customer Registration</p>
          <h1 className="mt-1 font-display text-3xl text-[#1C1917]">Create Account</h1>
        </div>

        {error && (
          <div role="alert" className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs p-3 rounded-md">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="reg-first-name" className="block text-xs font-medium text-[#57534E] mb-1">
                First Name
              </label>
              <input
                id="reg-first-name"
                type="text"
                autoComplete="given-name"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full border border-[#E6DFD5] rounded-md px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="reg-last-name" className="block text-xs font-medium text-[#57534E] mb-1">
                Last Name
              </label>
              <input
                id="reg-last-name"
                type="text"
                autoComplete="family-name"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full border border-[#E6DFD5] rounded-md px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-medium text-[#57534E] mb-1">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-[#E6DFD5] rounded-md px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs font-medium text-[#57534E] mb-1">
              Password (minimum 8 characters)
            </label>
            <input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-[#E6DFD5] rounded-md px-3 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 bg-[#1C1917] text-[#FAF8F5] text-sm font-medium rounded-md hover:bg-[#332E2A] transition-colors disabled:opacity-60"
          >
            {busy ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#E6DFD5] text-xs text-[#57534E] text-center">
          Already have an account?{' '}
          <a
            href="/login"
            onClick={(e) => {
              e.preventDefault();
              navigate('/login');
            }}
            className="underline text-[#1C1917]"
          >
            Sign in
          </a>
        </div>
      </div>
    </div>
  );
}
