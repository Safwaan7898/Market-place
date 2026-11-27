import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import { CartItem, ApiResponse, CartResponse } from '../types';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

interface CartContextType {
  items: CartItem[];
  subtotal: number;
  totalItems: number;
  isLoading: boolean;
  addToCart: (productId: string, quantity?: number) => Promise<void>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeFromCart: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  fetchCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>([]);
  const [subtotal, setSubtotal] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  const { token, user } = useAuth();
  const { showToast } = useToast();

  const fetchCart = useCallback(async () => {
    if (!token || user?.role !== 'CUSTOMER') {
      setItems([]);
      setSubtotal(0);
      setTotalItems(0);
      return;
    }
    try {
      setIsLoading(true);
      const res = await api.get<ApiResponse<CartResponse>>('/cart');
      if (res.data.success && res.data.data) {
        setItems(res.data.data.items || []);
        setSubtotal(res.data.data.subtotal || 0);
        setTotalItems(res.data.data.totalItems || 0);
      }
    } catch {
      // Cart fetch fail safe
    } finally {
      setIsLoading(false);
    }
  }, [token, user]);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const addToCart = async (productId: string, quantity = 1) => {
    if (!token) {
      showToast('Please sign in as a customer to add items to cart', 'info');
      return;
    }
    try {
      const res = await api.post<ApiResponse<CartResponse>>('/cart/items', { productId, quantity });
      if (res.data.success && res.data.data) {
        setItems(res.data.data.items);
        setSubtotal(res.data.data.subtotal);
        setTotalItems(res.data.data.totalItems);
        showToast('Added to cart successfully!', 'success');
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to add item to cart', 'error');
    }
  };

  const updateQuantity = async (itemId: string, quantity: number) => {
    try {
      const res = await api.put<ApiResponse<CartResponse>>(`/cart/items/${itemId}`, { quantity });
      if (res.data.success && res.data.data) {
        setItems(res.data.data.items);
        setSubtotal(res.data.data.subtotal);
        setTotalItems(res.data.data.totalItems);
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update quantity', 'error');
    }
  };

  const removeFromCart = async (itemId: string) => {
    try {
      const res = await api.delete<ApiResponse<CartResponse>>(`/cart/items/${itemId}`);
      if (res.data.success && res.data.data) {
        setItems(res.data.data.items);
        setSubtotal(res.data.data.subtotal);
        setTotalItems(res.data.data.totalItems);
        showToast('Item removed from cart', 'info');
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to remove item', 'error');
    }
  };

  const clearCart = async () => {
    try {
      await api.delete('/cart');
      setItems([]);
      setSubtotal(0);
      setTotalItems(0);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to clear cart', 'error');
    }
  };

  return (
    <CartContext.Provider
      value={{
        items,
        subtotal,
        totalItems,
        isLoading,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        fetchCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
};
