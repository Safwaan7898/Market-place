import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  AlertCircle,
  CheckCircle2,
  Clock,
  Trash2,
  Package,
  Store,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Product, Order, Category, ApiResponse } from '../../types';

export const VendorDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'overview' | 'products' | 'orders' | 'earnings'>('overview');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [earnings, setEarnings] = useState<{
    grossSales: number;
    totalCommission: number;
    netEarnings: number;
    totalOrders: number;
  }>({
    grossSales: 0,
    totalCommission: 0,
    netEarnings: 0,
    totalOrders: 0,
  });

  const [loading, setLoading] = useState(true);

  // New product modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdCategory, setNewProdCategory] = useState('');
  const [newProdBrand, setNewProdBrand] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdComparePrice, setNewProdComparePrice] = useState('');
  const [newProdStock, setNewProdStock] = useState('10');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdImageUrl, setNewProdImageUrl] = useState('');
  const [creating, setCreating] = useState(false);

  const isPending = user?.vendor?.approvalStatus === 'PENDING';
  const isApproved = user?.vendor?.approvalStatus === 'APPROVED';

  const loadVendorData = async () => {
    try {
      const [prodRes, orderRes, earnRes, catRes] = await Promise.all([
        api.get<ApiResponse<{ items: Product[] }>>('/vendor/products'),
        api.get<ApiResponse<Order[]>>('/vendor/orders'),
        api.get<ApiResponse<any>>('/vendor/earnings'),
        api.get<ApiResponse<Category[]>>('/categories'),
      ]);

      if (prodRes.data.success && prodRes.data.data) {
        setProducts(prodRes.data.data.items || []);
      }
      if (orderRes.data.success && orderRes.data.data) {
        setOrders(orderRes.data.data || []);
      }
      if (earnRes.data.success && earnRes.data.data) {
        setEarnings(earnRes.data.data);
      }
      if (catRes.data.success && catRes.data.data) {
        setCategories(catRes.data.data);
        if (catRes.data.data[0]) setNewProdCategory(catRes.data.data[0].id);
      }
    } catch (err) {
      console.error('Failed to load vendor data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVendorData();
  }, []);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isApproved) {
      showToast('You must wait for Admin approval before adding products', 'error');
      return;
    }

    setCreating(true);
    try {
      const payload = {
        name: newProdName,
        categoryId: newProdCategory,
        brand: newProdBrand,
        price: parseFloat(newProdPrice),
        compareAtPrice: newProdComparePrice ? parseFloat(newProdComparePrice) : null,
        stock: parseInt(newProdStock, 10),
        description: newProdDesc,
        images: [newProdImageUrl || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=80'],
      };

      const res = await api.post('/products', payload);
      if (res.data.success) {
        showToast('Product added successfully!', 'success');
        setShowAddModal(false);
        // Reset
        setNewProdName('');
        setNewProdPrice('');
        setNewProdDesc('');
        loadVendorData();
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to create product', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteProduct = async (prodId: string) => {
    if (!confirm('Are you sure you want to delete this product?')) return;
    try {
      const res = await api.delete(`/products/${prodId}`);
      if (res.data.success) {
        showToast('Product deleted', 'info');
        setProducts(products.filter((p) => p.id !== prodId));
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to delete product', 'error');
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: string) => {
    try {
      const res = await api.put(`/orders/${orderId}/status`, { status });
      if (res.data.success) {
        showToast(`Order status updated to ${status}`, 'success');
        loadVendorData();
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update order status', 'error');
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
            <span className="text-xs font-bold text-amber-600 uppercase tracking-wider bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
              Vendor Control Center
            </span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900">
            {user?.vendor?.businessName || 'Merchant Store'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Seller Account: {user?.email} • Commission Rate: {user?.vendor?.commissionRate || 10}%
          </p>
        </div>

        {/* Status Badge */}
        <div className="flex items-center gap-3">
          {isPending ? (
            <div className="flex items-center gap-2 bg-amber-50 text-amber-800 border border-amber-200 px-4 py-2 rounded-2xl text-xs font-bold">
              <Clock className="w-4 h-4 text-amber-600 animate-spin" />
              <span>Pending Admin Approval</span>
            </div>
          ) : isApproved ? (
            <div className="flex items-center gap-2 bg-emerald-50 text-emerald-800 border border-emerald-200 px-4 py-2 rounded-2xl text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Approved & Active Seller</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-rose-50 text-rose-800 border border-rose-200 px-4 py-2 rounded-2xl text-xs font-bold">
              <AlertCircle className="w-4 h-4 text-rose-600" />
              <span>Suspended Account</span>
            </div>
          )}

          {isApproved && (
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-2xl shadow-sm transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Add Product</span>
            </button>
          )}
        </div>
      </div>

      {/* Pending Warning Banner if not approved */}
      {isPending && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 space-y-1">
            <p className="font-bold">Your merchant onboarding is currently under review.</p>
            <p className="text-amber-800">
              Platform administrators review new merchant registrations to maintain quality. Once approved, you can immediately add products, list inventory, and fulfill customer orders.
            </p>
          </div>
        </div>
      )}

      {/* KPI Cards (Section 5) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Products</span>
          <p className="text-2xl font-black text-slate-900">{products.length}</p>
          <span className="text-[11px] text-slate-400 font-semibold">Catalog inventory</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active Products</span>
          <p className="text-2xl font-black text-emerald-600">{products.filter((p) => p.isActive).length}</p>
          <span className="text-[11px] text-emerald-600 font-semibold">Publicly visible</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Low Stock</span>
          <p className="text-2xl font-black text-amber-600">{products.filter((p) => p.stock < 5).length}</p>
          <span className="text-[11px] text-amber-700 font-semibold">&lt; 5 units remaining</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Orders</span>
          <p className="text-2xl font-black text-indigo-600">{orders.length}</p>
          <span className="text-[11px] text-slate-400 font-semibold">Orders placed</span>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-1 col-span-2 lg:col-span-1">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Sales</span>
          <p className="text-2xl font-black text-slate-900">₹{earnings.grossSales.toLocaleString()}</p>
          <span className="text-[11px] text-slate-400 font-semibold">₹{earnings.netEarnings.toLocaleString()} net payout</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs font-bold">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === 'overview' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Store Overview
        </button>
        <button
          onClick={() => setActiveTab('products')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === 'products' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          My Products ({products.length})
        </button>
        <button
          onClick={() => setActiveTab('orders')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === 'orders' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Incoming Orders ({orders.length})
        </button>
        <button
          onClick={() => setActiveTab('earnings')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === 'earnings' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Commission Accounting
        </button>

        <div className="ml-auto flex items-center gap-2">
          <Link
            to="/vendor/products"
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-bold transition-colors"
          >
            <Package className="w-3.5 h-3.5 text-indigo-600" />
            <span>Manage Catalog</span>
          </Link>
          <Link
            to="/vendor/onboarding"
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-bold transition-colors"
          >
            <Store className="w-3.5 h-3.5 text-indigo-600" />
            <span>Merchant Profile</span>
          </Link>
        </div>
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Recent Orders Preview */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Recent Customer Orders</h3>
            {orders.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No orders received yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {orders.slice(0, 5).map((order) => (
                  <div key={order.id} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{order.orderNumber}</p>
                      <p className="text-slate-400">{new Date(order.createdAt).toLocaleDateString()}</p>
                    </div>
                    <span className="font-extrabold text-slate-900">₹{order.total.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Store Info */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Merchant Profile Details</h3>
            <div className="text-xs space-y-2 text-slate-600">
              <p><strong className="text-slate-900">Business Name:</strong> {user?.vendor?.businessName}</p>
              <p><strong className="text-slate-900">Description:</strong> {user?.vendor?.businessDescription || 'N/A'}</p>
              <p><strong className="text-slate-900">Phone:</strong> {user?.vendor?.phone || 'N/A'}</p>
              <p><strong className="text-slate-900">Address:</strong> {user?.vendor?.address || 'N/A'}</p>
              <p><strong className="text-slate-900">Contracted Rate:</strong> {user?.vendor?.commissionRate || 10}%</p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Products */}
      {activeTab === 'products' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Products in Inventory</h3>
            {isApproved && (
              <button
                onClick={() => setShowAddModal(true)}
                className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Product</span>
              </button>
            )}
          </div>

          {products.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400">
              No products found in your inventory. Click "Add Product" to create your first listing.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-6">Product</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4">Stock</th>
                    <th className="py-3 px-4">Rating</th>
                    <th className="py-3 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((prod) => (
                    <tr key={prod.id} className="hover:bg-slate-50/50">
                      <td className="py-4 px-6 flex items-center gap-3">
                        <img
                          src={prod.images?.[0]?.url || 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=600&auto=format&fit=crop&q=80'}
                          alt=""
                          className="w-10 h-10 rounded-xl object-cover bg-slate-100 border border-slate-200"
                        />
                        <div>
                          <p className="font-bold text-slate-900 truncate max-w-xs">{prod.name}</p>
                          <p className="text-[11px] text-indigo-600 font-semibold">{prod.brand}</p>
                        </div>
                      </td>
                      <td className="py-4 px-4 font-bold text-slate-900">₹{prod.price.toLocaleString()}</td>
                      <td className="py-4 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold ${
                            prod.stock > 10
                              ? 'bg-emerald-100 text-emerald-800'
                              : prod.stock > 0
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {prod.stock} units
                        </span>
                      </td>
                      <td className="py-4 px-4 font-bold text-slate-700">★ {prod.rating.toFixed(1)} ({prod.reviewCount})</td>
                      <td className="py-4 px-6 text-right">
                        <button
                          onClick={() => handleDeleteProduct(prod.id)}
                          className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete product"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Orders */}
      {activeTab === 'orders' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">Incoming Orders for Fulfillment</h3>
          </div>

          {orders.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400">
              No orders have been received yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-6">Order #</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Items Sold</th>
                    <th className="py-3 px-4">Order Status</th>
                    <th className="py-3 px-6 text-right">Update Lifecycle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50/50">
                      <td className="py-4 px-6 font-bold text-slate-900">{order.orderNumber}</td>
                      <td className="py-4 px-4 text-slate-500">{new Date(order.createdAt).toLocaleDateString()}</td>
                      <td className="py-4 px-4">
                        {order.items?.map((i) => (
                          <div key={i.id} className="text-slate-700">
                            {i.productName || i.product?.name} (×{i.quantity})
                          </div>
                        ))}
                      </td>
                      <td className="py-4 px-4">
                        <span className="px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] bg-indigo-100 text-indigo-800">
                          {order.status}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <select
                          value={order.status}
                          onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value)}
                          className="text-xs border border-slate-200 rounded-xl px-2 py-1 font-semibold focus:ring-2 focus:ring-indigo-500"
                        >
                          <option value="PLACED">PLACED</option>
                          <option value="PACKED">PACKED</option>
                          <option value="SHIPPED">SHIPPED</option>
                          <option value="DELIVERED">DELIVERED</option>
                          <option value="CANCELLED">CANCELLED</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Earnings & Commission Accounting */}
      {activeTab === 'earnings' && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
          <div>
            <h3 className="text-base font-bold text-slate-900">Marketplace Split-Payment Breakdown</h3>
            <p className="text-xs text-slate-500 mt-1">
              Automated commission deductions and vendor net earnings recorded per order item
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-xs font-bold text-slate-400">Total Sales Volume</span>
              <p className="text-2xl font-black text-slate-900">₹{earnings.grossSales.toLocaleString()}</p>
            </div>
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200">
              <span className="text-xs font-bold text-rose-600">Platform Commission (10%)</span>
              <p className="text-2xl font-black text-rose-700">- ₹{earnings.totalCommission.toLocaleString()}</p>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
              <span className="text-xs font-bold text-emerald-600">Net Merchant Payout</span>
              <p className="text-2xl font-black text-emerald-700">₹{earnings.netEarnings.toLocaleString()}</p>
            </div>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Add New Marketplace Product</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Product Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ultra Wireless ANC Headphones"
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Category</label>
                  <select
                    value={newProdCategory}
                    onChange={(e) => setNewProdCategory(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 font-medium"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Brand Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SoundMaster"
                    value={newProdBrand}
                    onChange={(e) => setNewProdBrand(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Selling Price (₹)</label>
                  <input
                    type="number"
                    required
                    placeholder="2999"
                    value={newProdPrice}
                    onChange={(e) => setNewProdPrice(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Compare Price (₹)</label>
                  <input
                    type="number"
                    placeholder="3499"
                    value={newProdComparePrice}
                    onChange={(e) => setNewProdComparePrice(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Stock Quantity</label>
                  <input
                    type="number"
                    required
                    value={newProdStock}
                    onChange={(e) => setNewProdStock(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Image URL</label>
                <input
                  type="url"
                  placeholder="https://images.unsplash.com/..."
                  value={newProdImageUrl}
                  onChange={(e) => setNewProdImageUrl(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Product Description</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Detailed specs, features, and warranty details..."
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 disabled:opacity-50"
                >
                  {creating ? 'Saving...' : 'Publish Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
