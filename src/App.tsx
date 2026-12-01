/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Scale } from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AboutHeritageStrip } from './components/AboutHeritageStrip';
import {
  AccountModal,
  type AccountTab,
  type OrderPaymentConfirmedPayload,
} from './components/AccountModal';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { BuildPoojaKitModal } from './components/BuildPoojaKitModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { CustomGiftBoxModal } from './components/CustomGiftBoxModal';
import { FeaturedProductsSection } from './components/FeaturedProductsSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroBanner } from './components/HeroBanner';
import { JyotiAssistantWidget } from './components/JyotiAssistantWidget';
import { LoyaltyRewardsModal } from './components/LoyaltyRewardsModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  PanchangAsthaModal,
  type PanchangAsthaTab,
} from './components/PanchangAsthaModal';
import { PoojaSubscriptionModal } from './components/PoojaSubscriptionModal';
import { ProductCompareModal } from './components/ProductCompareModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import { QRAuthenticityModal } from './components/QRAuthenticityModal';
import { ShopByCategory } from './components/ShopByCategory';
import { CATALOG_PRODUCTS } from './data/catalog';
import { fetchApiJson } from './lib/api';
import {
  STORE_ADMIN_EMAIL,
  auth,
  deleteUserAddressFromCloud,
  ensureUserProfile,
  ensureUserReferralProfileInCloud,
  isVerifiedAdminUser,
  recordLoyaltyEntryInCloud,
  saveOrderToCloud,
  savePoojaSubscriptionToCloud,
  saveUserAddressToCloud,
  signInPatronWithGoogle,
  signOutPatron,
  subscribeToLoyaltyLedger,
  subscribeToPoojaSubscriptions,
  subscribeToUserAddresses,
  subscribeToUserOrders,
  updateCloudWishlist,
  updateOrderPaymentInCloud,
  updateOrderRazorpayPaymentInCloud,
  updatePoojaSubscriptionStatusInCloud,
  type CloudOrderSummary,
} from './lib/firebase';
import type {
  CartItem,
  CartTotals,
  CheckoutFormState,
  GiftWrapTier,
  LoyaltyEntry,
  OrderRecord,
  PoojaSubscription,
  PoojaSubscriptionStatus,
  Product,
  ProductCategory,
  ProductVariant,
  ReferralProfile,
  SavedAddress,
  SortOption,
} from './types/store';
import {
  addToCartState,
  buildDefaultReferralCode,
  calculateCartTotals,
  createOrderRecord,
  filterAndSortProducts,
  getEffectiveMerchantOrderId,
  getFulfillmentStageLabel,
  reconstructItemsFromSummary,
  removeCartItem,
  updateCartItemQuantity,
} from './utils/commerce';

const PENDING_CASHFREE_STORAGE_KEY = 'akshat_jyoti_pending_cf_order_v1';

const STORAGE_KEYS = {
  cart: 'akshat_jyoti_cart_v1',
  wishlist: 'akshat_jyoti_wishlist_v1',
  promo: 'akshat_jyoti_promo_v1',
  orders: 'akshat_jyoti_orders_v1',
  addresses: 'akshat_jyoti_addresses_v1',
  subscriptions: 'akshat_jyoti_subscriptions_v1',
  loyalty: 'akshat_jyoti_loyalty_v1',
  compare: 'akshat_jyoti_compare_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [festiveOnly, setFestiveOnly] = useState(false);
  const [showAllItems, setShowAllItems] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => readStorage(STORAGE_KEYS.cart, []));
  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    readStorage(STORAGE_KEYS.wishlist, [])
  );
  const [promoCode, setPromoCode] = useState<string>(() =>
    readStorage(STORAGE_KEYS.promo, '')
  );
  const [recentOrders, setRecentOrders] = useState<OrderRecord[]>(() =>
    readStorage(STORAGE_KEYS.orders, [])
  );
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>(() =>
    readStorage(STORAGE_KEYS.addresses, [])
  );
  const [poojaSubscriptions, setPoojaSubscriptions] = useState<PoojaSubscription[]>(() =>
    readStorage(STORAGE_KEYS.subscriptions, [])
  );

  const [giftWrap, setGiftWrap] = useState<GiftWrapTier>('none');
  const [giftRecipient, setGiftRecipient] = useState('');
  const [giftMessage, setGiftMessage] = useState('');

  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [productDetailIn3D, setProductDetailIn3D] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.compare, []).slice(0, 3)
  );
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [accountInitialTab, setAccountInitialTab] = useState<AccountTab>('overview');
  const [accountTrackingOrderId, setAccountTrackingOrderId] = useState<string | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isPoojaModalOpen, setIsPoojaModalOpen] = useState(false);
  const [isGiftBoxModalOpen, setIsGiftBoxModalOpen] = useState(false);
  const [isPanchangModalOpen, setIsPanchangModalOpen] = useState(false);
  const [panchangInitialTab, setPanchangInitialTab] = useState<PanchangAsthaTab>('panchang');
  const [isBuildKitOpen, setIsBuildKitOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [qrInitialCode, setQrInitialCode] = useState('AJ-AUTH-JAIPUR-001');
  const [isLoyaltyOpen, setIsLoyaltyOpen] = useState(false);
  const [isJyotiOpen, setIsJyotiOpen] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  const [loyaltyEntries, setLoyaltyEntries] = useState<LoyaltyEntry[]>(() => {
    const stored = readStorage<LoyaltyEntry[]>(STORAGE_KEYS.loyalty, []);
    if (stored.length > 0) return stored;
    return [
      {
        entryId: 'welcome_bonus',
        type: 'EARN_WELCOME',
        pointsDelta: 50,
        description: 'Akshat Jyoti Welcome Shubh Blessing',
        createdAtIso: new Date().toISOString(),
      },
    ];
  });
  const [referralProfile, setReferralProfile] = useState<ReferralProfile | null>(null);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const wishlistRef = useRef<string[]>(wishlistIds);
  wishlistRef.current = wishlistIds;

  const isAdmin = isVerifiedAdminUser(authUser);

  useEffect(() => {
    let unsubOrders: (() => void) | null = null;
    let unsubAddresses: (() => void) | null = null;
    let unsubSubs: (() => void) | null = null;
    let unsubLoyalty: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubOrders) {
        unsubOrders();
        unsubOrders = null;
      }
      if (unsubAddresses) {
        unsubAddresses();
        unsubAddresses = null;
      }
      if (unsubSubs) {
        unsubSubs();
        unsubSubs = null;
      }
      if (unsubLoyalty) {
        unsubLoyalty();
        unsubLoyalty = null;
      }

      setAuthUser(user);
      setAuthReady(true);

      if (user && user.emailVerified) {
        void ensureUserProfile(user, wishlistRef.current).then((mergedWishlist) => {
          setWishlistIds(mergedWishlist);
        });

        void ensureUserReferralProfileInCloud(user).then((profile) => {
          setReferralProfile(profile);
        });

        unsubLoyalty = subscribeToLoyaltyLedger(user.uid, (cloudEntries) => {
          const hasWelcome = cloudEntries.some((e) => e.entryId === 'welcome_bonus');
          if (!hasWelcome) {
            const welcomeEntry: LoyaltyEntry = {
              entryId: 'welcome_bonus',
              type: 'EARN_WELCOME',
              pointsDelta: 50,
              description: 'Akshat Jyoti Welcome Shubh Blessing',
              createdAtIso: new Date().toISOString(),
            };
            void recordLoyaltyEntryInCloud(user, welcomeEntry);
          }
          setLoyaltyEntries((prev) => {
            const byId = new Map<string, LoyaltyEntry>();
            for (const localEntry of prev) byId.set(localEntry.entryId, localEntry);
            for (const cloudEntry of cloudEntries) byId.set(cloudEntry.entryId, cloudEntry);
            return Array.from(byId.values()).sort(
              (a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso)
            );
          });
        });

        unsubAddresses = subscribeToUserAddresses(user.uid, (cloudAddrs) => {
          setSavedAddresses((prev) => {
            const byId = new Map<string, SavedAddress>();
            for (const a of prev) byId.set(a.addressId, a);
            for (const ca of cloudAddrs) byId.set(ca.addressId, ca);
            return Array.from(byId.values()).sort((a, b) => {
              if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
              return Date.parse(b.updatedAtIso ?? '') - Date.parse(a.updatedAtIso ?? '');
            });
          });
        });

        unsubSubs = subscribeToPoojaSubscriptions(user.uid, (cloudSubs) => {
          setPoojaSubscriptions((prev) => {
            const byId = new Map<string, PoojaSubscription>();
            for (const s of prev) byId.set(s.subscriptionId, s);
            for (const cs of cloudSubs) byId.set(cs.subscriptionId, cs);
            return Array.from(byId.values()).sort(
              (a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso)
            );
          });
        });

        unsubOrders = subscribeToUserOrders(user.uid, (cloudOrders: CloudOrderSummary[]) => {
          setRecentOrders((prev) => {
            const byMerchantId = new Map<string, OrderRecord>();
            for (const existingOrder of prev) {
              byMerchantId.set(getEffectiveMerchantOrderId(existingOrder), existingOrder);
            }

            for (const c of cloudOrders) {
              const local = byMerchantId.get(c.merchantOrderId);
              const stageStatus = getFulfillmentStageLabel(c.fulfillmentStage);
              const payStatusUpper = c.paymentStatus.toUpperCase();
              const isPaid = payStatusUpper === 'PAID' || payStatusUpper === 'CAPTURED';
              const isRefunded =
                payStatusUpper === 'REFUNDED' || payStatusUpper === 'PARTIALLY_REFUNDED';
              const gatewayName = c.paymentMethod === 'cashfree' ? 'Cashfree' : 'Razorpay';
              const hydratedStatus = isRefunded
                ? `${stageStatus} · ${
                    payStatusUpper === 'PARTIALLY_REFUNDED' ? 'Partially Refunded' : 'Refunded'
                  } via ${gatewayName}`
                : isPaid
                  ? `${stageStatus} · Paid via ${gatewayName}`
                  : stageStatus;

              const hydratedRazorpay =
                c.paymentMethod === 'razorpay'
                  ? {
                      merchantOrderId: c.merchantOrderId,
                      razorpayOrderId:
                        c.razorpayOrderId ?? local?.razorpay?.razorpayOrderId ?? '',
                      razorpayPaymentId:
                        c.razorpayPaymentId ?? local?.razorpay?.razorpayPaymentId,
                      paymentStatus: c.paymentStatus,
                      methodDetail:
                        c.paymentGatewayMethod ?? local?.razorpay?.methodDetail,
                      captured: isPaid || isRefunded,
                      signatureVerified: isPaid || isRefunded,
                      environment: (c.environment === 'live' ? 'live' : 'test') as
                        | 'test'
                        | 'live',
                      refundId: c.refundId ?? local?.razorpay?.refundId,
                      refundStatus: c.refundStatus ?? local?.razorpay?.refundStatus,
                      refundedAmount:
                        c.refundedAmount ?? local?.razorpay?.refundedAmount,
                    }
                  : local?.razorpay;

              const hydratedCashfree =
                c.paymentMethod === 'cashfree'
                  ? {
                      merchantOrderId: c.merchantOrderId,
                      cfOrderId: c.cfOrderId ?? local?.cashfree?.cfOrderId,
                      paymentStatus: c.paymentStatus,
                      environment: (c.environment === 'production'
                        ? 'production'
                        : 'sandbox') as 'sandbox' | 'production',
                    }
                  : local?.cashfree;

              if (local) {
                byMerchantId.set(c.merchantOrderId, {
                  ...local,
                  fulfillmentStage: c.fulfillmentStage,
                  courierNote: c.courierNote,
                  giftNote: c.giftNote ?? local.giftNote,
                  syncedToCloud: true,
                  customer: {
                    ...local.customer,
                    paymentMethod: c.paymentMethod,
                  },
                  status: hydratedStatus,
                  razorpay: hydratedRazorpay,
                  cashfree: hydratedCashfree,
                });
              } else {
                const reconstructed = reconstructItemsFromSummary(
                  c.itemSummary,
                  c.totalAmount,
                  CATALOG_PRODUCTS
                );
                byMerchantId.set(c.merchantOrderId, {
                  orderNumber: c.orderNumber,
                  merchantOrderId: c.merchantOrderId,
                  createdAt: c.createdAtIso,
                  items: reconstructed.items,
                  totals: reconstructed.totals,
                  customer: {
                    fullName: c.customerName,
                    email: c.customerEmail,
                    phone: c.customerPhone,
                    address: c.shippingAddress,
                    city: c.shippingCity,
                    state: c.shippingState,
                    pinCode: c.shippingPinCode,
                    paymentMethod: c.paymentMethod,
                  },
                  status: hydratedStatus,
                  fulfillmentStage: c.fulfillmentStage,
                  courierNote: c.courierNote,
                  giftNote: c.giftNote,
                  syncedToCloud: true,
                  razorpay: hydratedRazorpay,
                  cashfree: hydratedCashfree,
                });
              }
            }

            return Array.from(byMerchantId.values()).sort(
              (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
            );
          });
        });
      } else {
        setReferralProfile(null);
      }
    });

    return () => {
      if (unsubOrders) unsubOrders();
      if (unsubAddresses) unsubAddresses();
      if (unsubSubs) unsubSubs();
      if (unsubLoyalty) unsubLoyalty();
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const verifyParam = params.get('verify');
    if (verifyParam && verifyParam.trim().length >= 4) {
      setQrInitialCode(verifyParam.trim().toUpperCase());
      setIsQrModalOpen(true);
      params.delete('verify');
      const nextSearch = params.toString();
      const target = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', target);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const returnedOrderId = params.get('cf_order_id');
    if (!returnedOrderId) return;

    const cleanUrl = () => {
      params.delete('cf_order_id');
      const nextSearch = params.toString();
      const target = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', target);
    };

    let pending: {
      merchantOrderId: string;
      items: CartItem[];
      totals: CartTotals;
      customer: CheckoutFormState;
    } | null = null;

    try {
      const rawPending = window.sessionStorage.getItem(PENDING_CASHFREE_STORAGE_KEY);
      if (rawPending) {
        pending = JSON.parse(rawPending);
      }
    } catch {
      pending = null;
    }

    fetchApiJson<{
      paid?: boolean;
      orderStatus?: string;
      cfOrderId?: string;
      merchantOrderId?: string;
      environment?: 'sandbox' | 'production';
    }>(`/api/payments/cashfree/verify/${encodeURIComponent(returnedOrderId)}`)
      .then((res) => {
        const verify = res.data ?? {};
        if (res.ok && verify.paid && pending && pending.merchantOrderId === returnedOrderId) {
            const order = createOrderRecord(
              pending.items,
              pending.customer,
              pending.totals,
              undefined,
              {
                merchantOrderId: verify.merchantOrderId ?? returnedOrderId,
                cfOrderId: verify.cfOrderId,
                paymentStatus: verify.orderStatus ?? 'PAID',
                environment: verify.environment ?? 'sandbox',
              }
            );
            setRecentOrders((prev) => [order, ...prev]);
            if (auth.currentUser && auth.currentUser.emailVerified) {
              void saveOrderToCloud(auth.currentUser, order);
            }
            setCart([]);
            setPromoCode('');
            setConfirmedOrder(order);
            setIsCheckoutOpen(true);
            try {
              window.sessionStorage.removeItem(PENDING_CASHFREE_STORAGE_KEY);
            } catch {
              // Ignore storage errors
            }
          }
        }
      )
      .catch(() => {
        // Ignore verification error on clean redirect recovery
      })
      .finally(cleanUrl);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.wishlist, JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage errors
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.promo, JSON.stringify(promoCode));
    } catch {
      // Ignore storage errors
    }
  }, [promoCode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(recentOrders));
    } catch {
      // Ignore storage errors
    }
  }, [recentOrders]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.addresses, JSON.stringify(savedAddresses));
    } catch {
      // Ignore storage errors
    }
  }, [savedAddresses]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.subscriptions,
        JSON.stringify(poojaSubscriptions)
      );
    } catch {
      // Ignore storage errors
    }
  }, [poojaSubscriptions]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.loyalty, JSON.stringify(loyaltyEntries));
    } catch {
      // Ignore storage errors
    }
  }, [loyaltyEntries]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.compare, JSON.stringify(compareIds));
    } catch {
      // Ignore storage errors
    }
  }, [compareIds]);

  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(CATALOG_PRODUCTS, {
        category: selectedCategory,
        query: searchQuery,
        sortBy,
        festiveOnly,
      }),
    [selectedCategory, searchQuery, sortBy, festiveOnly]
  );

  const wishlistProducts = useMemo(
    () => CATALOG_PRODUCTS.filter((p) => wishlistIds.includes(p.id)),
    [wishlistIds]
  );

  const compareProducts = useMemo(
    () => CATALOG_PRODUCTS.filter((p) => compareIds.includes(p.id)),
    [compareIds]
  );

  const loyaltyBalance = useMemo(
    () => Math.max(0, loyaltyEntries.reduce((sum, entry) => sum + entry.pointsDelta, 0)),
    [loyaltyEntries]
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const claimedPanchangToday = useMemo(
    () =>
      loyaltyEntries.some(
        (entry) => entry.type === 'EARN_PANCHANG' && entry.referenceId === todayIso
      ),
    [loyaltyEntries, todayIso]
  );

  const effectiveReferralCode = useMemo(
    () =>
      referralProfile?.code ||
      (authUser?.uid ? buildDefaultReferralCode(authUser.uid) : 'JYOTI10'),
    [referralProfile, authUser]
  );

  const cartTotals = useMemo(
    () => calculateCartTotals(cart, promoCode),
    [cart, promoCode]
  );

  const handleSelectCategory = (category: ProductCategory) => {
    setFestiveOnly(false);
    setSelectedCategory(category);
  };

  const handleShopFromHero = (category: ProductCategory = 'All') => {
    setFestiveOnly(false);
    setSelectedCategory(category);
    if (category === 'All') {
      setShowAllItems(true);
    }
    const el = document.getElementById('featured-products');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleShopFestive = () => {
    setSelectedCategory('All');
    setSearchQuery('');
    setFestiveOnly(true);
    const el = document.getElementById('featured-products');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleResetFilters = () => {
    setSelectedCategory('All');
    setSearchQuery('');
    setSortBy('featured');
    setFestiveOnly(false);
  };

  const handleToggleWishlist = (productId: string) => {
    setWishlistIds((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      if (authUser && authUser.emailVerified) {
        void updateCloudWishlist(authUser, next);
      }
      return next;
    });
  };

  const handleAddToCart = (
    product: Product,
    variant: ProductVariant,
    quantity = 1
  ) => {
    setCart((prev) => addToCartState(prev, product, variant, quantity));
    setIsCartOpen(true);
  };

  const handleQuickAdd = (product: Product) => {
    const defaultVariant = product.variants[0];
    if (!defaultVariant) return;
    handleAddToCart(product, defaultVariant, 1);
  };

  const handleUpdateCartQuantity = (
    productId: string,
    variantId: string,
    delta: number
  ) => {
    setCart((prev) => updateCartItemQuantity(prev, productId, variantId, delta));
  };

  const handleRemoveCartItem = (productId: string, variantId: string) => {
    setCart((prev) => removeCartItem(prev, productId, variantId));
    if (productId === 'heritage-gift-box-wrap') {
      setGiftWrap('none');
    }
  };

  const applyGiftWrapToCart = (tier: GiftWrapTier) => {
    setGiftWrap(tier);
    const wrapProduct = CATALOG_PRODUCTS.find((p) => p.id === 'heritage-gift-box-wrap');
    setCart((prev) => {
      const cleaned = prev.filter((item) => item.productId !== 'heritage-gift-box-wrap');
      if (tier === 'none' || !wrapProduct) return cleaned;
      const targetVariantId = tier === 'trunk' ? 'velvet-trunk' : 'bandhani-potli';
      const variant =
        wrapProduct.variants.find((v) => v.id === targetVariantId) ?? wrapProduct.variants[0];
      if (!variant) return cleaned;
      return addToCartState(cleaned, wrapProduct, variant, 1);
    });
  };

  const handleAddCustomGiftBoxToCart = (params: {
    items: Array<{ product: Product; variant: ProductVariant; quantity: number }>;
    giftWrap: GiftWrapTier;
    giftRecipient: string;
    giftMessage: string;
  }) => {
    setGiftWrap(params.giftWrap);
    setGiftRecipient(params.giftRecipient);
    setGiftMessage(params.giftMessage);
    setCart((prev) => {
      let next = prev.filter((item) => item.productId !== 'heritage-gift-box-wrap');
      for (const entry of params.items) {
        next = addToCartState(next, entry.product, entry.variant, entry.quantity);
      }
      return next;
    });
    setIsGiftBoxModalOpen(false);
    setIsCartOpen(true);
  };

  const handleConfirmPoojaSubscription = (params: {
    subscription: PoojaSubscription;
    cartAdditions: Array<{ product: Product; variant: ProductVariant; quantity: number }>;
  }) => {
    setPoojaSubscriptions((prev) => [params.subscription, ...prev]);
    if (authUser && authUser.emailVerified) {
      void savePoojaSubscriptionToCloud(authUser, params.subscription);
    }
    setCart((prev) => {
      let next = prev;
      for (const entry of params.cartAdditions) {
        next = addToCartState(next, entry.product, entry.variant, entry.quantity);
      }
      return next;
    });
    setPromoCode('POOJA10');
    setIsPoojaModalOpen(false);
    setIsCartOpen(true);
  };

  const handleUpdatePoojaSubscriptionStatus = (
    subscriptionId: string,
    status: PoojaSubscriptionStatus
  ) => {
    setPoojaSubscriptions((prev) =>
      prev.map((sub) =>
        sub.subscriptionId === subscriptionId
          ? { ...sub, status, updatedAtIso: new Date().toISOString() }
          : sub
      )
    );
    if (authUser && authUser.emailVerified) {
      void updatePoojaSubscriptionStatusInCloud(authUser, subscriptionId, { status });
    }
  };

  const handleReorderPoojaSubscription = (sub: PoojaSubscription) => {
    setCart((prev) => {
      let next = prev;
      for (const spec of sub.itemsSpec) {
        const product = CATALOG_PRODUCTS.find((p) => p.id === spec.productId);
        if (!product) continue;
        const variant =
          product.variants.find((v) => v.id === spec.variantId) ?? product.variants[0];
        if (!variant) continue;
        next = addToCartState(next, product, variant, spec.quantity);
      }
      return next;
    });
    setPromoCode('POOJA10');
    setIsCartOpen(true);
  };

  const handleSaveAddress = (
    addrData: Omit<SavedAddress, 'addressId'>,
    existingId?: string
  ) => {
    const newAddr: SavedAddress = {
      ...addrData,
      addressId:
        existingId || `addr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      updatedAtIso: new Date().toISOString(),
    };
    setSavedAddresses((prev) => {
      const filtered = prev.filter((a) => a.addressId !== newAddr.addressId);
      const updatedExisting = filtered.map((a) =>
        newAddr.isDefault ? { ...a, isDefault: false } : a
      );
      return [newAddr, ...updatedExisting];
    });
    if (authUser && authUser.emailVerified) {
      void saveUserAddressToCloud(authUser, newAddr);
    }
  };

  const handleSetDefaultAddress = (addressId: string) => {
    let targetAddr: SavedAddress | undefined;
    setSavedAddresses((prev) =>
      prev.map((a) => {
        const isTarget = a.addressId === addressId;
        const next = { ...a, isDefault: isTarget };
        if (isTarget) targetAddr = next;
        return next;
      })
    );
    if (authUser && authUser.emailVerified && targetAddr) {
      void saveUserAddressToCloud(authUser, targetAddr);
    }
  };

  const handleDeleteAddress = (addressId: string) => {
    setSavedAddresses((prev) => prev.filter((a) => a.addressId !== addressId));
    if (authUser && authUser.emailVerified) {
      void deleteUserAddressFromCloud(authUser, addressId);
    }
  };

  const handleProceedToCheckout = () => {
    setIsCartOpen(false);
    setConfirmedOrder(null);
    setIsCheckoutOpen(true);
  };

  const handlePlaceOrder = (order: OrderRecord) => {
    setRecentOrders((prev) => [order, ...prev]);
    if (authUser && authUser.emailVerified) {
      void saveOrderToCloud(authUser, order);
    }
    const merchantId = getEffectiveMerchantOrderId(order);
    const earnedPoints = Math.min(500, Math.max(10, Math.floor(order.totals.total / 20)));
    const orderLoyaltyEntry: LoyaltyEntry = {
      entryId: `order_${merchantId}`,
      type: 'EARN_ORDER',
      pointsDelta: earnedPoints,
      description: `Punya earned on Order ${order.orderNumber}`,
      referenceId: merchantId,
      createdAtIso: new Date().toISOString(),
    };
    setLoyaltyEntries((prev) =>
      prev.some((e) => e.entryId === orderLoyaltyEntry.entryId)
        ? prev
        : [orderLoyaltyEntry, ...prev]
    );
    if (authUser && authUser.emailVerified) {
      void recordLoyaltyEntryInCloud(authUser, orderLoyaltyEntry);
    }
    setCart([]);
    setPromoCode('');
    setGiftWrap('none');
    setGiftRecipient('');
    setGiftMessage('');
    setConfirmedOrder(order);
  };

  const handleOpenProductDetail = (product: Product, startIn3D = false) => {
    setProductDetailIn3D(startIn3D);
    setActiveProduct(product);
  };

  const handleToggleCompare = (productId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), productId];
      }
      return [...prev, productId];
    });
  };

  const handleOpenPanchang = (tab: PanchangAsthaTab = 'panchang') => {
    setPanchangInitialTab(tab);
    setIsPanchangModalOpen(true);
  };

  const handleOpenQrVerify = (serialCode = 'AJ-AUTH-JAIPUR-001') => {
    setQrInitialCode(serialCode);
    setIsQrModalOpen(true);
  };

  const handleClaimDailyDarshan = () => {
    if (claimedPanchangToday) return;
    const entry: LoyaltyEntry = {
      entryId: `panchang_${todayIso}`,
      type: 'EARN_PANCHANG',
      pointsDelta: 25,
      description: `Shubh Daily Panchang Darshan (${todayIso})`,
      referenceId: todayIso,
      createdAtIso: new Date().toISOString(),
    };
    setLoyaltyEntries((prev) =>
      prev.some((e) => e.entryId === entry.entryId) ? prev : [entry, ...prev]
    );
    if (authUser && authUser.emailVerified) {
      void recordLoyaltyEntryInCloud(authUser, entry);
    }
  };

  const handleRedeemPunya100 = (): { ok: boolean; message: string } => {
    if (loyaltyBalance < 200) {
      return {
        ok: false,
        message: `You need ${200 - loyaltyBalance} more Punya Points to unlock ₹100 off.`,
      };
    }
    const redeemEntry: LoyaltyEntry = {
      entryId: `redeem_${Date.now().toString(36)}`,
      type: 'REDEEM_PROMO',
      pointsDelta: -200,
      description: 'Redeemed 200 Pts for ₹100 voucher PUNYA100',
      referenceId: 'PUNYA100',
      createdAtIso: new Date().toISOString(),
    };
    setLoyaltyEntries((prev) => [redeemEntry, ...prev]);
    if (authUser && authUser.emailVerified) {
      void recordLoyaltyEntryInCloud(authUser, redeemEntry);
    }
    setPromoCode('PUNYA100');
    return {
      ok: true,
      message: 'PUNYA100 voucher applied to your cart (valid on orders ₹799+).',
    };
  };

  const handleApplyReferralPromo = (code: string) => {
    setPromoCode(code.trim().toUpperCase());
    if (cart.length > 0) {
      setIsLoyaltyOpen(false);
      setIsCartOpen(true);
    }
  };

  const handleAddCustomKitToCart = (params: {
    items: Array<{ product: Product; variant: ProductVariant; quantity: number }>;
    occasionLabel: string;
  }) => {
    setCart((prev) => {
      let next = prev;
      for (const entry of params.items) {
        next = addToCartState(next, entry.product, entry.variant, entry.quantity);
      }
      return next;
    });
    if (params.items.length >= 3) {
      setPromoCode('KIT12');
    }
    setIsBuildKitOpen(false);
    setIsCartOpen(true);
  };

  const handleViewPastOrder = (order: OrderRecord) => {
    setConfirmedOrder(order);
    setIsCheckoutOpen(true);
  };

  const handleTrackOrderFromBill = (order: OrderRecord) => {
    const merchantId = getEffectiveMerchantOrderId(order);
    setIsCheckoutOpen(false);
    setConfirmedOrder(null);
    setAccountInitialTab('tracking');
    setAccountTrackingOrderId(merchantId);
    setIsAccountOpen(true);
  };

  const handleOrderPaymentConfirmed = (
    merchantOrderId: string,
    payment: OrderPaymentConfirmedPayload
  ) => {
    const matchedOrder = recentOrders.find(
      (order) => getEffectiveMerchantOrderId(order) === merchantOrderId
    );

    if (authUser && authUser.emailVerified) {
      if (payment.gateway === 'razorpay') {
        void updateOrderRazorpayPaymentInCloud(
          merchantOrderId,
          matchedOrder?.orderNumber ?? 'AJ-0000',
          matchedOrder?.totals.total ?? 1,
          payment.razorpay,
          matchedOrder
        );
      } else {
        void updateOrderPaymentInCloud(merchantOrderId, payment.cashfree, matchedOrder);
      }
    }

    setRecentOrders((prev) =>
      prev.map((order) => {
        const currentId = getEffectiveMerchantOrderId(order);
        if (currentId !== merchantOrderId) return order;
        if (payment.gateway === 'razorpay') {
          return {
            ...order,
            merchantOrderId,
            customer: { ...order.customer, paymentMethod: 'razorpay' },
            status: `Paid via Razorpay (${payment.razorpay.paymentStatus})`,
            razorpay: payment.razorpay,
          };
        }
        return {
          ...order,
          merchantOrderId,
          customer: { ...order.customer, paymentMethod: 'cashfree' },
          status: `Paid via Cashfree (${payment.cashfree.paymentStatus})`,
          cashfree: payment.cashfree,
        };
      })
    );
  };

  return (
    <div className="min-h-screen bg-[#F6EBDA] text-[#2D1610]">
      <Header
        cartCount={cartTotals.itemCount}
        wishlistCount={wishlistIds.length}
        searchQuery={searchQuery}
        selectedCategory={selectedCategory}
        userName={authUser?.displayName}
        isAdmin={isAdmin}
        onSearchChange={setSearchQuery}
        onSelectCategory={handleSelectCategory}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenAccount={() => {
          setAccountInitialTab('overview');
          setAccountTrackingOrderId(null);
          setIsAccountOpen(true);
        }}
        onOpenAdmin={() => setIsAdminOpen(true)}
      />

      <main>
        <HeroBanner onShopCollection={handleShopFromHero} />

        <ShopByCategory
          selectedCategory={selectedCategory}
          onSelectCategory={handleSelectCategory}
        />

        <FeaturedProductsSection
          products={filteredProducts}
          totalCatalogCount={CATALOG_PRODUCTS.length}
          selectedCategory={selectedCategory}
          searchQuery={searchQuery}
          sortBy={sortBy}
          festiveOnly={festiveOnly}
          showAllItems={showAllItems}
          wishlistIds={wishlistIds}
          compareIds={compareIds}
          onSelectCategory={handleSelectCategory}
          onToggleShowAll={() => setShowAllItems((prev) => !prev)}
          onSortChange={setSortBy}
          onResetFilters={handleResetFilters}
          onShopFestive={handleShopFestive}
          onToggleWishlist={handleToggleWishlist}
          onToggleCompare={handleToggleCompare}
          onQuickAdd={handleQuickAdd}
          onOpenDetail={handleOpenProductDetail}
          onOpenPoojaSubscription={() => setIsPoojaModalOpen(true)}
          onOpenGiftBox={() => setIsGiftBoxModalOpen(true)}
          onOpenPanchang={() => handleOpenPanchang('panchang')}
          onOpenAstha={() => handleOpenPanchang('astha')}
          onOpenBuildKit={() => setIsBuildKitOpen(true)}
          onOpenQrVerify={() => handleOpenQrVerify()}
          onOpenLoyalty={() => setIsLoyaltyOpen(true)}
          onOpenJyotiAi={() => setIsJyotiOpen(true)}
        />

        <AboutHeritageStrip />
      </main>

      <Footer
        recentOrders={recentOrders}
        onSelectCategory={handleSelectCategory}
        onViewOrder={handleViewPastOrder}
        onOpenPanchang={() => handleOpenPanchang('panchang')}
        onOpenAstha={() => handleOpenPanchang('astha')}
        onOpenBuildKit={() => setIsBuildKitOpen(true)}
        onOpenQrVerify={() => handleOpenQrVerify()}
        onOpenLoyalty={() => setIsLoyaltyOpen(true)}
      />

      <ProductDetailModal
        product={activeProduct}
        initialViewMode={productDetailIn3D ? '3d' : 'photo'}
        isWishlisted={activeProduct ? wishlistIds.includes(activeProduct.id) : false}
        isCompared={activeProduct ? compareIds.includes(activeProduct.id) : false}
        onClose={() => setActiveProduct(null)}
        onToggleWishlist={handleToggleWishlist}
        onToggleCompare={handleToggleCompare}
        onVerifyAuthenticity={(code) => {
          setActiveProduct(null);
          handleOpenQrVerify(code);
        }}
        onAddToCart={handleAddToCart}
      />

      <PoojaSubscriptionModal
        isOpen={isPoojaModalOpen}
        onClose={() => setIsPoojaModalOpen(false)}
        onConfirmSubscription={handleConfirmPoojaSubscription}
      />

      <CustomGiftBoxModal
        isOpen={isGiftBoxModalOpen}
        initialGiftWrap={giftWrap}
        initialRecipient={giftRecipient}
        initialMessage={giftMessage}
        onClose={() => setIsGiftBoxModalOpen(false)}
        onAddGiftBoxToCart={handleAddCustomGiftBoxToCart}
      />

      <PanchangAsthaModal
        isOpen={isPanchangModalOpen}
        initialTab={panchangInitialTab}
        alreadyClaimedToday={claimedPanchangToday}
        onClose={() => setIsPanchangModalOpen(false)}
        onClaimDailyDarshan={handleClaimDailyDarshan}
        onOpenProduct={(product) => {
          setIsPanchangModalOpen(false);
          handleOpenProductDetail(product, false);
        }}
        onQuickAdd={handleQuickAdd}
      />

      <BuildPoojaKitModal
        isOpen={isBuildKitOpen}
        onClose={() => setIsBuildKitOpen(false)}
        onAddCustomKitToCart={handleAddCustomKitToCart}
      />

      <QRAuthenticityModal
        isOpen={isQrModalOpen}
        initialCode={qrInitialCode}
        onClose={() => setIsQrModalOpen(false)}
        onInspectProductIn3D={(product) => {
          setIsQrModalOpen(false);
          handleOpenProductDetail(product, true);
        }}
      />

      <ProductCompareModal
        isOpen={isCompareOpen}
        products={compareProducts}
        onClose={() => setIsCompareOpen(false)}
        onRemoveProduct={(productId) => handleToggleCompare(productId)}
        onQuickAdd={handleQuickAdd}
        onInspectIn3D={(product) => {
          setIsCompareOpen(false);
          handleOpenProductDetail(product, true);
        }}
      />

      <LoyaltyRewardsModal
        isOpen={isLoyaltyOpen}
        pointsBalance={loyaltyBalance}
        entries={loyaltyEntries}
        referralProfile={
          referralProfile ?? {
            code: effectiveReferralCode,
            ownerUid: authUser?.uid ?? 'guest',
            ownerFirstName: authUser?.displayName?.split(' ')[0] ?? 'Patron',
            usesCount: 0,
          }
        }
        claimedPanchangToday={claimedPanchangToday}
        isSignedIn={Boolean(authUser)}
        onClose={() => setIsLoyaltyOpen(false)}
        onClaimPanchang={handleClaimDailyDarshan}
        onRedeemPunya100={handleRedeemPunya100}
        onApplyReferralPromo={handleApplyReferralPromo}
      />

      <CartDrawer
        isOpen={isCartOpen}
        items={cart}
        totals={cartTotals}
        promoCode={promoCode}
        giftWrap={giftWrap}
        giftRecipient={giftRecipient}
        giftMessage={giftMessage}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onApplyPromo={setPromoCode}
        onSelectGiftWrap={applyGiftWrapToCart}
        onChangeGiftRecipient={setGiftRecipient}
        onChangeGiftMessage={setGiftMessage}
        onOpenGiftBoxBuilder={() => setIsGiftBoxModalOpen(true)}
        onProceedToCheckout={handleProceedToCheckout}
      />

      <CheckoutModal
        isOpen={isCheckoutOpen}
        items={cart}
        totals={cartTotals}
        promoCode={promoCode}
        confirmedOrder={confirmedOrder}
        defaultCustomer={
          authUser
            ? {
                fullName: authUser.displayName ?? undefined,
                email: authUser.email ?? undefined,
              }
            : undefined
        }
        savedAddresses={savedAddresses}
        defaultGiftWrap={giftWrap}
        defaultGiftRecipient={giftRecipient}
        defaultGiftMessage={giftMessage}
        onSaveAddress={(addr) => handleSaveAddress(addr)}
        onClose={() => {
          setIsCheckoutOpen(false);
          setConfirmedOrder(null);
        }}
        onPlaceOrder={handlePlaceOrder}
        onTrackOrder={handleTrackOrderFromBill}
      />

      <AccountModal
        isOpen={isAccountOpen}
        authUser={authUser}
        authReady={authReady}
        isAdmin={isAdmin}
        wishlistProducts={wishlistProducts}
        recentOrders={recentOrders}
        savedAddresses={savedAddresses}
        poojaSubscriptions={poojaSubscriptions}
        loyaltyBalance={loyaltyBalance}
        referralCode={effectiveReferralCode}
        initialTab={accountInitialTab}
        initialTrackingOrderId={accountTrackingOrderId}
        onClose={() => setIsAccountOpen(false)}
        onSignIn={async () => {
          await signInPatronWithGoogle();
        }}
        onSignOut={async () => {
          await signOutPatron();
        }}
        onOpenAdmin={() => setIsAdminOpen(true)}
        onOpenLoyalty={() => {
          setIsAccountOpen(false);
          setIsLoyaltyOpen(true);
        }}
        onRemoveWishlist={handleToggleWishlist}
        onQuickAdd={handleQuickAdd}
        onViewOrder={handleViewPastOrder}
        onOrderPaymentConfirmed={handleOrderPaymentConfirmed}
        onSaveAddress={handleSaveAddress}
        onSetDefaultAddress={handleSetDefaultAddress}
        onDeleteAddress={handleDeleteAddress}
        onUpdatePoojaSubscriptionStatus={handleUpdatePoojaSubscriptionStatus}
        onReorderPoojaSubscription={handleReorderPoojaSubscription}
        onOpenPoojaBuilder={() => setIsPoojaModalOpen(true)}
      />

      {isAdmin ? (
        <AdminDashboardModal
          isOpen={isAdminOpen}
          adminEmail={authUser?.email ?? STORE_ADMIN_EMAIL}
          onClose={() => setIsAdminOpen(false)}
        />
      ) : null}

      {compareProducts.length > 0 ? (
        <div className="fixed bottom-4 left-4 z-30 flex max-w-[calc(100vw-11rem)] items-center gap-2 rounded-full border border-[#D4A64A] bg-[#5C141B] px-3.5 py-2 text-[#FFF7E8] shadow-xl sm:max-w-lg">
          <Scale className="h-4 w-4 shrink-0 text-[#F4D078]" />
          <span className="truncate text-xs font-semibold">
            Compare ({compareProducts.length}/3)
          </span>
          <button
            type="button"
            onClick={() => setIsCompareOpen(true)}
            className="rounded-full bg-[#D4A64A] px-3 py-1 text-xs font-bold text-[#2D1610] transition hover:bg-[#E7BD62]"
          >
            View Table
          </button>
          <button
            type="button"
            onClick={() => setCompareIds([])}
            className="text-[11px] text-[#F5DDB5] underline hover:text-white"
          >
            Clear
          </button>
        </div>
      ) : null}

      <JyotiAssistantWidget
        isOpen={isJyotiOpen}
        onToggleOpen={setIsJyotiOpen}
        onOpenProduct={(product) => {
          setIsJyotiOpen(false);
          handleOpenProductDetail(product, false);
        }}
        onQuickAdd={handleQuickAdd}
      />

      <OfflineIndicator />
    </div>
  );
}
