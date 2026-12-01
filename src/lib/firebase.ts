import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  CashfreePaymentMetadata,
  FulfillmentStage,
  LoyaltyEntry,
  NewsletterInterest,
  OrderRecord,
  PaymentMethod,
  PoojaFrequency,
  PoojaPreferredDay,
  PoojaSubscription,
  PoojaSubscriptionItemSpec,
  PoojaSubscriptionStatus,
  RazorpayPaymentMetadata,
  ReferralProfile,
  SavedAddress,
} from '../types/store';
import {
  buildDefaultReferralCode,
  sanitizeLoyaltyEntryForFirestore,
  sanitizeOrderForFirestore,
  sanitizePoojaSubscriptionForFirestore,
  sanitizeReferralForFirestore,
  sanitizeSavedAddressForFirestore,
  sanitizeTransactionForFirestore,
  sanitizeWishlistIds,
} from '../utils/commerce';

export const STORE_ADMIN_EMAIL = 'ajayvaishnav8182@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function isVerifiedAdminUser(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === STORE_ADMIN_EMAIL.toLowerCase()
  );
}

export async function signInPatronWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutPatron(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserProfile(
  user: User,
  localWishlistIds: string[]
): Promise<string[]> {
  if (!user.emailVerified) return localWishlistIds;
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existingData = snap.data() as { wishlistIds?: unknown };
      const cloudWishlist = Array.isArray(existingData.wishlistIds)
        ? existingData.wishlistIds.filter((id): id is string => typeof id === 'string')
        : [];
      const mergedWishlist = sanitizeWishlistIds([...cloudWishlist, ...localWishlistIds]);
      await updateDoc(ref, {
        displayName: (user.displayName || user.email?.split('@')[0] || 'Patron').slice(0, 120),
        email: (user.email || 'patron@akshatjyoti.in').slice(0, 254),
        ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 512) } : {}),
        wishlistIds: mergedWishlist,
        updatedAt: serverTimestamp(),
      });
      return mergedWishlist;
    } else {
      const sanitized = sanitizeWishlistIds(localWishlistIds);
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || user.email?.split('@')[0] || 'Patron').slice(0, 120),
        email: (user.email || 'patron@akshatjyoti.in').slice(0, 254),
        ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 512) } : {}),
        wishlistIds: sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return sanitized;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateCloudWishlist(
  user: User,
  wishlistIds: string[]
): Promise<void> {
  if (!user.emailVerified) return;
  const userPath = `users/${user.uid}`;
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      wishlistIds: sanitizeWishlistIds(wishlistIds),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function saveOrderToCloud(
  user: User,
  order: OrderRecord
): Promise<void> {
  if (!user.emailVerified) return;
  const sanitized = sanitizeOrderForFirestore(order, user.uid);
  const orderPath = `orders/${sanitized.merchantOrderId}`;
  try {
    const orderRef = doc(db, 'orders', sanitized.merchantOrderId);
    const existingOrderSnap = await getDoc(orderRef);
    if (!existingOrderSnap.exists()) {
      await setDoc(orderRef, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (order.razorpay?.razorpayOrderId) {
      const txId =
        order.razorpay.razorpayPaymentId || `rzp_ord_${order.razorpay.razorpayOrderId}`;
      const sanitizedTx = sanitizeTransactionForFirestore({
        transactionId: txId,
        merchantOrderId: sanitized.merchantOrderId,
        orderNumber: sanitized.orderNumber,
        userId: user.uid,
        razorpayOrderId: order.razorpay.razorpayOrderId,
        razorpayPaymentId: order.razorpay.razorpayPaymentId,
        amount: order.totals.total,
        status: order.razorpay.paymentStatus || 'PAID',
        method: order.razorpay.method,
        methodDetail: order.razorpay.methodDetail,
        signatureVerified: Boolean(order.razorpay.signatureVerified),
        captured: Boolean(order.razorpay.captured),
        environment: order.razorpay.environment,
      });
      const txPath = `transactions/${sanitizedTx.transactionId}`;
      const txRef = doc(db, 'transactions', sanitizedTx.transactionId);
      try {
        const existingTxSnap = await getDoc(txRef);
        if (!existingTxSnap.exists()) {
          await setDoc(txRef, {
            ...sanitizedTx,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (txError) {
        handleFirestoreError(txError, OperationType.CREATE, txPath);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, orderPath);
  }
}

export async function updateOrderPaymentInCloud(
  merchantOrderId: string,
  cashfree: CashfreePaymentMetadata,
  fallbackOrder?: OrderRecord
): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const orderPath = `orders/${merchantOrderId}`;
  try {
    const orderRef = doc(db, 'orders', merchantOrderId);
    const orderSnap = await getDoc(orderRef);
    if (!orderSnap.exists()) {
      if (fallbackOrder) {
        await saveOrderToCloud(auth.currentUser, {
          ...fallbackOrder,
          merchantOrderId,
          customer: { ...fallbackOrder.customer, paymentMethod: 'cashfree' },
          cashfree,
        });
      }
      return;
    }

    const existingData = orderSnap.data() as Record<string, unknown>;
    const existingStatusUpper = String(existingData.paymentStatus ?? '').toUpperCase();
    const nextStatus = (cashfree.paymentStatus || 'PAID').slice(0, 40);
    const nextCfOrderId = cashfree.cfOrderId ? cashfree.cfOrderId.slice(0, 64) : '';
    const nextEnv = cashfree.environment === 'production' ? 'production' : 'sandbox';

    if (
      existingData.paymentMethod === 'cashfree' &&
      existingStatusUpper === nextStatus.toUpperCase() &&
      String(existingData.cfOrderId ?? '') === nextCfOrderId
    ) {
      return;
    }

    const isAdminUser = isVerifiedAdminUser(auth.currentUser);
    const isLockedPayment = ['PAID', 'CAPTURED', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(
      existingStatusUpper
    );
    const canUpdateOrder =
      isAdminUser ||
      (existingData.userId === auth.currentUser.uid &&
        !isLockedPayment &&
        existingData.fulfillmentStage !== 'DELIVERED');

    if (!canUpdateOrder) return;

    await updateDoc(orderRef, {
      paymentMethod: 'cashfree',
      paymentStatus: nextStatus,
      cfOrderId: nextCfOrderId,
      environment: nextEnv,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, orderPath);
  }
}

export async function updateOrderRazorpayPaymentInCloud(
  merchantOrderId: string,
  orderNumber: string,
  totalAmount: number,
  razorpay: RazorpayPaymentMetadata,
  fallbackOrder?: OrderRecord
): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const orderPath = `orders/${merchantOrderId}`;
  let orderOwnerUid = auth.currentUser.uid;
  let existingOrderRzpId = '';

  try {
    const orderRef = doc(db, 'orders', merchantOrderId);
    const orderSnap = await getDoc(orderRef);

    if (!orderSnap.exists()) {
      if (fallbackOrder) {
        const effectiveRzpOrderId =
          razorpay.razorpayOrderId ||
          fallbackOrder.razorpay?.razorpayOrderId ||
          merchantOrderId;
        await saveOrderToCloud(auth.currentUser, {
          ...fallbackOrder,
          merchantOrderId,
          customer: { ...fallbackOrder.customer, paymentMethod: 'razorpay' },
          razorpay: {
            ...razorpay,
            razorpayOrderId: effectiveRzpOrderId,
          },
        });
      }
      return;
    }

    const existingData = orderSnap.data() as Record<string, unknown>;
    orderOwnerUid = String(existingData.userId ?? auth.currentUser.uid);
    existingOrderRzpId =
      typeof existingData.razorpayOrderId === 'string'
        ? existingData.razorpayOrderId
        : '';

    const existingStatusUpper = String(existingData.paymentStatus ?? '').toUpperCase();
    const nextStatus = (razorpay.paymentStatus || 'PAID').slice(0, 40);
    const resolvedRzpOrderId = (
      razorpay.razorpayOrderId ||
      existingOrderRzpId ||
      merchantOrderId
    ).slice(0, 64);

    const alreadySyncedOrder =
      existingData.paymentMethod === 'razorpay' &&
      existingStatusUpper === nextStatus.toUpperCase() &&
      String(existingData.razorpayOrderId ?? '') === resolvedRzpOrderId &&
      (!razorpay.razorpayPaymentId ||
        String(existingData.razorpayPaymentId ?? '') === razorpay.razorpayPaymentId);

    if (!alreadySyncedOrder) {
      const isAdminUser = isVerifiedAdminUser(auth.currentUser);
      const isLockedPayment = [
        'PAID',
        'CAPTURED',
        'REFUNDED',
        'PARTIALLY_REFUNDED',
      ].includes(existingStatusUpper);
      const canUpdateOrder =
        isAdminUser ||
        (orderOwnerUid === auth.currentUser.uid &&
          !isLockedPayment &&
          existingData.fulfillmentStage !== 'DELIVERED');

      if (canUpdateOrder) {
        await updateDoc(orderRef, {
          paymentMethod: 'razorpay',
          paymentStatus: nextStatus,
          razorpayOrderId: resolvedRzpOrderId,
          ...(razorpay.razorpayPaymentId
            ? { razorpayPaymentId: razorpay.razorpayPaymentId.slice(0, 64) }
            : {}),
          ...(razorpay.methodDetail || razorpay.method
            ? {
                paymentGatewayMethod: (
                  razorpay.methodDetail ||
                  razorpay.method ||
                  'Razorpay'
                ).slice(0, 120),
              }
            : {}),
          environment: razorpay.environment === 'live' ? 'live' : 'test',
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, orderPath);
  }

  const effectiveRzpOrderId =
    razorpay.razorpayOrderId || existingOrderRzpId || merchantOrderId;
  const txId = razorpay.razorpayPaymentId || `rzp_ord_${effectiveRzpOrderId}`;
  const sanitizedTx = sanitizeTransactionForFirestore({
    transactionId: txId,
    merchantOrderId,
    orderNumber,
    userId: orderOwnerUid,
    razorpayOrderId: effectiveRzpOrderId,
    razorpayPaymentId: razorpay.razorpayPaymentId,
    amount: totalAmount,
    status: razorpay.paymentStatus || 'PAID',
    method: razorpay.method,
    methodDetail: razorpay.methodDetail,
    signatureVerified: Boolean(razorpay.signatureVerified),
    captured: Boolean(razorpay.captured),
    environment: razorpay.environment,
  });

  const txPath = `transactions/${sanitizedTx.transactionId}`;
  const txRef = doc(db, 'transactions', sanitizedTx.transactionId);
  try {
    const existingSnap = await getDoc(txRef);
    if (existingSnap.exists()) {
      const txData = existingSnap.data() as Record<string, unknown>;
      const txStatusUpper = String(txData.status ?? '').toUpperCase();
      const txAlreadyFinalized =
        txData.captured === true ||
        ['CAPTURED', 'PAID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(txStatusUpper);

      if (
        !txAlreadyFinalized &&
        txData.userId === auth.currentUser.uid &&
        txData.captured === false
      ) {
        await updateDoc(txRef, {
          status: sanitizedTx.status,
          ...(sanitizedTx.razorpayPaymentId
            ? { razorpayPaymentId: sanitizedTx.razorpayPaymentId }
            : {}),
          method: sanitizedTx.method,
          methodDetail: sanitizedTx.methodDetail,
          signatureVerified: sanitizedTx.signatureVerified,
          captured: sanitizedTx.captured,
          updatedAt: serverTimestamp(),
        });
      }
    } else if (orderOwnerUid === auth.currentUser.uid) {
      await setDoc(txRef, {
        ...sanitizedTx,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (txError) {
    handleFirestoreError(txError, OperationType.WRITE, txPath);
  }
}

export async function recordRefundInCloudAsAdmin(params: {
  merchantOrderId: string;
  razorpayPaymentId?: string;
  paymentStatus: string;
  refundId: string;
  refundStatus: string;
  refundedAmount: number;
}): Promise<void> {
  const orderPath = `orders/${params.merchantOrderId}`;
  try {
    const orderRef = doc(db, 'orders', params.merchantOrderId);
    const orderSnap = await getDoc(orderRef);
    if (orderSnap.exists()) {
      await updateDoc(orderRef, {
        paymentStatus: params.paymentStatus.slice(0, 40),
        refundId: params.refundId.slice(0, 64),
        refundStatus: params.refundStatus.slice(0, 40),
        refundedAmount: Math.max(0, Math.round(params.refundedAmount * 100) / 100),
        updatedAt: serverTimestamp(),
      });
    }

    if (params.razorpayPaymentId) {
      const txRef = doc(db, 'transactions', params.razorpayPaymentId);
      const txSnap = await getDoc(txRef);
      if (txSnap.exists()) {
        await updateDoc(txRef, {
          status: params.paymentStatus.toLowerCase().slice(0, 40),
          refundId: params.refundId.slice(0, 64),
          refundStatus: params.refundStatus.slice(0, 40),
          refundedAmount: Math.max(0, Math.round(params.refundedAmount * 100) / 100),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, orderPath);
  }
}

export async function updateOrderFulfillmentAsAdmin(
  merchantOrderId: string,
  fulfillmentStage: FulfillmentStage,
  courierNote: string
): Promise<void> {
  const orderPath = `orders/${merchantOrderId}`;
  try {
    await updateDoc(doc(db, 'orders', merchantOrderId), {
      fulfillmentStage,
      courierNote: courierNote.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, orderPath);
  }
}

export interface CloudOrderSummary {
  merchantOrderId: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingCity: string;
  shippingState: string;
  shippingPinCode: string;
  shippingAddress: string;
  itemCount: number;
  itemSummary: string;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  fulfillmentStage: FulfillmentStage;
  courierNote?: string;
  cfOrderId?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paymentGatewayMethod?: string;
  refundId?: string;
  refundStatus?: string;
  refundedAmount?: number;
  giftNote?: string;
  environment?: 'test' | 'live' | 'sandbox' | 'production';
  createdAtIso: string;
  updatedAtIso: string;
}

function timestampToIso(value: unknown): string {
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function mapDocToCloudOrder(data: Record<string, unknown>): CloudOrderSummary {
  const paymentMethod: PaymentMethod =
    data.paymentMethod === 'razorpay'
      ? 'razorpay'
      : data.paymentMethod === 'cashfree'
        ? 'cashfree'
        : 'cod';
  const rawEnv = data.environment;
  const environment =
    rawEnv === 'test' ||
    rawEnv === 'live' ||
    rawEnv === 'production' ||
    rawEnv === 'sandbox'
      ? rawEnv
      : undefined;

  return {
    merchantOrderId: String(data.merchantOrderId ?? ''),
    orderNumber: String(data.orderNumber ?? ''),
    userId: String(data.userId ?? ''),
    customerName: String(data.customerName ?? ''),
    customerEmail: String(data.customerEmail ?? ''),
    customerPhone: String(data.customerPhone ?? ''),
    shippingCity: String(data.shippingCity ?? ''),
    shippingState: String(data.shippingState ?? ''),
    shippingPinCode: String(data.shippingPinCode ?? ''),
    shippingAddress: String(data.shippingAddress ?? ''),
    itemCount: Number(data.itemCount ?? 1),
    itemSummary: String(data.itemSummary ?? ''),
    totalAmount: Number(data.totalAmount ?? 0),
    paymentMethod,
    paymentStatus: String(data.paymentStatus ?? 'ACTIVE'),
    fulfillmentStage:
      data.fulfillmentStage === 'PACKING_JAIPUR' ||
      data.fulfillmentStage === 'DISPATCHED' ||
      data.fulfillmentStage === 'DELIVERED'
        ? data.fulfillmentStage
        : 'ORDER_RECEIVED',
    courierNote: typeof data.courierNote === 'string' ? data.courierNote : undefined,
    cfOrderId: typeof data.cfOrderId === 'string' ? data.cfOrderId : undefined,
    razorpayOrderId:
      typeof data.razorpayOrderId === 'string' ? data.razorpayOrderId : undefined,
    razorpayPaymentId:
      typeof data.razorpayPaymentId === 'string' ? data.razorpayPaymentId : undefined,
    paymentGatewayMethod:
      typeof data.paymentGatewayMethod === 'string'
        ? data.paymentGatewayMethod
        : undefined,
    refundId: typeof data.refundId === 'string' ? data.refundId : undefined,
    refundStatus: typeof data.refundStatus === 'string' ? data.refundStatus : undefined,
    refundedAmount:
      typeof data.refundedAmount === 'number' ? data.refundedAmount : undefined,
    giftNote: typeof data.giftNote === 'string' ? data.giftNote : undefined,
    environment,
    createdAtIso: timestampToIso(data.createdAt),
    updatedAtIso: timestampToIso(data.updatedAt),
  };
}

export function subscribeToUserOrders(
  userId: string,
  onOrders: (orders: CloudOrderSummary[]) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(
    collection(db, 'orders'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onOrders(snapshot.docs.map((d) => mapDocToCloudOrder(d.data())));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToAllOrdersAdmin(
  onOrders: (orders: CloudOrderSummary[]) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      onOrders(snapshot.docs.map((d) => mapDocToCloudOrder(d.data())));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export interface CloudNewsletterEntry {
  userId: string;
  email: string;
  interest: NewsletterInterest;
  updatedAtIso: string;
}

export async function saveNewsletterToCloud(
  user: User,
  email: string,
  interest: NewsletterInterest
): Promise<void> {
  if (!user.emailVerified) return;
  const subPath = `newsletterSubscribers/${user.uid}`;
  const ref = doc(db, 'newsletterSubscribers', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        email: email.trim().toLowerCase().slice(0, 254),
        interest,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: user.uid,
        email: email.trim().toLowerCase().slice(0, 254),
        interest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, subPath);
  }
}

export function subscribeToNewsletterSubscribersAdmin(
  onList: (subs: CloudNewsletterEntry[]) => void
): Unsubscribe {
  const path = 'newsletterSubscribers';
  const q = query(collection(db, 'newsletterSubscribers'), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      onList(
        snapshot.docs.map((d) => {
          const data = d.data();
          return {
            userId: String(data.userId ?? d.id),
            email: String(data.email ?? ''),
            interest:
              data.interest === 'artisans' || data.interest === 'festive'
                ? data.interest
                : 'all',
            updatedAtIso: timestampToIso(data.updatedAt),
          };
        })
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

async function ensureParentUserDocExists(user: User): Promise<void> {
  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);
  if (!snap.exists()) {
    await setDoc(userRef, {
      uid: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'Patron').slice(0, 120),
      email: (user.email || 'patron@akshatjyoti.in').slice(0, 254),
      ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 512) } : {}),
      wishlistIds: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

export function subscribeToUserAddresses(
  userId: string,
  onAddresses: (addresses: SavedAddress[]) => void
): Unsubscribe {
  const path = `users/${userId}/addresses`;
  const q = query(
    collection(db, 'users', userId, 'addresses'),
    where('userId', '==', userId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const mapped = snapshot.docs
        .map((d) => {
          const data = d.data();
          const label: SavedAddress['label'] =
            data.label === 'Temple / Mandir' ||
            data.label === 'Office' ||
            data.label === 'Family'
              ? data.label
              : 'Home';
          return {
            addressId: String(data.addressId ?? d.id),
            label,
            fullName: String(data.fullName ?? ''),
            email: String(data.email ?? ''),
            phone: String(data.phone ?? ''),
            address: String(data.address ?? ''),
            city: String(data.city ?? ''),
            state: String(data.state ?? ''),
            pinCode: String(data.pinCode ?? ''),
            isDefault: Boolean(data.isDefault),
            updatedAtIso: timestampToIso(data.updatedAt),
          };
        })
        .sort((a, b) => {
          if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
          return Date.parse(b.updatedAtIso ?? '') - Date.parse(a.updatedAtIso ?? '');
        });
      onAddresses(mapped);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveUserAddressToCloud(
  user: User,
  addr: SavedAddress
): Promise<void> {
  if (!user.emailVerified) return;
  const sanitized = sanitizeSavedAddressForFirestore(addr, user.uid);
  const addrPath = `users/${user.uid}/addresses/${sanitized.addressId}`;
  try {
    await ensureParentUserDocExists(user);

    if (sanitized.isDefault) {
      const existingSnap = await getDocs(
        query(collection(db, 'users', user.uid, 'addresses'), where('userId', '==', user.uid))
      );
      for (const existingDoc of existingSnap.docs) {
        if (existingDoc.id !== sanitized.addressId && existingDoc.data().isDefault === true) {
          await updateDoc(existingDoc.ref, {
            isDefault: false,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    const ref = doc(db, 'users', user.uid, 'addresses', sanitized.addressId);
    const current = await getDoc(ref);
    if (current.exists()) {
      await updateDoc(ref, {
        label: sanitized.label,
        fullName: sanitized.fullName,
        email: sanitized.email,
        phone: sanitized.phone,
        address: sanitized.address,
        city: sanitized.city,
        state: sanitized.state,
        pinCode: sanitized.pinCode,
        isDefault: sanitized.isDefault,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, addrPath);
  }
}

export async function deleteUserAddressFromCloud(
  user: User,
  addressId: string
): Promise<void> {
  if (!user.emailVerified) return;
  const cleanId = addressId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const addrPath = `users/${user.uid}/addresses/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'addresses', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, addrPath);
  }
}

function parseSubscriptionItemsSpec(raw: unknown): PoojaSubscriptionItemSpec[] {
  if (typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is PoojaSubscriptionItemSpec =>
          Boolean(item) &&
          typeof item.productId === 'string' &&
          typeof item.variantId === 'string' &&
          typeof item.quantity === 'number'
      )
      .slice(0, 12);
  } catch {
    return [];
  }
}

export function subscribeToPoojaSubscriptions(
  userId: string,
  onSubs: (subs: PoojaSubscription[]) => void
): Unsubscribe {
  const path = `users/${userId}/poojaSubscriptions`;
  const q = query(
    collection(db, 'users', userId, 'poojaSubscriptions'),
    where('userId', '==', userId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const mapped = snapshot.docs
        .map((d) => {
          const data = d.data();
          const frequency: PoojaFrequency =
            data.frequency === 'biweekly' || data.frequency === 'bimonthly'
              ? data.frequency
              : 'monthly';
          const preferredDay: PoojaPreferredDay =
            data.preferredDay === 'purnima' || data.preferredDay === '15th'
              ? data.preferredDay
              : '1st';
          const status: PoojaSubscriptionStatus =
            data.status === 'PAUSED' || data.status === 'CANCELLED' ? data.status : 'ACTIVE';

          return {
            subscriptionId: String(data.subscriptionId ?? d.id),
            planName: String(data.planName ?? 'Monthly Mandir Box'),
            frequency,
            preferredDay,
            status,
            itemSummary: String(data.itemSummary ?? ''),
            itemsSpec: parseSubscriptionItemsSpec(data.itemsSpec),
            estimatedTotal: Number(data.estimatedTotal ?? 0),
            createdAtIso: timestampToIso(data.createdAt),
            updatedAtIso: timestampToIso(data.updatedAt),
          };
        })
        .sort((a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso));
      onSubs(mapped);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function savePoojaSubscriptionToCloud(
  user: User,
  sub: PoojaSubscription
): Promise<void> {
  if (!user.emailVerified) return;
  const sanitized = sanitizePoojaSubscriptionForFirestore(sub, user.uid);
  const subPath = `users/${user.uid}/poojaSubscriptions/${sanitized.subscriptionId}`;
  try {
    await ensureParentUserDocExists(user);
    const ref = doc(db, 'users', user.uid, 'poojaSubscriptions', sanitized.subscriptionId);
    const current = await getDoc(ref);
    if (current.exists()) {
      await updateDoc(ref, {
        frequency: sanitized.frequency,
        preferredDay: sanitized.preferredDay,
        status: sanitized.status,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, subPath);
  }
}

export async function updatePoojaSubscriptionStatusInCloud(
  user: User,
  subscriptionId: string,
  updates: {
    status?: PoojaSubscriptionStatus;
    frequency?: PoojaFrequency;
    preferredDay?: PoojaPreferredDay;
  }
): Promise<void> {
  if (!user.emailVerified) return;
  const cleanId = subscriptionId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const subPath = `users/${user.uid}/poojaSubscriptions/${cleanId}`;
  try {
    await updateDoc(doc(db, 'users', user.uid, 'poojaSubscriptions', cleanId), {
      ...(updates.status ? { status: updates.status } : {}),
      ...(updates.frequency ? { frequency: updates.frequency } : {}),
      ...(updates.preferredDay ? { preferredDay: updates.preferredDay } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, subPath);
  }
}

export async function deletePoojaSubscriptionFromCloud(
  user: User,
  subscriptionId: string
): Promise<void> {
  if (!user.emailVerified) return;
  const cleanId = subscriptionId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const subPath = `users/${user.uid}/poojaSubscriptions/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'poojaSubscriptions', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, subPath);
  }
}

export function subscribeToLoyaltyLedger(
  userId: string,
  onEntries: (entries: LoyaltyEntry[]) => void
): Unsubscribe {
  const path = `users/${userId}/loyaltyLedger`;
  const q = query(
    collection(db, 'users', userId, 'loyaltyLedger'),
    where('userId', '==', userId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const mapped = snapshot.docs
        .map((d) => {
          const data = d.data();
          const type: LoyaltyEntry['type'] =
            data.type === 'EARN_WELCOME' ||
            data.type === 'EARN_PANCHANG' ||
            data.type === 'EARN_REFERRAL' ||
            data.type === 'REDEEM_PROMO'
              ? data.type
              : 'EARN_ORDER';
          return {
            entryId: String(data.entryId ?? d.id),
            type,
            pointsDelta: Number(data.pointsDelta ?? 0),
            description: String(data.description ?? ''),
            referenceId:
              typeof data.referenceId === 'string' ? data.referenceId : undefined,
            createdAtIso: timestampToIso(data.createdAt),
          };
        })
        .sort((a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso));
      onEntries(mapped);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function recordLoyaltyEntryInCloud(
  user: User,
  entry: LoyaltyEntry
): Promise<void> {
  if (!user.emailVerified) return;
  const sanitized = sanitizeLoyaltyEntryForFirestore(entry, user.uid);
  const entryPath = `users/${user.uid}/loyaltyLedger/${sanitized.entryId}`;
  try {
    await ensureParentUserDocExists(user);
    const ref = doc(db, 'users', user.uid, 'loyaltyLedger', sanitized.entryId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, entryPath);
  }
}

export async function ensureUserReferralProfileInCloud(
  user: User
): Promise<ReferralProfile> {
  const firstName = (
    user.displayName?.split(' ')[0] ||
    user.email?.split('@')[0] ||
    'Patron'
  ).slice(0, 40);
  const code = buildDefaultReferralCode(user.uid);
  if (!user.emailVerified) {
    return {
      code,
      ownerUid: user.uid,
      ownerFirstName: firstName,
      usesCount: 0,
    };
  }

  const refPath = `referrals/${code}`;
  try {
    const existingListSnap = await getDocs(
      query(collection(db, 'referrals'), where('ownerUid', '==', user.uid))
    );
    if (!existingListSnap.empty) {
      const data = existingListSnap.docs[0].data();
      return {
        code: String(data.code ?? code),
        ownerUid: String(data.ownerUid ?? user.uid),
        ownerFirstName: String(data.ownerFirstName ?? firstName),
        usesCount: Number(data.usesCount ?? 0),
        createdAtIso: timestampToIso(data.createdAt),
      };
    }

    const sanitized = sanitizeReferralForFirestore({
      code,
      ownerUid: user.uid,
      ownerFirstName: firstName,
      usesCount: 0,
    });
    const ref = doc(db, 'referrals', sanitized.code);
    await setDoc(ref, {
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...sanitized,
      createdAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, refPath);
  }
}

export async function lookupReferralCodeInCloud(
  rawCode: string
): Promise<ReferralProfile | null> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return null;
  const cleanCode = rawCode.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 32);
  if (cleanCode.length < 6) return null;
  const refPath = `referrals/${cleanCode}`;
  try {
    const snap = await getDoc(doc(db, 'referrals', cleanCode));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      code: String(data.code ?? cleanCode),
      ownerUid: String(data.ownerUid ?? ''),
      ownerFirstName: String(data.ownerFirstName ?? 'Patron'),
      usesCount: Number(data.usesCount ?? 0),
      createdAtIso: timestampToIso(data.createdAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, refPath);
  }
}

