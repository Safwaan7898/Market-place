import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Upload,
  Trash2,
  CheckCircle2,
  Save,
  Package,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Product, Category, ProductImage, ApiResponse } from '../../types';

export const VendorEditProductPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [price, setPrice] = useState('');
  const [compareAtPrice, setCompareAtPrice] = useState('');
  const [stock, setStock] = useState('0');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Images state
  const [images, setImages] = useState<ProductImage[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    const loadProductAndCategories = async () => {
      setLoading(true);
      try {
        const [prodRes, catRes] = await Promise.all([
          api.get<ApiResponse<Product>>(`/products/${id}`),
          api.get<ApiResponse<Category[]>>('/categories'),
        ]);

        if (prodRes.data.success && prodRes.data.data) {
          const p = prodRes.data.data;

          // Enforce vendor ownership on the frontend as well
          const isOwner = user?.role === 'ADMIN' || p.vendorId === user?.vendor?.id;
          if (!isOwner) {
            showToast('Unauthorized: You can only edit your own products', 'error');
            navigate('/vendor/products');
            return;
          }

          setName(p.name);
          setBrand(p.brand);
          setCategoryId(p.categoryId);
          setPrice(p.price.toString());
          setCompareAtPrice(p.compareAtPrice ? p.compareAtPrice.toString() : '');
          setStock(p.stock.toString());
          setDescription(p.description);
          setIsActive(p.isActive);
          setImages(p.images || []);
        }

        if (catRes.data.success && catRes.data.data) {
          setCategories(catRes.data.data);
        }
      } catch (err: any) {
        showToast(err.response?.data?.message || 'Failed to load product details', 'error');
        navigate('/vendor/products');
      } finally {
        setLoading(false);
      }
    };

    loadProductAndCategories();
  }, [id, user, navigate, showToast]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const numPrice = parseFloat(price);
    const numStock = parseInt(stock, 10);

    if (!name.trim()) return showToast('Product name is required', 'error');
    if (isNaN(numPrice) || numPrice <= 0) return showToast('Price must be greater than 0', 'error');
    if (isNaN(numStock) || numStock < 0) return showToast('Stock cannot be negative', 'error');

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        brand: brand.trim(),
        categoryId,
        price: numPrice,
        compareAtPrice: compareAtPrice ? parseFloat(compareAtPrice) : null,
        stock: numStock,
        description: description.trim(),
        isActive,
      };

      const res = await api.put(`/products/${id}`, payload);
      if (res.data.success) {
        showToast('Product updated successfully!', 'success');
        navigate('/vendor/products');
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update product', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;

    const files = Array.from(e.target.files);
    const formData = new FormData();
    files.forEach((file) => formData.append('images', file));

    setUploadingImages(true);
    try {
      const res = await api.post(`/products/${id}/images`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data.success) {
        showToast('Images uploaded and attached!', 'success');
        setImages(res.data.data || []);
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to upload images', 'error');
    } finally {
      setUploadingImages(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteImage = async (imageId: string) => {
    if (!confirm('Are you sure you want to delete this image?')) return;

    try {
      const res = await api.delete(`/products/${id}/images/${imageId}`);
      if (res.data.success) {
        showToast('Image deleted', 'info');
        setImages(res.data.data || []);
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to delete image', 'error');
    }
  };

  const handleSetPrimary = async (imageId: string) => {
    try {
      const res = await api.put(`/products/${id}/images/${imageId}/primary`);
      if (res.data.success) {
        showToast('Primary cover image updated', 'success');
        setImages(res.data.data || []);
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to set primary image', 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 flex justify-center">
        <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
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
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Edit Product</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Modify details, pricing, inventory stock, and manage product photos
          </p>
        </div>
      </div>

      <form onSubmit={handleUpdate} className="space-y-8">
        {/* Card 1: Details */}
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
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>
          </div>
        </div>

        {/* Card 2: Pricing & Stock */}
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
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Compare at Price (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={compareAtPrice}
                onChange={(e) => setCompareAtPrice(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Stock Units *</label>
              <input
                type="number"
                min="0"
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center gap-2">
            <input
              type="checkbox"
              id="isActiveEdit"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 text-indigo-600 rounded-sm border-slate-300 focus:ring-indigo-500"
            />
            <label htmlFor="isActiveEdit" className="text-xs font-bold text-slate-700 cursor-pointer">
              Active (Visible in marketplace customer search)
            </label>
          </div>
        </div>

        {/* Card 3: Image Gallery & Management */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Manage Product Images</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Upload new photos to S3, set primary display cover, or remove images
              </p>
            </div>
            <button
              type="button"
              disabled={uploadingImages}
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs rounded-xl transition-colors disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingImages ? 'Uploading...' : 'Upload More Photos'}</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={handleUploadImages}
            className="hidden"
          />

          {images.length === 0 ? (
            <div className="p-8 border-2 border-dashed border-slate-200 rounded-2xl text-center text-xs text-slate-400">
              No images uploaded for this product yet.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {images.map((img) => (
                <div
                  key={img.id}
                  className={`relative group rounded-2xl overflow-hidden border-2 aspect-square bg-slate-100 transition-all ${
                    img.isPrimary ? 'border-indigo-600 ring-2 ring-indigo-600/20' : 'border-slate-200'
                  }`}
                >
                  <img src={img.url} alt="Product" className="w-full h-full object-cover" />

                  {/* Primary Badge */}
                  {img.isPrimary && (
                    <div className="absolute top-2 left-2 bg-indigo-600 text-white text-[10px] font-black px-2 py-0.5 rounded-md flex items-center gap-1 shadow-sm">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Primary</span>
                    </div>
                  )}

                  {/* Controls */}
                  <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 p-2">
                    {!img.isPrimary && (
                      <button
                        type="button"
                        onClick={() => handleSetPrimary(img.id)}
                        className="px-2.5 py-1 bg-white text-indigo-600 rounded-lg text-[10px] font-bold hover:bg-indigo-50 transition-colors shadow-sm"
                      >
                        Set as Primary
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteImage(img.id)}
                      className="p-1.5 bg-rose-600 text-white rounded-lg text-[10px] hover:bg-rose-700 transition-colors shadow-sm"
                      title="Delete Image"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Buttons */}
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
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all disabled:opacity-50"
          >
            {saving ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{saving ? 'Saving Changes...' : 'Save Product Changes'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
