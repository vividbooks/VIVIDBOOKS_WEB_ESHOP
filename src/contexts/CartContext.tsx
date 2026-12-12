import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { pushAddToCart } from '../utils/dataLayerEcommerce';
import { bundleInstanceBase } from '../../supabase/functions/_shared/bundle-choices.ts';

export interface CartItem {
  productId: string;
  productName: string;
  variantId?: string;
  variantName?: string;
  quantity: number;
  unitPrice: number;
  imageUrl?: string;
  /** Kategorie/předmět pro ecommerce dataLayer item_group. */
  itemGroup?: string;
  /** ID definice balíčku (KV). */
  bundleId?: string;
  bundleTitle?: string;
  /** Jedna instance přidání balíčku — odděluje řádky od běžného nákupu stejného produktu. */
  bundleInstanceId?: string;
  /** Zvolená varianta balíčku pro zobrazení (např. „Vázané písmo pro leváky“), T-512. */
  bundleVariantLabel?: string;
  /** Plakáty / merch „na objednávku“ — objednávka jen z těchto řádků nejde do Base.com. */
  posterMerch?: boolean;
}

interface CartContextValue {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  removeItem: (productId: string, variantId?: string, bundleInstanceId?: string) => void;
  updateQuantity: (productId: string, variantId: string | undefined, quantity: number, bundleInstanceId?: string) => void;
  replaceUnitPrice: (productId: string, variantId: string | undefined, unitPrice: number, bundleInstanceId?: string) => void;
  removeBundleInstance: (bundleInstanceId: string) => void;
  /** Smaže celou objednávku balíčku = všechny instance se stejným základem id (část před `#`). */
  removeBundleOrder: (bundleInstanceId: string) => void;
  /** Nahradí všechny řádky daného balíčku novými (přidání / úprava ze stránky balíčku). */
  replaceBundleOrder: (bundleId: string, lines: CartItem[]) => void;
  clearCart: () => void;
  itemCount: number;
  subtotal: number;
  cartKey: string;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
}

const CART_STORAGE_KEY = 'vividbooks_cart_v1';

const CartContext = createContext<CartContextValue | null>(null);

function bundleKeyPart(bundleInstanceId?: string) {
  return bundleInstanceId && bundleInstanceId.length > 0 ? bundleInstanceId : '';
}

export function getCartLineKey(productId: string, variantId?: string, bundleInstanceId?: string) {
  return `${productId}::${variantId ?? ''}::${bundleKeyPart(bundleInstanceId)}`;
}

function isCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;

  return (
    typeof item.productId === 'string' &&
    typeof item.productName === 'string' &&
    typeof item.quantity === 'number' &&
    typeof item.unitPrice === 'number'
  );
}

function loadStoredCart(): CartItem[] {
  if (typeof window === 'undefined') return [];

  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter(isCartItem).map((item) => ({
      ...item,
      quantity: Math.max(1, Math.floor(item.quantity)),
      unitPrice: Math.max(0, Math.round(item.unitPrice)),
    }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(loadStoredCart);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const addItem = useCallback((item: CartItem) => {
    const nextQuantity = Math.max(1, Math.floor(item.quantity || 1));
    const normalizedItem = {
      ...item,
      quantity: nextQuantity,
      unitPrice: Math.max(0, Math.round(item.unitPrice)),
    };
    pushAddToCart(normalizedItem);

    setItems((prev) => {
      const itemKey = getCartLineKey(normalizedItem.productId, normalizedItem.variantId, normalizedItem.bundleInstanceId);
      const existingIndex = prev.findIndex(
        (existing) => getCartLineKey(existing.productId, existing.variantId, existing.bundleInstanceId) === itemKey,
      );

      if (existingIndex === -1) {
        return [
          ...prev,
          normalizedItem,
        ];
      }

      return prev.map((existing, index) => (
        index === existingIndex
          ? {
              ...existing,
              quantity: existing.quantity + nextQuantity,
              unitPrice:
                existing.unitPrice > 0
                  ? existing.unitPrice
                  : normalizedItem.unitPrice,
            }
          : existing
      ));
    });
  }, []);

  const removeItem = useCallback((productId: string, variantId?: string, bundleInstanceId?: string) => {
    const key = getCartLineKey(productId, variantId, bundleInstanceId);
    setItems((prev) => prev.filter(
      (item) => getCartLineKey(item.productId, item.variantId, item.bundleInstanceId) !== key,
    ));
  }, []);

  const updateQuantity = useCallback((
    productId: string,
    variantId: string | undefined,
    quantity: number,
    bundleInstanceId?: string,
  ) => {
    const nextQuantity = Math.max(0, Math.floor(quantity));
    const key = getCartLineKey(productId, variantId, bundleInstanceId);

    if (nextQuantity === 0) {
      setItems((prev) => prev.filter(
        (item) => getCartLineKey(item.productId, item.variantId, item.bundleInstanceId) !== key,
      ));
      return;
    }

    setItems((prev) => prev.map((item) => (
      getCartLineKey(item.productId, item.variantId, item.bundleInstanceId) === key
        ? { ...item, quantity: nextQuantity }
        : item
    )));
  }, []);

  const replaceUnitPrice = useCallback((
    productId: string,
    variantId: string | undefined,
    unitPrice: number,
    bundleInstanceId?: string,
  ) => {
    const nextUnitPrice = Math.max(0, Math.round(unitPrice));
    const key = getCartLineKey(productId, variantId, bundleInstanceId);
    setItems((prev) => prev.map((item) => (
      getCartLineKey(item.productId, item.variantId, item.bundleInstanceId) === key
        ? { ...item, unitPrice: nextUnitPrice }
        : item
    )));
  }, []);

  const removeBundleInstance = useCallback((bundleInstanceId: string) => {
    if (!bundleInstanceId) return;
    setItems((prev) => prev.filter((item) => item.bundleInstanceId !== bundleInstanceId));
  }, []);

  const removeBundleOrder = useCallback((bundleInstanceId: string) => {
    const base = bundleInstanceBase(bundleInstanceId);
    if (!base) return;
    setItems((prev) => prev.filter(
      (item) => !item.bundleInstanceId || bundleInstanceBase(item.bundleInstanceId) !== base,
    ));
  }, []);

  const replaceBundleOrder = useCallback((bundleId: string, lines: CartItem[]) => {
    if (!bundleId) return;
    const normalized = lines.map((item) => ({
      ...item,
      quantity: Math.max(1, Math.floor(item.quantity || 1)),
      unitPrice: Math.max(0, Math.round(item.unitPrice)),
    }));
    /** Měření: add_to_cart jen při prvním přidání, ne při úpravě počtů. */
    const hadBefore = itemsRef.current.some((item) => item.bundleId === bundleId);
    if (!hadBefore) normalized.forEach((item) => pushAddToCart(item));
    setItems((prev) => [...prev.filter((item) => item.bundleId !== bundleId), ...normalized]);
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);
  const toggleCart = useCallback(() => setIsCartOpen((prev) => !prev), []);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [items],
  );

  const value = useMemo<CartContextValue>(() => ({
    items,
    addItem,
    removeItem,
    updateQuantity,
    replaceUnitPrice,
    removeBundleInstance,
    removeBundleOrder,
    replaceBundleOrder,
    clearCart,
    itemCount,
    subtotal,
    cartKey: CART_STORAGE_KEY,
    isCartOpen,
    openCart,
    closeCart,
    toggleCart,
  }), [
    items,
    addItem,
    removeItem,
    updateQuantity,
    replaceUnitPrice,
    removeBundleInstance,
    removeBundleOrder,
    replaceBundleOrder,
    clearCart,
    itemCount,
    subtotal,
    isCartOpen,
    openCart,
    closeCart,
    toggleCart,
  ]);

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }

  return context;
}
