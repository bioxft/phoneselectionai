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
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  CurrencyCode,
  OrderRecord,
  OrderStatus,
  PhoneReviewItem,
  PriorityMode,
  SearchHistoryItem,
  ShippingAddress,
} from './types/phone';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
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
testConnection();

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export interface UserProfileDoc {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  preferredCurrency: CurrencyCode;
  savedAddresses: ShippingAddress[];
}

export async function ensureUserProfile(
  user: User,
  preferredCurrency: CurrencyCode
): Promise<UserProfileDoc> {
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: data.uid,
        displayName: data.displayName || user.displayName || 'PhoneMatch Member',
        email: data.email || user.email || '',
        photoURL: data.photoURL || user.photoURL || '',
        preferredCurrency: data.preferredCurrency === 'USD' ? 'USD' : 'INR',
        savedAddresses: Array.isArray(data.savedAddresses) ? data.savedAddresses : [],
      };
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'User').slice(0, 100);
    const email = (user.email || '').slice(0, 160);
    const photoURL = (user.photoURL || '').slice(0, 500);

    const payload: Record<string, unknown> = {
      uid: user.uid,
      displayName,
      email,
      preferredCurrency,
      savedAddresses: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (photoURL) {
      payload.photoURL = photoURL;
    }

    await setDoc(ref, payload);
    return {
      uid: user.uid,
      displayName,
      email,
      photoURL,
      preferredCurrency,
      savedAddresses: [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function saveUserAddresses(
  uid: string,
  addresses: ShippingAddress[]
): Promise<void> {
  const userPath = `users/${uid}`;
  const trimmed = addresses.slice(0, 5).map((addr) => ({
    id: addr.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'addr_1',
    label: addr.label.trim().slice(0, 40) || 'Home',
    fullName: addr.fullName.trim().slice(0, 100),
    phone: addr.phone.trim().slice(0, 24),
    street: addr.street.trim().slice(0, 200),
    city: addr.city.trim().slice(0, 80),
    state: addr.state.trim().slice(0, 80),
    postalCode: addr.postalCode.trim().slice(0, 16),
    country: addr.country.trim().slice(0, 80),
  }));
  try {
    await updateDoc(doc(db, 'users', uid), {
      savedAddresses: trimmed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function fetchWishlistIds(uid: string): Promise<string[]> {
  const path = `users/${uid}/wishlist`;
  try {
    const q = query(collection(db, 'users', uid, 'wishlist'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data().phoneId as string);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function setWishlistItem(
  uid: string,
  phoneId: string,
  shouldSave: boolean
): Promise<void> {
  const path = `users/${uid}/wishlist/${phoneId}`;
  const ref = doc(db, 'users', uid, 'wishlist', phoneId);
  try {
    if (shouldSave) {
      await setDoc(ref, {
        userId: uid,
        phoneId,
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(ref);
    }
  } catch (error) {
    handleFirestoreError(error, shouldSave ? OperationType.CREATE : OperationType.DELETE, path);
  }
}

export async function fetchSearchHistory(uid: string): Promise<SearchHistoryItem[]> {
  const path = `users/${uid}/searches`;
  try {
    const q = query(
      collection(db, 'users', uid, 'searches'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(15)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const createdDate = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();
      return {
        id: d.id,
        minBudget: Number(data.minBudget),
        maxBudget: Number(data.maxBudget),
        currency: data.currency === 'USD' ? 'USD' : 'INR',
        priority: data.priority as PriorityMode,
        winnerPhoneId: String(data.winnerPhoneId),
        winnerName: String(data.winnerName),
        createdAtLabel: createdDate.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addSearchHistoryEntry(
  uid: string,
  entry: {
    minBudget: number;
    maxBudget: number;
    currency: CurrencyCode;
    priority: PriorityMode;
    winnerPhoneId: string;
    winnerName: string;
  }
): Promise<SearchHistoryItem> {
  const searchId = `srch_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${uid}/searches/${searchId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'searches', searchId), {
      userId: uid,
      minBudget: entry.minBudget,
      maxBudget: entry.maxBudget,
      currency: entry.currency,
      priority: entry.priority,
      winnerPhoneId: entry.winnerPhoneId,
      winnerName: entry.winnerName.slice(0, 120),
      createdAt: serverTimestamp(),
    });
    return {
      id: searchId,
      ...entry,
      createdAtLabel: 'Just now',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserOrders(uid: string): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const createdDate = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();
      return {
        id: d.id,
        orderCode: String(data.orderCode),
        userId: String(data.userId),
        customerName: String(data.customerName),
        customerPhone: String(data.customerPhone),
        customerEmail: String(data.customerEmail),
        shippingAddress: data.shippingAddress,
        items: data.items,
        subtotal: Number(data.subtotal),
        discount: Number(data.discount),
        tax: Number(data.tax),
        total: Number(data.total),
        currency: data.currency === 'USD' ? 'USD' : 'INR',
        promoCode: String(data.promoCode || ''),
        paymentMethod: data.paymentMethod === 'cod' ? 'cod' : 'online',
        paymentDetail: String(data.paymentDetail),
        status: data.status as OrderStatus,
        estimatedDelivery: String(data.estimatedDelivery),
        createdAtLabel: createdDate.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createFirestoreOrder(
  uid: string,
  order: Omit<OrderRecord, 'id' | 'userId' | 'createdAtLabel'>
): Promise<OrderRecord> {
  const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `orders/${orderId}`;
  try {
    await setDoc(doc(db, 'orders', orderId), {
      orderCode: order.orderCode,
      userId: uid,
      customerName: order.customerName.trim().slice(0, 100),
      customerPhone: order.customerPhone.trim().slice(0, 24),
      customerEmail: order.customerEmail.trim().slice(0, 160),
      shippingAddress: {
        street: order.shippingAddress.street.trim().slice(0, 200),
        city: order.shippingAddress.city.trim().slice(0, 80),
        state: order.shippingAddress.state.trim().slice(0, 80),
        postalCode: order.shippingAddress.postalCode.trim().slice(0, 16),
        country: order.shippingAddress.country.trim().slice(0, 80),
      },
      items: order.items.slice(0, 10).map((item) => ({
        phoneId: item.phoneId,
        name: item.name.slice(0, 120),
        brand: item.brand.slice(0, 60),
        variantLabel: item.variantLabel.slice(0, 40),
        colorName: item.colorName.slice(0, 40),
        quantity: Math.min(10, Math.max(1, item.quantity)),
        unitPrice: item.unitPrice,
      })),
      subtotal: order.subtotal,
      discount: order.discount,
      tax: order.tax,
      total: order.total,
      currency: order.currency,
      promoCode: order.promoCode.slice(0, 32),
      paymentMethod: order.paymentMethod,
      paymentDetail: order.paymentDetail.slice(0, 64),
      status: 'Confirmed',
      estimatedDelivery: order.estimatedDelivery.slice(0, 64),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...order,
      id: orderId,
      userId: uid,
      status: 'Confirmed',
      createdAtLabel: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFirestoreOrderStatus(
  orderId: string,
  nextStatus: OrderStatus
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchReviewsForPhone(phoneId: string): Promise<PhoneReviewItem[]> {
  const path = 'reviews';
  try {
    const q = query(
      collection(db, 'reviews'),
      where('phoneId', '==', phoneId),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const dt = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();
      return {
        id: d.id,
        phoneId: String(data.phoneId),
        userId: String(data.userId),
        authorName: String(data.authorName),
        rating: Number(data.rating),
        title: String(data.title),
        comment: String(data.comment),
        verifiedPurchase: Boolean(data.verifiedPurchase),
        dateLabel: dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPhoneReview(
  uid: string,
  authorName: string,
  phoneId: string,
  rating: number,
  title: string,
  comment: string
): Promise<PhoneReviewItem> {
  const reviewId = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `reviews/${reviewId}`;
  try {
    await setDoc(doc(db, 'reviews', reviewId), {
      phoneId,
      userId: uid,
      authorName: authorName.trim().slice(0, 80),
      rating: Math.min(5, Math.max(1, Math.round(rating))),
      title: title.trim().slice(0, 120),
      comment: comment.trim().slice(0, 600),
      verifiedPurchase: true,
      createdAt: serverTimestamp(),
    });
    return {
      id: reviewId,
      phoneId,
      userId: uid,
      authorName: authorName.trim().slice(0, 80),
      rating,
      title: title.trim().slice(0, 120),
      comment: comment.trim().slice(0, 600),
      verifiedPurchase: true,
      dateLabel: 'Just now',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
