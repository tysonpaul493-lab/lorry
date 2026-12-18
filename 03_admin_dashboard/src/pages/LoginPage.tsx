import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminApi } from '../services/adminApi';
import { useAdminAuthStore } from '../store/adminAuthStore';

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAdminAuthStore((s) => s.setSession);
  const [email, setEmail] = useState('admin@fr8pulse.local');
  const [password, setPassword] = useState('Admin@12345');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await adminApi.login(email, password);
      setSession(res.token, res.user);
      navigate('/', { replace: true });
    } catch {
      setError('Invalid admin credentials or unauthorized role.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#071426] p-6">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl md:grid-cols-2">
        <div className="relative hidden flex-col justify-between bg-[#0B1E3B] p-8 text-white md:flex">
          <img
            src="/images/hero_highway_truck.jpg"
            alt="FR8Pulse Highway Fleet"
            className="absolute inset-0 h-full w-full object-cover opacity-30"
          />
          <div className="relative z-10 flex items-center gap-3">
            <img src="/images/fr8_logo_mark.png" alt="Logo" className="h-10 w-10 rounded-lg bg-white p-1" />
            <span className="text-xl font-bold">FR8Pulse</span>
          </div>
          <div className="relative z-10">
            <span className="inline-block rounded-full bg-[#FF6B00] px-3 py-1 text-xs font-bold uppercase tracking-wider">
              Control Tower
            </span>
            <h1 className="mt-4 text-2xl font-bold leading-snug">
              National Freight, Fleet & Settlement Operations
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Monitor live highway GPS, verify GST & e-POD compliance, and reconcile Razorpay settlements.
            </p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col justify-center p-8 sm:p-10">
          <h2 className="text-2xl font-bold text-[#0B1E3B]">Admin Sign In</h2>
          <p className="mt-1 text-sm text-slate-500">Authenticated via Laravel Sanctum RBAC</p>

          <div className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Work Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            {error ? <p className="text-sm font-medium text-red-600">{error}</p> : null}

            <button
              type="submit"
              disabled={loading}
              className="h-11 w-full rounded-xl bg-[#FF6B00] text-sm font-bold text-white shadow-sm transition hover:bg-[#EA580C] disabled:opacity-60"
            >
              {loading ? 'Signing In...' : 'Enter Control Tower'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
