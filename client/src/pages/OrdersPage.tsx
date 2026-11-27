import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, ChevronRight } from 'lucide-react';
import { api } from '../services/api';
import { Order, ApiResponse } from '../types';

export const OrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const res = await api.get<ApiResponse<Order[]>>('/orders/my');
        if (res.data.success && res.data.data) {
          setOrders(res.data.data);
        }
      } catch (err) {
        console.error('Failed to fetch orders:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 flex justify-center">
        <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-slate-900">Your Orders</h1>
        <p className="text-xs text-slate-500 mt-1">
          Track fulfillment status, view multi-vendor items, and download official invoices
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="max-w-md mx-auto py-16 text-center bg-white p-8 rounded-3xl border border-slate-200">
          <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-900">No Orders Yet</h3>
          <p className="text-xs text-slate-500 mt-1 mb-6">
            When you place orders on Nexvia, your order details and invoice downloads will appear here.
          </p>
          <Link
            to="/products"
            className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-full shadow-md"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Link
              key={order.id}
              to={`/orders/${order.id}`}
              className="group block bg-white rounded-3xl border border-slate-200/80 hover:border-indigo-300 hover:shadow-lg hover:shadow-indigo-500/5 transition-all p-6"
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-extrabold text-slate-900">
                      {order.orderNumber}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                        order.status === 'DELIVERED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : order.status === 'SHIPPED'
                          ? 'bg-sky-100 text-sky-800'
                          : order.status === 'PACKED'
                          ? 'bg-indigo-100 text-indigo-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Placed on {new Date(order.createdAt).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-base font-black text-slate-900">
                      ₹{order.total.toLocaleString()}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {order.items?.length || 0} item{(order.items?.length || 0) > 1 ? 's' : ''}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                </div>
              </div>

              {/* Items Summary Preview */}
              <div className="pt-4 flex flex-wrap items-center gap-3">
                {order.items?.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100 text-xs"
                  >
                    <span className="font-semibold text-slate-800 truncate max-w-[140px]">
                      {item.product?.name || item.productName || 'Product Item'}
                    </span>
                    <span className="text-slate-400 font-bold">×{item.quantity}</span>
                  </div>
                ))}
                {(order.items?.length || 0) > 4 && (
                  <span className="text-xs text-slate-400 font-medium">
                    +{(order.items?.length || 0) - 4} more
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
