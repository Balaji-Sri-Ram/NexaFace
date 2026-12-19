import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  UserCheck,
  Users,
  CalendarClock,
  SlidersHorizontal,
  ShieldAlert,
  LogOut,
  Menu,
  X,
  ScanFace,
  UserCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function DashboardLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = user?.role === 'admin';

  const navItems = [
    { to: '/dashboard', label: 'My Attendance', icon: LayoutDashboard },
    { to: '/profile', label: 'Profile & Privacy', icon: UserCircle2 },
    ...(isAdmin
      ? [
          { type: 'divider', label: 'Administration' },
          { to: '/admin', label: 'Admin Overview', icon: UserCheck },
          { to: '/admin/employees', label: 'Employees & Face ID', icon: Users },
          { to: '/admin/attendance', label: 'Attendance Logs', icon: CalendarClock },
          { to: '/admin/audit', label: 'Security & Audit', icon: ShieldAlert },
          { to: '/admin/settings', label: 'Policy & Thresholds', icon: SlidersHorizontal },
        ]
      : []),
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#14171A] text-[#E4E4E7] select-none">
      {/* Brand */}
      <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#0F5132] flex items-center justify-center text-white shadow-sm">
            <ScanFace className="w-5 h-5" />
          </div>
          <div>
            <span className="text-base font-semibold tracking-tight text-white block leading-none">
              NexaFace
            </span>
            <span className="text-[11px] text-[#A1A1AA] tracking-wide uppercase mt-1 block">
              Biometric HRMS
            </span>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden text-[#A1A1AA] hover:text-white p-1"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {navItems.map((item, idx) => {
          if (item.type === 'divider') {
            return (
              <div key={idx} className="pt-5 pb-2 px-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                  {item.label}
                </span>
              </div>
            );
          }
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/admin' || item.to === '/dashboard'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-white text-[#14171A] shadow-sm'
                    : 'text-[#A1A1AA] hover:text-white hover:bg-white/5'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* User card */}
      <div className="p-4 border-t border-white/10 bg-[#1A1E22]">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-9 h-9 rounded-full bg-[#27272A] border border-white/15 flex items-center justify-center text-xs font-semibold text-white shrink-0">
            {user?.name
              ?.split(' ')
              .map((n) => n[0])
              .slice(0, 2)
              .join('')
              .toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">{user?.name}</p>
            <p className="text-xs font-mono text-[#A1A1AA] truncate">{user?.employeeId}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#E4E4E7] bg-white/5 hover:bg-[#991B1B] hover:text-white border border-white/10 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F6F2] text-[#14171A]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] h-full z-10">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white/85 backdrop-blur-sm border-b border-[#E6E3DC] px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#E6E3DC] text-[#14171A] hover:bg-[#F7F6F2]"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-[#52525B]">
              <span className="inline-block w-2 h-2 rounded-full bg-[#15803D]" />
              <span>1:1 Biometric Verification Active</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-[#F7F6F2] border border-[#E6E3DC] text-[#3F3F46]">
              {user?.department}
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md bg-[#14171A] text-white">
              {user?.role}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto animate-fade-up">
          {children}
        </main>
      </div>
    </div>
  );
}
