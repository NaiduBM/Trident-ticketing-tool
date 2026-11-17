import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { LifeBuoy, Loader2, LogIn, UserPlus, ShieldCheck, User } from 'lucide-react';

export default function Login() {
  const { signIn, signUp, session } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [roleTab, setRoleTab] = useState<'admin' | 'user'>('user');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (session) {
      navigate('/', { replace: true });
    }
  }, [session, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    if (mode === 'signup') {
      const err = await signUp(email.trim(), password, displayName.trim() || email.split('@')[0]);
      if (err) setError(err);
      else {
        setInfo('Account created as a User. An administrator can promote you later.');
        setMode('signin');
      }
    } else {
      const err = await signIn(email.trim(), password);
      if (err) {
        setError(err);
      } else {
        // Reroute admins who signed in on the user tab (and vice versa) — the app
        // decides the destination from the profile role, not from the chosen tab.
        navigate('/', { replace: true });
      }
    }
    setBusy(false);
  }

  const inputCls =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20';

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-2.5 mb-8">
          <LifeBuoy className="h-8 w-8 text-sky-400" />
          <div>
            <div className="text-white font-semibold text-lg leading-tight">Trident IT Helpdesk</div>
            <div className="text-slate-400 text-xs">Internal ticketing — sign in required</div>
          </div>
        </div>

        {mode === 'signin' && (
          <div className="grid grid-cols-2 gap-2 mb-3">
            <button
              type="button"
              onClick={() => setRoleTab('user')}
              className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold border transition-colors ${
                roleTab === 'user'
                  ? 'bg-white text-slate-900 border-white'
                  : 'bg-transparent text-slate-300 border-slate-700 hover:border-slate-500'
              }`}
            >
              <User className="h-4 w-4" /> User
            </button>
            <button
              type="button"
              onClick={() => setRoleTab('admin')}
              className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold border transition-colors ${
                roleTab === 'admin'
                  ? 'bg-emerald-400 text-slate-900 border-emerald-400'
                  : 'bg-transparent text-slate-300 border-slate-700 hover:border-slate-500'
              }`}
            >
              <ShieldCheck className="h-4 w-4" /> Administrator
            </button>
          </div>
        )}

        <form
          onSubmit={submit}
          className="rounded-2xl bg-white p-6 shadow-xl space-y-4"
        >
          <h1 className="text-lg font-bold text-slate-900">
            {mode === 'signin'
              ? roleTab === 'admin'
                ? 'Administrator sign in'
                : 'User sign in'
              : 'Create your account'}
          </h1>
          {mode === 'signin' && (
            <p className="text-xs text-slate-500 -mt-2">
              {roleTab === 'admin'
                ? 'Full access: settings, teams, email review, reports, and all tickets.'
                : 'Ticket work: view tickets, reply, add notes, and close tickets.'}
            </p>
          )}

          {mode === 'signup' && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Your name</label>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={inputCls}
                placeholder="e.g. Priya Sharma"
                autoComplete="name"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Work email</label>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
              placeholder="name@tridentinfosol.com"
              type="email"
              autoComplete="email"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputCls}
              type="password"
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
          {info && <p className="text-sm text-emerald-600">{info}</p>}

          <button
            type="submit"
            disabled={busy}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 transition-colors ${
              mode === 'signin' && roleTab === 'admin'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-sky-600 hover:bg-sky-700'
            }`}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : mode === 'signin' ? (
              <LogIn className="h-4 w-4" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            {mode === 'signin'
              ? roleTab === 'admin'
                ? 'Sign in as Administrator'
                : 'Sign in as User'
              : 'Create account'}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin');
              setError(null);
              setInfo(null);
            }}
            className="w-full text-sm text-slate-500 hover:text-slate-800 transition-colors"
          >
            {mode === 'signin' ? "First time here? Create an account" : 'Already have an account? Sign in'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-500 mt-6">
          Both tabs use the same email and password — your access level is decided by your
          account's role, so you always land on the right workspace.
        </p>
      </div>
    </div>
  );
}
