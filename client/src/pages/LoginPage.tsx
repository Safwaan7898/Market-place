import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, Lock, Mail, ArrowRight, Shield, Store, UserCheck } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email, password });
      if (res.data.success && res.data.data) {
        login(res.data.data.token, res.data.data.user);
        showToast(`Welcome back, ${res.data.data.user.name}!`, 'success');

        if (res.data.data.user.role === 'ADMIN') {
          navigate('/admin/dashboard');
        } else if (res.data.data.user.role === 'VENDOR') {
          navigate('/vendor/dashboard');
        } else {
          navigate('/');
        }
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Invalid email or password', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-white p-8 sm:p-10 rounded-3xl border border-slate-200/80 shadow-xl shadow-slate-200/40">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-indigo-600 rounded-2xl mx-auto flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-black tracking-tight text-slate-900">Sign in to Nexvia</h2>
          <p className="text-xs text-slate-500">Access your customer, vendor, or admin dashboard</p>
        </div>

        {/* Quick Demo Switcher Buttons */}
        <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/60 space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block px-1">
            ⚡ Quick Demo Logins
          </span>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => handleQuickLogin('customer@marketplace.com', 'Customer@123456')}
              className="p-2 rounded-xl bg-white border border-slate-200 hover:border-indigo-400 text-slate-700 flex items-center gap-1.5 transition-colors font-medium text-left"
            >
              <UserCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="truncate">Customer</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickLogin('vendor1@marketplace.com', 'Vendor@123456')}
              className="p-2 rounded-xl bg-white border border-slate-200 hover:border-amber-400 text-slate-700 flex items-center gap-1.5 transition-colors font-medium text-left"
            >
              <Store className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="truncate">Vendor</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickLogin('admin@marketplace.com', 'Admin@123456')}
              className="p-2 rounded-xl bg-white border border-slate-200 hover:border-purple-400 text-slate-700 flex items-center gap-1.5 transition-colors font-medium text-left"
            >
              <Shield className="w-3.5 h-3.5 text-purple-600 shrink-0" />
              <span className="truncate">Admin</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickLogin('vendor3@marketplace.com', 'Vendor@123456')}
              className="p-2 rounded-xl bg-white border border-slate-200 hover:border-slate-400 text-slate-700 flex items-center gap-1.5 transition-colors font-medium text-left"
            >
              <Store className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">Pending Vendor</span>
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">Email address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full pl-9 pr-3 py-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow-lg shadow-indigo-600/20 transition-all hover:scale-[1.01] flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span>{loading ? 'Signing in...' : 'Sign In'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="text-center text-xs text-slate-500">
          Don't have an account?{' '}
          <Link to="/register" className="font-bold text-indigo-600 hover:underline">
            Register now
          </Link>
        </p>
      </div>
    </div>
  );
};
