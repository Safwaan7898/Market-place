import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { ApiResponse } from '../../types';

export const AdminDashboardPage: React.FC = () => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'analytics' | 'vendors' | 'users' | 'commissions'>('analytics');

  const [stats, setStats] = useState<{
    totalCustomers: number;
    totalVendors: number;
    pendingVendors: number;
    totalProducts: number;
    totalOrders: number;
    totalRevenue: number;
    totalCommission: number;
    totalVendorPayouts: number;
  }>({
    totalCustomers: 0,
    totalVendors: 0,
    pendingVendors: 0,
    totalProducts: 0,
    totalOrders: 0,
    totalRevenue: 0,
    totalCommission: 0,
    totalVendorPayouts: 0,
  });

  const [vendors, setVendors] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [commissions, setCommissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAdminData = async () => {
    try {
      const [analyticsRes, vendorsRes, usersRes, commRes] = await Promise.all([
        api.get<ApiResponse<any>>('/admin/analytics'),
        api.get<ApiResponse<any[]>>('/admin/vendors'),
        api.get<ApiResponse<any[]>>('/admin/users'),
        api.get<ApiResponse<any>>('/admin/commissions'),
      ]);

      if (analyticsRes.data.success && analyticsRes.data.data?.stats) {
        setStats(analyticsRes.data.data.stats);
      }
      if (vendorsRes.data.success) {
        setVendors(vendorsRes.data.data);
      }
      if (usersRes.data.success) {
        setUsers(usersRes.data.data);
      }
      if (commRes.data.success && commRes.data.data?.commissions) {
        setCommissions(commRes.data.data.commissions);
      }
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleUpdateVendorStatus = async (vendorId: string, status: string) => {
    try {
      const res = await api.put(`/admin/vendors/${vendorId}/status`, { status });
      if (res.data.success) {
        showToast(`Vendor status updated to ${status}`, 'success');
        loadAdminData();
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update vendor status', 'error');
    }
  };

  const handleToggleUserActive = async (userId: string) => {
    try {
      const res = await api.put(`/admin/users/${userId}/status`);
      if (res.data.success) {
        showToast(res.data.message || 'User status toggled', 'info');
        loadAdminData();
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to toggle user status', 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 flex justify-center">
        <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
              Admin Governance Center
            </span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900">
            Marketplace Administration
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time multi-vendor oversight, merchant approvals, user accounts, and platform commissions
          </p>
        </div>

        {stats.pendingVendors > 0 && (
          <div className="flex items-center gap-2 bg-amber-50 text-amber-800 border border-amber-200 px-4 py-2 rounded-2xl text-xs font-bold animate-pulse">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>{stats.pendingVendors} Pending Vendor Approvals</span>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Gross Platform GMV</span>
          <p className="text-2xl font-black text-slate-900">₹{stats.totalRevenue.toLocaleString()}</p>
          <span className="text-[11px] text-emerald-600 font-semibold">{stats.totalOrders} total orders</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Commission Earned</span>
          <p className="text-2xl font-black text-indigo-600">₹{stats.totalCommission.toLocaleString()}</p>
          <span className="text-[11px] text-indigo-600 font-semibold">10% Platform Revenue</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Merchants</span>
          <p className="text-2xl font-black text-amber-600">{stats.totalVendors}</p>
          <span className="text-[11px] text-slate-400 font-semibold">{stats.pendingVendors} pending review</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Registered Users</span>
          <p className="text-2xl font-black text-slate-900">{stats.totalCustomers}</p>
          <span className="text-[11px] text-slate-400 font-semibold">{stats.totalProducts} active products</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs font-bold">
        <button
          onClick={() => setActiveTab('analytics')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === 'analytics' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Analytics Overview
        </button>
        <button
          onClick={() => setActiveTab('vendors')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === 'vendors' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Vendor Approvals ({stats.pendingVendors} pending)
        </button>
        <button
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === 'users' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          User Accounts ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('commissions')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === 'commissions' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Commission Audit
        </button>
      </div>

      {/* Tab 1: Analytics */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Revenue & Commission Accounting Summary</h3>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">Total Customer Gross Payments</span>
                <span className="font-extrabold text-slate-900">₹{stats.totalRevenue.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-indigo-600 font-semibold">Total Platform Commission (10%)</span>
                <span className="font-extrabold text-indigo-700">₹{stats.totalCommission.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-emerald-600 font-semibold">Total Vendor Net Disbursed Payouts</span>
                <span className="font-extrabold text-emerald-700">₹{stats.totalVendorPayouts.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-600">Total Catalog Products</span>
                <span className="font-bold text-slate-900">{stats.totalProducts} items</span>
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Platform Security & Status</h3>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 text-xs text-slate-600">
              <p className="flex items-center gap-2 font-semibold text-emerald-700">
                <ShieldCheck className="w-4 h-4" />
                <span>RBAC & Authorization: ACTIVE</span>
              </p>
              <p className="flex items-center gap-2 font-semibold text-emerald-700">
                <ShieldCheck className="w-4 h-4" />
                <span>HMAC Payment Webhook Verification: ACTIVE</span>
              </p>
              <p className="flex items-center gap-2 font-semibold text-emerald-700">
                <ShieldCheck className="w-4 h-4" />
                <span>Verified Purchase Reviews Gate: ACTIVE</span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Vendor Approvals */}
      {activeTab === 'vendors' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">Vendor Management & Onboarding Queue</h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                <tr>
                  <th className="py-3 px-6">Merchant Business</th>
                  <th className="py-3 px-4">Owner Email</th>
                  <th className="py-3 px-4">Commission</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Approval Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vendors.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/50">
                    <td className="py-4 px-6">
                      <p className="font-bold text-slate-900">{v.businessName}</p>
                      <p className="text-[11px] text-slate-400">{v.businessDescription || 'No description provided'}</p>
                    </td>
                    <td className="py-4 px-4 text-slate-600">{v.user?.email}</td>
                    <td className="py-4 px-4 font-bold text-indigo-600">{v.commissionRate || 10}%</td>
                    <td className="py-4 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                          v.approvalStatus === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : v.approvalStatus === 'PENDING'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {v.approvalStatus}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right space-x-2">
                      {v.approvalStatus === 'PENDING' && (
                        <>
                          <button
                            onClick={() => handleUpdateVendorStatus(v.id, 'APPROVED')}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs shadow-sm"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleUpdateVendorStatus(v.id, 'REJECTED')}
                            className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold text-xs shadow-sm"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {v.approvalStatus === 'APPROVED' && (
                        <button
                          onClick={() => handleUpdateVendorStatus(v.id, 'SUSPENDED')}
                          className="px-3 py-1 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg font-bold text-xs"
                        >
                          Suspend
                        </button>
                      )}
                      {v.approvalStatus === 'SUSPENDED' && (
                        <button
                          onClick={() => handleUpdateVendorStatus(v.id, 'APPROVED')}
                          className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs"
                        >
                          Re-activate
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Users */}
      {activeTab === 'users' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">All Registered Accounts</h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                <tr>
                  <th className="py-3 px-6">Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/50">
                    <td className="py-4 px-6 font-bold text-slate-900">{u.name}</td>
                    <td className="py-4 px-4 text-slate-600">{u.email}</td>
                    <td className="py-4 px-4">
                      <span className="px-2 py-0.5 rounded-full font-bold uppercase text-[10px] bg-slate-100 text-slate-700">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          u.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button
                        onClick={() => handleToggleUserActive(u.id)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold ${
                          u.isActive ? 'bg-rose-50 text-rose-600 hover:bg-rose-100' : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                        }`}
                      >
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Commissions */}
      {activeTab === 'commissions' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">Platform Commission Records & Payout Audit</h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                <tr>
                  <th className="py-3 px-6">Vendor Name</th>
                  <th className="py-3 px-4">Sale Amount</th>
                  <th className="py-3 px-4">Commission %</th>
                  <th className="py-3 px-4">Platform Fee</th>
                  <th className="py-3 px-6 text-right">Vendor Payout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {commissions.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/50">
                    <td className="py-4 px-6 font-bold text-slate-900">{c.vendorName || c.vendor?.businessName}</td>
                    <td className="py-4 px-4 font-bold text-slate-900">₹{c.saleAmount.toLocaleString()}</td>
                    <td className="py-4 px-4 text-indigo-600 font-semibold">{c.commissionRate}%</td>
                    <td className="py-4 px-4 font-bold text-rose-600">₹{c.commissionAmount.toLocaleString()}</td>
                    <td className="py-4 px-6 text-right font-extrabold text-emerald-600">
                      ₹{c.vendorPayout.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
