import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  FolderPlus,
  Trash2,
  CheckCircle2,
  XCircle,
  Plus,
} from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { ApiResponse, Product, Category } from '../../types';

export const AdminDashboardPage: React.FC = () => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'analytics' | 'vendors' | 'products' | 'categories' | 'users' | 'commissions'>('analytics');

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
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [commissions, setCommissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Category modal
  const [showCatModal, setShowCatModal] = useState(false);
  const [catName, setCatName] = useState('');
  const [catDescription, setCatDescription] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);

  const loadAdminData = async () => {
    try {
      const [analyticsRes, vendorsRes, usersRes, commRes, prodRes, catRes] = await Promise.all([
        api.get<ApiResponse<any>>('/admin/analytics'),
        api.get<ApiResponse<any[]>>('/admin/vendors'),
        api.get<ApiResponse<any[]>>('/admin/users'),
        api.get<ApiResponse<any>>('/admin/commissions'),
        api.get<ApiResponse<{ items: Product[] }>>('/products?limit=100'),
        api.get<ApiResponse<Category[]>>('/categories'),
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
      if (prodRes.data.success && prodRes.data.data?.items) {
        setProducts(prodRes.data.data.items);
      }
      if (catRes.data.success && catRes.data.data) {
        setCategories(catRes.data.data);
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

  const handleApproveVendor = async (vendorId: string) => {
    try {
      const res = await api.put(`/admin/vendors/${vendorId}/approve`);
      if (res.data.success) {
        showToast('Vendor approved successfully', 'success');
        loadAdminData();
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to approve vendor', 'error');
    }
  };

  const handleRejectVendor = async (vendorId: string) => {
    if (!confirm('Are you sure you want to reject this vendor onboarding application?')) return;
    try {
      const res = await api.put(`/admin/vendors/${vendorId}/reject`);
      if (res.data.success) {
        showToast('Vendor rejected', 'info');
        loadAdminData();
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to reject vendor', 'error');
    }
  };

  const handleSuspendVendor = async (vendorId: string) => {
    if (!confirm('Are you sure you want to suspend this vendor?')) return;
    try {
      const res = await api.put(`/admin/vendors/${vendorId}/suspend`);
      if (res.data.success) {
        showToast('Vendor suspended', 'info');
        loadAdminData();
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to suspend vendor', 'error');
    }
  };

  const handleToggleProductActive = async (productId: string, currentActive: boolean) => {
    try {
      const res = await api.put(`/products/${productId}`, { isActive: !currentActive });
      if (res.data.success) {
        showToast(`Product ${!currentActive ? 'activated' : 'deactivated'}`, 'success');
        setProducts((prev) =>
          prev.map((p) => (p.id === productId ? { ...p, isActive: !currentActive } : p))
        );
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to toggle product status', 'error');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;

    setCreatingCat(true);
    try {
      const res = await api.post('/admin/categories', {
        name: catName.trim(),
        description: catDescription.trim() || undefined,
      });

      if (res.data.success) {
        showToast('Category created successfully', 'success');
        setShowCatModal(false);
        setCatName('');
        setCatDescription('');
        loadAdminData();
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to create category', 'error');
    } finally {
      setCreatingCat(false);
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    if (!confirm('Are you sure you want to delete or deactivate this category?')) return;
    try {
      const res = await api.delete(`/admin/categories/${catId}`);
      if (res.data.success) {
        showToast(res.data.message || 'Category deleted', 'info');
        loadAdminData();
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to delete category', 'error');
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
            <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
              Admin Governance Center
            </span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900">
            Marketplace Administration
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Multi-vendor oversight, merchant approvals, catalog supervision, and platform commissions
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
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Gross GMV</span>
          <p className="text-2xl font-black text-slate-900">₹{stats.totalRevenue.toLocaleString()}</p>
          <span className="text-[11px] text-emerald-600 font-semibold">{stats.totalOrders} total orders</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Commission Earned</span>
          <p className="text-2xl font-black text-indigo-600">₹{stats.totalCommission.toLocaleString()}</p>
          <span className="text-[11px] text-indigo-600 font-semibold">10% Platform Revenue</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Merchants</span>
          <p className="text-2xl font-black text-amber-600">{stats.totalVendors}</p>
          <span className="text-[11px] text-slate-400 font-semibold">{stats.pendingVendors} pending review</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Catalog Products</span>
          <p className="text-2xl font-black text-slate-900">{stats.totalProducts}</p>
          <span className="text-[11px] text-slate-400 font-semibold">{stats.totalCustomers} registered buyers</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2 text-xs font-bold">
        <button
          onClick={() => setActiveTab('analytics')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === 'analytics' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Analytics
        </button>
        <button
          onClick={() => setActiveTab('vendors')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === 'vendors' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Vendors ({stats.pendingVendors} Pending)
        </button>
        <button
          onClick={() => setActiveTab('products')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === 'products' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Products ({products.length})
        </button>
        <button
          onClick={() => setActiveTab('categories')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === 'categories' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Categories ({categories.length})
        </button>
        <button
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === 'users' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Users ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('commissions')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === 'commissions' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Commissions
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
                <span>S3 Storage Integration: ACTIVE</span>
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

      {/* Tab 2: Vendor Approvals (Section 4) */}
      {activeTab === 'vendors' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Merchant Approval & Onboarding Queue</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Review vendor credentials, contact information, and manage approval status
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                <tr>
                  <th className="py-3 px-6">Merchant Business</th>
                  <th className="py-3 px-4">Contact Info</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Commission</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Approval Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vendors.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/50">
                    <td className="py-4 px-6">
                      <p className="font-bold text-slate-900">{v.businessName}</p>
                      <p className="text-[11px] text-slate-400 max-w-xs truncate">
                        {v.businessDescription || 'No description provided'}
                      </p>
                    </td>

                    <td className="py-4 px-4 text-slate-600">
                      <p className="font-semibold text-slate-800">{v.user?.email}</p>
                      <p className="text-[11px] text-slate-400">{v.phone || 'No phone'}</p>
                    </td>

                    <td className="py-4 px-4 text-slate-600">
                      <p>{v.city && v.state ? `${v.city}, ${v.state}` : v.address || 'N/A'}</p>
                      {v.pincode && <span className="text-[10px] text-slate-400 font-mono">{v.pincode}</span>}
                    </td>

                    <td className="py-4 px-4 font-bold text-indigo-600">{v.commissionRate || 10}%</td>

                    <td className="py-4 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                          v.approvalStatus === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : v.approvalStatus === 'PENDING'
                            ? 'bg-amber-100 text-amber-800'
                            : v.approvalStatus === 'SUSPENDED'
                            ? 'bg-slate-100 text-slate-800'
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
                            onClick={() => handleApproveVendor(v.id)}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs shadow-sm transition-colors"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleRejectVendor(v.id)}
                            className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold text-xs shadow-sm transition-colors"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {v.approvalStatus === 'APPROVED' && (
                        <button
                          onClick={() => handleSuspendVendor(v.id)}
                          className="px-3 py-1 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg font-bold text-xs transition-colors"
                        >
                          Suspend
                        </button>
                      )}
                      {(v.approvalStatus === 'SUSPENDED' || v.approvalStatus === 'REJECTED') && (
                        <button
                          onClick={() => handleApproveVendor(v.id)}
                          className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs transition-colors"
                        >
                          Re-approve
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

      {/* Tab 3: Products Management (Section 21) */}
      {activeTab === 'products' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Platform Product Directory</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Inspect products across all vendors and control publication status
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                <tr>
                  <th className="py-3 px-6">Product</th>
                  <th className="py-3 px-4">Merchant / Vendor</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Moderation Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/50">
                    <td className="py-4 px-6 max-w-xs">
                      <p className="font-bold text-slate-900 truncate">{p.name}</p>
                      <p className="text-[11px] text-slate-400 font-semibold">{p.brand}</p>
                    </td>

                    <td className="py-4 px-4 text-slate-600">
                      <span className="font-semibold text-slate-800">
                        {p.vendor?.businessName || p.vendorId}
                      </span>
                    </td>

                    <td className="py-4 px-4 font-black text-slate-900">₹{p.price.toLocaleString()}</td>

                    <td className="py-4 px-4">
                      {p.stock > 0 ? (
                        <span className="text-emerald-700 font-semibold">{p.stock} units</span>
                      ) : (
                        <span className="text-rose-600 font-semibold">Out of Stock</span>
                      )}
                    </td>

                    <td className="py-4 px-4">
                      {p.isActive ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          <XCircle className="w-3 h-3" />
                          Deactivated
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-6 text-right">
                      <button
                        onClick={() => handleToggleProductActive(p.id, p.isActive)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                          p.isActive
                            ? 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                            : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                        }`}
                      >
                        {p.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Categories Management (Section 6) */}
      {activeTab === 'categories' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Product Categories</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Organize catalog taxonomies and define active customer product categories
              </p>
            </div>
            <button
              onClick={() => setShowCatModal(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Add Category</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                <tr>
                  <th className="py-3 px-6">Category Name</th>
                  <th className="py-3 px-4">Slug</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Products Linked</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/50">
                    <td className="py-4 px-6 font-bold text-slate-900">{c.name}</td>
                    <td className="py-4 px-4 font-mono text-[11px] text-slate-500">{c.slug}</td>
                    <td className="py-4 px-4 text-slate-500 max-w-xs truncate">
                      {c.description || 'No description'}
                    </td>
                    <td className="py-4 px-4 font-bold text-indigo-600">{c._count?.products || 0} items</td>
                    <td className="py-4 px-6 text-right">
                      <button
                        onClick={() => handleDeleteCategory(c.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Delete or Deactivate"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 5: Users */}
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
                        {u.isActive ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 6: Commissions */}
      {activeTab === 'commissions' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">Marketplace Commission Ledger</h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                <tr>
                  <th className="py-3 px-6">Vendor</th>
                  <th className="py-3 px-4">Sale Amount</th>
                  <th className="py-3 px-4">Commission (10%)</th>
                  <th className="py-3 px-4">Vendor Payout</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {commissions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No commission records logged yet.
                    </td>
                  </tr>
                ) : (
                  commissions.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/50">
                      <td className="py-4 px-6 font-bold text-slate-900">{c.vendor?.businessName || c.vendorId}</td>
                      <td className="py-4 px-4 font-semibold text-slate-900">₹{c.saleAmount.toLocaleString()}</td>
                      <td className="py-4 px-4 font-bold text-indigo-600">₹{c.commissionAmount.toLocaleString()}</td>
                      <td className="py-4 px-4 font-bold text-emerald-600">₹{c.vendorPayout.toLocaleString()}</td>
                      <td className="py-4 px-4">
                        <span className="px-2 py-0.5 rounded-full font-bold uppercase text-[10px] bg-emerald-100 text-emerald-800">
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Category Modal */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FolderPlus className="w-4 h-4 text-indigo-600" />
              <span>Create Product Category</span>
            </h3>

            <form onSubmit={handleCreateCategory} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Category Name *</label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g. Smart Wearables"
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Description</label>
                <textarea
                  rows={3}
                  value={catDescription}
                  onChange={(e) => setCatDescription(e.target.value)}
                  placeholder="Summary of products in this category..."
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCatModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingCat}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all disabled:opacity-50"
                >
                  {creatingCat ? 'Creating...' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
