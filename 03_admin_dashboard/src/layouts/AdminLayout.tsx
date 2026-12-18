import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { disconnectAdminReverbEcho, getAdminReverbEcho } from '../services/reverbClient';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Building2,
  CreditCard,
  FileCheck,
  FileText,
  Gavel,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageSquare,
  Navigation,
  Package,
  Percent,
  Receipt,
  RefreshCw,
  Route as RouteIcon,
  Settings,
  Shield,
  Sliders,
  Star,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import { useAdminAuthStore } from '../store/adminAuthStore';

const NAV_GROUPS = [
  {
    label: 'Command',
    items: [
      { to: '/', label: 'Overview', icon: LayoutDashboard },
      { to: '/live-map', label: 'Live Tracking Map', icon: Navigation },
      { to: '/verifications', label: 'Doc Verification', icon: FileCheck },
    ],
  },
  {
    label: 'Marketplace & Fleet',
    items: [
      { to: '/customers', label: 'Customers', icon: Building2 },
      { to: '/transporters', label: 'Transporters', icon: Users },
      { to: '/drivers', label: 'Drivers', icon: MapPin },
      { to: '/vehicles', label: 'Vehicles', icon: Truck },
      { to: '/loads', label: 'Loads', icon: Package },
      { to: '/bookings', label: 'Bookings', icon: Activity },
      { to: '/auctions', label: 'Auctions', icon: Gavel },
    ],
  },
  {
    label: 'Financial Ledger',
    items: [
      { to: '/payments', label: 'Payments', icon: CreditCard },
      { to: '/commissions', label: 'Commissions', icon: Percent },
      { to: '/settlements', label: 'Settlements', icon: Wallet },
      { to: '/invoices', label: 'Invoices', icon: Receipt },
      { to: '/refunds', label: 'Refunds', icon: RefreshCw },
    ],
  },
  {
    label: 'Support & Quality',
    items: [
      { to: '/disputes', label: 'Complaints & Disputes', icon: AlertTriangle },
      { to: '/reviews', label: 'Reviews', icon: Star },
      { to: '/cms', label: 'CMS Manager', icon: MessageSquare },
    ],
  },
  {
    label: 'Config & Security',
    items: [
      { to: '/pricing', label: 'Pricing Config', icon: Sliders },
      { to: '/routes', label: 'Route Management', icon: RouteIcon },
      { to: '/reports', label: 'Reports & Analytics', icon: BarChart3 },
      { to: '/roles', label: 'Roles & Permissions', icon: Shield },
      { to: '/audit-logs', label: 'Audit Logs', icon: FileText },
      { to: '/settings', label: 'System Settings', icon: Settings },
    ],
  },
];

export function AdminLayout() {
  const user = useAdminAuthStore((s) => s.user);
  const logout = useAdminAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [liveToast, setLiveToast] = useState<string | null>(null);

  useEffect(() => {
    const echo = getAdminReverbEcho();
    if (!echo) return;

    const refresh = (label: string) => {
      qc.invalidateQueries({ queryKey: ['admin'] });
      setLiveToast(label);
      setTimeout(() => setLiveToast(null), 4500);
    };

    echo
      .private('admin.live')
      .listen('.booking.request_created', (e: { booking_number?: string; load_number?: string }) => {
        refresh(`New freight request: ${e.booking_number ?? e.load_number ?? 'Updated'}`);
      })
      .listen('.booking.status_updated', (e: { booking_number?: string; stage?: string }) => {
        refresh(`Booking ${e.booking_number ?? ''} → ${e.stage ?? 'updated'}`);
      })
      .listen('.driver.assigned', (e: { booking_id?: number }) => {
        refresh(`Driver assigned on booking #${e.booking_id ?? ''}`);
      })
      .listen('.gps.updated', () => {
        qc.invalidateQueries({ queryKey: ['admin', 'live-tracking'] });
      });

    echo.private('admin.alerts').listen('.admin.alert', (e: { title?: string }) => {
      refresh(`ALERT: ${e.title ?? 'Control Tower Notification'}`);
    });

    return () => {
      echo.leave('admin.live');
      echo.leave('admin.alerts');
    };
  }, [qc]);

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="flex w-64 shrink-0 flex-col bg-[#0B1E3B] text-white">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
          <img src="/images/fr8_logo_mark.png" alt="FR8Pulse" className="h-9 w-9 rounded-lg bg-white p-0.5" />
          <div>
            <div className="text-base font-bold tracking-tight">FR8Pulse</div>
            <div className="text-[11px] font-medium text-orange-400">Operations Control Tower</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {NAV_GROUPS.map((grp) => (
            <div key={grp.label} className="mb-5">
              <div className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {grp.label}
              </div>
              <div className="space-y-0.5">
                {grp.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
                          isActive
                            ? 'bg-[#FF6B00] text-white shadow-sm'
                            : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="mb-2 text-xs font-semibold text-white">{user?.name}</div>
          <div className="mb-3 text-[11px] text-slate-400">{user?.email}</div>
          <button
            type="button"
            onClick={async () => {
              disconnectAdminReverbEcho();
              await logout();
              navigate('/login');
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-white/10 py-2 text-xs font-semibold text-white hover:bg-white/20"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-x-hidden p-6">
        {liveToast ? (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-orange-200 bg-orange-50 px-4 py-2.5 text-xs font-semibold text-[#0B1E3B]">
            <span>{liveToast}</span>
            <button type="button" onClick={() => setLiveToast(null)} className="text-orange-700">
              Dismiss
            </button>
          </div>
        ) : null}
        <Outlet />
      </main>
    </div>
  );
}
