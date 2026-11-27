import React from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, ShieldCheck, Truck, RefreshCw, CreditCard } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-slate-900 text-slate-400 pt-16 pb-12 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Trust Badges */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pb-12 border-b border-slate-800 text-slate-300">
          <div className="flex items-center gap-3">
            <Truck className="w-8 h-8 text-indigo-400 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-white">Fast Nationwide Delivery</p>
              <p className="text-xs text-slate-400">Free shipping on orders over ₹2,000</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-indigo-400 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-white">100% Genuine Products</p>
              <p className="text-xs text-slate-400">Verified multi-vendor merchants</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <RefreshCw className="w-8 h-8 text-indigo-400 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-white">7-Day Easy Returns</p>
              <p className="text-xs text-slate-400">No questions asked return policy</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <CreditCard className="w-8 h-8 text-indigo-400 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-white">Secure Encrypted Payments</p>
              <p className="text-xs text-slate-400">Razorpay, Stripe & Bank Grade Auth</p>
            </div>
          </div>
        </div>

        {/* Links Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 py-12">
          <div>
            <div className="flex items-center gap-2 text-white font-bold text-lg mb-4">
              <ShoppingBag className="w-5 h-5 text-indigo-400" />
              <span>Nexvia</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400 mb-4">
              Next-generation multi-vendor e-commerce marketplace empowering independent brands, premium merchants, and modern shoppers worldwide.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">Marketplace</h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/products?category=electronics" className="hover:text-white transition-colors">Consumer Electronics</Link></li>
              <li><Link to="/products?category=fashion-apparel" className="hover:text-white transition-colors">Fashion & Apparel</Link></li>
              <li><Link to="/products?category=home-kitchen" className="hover:text-white transition-colors">Home & Kitchen</Link></li>
              <li><Link to="/products?category=sports-fitness" className="hover:text-white transition-colors">Sports & Fitness</Link></li>
              <li><Link to="/products" className="hover:text-white transition-colors">Trending Deals</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">Sell With Us</h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/register?role=VENDOR" className="hover:text-white transition-colors">Become a Vendor</Link></li>
              <li><Link to="/vendor/dashboard" className="hover:text-white transition-colors">Merchant Dashboard</Link></li>
              <li><span className="text-slate-500">Commission Policy (10%)</span></li>
              <li><span className="text-slate-500">Seller Protection Program</span></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">Demo Credentials</h4>
            <div className="text-xs space-y-1.5 text-slate-400 bg-slate-800/60 p-3 rounded-xl border border-slate-700/50">
              <p><strong className="text-indigo-300">Admin:</strong> admin@marketplace.com</p>
              <p><strong className="text-amber-300">Vendor:</strong> vendor1@marketplace.com</p>
              <p><strong className="text-emerald-300">Customer:</strong> customer@marketplace.com</p>
              <p className="text-[11px] text-slate-500 pt-1">Pass: Admin@123456 / Vendor@123456 / Customer@123456</p>
            </div>
          </div>
        </div>

        {/* Copyright */}
        <div className="pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500">
          <p>© {new Date().getFullYear()} Nexvia Multi-Vendor Marketplace. All rights reserved.</p>
          <div className="flex gap-4 mt-4 sm:mt-0">
            <span>Privacy Policy</span>
            <span>Terms of Service</span>
            <span>Marketplace Compliance</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
