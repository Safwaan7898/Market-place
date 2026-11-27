import React, { useEffect, useState, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Upload,
  X,
  Plus,
  Package,
  AlertCircle,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Category, ApiResponse } from '../../types';

export const VendorAddProductPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form fields
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [price, setPrice] = useState('');
  const [compareAtPrice, setCompareAtPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Images state
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [externalUrls, setExternalUrls] = useState<string[]>([]);

  // Categories & Loading
  const [categories, setCategories] = useState<Category[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const isApproved = user?.vendor?.approvalStatus === 'APPROVED';

  useEffect(() => {
    api.get<ApiResponse<Category[]>>('/categories').then((res) => {
      if (res.data.success && res.data.data) {
        setCategories(res.data.data);
        if (res.data.data.length > 0) {
          setCategoryId(res.data.data[0].id);
        }
      }
    });
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const filesArray = Array.from(e.target.files);

      // Validate MIME types
      const allowed = ['image/jpeg', 'image/png', 'image/webp'];
      const validFiles = filesArray.filter((f) => allowed.includes(f.type));

      if (validFiles.length < filesArray.length) {
        showToast('Only JPEG, PNG, and WebP images are allowed', 'info');
      }

      // Generate preview URLs
      const newPreviews = validFiles.map((file) => URL.createObjectURL(file));

      setSelectedFiles((prev) => [...prev, ...validFiles]);
      setPreviewUrls((prev) => [...prev, ...newPreviews]);
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  };

  const addExternalUrl = () => {
    if (!imageUrlInput.trim()) return;
    try {
      new URL(imageUrlInput.trim());
      setExternalUrls((prev) => [...prev, imageUrlInput.trim()]);
      setImageUrlInput('');
    } catch {
      showToast('Please enter a valid HTTP/HTTPS URL', 'error');
    }
  };

  const removeExternalUrl = (index: number) => {
    setExternalUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isApproved) {
      showToast('You must be an approved vendor to publish products', 'error');
      return;
    }

    if (!name.trim()) {
      showToast('Product name is required', 'error');
      return;
    }
    if (!brand.trim()) {
      showToast('Brand name is required', 'error');
      return;
    }
    if (!categoryId) {
      showToast('Category is required', 'error');
      return;
    }
    const numPrice = parseFloat(price);
    if (isNaN(numPrice) || numPrice <= 0) {
      showToast('Price must be greater than 0', 'error');
      return;
    }
    const numStock = parseInt(stock, 10);
    if (isNaN(numStock) || numStock < 0) {
      showToast('Stock must be non-negative', 'error');
      return;
    }
    if (description.trim().length < 10) {
      showToast('Description must be at least 10 characters', 'error');
      return;
    }

    setSubmitting(true);
    setUploadProgress(20);

    try {
      // 1. Create the Product
      const productPayload = {
        name: name.trim(),
        brand: brand.trim(),
        categoryId,
        price: numPrice,
        compareAtPrice: compareAtPrice ? parseFloat(compareAtPrice) : null,
        stock: numStock,
        description: description.trim(),
        images: externalUrls.length > 0 ? externalUrls : [],
      };

      const res = await api.post('/products', productPayload);
      if (!res.data.success || !res.data.data?.id) {
        throw new Error(res.data.message || 'Failed to create product record');
      }

      const createdProduct = res.data.data;
      setUploadProgress(60);

      // 2. Upload file images if selected
      if (selectedFiles.length > 0) {
        const formData = new FormData();
        selectedFiles.forEach((file) => {
          formData.append('images', file);
        });

        await api.post(`/products/${createdProduct.id}/images`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }

      setUploadProgress(100);
      showToast('Product created successfully with images!', 'success');
      navigate('/vendor/products');
    } catch (err: any) {
      showToast(err.response?.data?.message || err.message || 'Failed to create product', 'error');
    } finally {
      setSubmitting(false);
      setUploadProgress(0);
    }
  };

  if (!isApproved) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-14 h-14 bg-amber-50 rounded-full flex items-center justify-center mx-auto text-amber-600 border border-amber-200">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Merchant Approval Required</h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          Your vendor account is currently in <strong>{user?.vendor?.approvalStatus || 'PENDING'}</strong> status. Only approved merchants can list products and inventory in the marketplace catalogue.
        </p>
        <Link
          to="/vendor/dashboard"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-indigo-600 text-white font-bold text-xs rounded-xl shadow-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Dashboard</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-200">
        <div>
          <button
            onClick={() => navigate('/vendor/products')}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-indigo-600 mb-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Products</span>
          </button>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Add New Product</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create a new marketplace listing with photos, inventory, and pricing
          </p>
        </div>
      </div>

      {/* Progress Bar when uploading */}
      {submitting && (
        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
          <div
            className="bg-indigo-600 h-2 transition-all duration-300"
            style={{ width: `${uploadProgress}%` }}
          />
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Card 1: Basic Information */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Package className="w-4 h-4 text-indigo-600" />
            <span>Product Details</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Product Title *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. AeroBook Pro 16 M3 Max Ultra Thin Laptop"
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Brand / Manufacturer *</label>
              <input
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Apple, Sony, Artisan"
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Category *</label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Description *</label>
              <textarea
                required
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detailed technical specifications, materials, warranty, and craftsmanship details..."
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>
          </div>
        </div>

        {/* Card 2: Pricing & Inventory */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
          <h3 className="text-sm font-bold text-slate-900">Pricing & Inventory</h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Selling Price (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="2499.00"
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Original / Compare Price (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={compareAtPrice}
                onChange={(e) => setCompareAtPrice(e.target.value)}
                placeholder="2999.00"
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Available Stock Quantity *</label>
              <input
                type="number"
                min="0"
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                placeholder="25"
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center gap-2">
            <input
              type="checkbox"
              id="isActiveCheck"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 text-indigo-600 rounded-sm border-slate-300 focus:ring-indigo-500"
            />
            <label htmlFor="isActiveCheck" className="text-xs font-bold text-slate-700 cursor-pointer">
              Publish immediately to marketplace catalog (Active status)
            </label>
          </div>
        </div>

        {/* Card 3: Images & Media */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Product Photography & Media</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Upload up to 5 high-resolution images (JPEG, PNG, WebP up to 5MB each)
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Select Files</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Drag & drop dropzone box */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-200 hover:border-indigo-400 rounded-2xl p-8 text-center cursor-pointer transition-colors bg-slate-50/50 hover:bg-indigo-50/20"
          >
            <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-700">Click to browse or drag and drop image files</p>
            <p className="text-[11px] text-slate-400 mt-1">JPEG, PNG, or WebP up to 5MB each</p>
          </div>

          {/* Local previews */}
          {previewUrls.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-700">Files ready for upload:</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {previewUrls.map((url, idx) => (
                  <div key={idx} className="relative group rounded-xl overflow-hidden border border-slate-200 aspect-square bg-slate-100">
                    <img src={url} alt={`Preview ${idx}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      className="absolute top-2 right-2 p-1 bg-rose-600 text-white rounded-full opacity-90 hover:opacity-100 shadow-sm"
                    >
                      <X className="w-3 h-3" />
                    </button>
                    {idx === 0 && (
                      <span className="absolute bottom-2 left-2 px-2 py-0.5 bg-slate-900/80 text-white rounded-md text-[10px] font-bold">
                        Primary Cover
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* External URL alternative */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <span className="text-xs font-bold text-slate-700">Or add via Image Web URL:</span>
            <div className="flex gap-2">
              <input
                type="url"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="https://images.unsplash.com/photo-..."
                className="flex-1 text-xs px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={addExternalUrl}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded-xl"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {externalUrls.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {externalUrls.map((url, i) => (
                  <div key={i} className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-xl text-xs text-slate-700">
                    <span className="max-w-xs truncate">{url}</span>
                    <button type="button" onClick={() => removeExternalUrl(i)} className="text-rose-500 hover:text-rose-700">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/vendor/products')}
            className="px-5 py-2.5 border border-slate-200 text-slate-600 hover:bg-slate-100 font-bold text-xs rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all disabled:opacity-50"
          >
            {submitting ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>{submitting ? 'Creating Product...' : 'Publish Product'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
