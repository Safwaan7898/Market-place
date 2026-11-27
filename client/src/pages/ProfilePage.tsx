import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Shield,
  Store,
  LogOut,
  Package,
  ShoppingBag,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const ProfilePage: React.FC = () => {
  const { user, logout, isVendor, isAdmin, isCustomer } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  if (!user) {
    return null;
  }

  const handleLogout = () => {
    logout();
    showToast('Signed out successfully', 'info');
    navigate('/login');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="pb-6 border-b border-slate-200">
        <h1 className="text-3xl font-black tracking-tight text-slate-900">Your Account Profile</h1>
        <p className="text-xs text-slate-500 mt-1">
          Manage your credentials, permissions, and active session
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
        {/* Profile Card */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm text-center space-y-4">
          <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 text-white flex items-center justify-center text-2xl font-black mx-auto shadow-md">
            {user.name.charAt(0).toUpperCase()}
          </div>

          <div>
            <h2 className="text-lg font-bold text-slate-900">{user.name}</h2>
            <p className="text-xs text-slate-500">{user.email}</p>
          </div>

          <div>
            <span
              className={`inline-block text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full ${
                user.role === 'ADMIN'
                  ? 'bg-purple-100 text-purple-800'
                  : user.role === 'VENDOR'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-indigo-100 text-indigo-800'
              }`}
            >
              {user.role} Account
            </span>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Account Details & Role Links */}
        <div className="md:col-span-2 space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Shield className="w-4 h-4 text-indigo-600" />
              <span>Identity & Security</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-slate-400 font-medium block">Full Name</span>
                <p className="text-slate-900 font-bold mt-0.5">{user.name}</p>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-slate-400 font-medium block">Email Address</span>
                <p className="text-slate-900 font-bold mt-0.5">{user.email}</p>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-slate-400 font-medium block">Account Status</span>
                <p className="text-emerald-700 font-bold mt-0.5 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
                  <span>Active & Verified</span>
                </p>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-slate-400 font-medium block">Role Clearance</span>
                <p className="text-slate-900 font-bold mt-0.5">{user.role}</p>
              </div>
            </div>
          </div>

          {/* Vendor Specific Info if Vendor */}
          {user.vendor && (
            <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Store className="w-4 h-4 text-amber-600" />
                <span>Merchant Business Profile</span>
              </h3>
              <div className="text-xs space-y-2 text-slate-600">
                <p>
                  <strong className="text-slate-900">Shop Name:</strong> {user.vendor.businessName}
                </p>
                <p>
                  <strong className="text-slate-900">Approval Status:</strong>{' '}
                  <span className="font-bold text-emerald-700">{user.vendor.approvalStatus}</span>
                </p>
                <p>
                  <strong className="text-slate-900">Platform Commission:</strong>{' '}
                  {user.vendor.commissionRate || 10}%
                </p>
              </div>
              <div className="pt-2">
                <Link
                  to="/vendor/dashboard"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition-colors"
                >
                  <span>Open Vendor Dashboard</span>
                </Link>
              </div>
            </div>
          )}

          {/* Quick Action Navigation */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Quick Shortcuts</h3>
            <div className="flex flex-wrap gap-3">
              {isCustomer && (
                <Link
                  to="/orders"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition-colors"
                >
                  <Package className="w-3.5 h-3.5 text-indigo-600" />
                  <span>View My Orders</span>
                </Link>
              )}
              {isVendor && (
                <Link
                  to="/vendor/products"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition-colors"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-amber-600" />
                  <span>My Store Products</span>
                </Link>
              )}
              {isAdmin && (
                <Link
                  to="/admin/dashboard"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition-colors"
                >
                  <Shield className="w-3.5 h-3.5 text-purple-600" />
                  <span>Admin Console</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
