import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Ticket as TicketIcon,
  PlusCircle,
  BarChart3,
  Settings,
  Mail,
  Menu,
  X,
  LifeBuoy,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';

const adminNav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/tickets', label: 'Tickets', icon: TicketIcon },
  { to: '/tickets/new', label: 'New Ticket', icon: PlusCircle },
  { to: '/review', label: 'Email Review', icon: Mail },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/admin', label: 'Administration', icon: Settings },
];

const userNav = [
  { to: '/', label: 'My Dashboard', icon: LayoutDashboard },
  { to: '/tickets', label: 'Tickets', icon: TicketIcon },
  { to: '/my-work', label: 'My Work', icon: ShieldCheck },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { profile, signOut, isAdmin } = useAuth();

  async function handleSignOut() {
    await signOut();
    navigate('/login', { replace: true });
  }

  const nav = isAdmin ? adminNav : userNav;

  const isActive = (to: string) =>
    to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="sticky top-0 z-30 bg-slate-900 text-white lg:hidden">
        <div className="flex items-center justify-between px-4 h-14">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <LifeBuoy className="h-5 w-5 text-sky-400" />
            Trident IT Helpdesk
          </Link>
          <button onClick={() => setOpen(!open)} aria-label="Toggle menu">
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
        {open && (
          <nav className="border-t border-slate-800 px-2 pb-3">
            {nav.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                  isActive(to) ? 'bg-slate-800 text-white' : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            ))}
            {profile && (
              <div className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm text-white truncate">
                    {isAdmin && <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
                    {profile.display_name}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {isAdmin ? 'Administrator' : 'User'}
                  </div>
                </div>
                <button
                  onClick={handleSignOut}
                  className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </div>
            )}
          </nav>
        )}
      </header>

      <div className="flex">
        <aside className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:w-64 bg-slate-900 text-white">
          <div className="flex items-center gap-2.5 px-6 h-16 border-b border-slate-800">
            <LifeBuoy className="h-6 w-6 text-sky-400" />
            <div>
              <div className="font-semibold leading-tight">Trident IT Helpdesk</div>
              <div className="text-[11px] text-slate-400">
                {isAdmin ? 'Administrator workspace' : 'Support workspace'}
              </div>
            </div>
          </div>
          <nav className="flex-1 px-3 py-4 space-y-1">
            {nav.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive(to)
                    ? 'bg-sky-600/20 text-sky-300'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            ))}
          </nav>
          <div className="px-6 py-4 border-t border-slate-800">
            {profile && (
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm text-white truncate">
                    {isAdmin && <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
                    {profile.display_name}
                  </div>
                  <div className="text-[11px] text-slate-400 capitalize">
                    {isAdmin ? 'Administrator' : profile.role.replace('_', ' ')}
                  </div>
                </div>
                <button
                  onClick={handleSignOut}
                  title="Sign out"
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            )}
            <div className="text-[11px] text-slate-500 leading-relaxed">
              Mail import from is@ and it-team@tridentinfosol.com
            </div>
          </div>
        </aside>

        <main className="flex-1 lg:ml-64 min-w-0">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 lg:py-10">{children}</div>
        </main>
      </div>
    </div>
  );
}
