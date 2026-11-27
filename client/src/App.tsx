import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './context/ToastContext';

// Common Components
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { ProtectedRoute } from './components/common/ProtectedRoute';

// Public Pages
import { HomePage } from './pages/HomePage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AccessDeniedPage } from './pages/AccessDeniedPage';
import { ProfilePage } from './pages/ProfilePage';

// Customer Protected Pages
import { CheckoutPage } from './pages/CheckoutPage';
import { OrdersPage } from './pages/OrdersPage';
import { OrderDetailPage } from './pages/OrderDetailPage';

// Vendor & Admin Portals
import { VendorDashboardPage } from './pages/vendor/VendorDashboardPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';

export const App: React.FC = () => {
  return (
    <Router>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <div className="min-h-screen flex flex-col bg-slate-50 selection:bg-indigo-500 selection:text-white">
              <Navbar />

              <main className="flex-1">
                <Routes>
                  {/* Public Marketplace Routes */}
                  <Route path="/" element={<HomePage />} />
                  <Route path="/products" element={<ProductsPage />} />
                  <Route path="/products/:id" element={<ProductDetailPage />} />
                  <Route path="/cart" element={<CartPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/access-denied" element={<AccessDeniedPage />} />

                  {/* Customer Protected Routes */}
                  <Route element={<ProtectedRoute allowedRoles={['CUSTOMER', 'VENDOR', 'ADMIN']} />}>
                    <Route path="/checkout" element={<CheckoutPage />} />
                    <Route path="/orders" element={<OrdersPage />} />
                    <Route path="/orders/:id" element={<OrderDetailPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                  </Route>

                  {/* Vendor Portal Protected Routes */}
                  <Route element={<ProtectedRoute allowedRoles={['VENDOR']} />}>
                    <Route path="/vendor" element={<Navigate to="/vendor/dashboard" replace />} />
                    <Route path="/vendor/dashboard" element={<VendorDashboardPage />} />
                    <Route path="/vendor/products" element={<VendorDashboardPage />} />
                    <Route path="/vendor/orders" element={<VendorDashboardPage />} />
                    <Route path="/vendor/earnings" element={<VendorDashboardPage />} />
                    <Route path="/vendor/profile" element={<ProfilePage />} />
                    <Route path="/vendor/onboarding" element={<VendorDashboardPage />} />
                  </Route>

                  {/* Admin Console Protected Routes */}
                  <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
                    <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
                    <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                    <Route path="/admin/analytics" element={<AdminDashboardPage />} />
                    <Route path="/admin/vendors" element={<AdminDashboardPage />} />
                    <Route path="/admin/users" element={<AdminDashboardPage />} />
                    <Route path="/admin/products" element={<AdminDashboardPage />} />
                    <Route path="/admin/orders" element={<AdminDashboardPage />} />
                    <Route path="/admin/commissions" element={<AdminDashboardPage />} />
                  </Route>

                  {/* Catch-all */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </main>

              <Footer />
            </div>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </Router>
  );
};

export default App;
