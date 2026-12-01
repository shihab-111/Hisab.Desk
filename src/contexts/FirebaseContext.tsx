import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { generateFirestoreId, getDhakaDateString } from '../lib/utils';
import {
  BusinessExpense,
  BusinessProfile,
  CustomerOrder,
  ExpenseCategory,
  FundEntry,
  FundEntryType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  UserProfile,
} from '../types';

interface BusinessInput {
  name: string;
  phone: string;
  address: string;
  defaultStoreName: string;
  category: string;
  usdToBdtRate: number;
}

export interface OrderInput {
  orderDate: string;
  customerName: string;
  phone: string;
  numberOption: CustomerOrder['numberOption'];
  district: string;
  zone: string;
  area: string;
  address: string;
  productId: string;
  productName: string;
  productSize: string;
  itemType: CustomerOrder['itemType'];
  weight: number;
  storeName: string;
  merchantOrderId: string;
  quantity: number;
  unitPrice: number;
  deliveryCharge: number;
  totalSpent: number;
  paidAmount: number;
  dueAmount: number;
  status: OrderStatus;
  pathaoDispatched: boolean;
  notes: string;
}

export interface ExpenseInput {
  title: string;
  description: string;
  category: string;
  expenseDate: string;
  currency: BusinessExpense['currency'];
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  totalAmountBdt: number;
  paymentStatus: PaymentStatus;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: BusinessExpense['paymentMethod'];
  adAccountId: string;
  campaignName: string;
  partnerAgency: string;
  modelName: string;
  photographerName: string;
  studioName: string;
  receiptImages: string[];
}

export interface ExpenseCategoryInput {
  name: string;
  photoUrl: string;
  defaultQuantity: number;
  defaultUnitPrice: number;
}

export interface FundInput {
  entryType: FundEntryType;
  title: string;
  amount: number;
  paymentMethod: PaymentMethod;
  fundDate: string;
  notes: string;
}

interface FirebaseContextValue {
  user: User | null;
  authLoading: boolean;
  dataLoading: boolean;
  isOnline: boolean;
  hasPendingSync: boolean;
  userProfile: UserProfile | null;
  businesses: BusinessProfile[];
  activeBusiness: BusinessProfile | null;
  orders: CustomerOrder[];
  expenses: BusinessExpense[];
  expenseCategories: ExpenseCategory[];
  funds: FundEntry[];
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  selectBusiness: (businessId: string) => Promise<void>;
  createBusiness: (input: BusinessInput) => Promise<string>;
  updateBusiness: (businessId: string, input: BusinessInput) => Promise<void>;
  deleteBusiness: (businessId: string) => Promise<void>;
  createOrder: (input: OrderInput) => Promise<CustomerOrder>;
  updateOrder: (orderId: string, input: OrderInput) => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  payOrderDue: (order: CustomerOrder, addPaymentAmount: number) => Promise<void>;
  markOrderPaid: (order: CustomerOrder) => Promise<void>;
  markOrderPathaoDispatched: (orderId: string) => Promise<void>;
  deleteOrder: (orderId: string) => Promise<void>;
  createExpense: (input: ExpenseInput) => Promise<void>;
  updateExpense: (expenseId: string, input: ExpenseInput) => Promise<void>;
  payExpenseDue: (expense: BusinessExpense, addPaymentAmount: number) => Promise<void>;
  markExpensePaid: (expense: BusinessExpense) => Promise<void>;
  deleteExpense: (expenseId: string) => Promise<void>;
  createExpenseCategory: (input: ExpenseCategoryInput) => Promise<void>;
  deleteExpenseCategory: (categoryId: string) => Promise<void>;
  createFundEntry: (input: FundInput) => Promise<void>;
  updateFundEntry: (fundId: string, input: FundInput) => Promise<void>;
  deleteFundEntry: (fundId: string) => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export function useAppData(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useAppData must be used inside FirebaseProvider');
  }
  return ctx;
}

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingFlags, setPendingFlags] = useState<Record<string, boolean>>({});

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [businesses, setBusinesses] = useState<BusinessProfile[]>([]);
  const [activeBusinessId, setActiveBusinessId] = useState<string>(() => {
    return localStorage.getItem('hisabdesk_active_business_id') || '';
  });

  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [expenses, setExpenses] = useState<BusinessExpense[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>([]);
  const [funds, setFunds] = useState<FundEntry[]>([]);

  const activeBusinessIdRef = useRef(activeBusinessId);
  activeBusinessIdRef.current = activeBusinessId;
  const ordersRef = useRef(orders);
  ordersRef.current = orders;

  const setPending = useCallback((key: string, value: boolean) => {
    setPendingFlags((prev) => (prev[key] === value ? prev : { ...prev, [key]: value }));
  }, []);

  const hasPendingSync = useMemo(
    () => Object.values(pendingFlags).some(Boolean),
    [pendingFlags]
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setUserProfile(null);
        setBusinesses([]);
        setOrders([]);
        setExpenses([]);
        setExpenseCategories([]);
        setFunds([]);
        setAuthLoading(false);
        return;
      }

      try {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const newProfile = {
            uid: firebaseUser.uid,
            email: (firebaseUser.email || '').slice(0, 200),
            displayName: (firebaseUser.displayName || 'Business Owner').slice(0, 120),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newProfile);
        }
      } catch (error) {
        console.warn('User profile bootstrap note:', error);
      }
      setAuthLoading(false);
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    const path = `users/${user.uid}`;
    const unsub = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setUserProfile(data);
          if (data.activeBusinessId && !activeBusinessIdRef.current) {
            setActiveBusinessId(data.activeBusinessId);
            localStorage.setItem('hisabdesk_active_business_id', data.activeBusinessId);
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, path)
    );
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setDataLoading(true);
    const q = query(collection(db, 'businesses'), where('ownerId', '==', user.uid));
    const unsub = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        setPending('businesses', snapshot.metadata.hasPendingWrites);
        const list: BusinessProfile[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BusinessProfile, 'id'>),
        }));
        list.sort((a, b) => a.name.localeCompare(b.name));
        setBusinesses(list);

        const currentId = activeBusinessIdRef.current;
        if (list.length > 0) {
          const stored = localStorage.getItem('hisabdesk_active_business_id');
          const validStored = list.find((b) => b.id === stored);
          const validCurrent = list.find((b) => b.id === currentId);
          const chosen = validCurrent || validStored || list[0];
          if (chosen && chosen.id !== currentId) {
            setActiveBusinessId(chosen.id);
            localStorage.setItem('hisabdesk_active_business_id', chosen.id);
          }
        } else {
          setActiveBusinessId('');
        }
        setDataLoading(false);
      },
      (err) => {
        setDataLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'businesses');
      }
    );
    return () => unsub();
  }, [user, setPending]);

  const activeBusiness = useMemo(
    () => businesses.find((b) => b.id === activeBusinessId) || null,
    [businesses, activeBusinessId]
  );

  useEffect(() => {
    if (!user || !activeBusinessId) {
      setOrders([]);
      setExpenses([]);
      setExpenseCategories([]);
      setFunds([]);
      return;
    }

    const ordersPath = `businesses/${activeBusinessId}/orders`;
    const expensesPath = `businesses/${activeBusinessId}/expenses`;
    const catsPath = `businesses/${activeBusinessId}/expenseCategories`;
    const fundsPath = `businesses/${activeBusinessId}/funds`;

    const unsubOrders = onSnapshot(
      query(collection(db, ordersPath), where('ownerId', '==', user.uid)),
      { includeMetadataChanges: true },
      (snap) => {
        setPending('orders', snap.metadata.hasPendingWrites);
        const list: CustomerOrder[] = snap.docs.map((d) => {
          const raw = d.data() as Omit<CustomerOrder, 'id' | 'status'> & { status: string };
          const normalizedStatus: OrderStatus =
            raw.status === 'Order Received' ? 'Paid' : (raw.status as OrderStatus);
          const total = Math.max(0, Number(raw.totalSpent) || 0);
          const paid =
            typeof raw.paidAmount === 'number'
              ? Math.min(total, Math.max(0, raw.paidAmount))
              : normalizedStatus === 'Paid'
                ? total
                : 0;
          const due =
            typeof raw.dueAmount === 'number'
              ? Math.max(0, raw.dueAmount)
              : normalizedStatus === 'Rejected / Not Received'
                ? 0
                : Math.max(0, Math.round((total - paid) * 100) / 100);
          return {
            ...raw,
            id: d.id,
            status: normalizedStatus,
            paidAmount: paid,
            dueAmount: due,
          };
        });
        list.sort((a, b) => (b.serialNumber || 0) - (a.serialNumber || 0));
        setOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, ordersPath)
    );

    const unsubExpenses = onSnapshot(
      query(collection(db, expensesPath), where('ownerId', '==', user.uid)),
      { includeMetadataChanges: true },
      (snap) => {
        setPending('expenses', snap.metadata.hasPendingWrites);
        const list: BusinessExpense[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BusinessExpense, 'id'>),
        }));
        list.sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
        setExpenses(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, expensesPath)
    );

    const unsubCats = onSnapshot(
      query(collection(db, catsPath), where('ownerId', '==', user.uid)),
      { includeMetadataChanges: true },
      (snap) => {
        setPending('cats', snap.metadata.hasPendingWrites);
        const list: ExpenseCategory[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ExpenseCategory, 'id'>),
        }));
        list.sort((a, b) => a.name.localeCompare(b.name));
        setExpenseCategories(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, catsPath)
    );

    const unsubFunds = onSnapshot(
      query(collection(db, fundsPath), where('ownerId', '==', user.uid)),
      { includeMetadataChanges: true },
      (snap) => {
        setPending('funds', snap.metadata.hasPendingWrites);
        const list: FundEntry[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FundEntry, 'id'>),
        }));
        list.sort((a, b) => b.fundDate.localeCompare(a.fundDate));
        setFunds(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, fundsPath)
    );

    return () => {
      unsubOrders();
      unsubExpenses();
      unsubCats();
      unsubFunds();
    };
  }, [user, activeBusinessId, setPending]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const selectBusiness = useCallback(
    async (businessId: string) => {
      setActiveBusinessId(businessId);
      localStorage.setItem('hisabdesk_active_business_id', businessId);
      if (user) {
        const path = `users/${user.uid}`;
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            activeBusinessId: businessId,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      }
    },
    [user]
  );

  const createBusiness = useCallback(
    async (input: BusinessInput): Promise<string> => {
      if (!user) throw new Error('Must be signed in');
      const id = generateFirestoreId('biz');
      const path = `businesses/${id}`;
      try {
        await setDoc(doc(db, 'businesses', id), {
          ownerId: user.uid,
          name: input.name.trim().slice(0, 120),
          phone: input.phone.trim().slice(0, 32),
          address: input.address.trim().slice(0, 300),
          defaultStoreName: (input.defaultStoreName || input.name).trim().slice(0, 100),
          category: (input.category || 'Retail / E-Commerce').trim().slice(0, 80),
          usdToBdtRate: Math.max(1, Math.min(10000, Number(input.usdToBdtRate) || 120)),
          nextOrderSerial: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await selectBusiness(id);
        return id;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, selectBusiness]
  );

  const updateBusiness = useCallback(
    async (businessId: string, input: BusinessInput) => {
      if (!user) return;
      const path = `businesses/${businessId}`;
      try {
        await updateDoc(doc(db, 'businesses', businessId), {
          name: input.name.trim().slice(0, 120),
          phone: input.phone.trim().slice(0, 32),
          address: input.address.trim().slice(0, 300),
          defaultStoreName: (input.defaultStoreName || input.name).trim().slice(0, 100),
          category: (input.category || 'Retail / E-Commerce').trim().slice(0, 80),
          usdToBdtRate: Math.max(1, Math.min(10000, Number(input.usdToBdtRate) || 120)),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user]
  );

  const deleteBusiness = useCallback(
    async (businessId: string) => {
      if (!user) return;
      const path = `businesses/${businessId}`;
      try {
        const subNames = ['orders', 'expenses', 'expenseCategories', 'funds'];
        for (const sub of subNames) {
          const snap = await getDocs(
            query(collection(db, 'businesses', businessId, sub), where('ownerId', '==', user.uid))
          );
          if (!snap.empty) {
            const batch = writeBatch(db);
            snap.docs.forEach((d) => batch.delete(d.ref));
            await batch.commit();
          }
        }
        await deleteDoc(doc(db, 'businesses', businessId));
        if (activeBusinessId === businessId) {
          localStorage.removeItem('hisabdesk_active_business_id');
          setActiveBusinessId('');
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, activeBusinessId]
  );

  const createOrder = useCallback(
    async (input: OrderInput): Promise<CustomerOrder> => {
      if (!user || !activeBusiness) throw new Error('Select a business first');
      const maxExisting = ordersRef.current.reduce(
        (m, o) => Math.max(m, o.serialNumber || 0),
        0
      );
      const serialNumber = Math.max(activeBusiness.nextOrderSerial || 1, maxExisting + 1);
      const id = generateFirestoreId('ord');
      const path = `businesses/${activeBusiness.id}/orders/${id}`;
      const qty = Math.max(1, Math.round(Number(input.quantity) || 1));
      const unitPrice = Math.max(0, Number(input.unitPrice) || 0);
      const deliveryCharge = Math.max(0, Number(input.deliveryCharge) || 0);
      const totalSpent = qty * unitPrice + deliveryCharge;
      const paidAmount =
        input.status === 'Paid'
          ? totalSpent
          : input.status === 'Rejected / Not Received'
            ? 0
            : Math.min(totalSpent, Math.max(0, Math.round((Number(input.paidAmount) || 0) * 100) / 100));
      const dueAmount =
        input.status === 'Rejected / Not Received'
          ? 0
          : Math.max(0, Math.round((totalSpent - paidAmount) * 100) / 100);
      const merchantOrderId =
        input.merchantOrderId.trim() || `ORD-${String(serialNumber).padStart(4, '0')}`;

      const payload = {
        ownerId: user.uid,
        businessId: activeBusiness.id,
        serialNumber,
        orderDate: input.orderDate || getDhakaDateString(),
        customerName: input.customerName.trim().slice(0, 120),
        phone: input.phone.trim().slice(0, 30),
        numberOption: input.numberOption,
        district: input.district.trim().slice(0, 80),
        zone: input.zone.trim().slice(0, 80),
        area: input.area.trim().slice(0, 80),
        address: input.address.trim().slice(0, 400),
        productId: input.productId.trim().slice(0, 128),
        productName: input.productName.trim().slice(0, 160),
        productSize: input.productSize.trim().slice(0, 40),
        itemType: input.itemType,
        weight: Math.max(0, Number(input.weight) || 0),
        storeName: input.storeName.trim().slice(0, 100),
        merchantOrderId: merchantOrderId.slice(0, 80),
        quantity: qty,
        unitPrice,
        deliveryCharge,
        totalSpent,
        paidAmount,
        dueAmount,
        status: input.status,
        pathaoDispatched: Boolean(input.pathaoDispatched),
        notes: input.notes.trim().slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'businesses', activeBusiness.id, 'orders', id), payload);
        await updateDoc(doc(db, 'businesses', activeBusiness.id), {
          nextOrderSerial: serialNumber + 1,
          updatedAt: serverTimestamp(),
        });
        return { id, ...payload } as unknown as CustomerOrder;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, activeBusiness]
  );

  const updateOrder = useCallback(
    async (orderId: string, input: OrderInput) => {
      if (!user || !activeBusiness) return;
      const path = `businesses/${activeBusiness.id}/orders/${orderId}`;
      const qty = Math.max(1, Math.round(Number(input.quantity) || 1));
      const unitPrice = Math.max(0, Number(input.unitPrice) || 0);
      const deliveryCharge = Math.max(0, Number(input.deliveryCharge) || 0);
      const totalSpent = qty * unitPrice + deliveryCharge;
      const paidAmount =
        input.status === 'Paid'
          ? totalSpent
          : input.status === 'Rejected / Not Received'
            ? 0
            : Math.min(totalSpent, Math.max(0, Math.round((Number(input.paidAmount) || 0) * 100) / 100));
      const dueAmount =
        input.status === 'Rejected / Not Received'
          ? 0
          : Math.max(0, Math.round((totalSpent - paidAmount) * 100) / 100);

      try {
        await updateDoc(doc(db, 'businesses', activeBusiness.id, 'orders', orderId), {
          orderDate: input.orderDate || getDhakaDateString(),
          customerName: input.customerName.trim().slice(0, 120),
          phone: input.phone.trim().slice(0, 30),
          numberOption: input.numberOption,
          district: input.district.trim().slice(0, 80),
          zone: input.zone.trim().slice(0, 80),
          area: input.area.trim().slice(0, 80),
          address: input.address.trim().slice(0, 400),
          productId: input.productId.trim().slice(0, 128),
          productName: input.productName.trim().slice(0, 160),
          productSize: input.productSize.trim().slice(0, 40),
          itemType: input.itemType,
          weight: Math.max(0, Number(input.weight) || 0),
          storeName: input.storeName.trim().slice(0, 100),
          merchantOrderId: input.merchantOrderId.trim().slice(0, 80),
          quantity: qty,
          unitPrice,
          deliveryCharge,
          totalSpent,
          paidAmount,
          dueAmount,
          status: input.status,
          pathaoDispatched: Boolean(input.pathaoDispatched),
          notes: input.notes.trim().slice(0, 500),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, activeBusiness]
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus) => {
      if (!user || !activeBusiness) return;
      const path = `businesses/${activeBusiness.id}/orders/${orderId}`;
      const existingOrder = ordersRef.current.find((o) => o.id === orderId);
      const total = existingOrder?.totalSpent || 0;
      let paidAmount = existingOrder?.paidAmount || 0;
      let dueAmount = existingOrder?.dueAmount ?? total;

      if (status === 'Paid') {
        paidAmount = total;
        dueAmount = 0;
      } else if (status === 'Rejected / Not Received') {
        paidAmount = 0;
        dueAmount = 0;
      } else if (existingOrder?.status === 'Paid') {
        paidAmount = 0;
        dueAmount = total;
      } else {
        paidAmount = Math.min(total, Math.max(0, paidAmount));
        dueAmount = Math.max(0, Math.round((total - paidAmount) * 100) / 100);
      }

      try {
        await updateDoc(doc(db, 'businesses', activeBusiness.id, 'orders', orderId), {
          status,
          paidAmount,
          dueAmount,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, activeBusiness]
  );

  const payOrderDue = useCallback(
    async (order: CustomerOrder, addPaymentAmount: number) => {
      if (!user || !activeBusiness) return;
      const path = `businesses/${activeBusiness.id}/orders/${order.id}`;
      const paid = Math.min(
        order.totalSpent,
        Math.round(((order.paidAmount || 0) + Math.max(0, addPaymentAmount)) * 100) / 100
      );
      const due = Math.max(0, Math.round((order.totalSpent - paid) * 100) / 100);
      const status: OrderStatus =
        due <= 0.01
          ? 'Paid'
          : order.status === 'Rejected / Not Received'
            ? 'Pending'
            : order.status;
      try {
        await updateDoc(doc(db, 'businesses', activeBusiness.id, 'orders', order.id), {
          paidAmount: paid,
          dueAmount: due,
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, activeBusiness]
  );

  const markOrderPaid = useCallback(
    async (order: CustomerOrder) => {
      if (!user || !activeBusiness) return;
      const path = `businesses/${activeBusiness.id}/orders/${order.id}`;
      try {
        await updateDoc(doc(db, 'businesses', activeBusiness.id, 'orders', order.id), {
          paidAmount: order.totalSpent,
          dueAmount: 0,
          status: 'Paid',
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, activeBusiness]
  );

  const markOrderPathaoDispatched = useCallback(
    async (orderId: string) => {
      if (!user || !activeBusiness) return;
      const path = `businesses/${activeBusiness.id}/orders/${orderId}`;
      try {
        await updateDoc(doc(db, 'businesses', activeBusiness.id, 'orders', orderId), {
          pathaoDispatched: true,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, activeBusiness]
  );

  const deleteOrder = useCallback(
    async (orderId: string) => {
      if (!user || !activeBusiness) return;
      const path = `businesses/${activeBusiness.id}/orders/${orderId}`;
      try {
        await deleteDoc(doc(db, 'businesses', activeBusiness.id, 'orders', orderId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, activeBusiness]
  );

  const createExpense = useCallback(
    async (input: ExpenseInput) => {
      if (!user || !activeBusiness) return;
      const id = generateFirestoreId('exp');
      const path = `businesses/${activeBusiness.id}/expenses/${id}`;
      try {
        await setDoc(doc(db, 'businesses', activeBusiness.id, 'expenses', id), {
          ownerId: user.uid,
          businessId: activeBusiness.id,
          title: input.title.trim().slice(0, 160),
          description: input.description.trim().slice(0, 600),
          category: input.category.trim().slice(0, 80),
          expenseDate: input.expenseDate || getDhakaDateString(),
          currency: input.currency,
          quantity: Math.max(1, Number(input.quantity) || 1),
          unitPrice: Math.max(0, Number(input.unitPrice) || 0),
          totalAmount: Math.max(0, Number(input.totalAmount) || 0),
          totalAmountBdt: Math.max(0, Number(input.totalAmountBdt) || 0),
          paymentStatus: input.paymentStatus,
          paidAmount: Math.max(0, Number(input.paidAmount) || 0),
          dueAmount: Math.max(0, Number(input.dueAmount) || 0),
          paymentMethod: input.paymentMethod,
          adAccountId: input.adAccountId.trim().slice(0, 100),
          campaignName: input.campaignName.trim().slice(0, 160),
          partnerAgency: input.partnerAgency.trim().slice(0, 160),
          modelName: input.modelName.trim().slice(0, 120),
          photographerName: input.photographerName.trim().slice(0, 120),
          studioName: input.studioName.trim().slice(0, 120),
          receiptImages: input.receiptImages.slice(0, 10),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, activeBusiness]
  );

  const updateExpense = useCallback(
    async (expenseId: string, input: ExpenseInput) => {
      if (!user || !activeBusiness) return;
      const path = `businesses/${activeBusiness.id}/expenses/${expenseId}`;
      try {
        await updateDoc(doc(db, 'businesses', activeBusiness.id, 'expenses', expenseId), {
          title: input.title.trim().slice(0, 160),
          description: input.description.trim().slice(0, 600),
          category: input.category.trim().slice(0, 80),
          expenseDate: input.expenseDate || getDhakaDateString(),
          currency: input.currency,
          quantity: Math.max(1, Number(input.quantity) || 1),
          unitPrice: Math.max(0, Number(input.unitPrice) || 0),
          totalAmount: Math.max(0, Number(input.totalAmount) || 0),
          totalAmountBdt: Math.max(0, Number(input.totalAmountBdt) || 0),
          paymentStatus: input.paymentStatus,
          paidAmount: Math.max(0, Number(input.paidAmount) || 0),
          dueAmount: Math.max(0, Number(input.dueAmount) || 0),
          paymentMethod: input.paymentMethod,
          adAccountId: input.adAccountId.trim().slice(0, 100),
          campaignName: input.campaignName.trim().slice(0, 160),
          partnerAgency: input.partnerAgency.trim().slice(0, 160),
          modelName: input.modelName.trim().slice(0, 120),
          photographerName: input.photographerName.trim().slice(0, 120),
          studioName: input.studioName.trim().slice(0, 120),
          receiptImages: input.receiptImages.slice(0, 10),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, activeBusiness]
  );

  const payExpenseDue = useCallback(
    async (expense: BusinessExpense, addPaymentAmount: number) => {
      if (!user || !activeBusiness) return;
      const path = `businesses/${activeBusiness.id}/expenses/${expense.id}`;
      const newPaid = Math.min(
        expense.totalAmountBdt,
        expense.paidAmount + Math.max(0, addPaymentAmount)
      );
      const newDue = Math.max(0, expense.totalAmountBdt - newPaid);
      const newStatus: PaymentStatus =
        newDue <= 0.01 ? 'Paid' : newPaid > 0 ? 'Partial Paid' : 'Due';

      try {
        await updateDoc(doc(db, 'businesses', activeBusiness.id, 'expenses', expense.id), {
          paymentStatus: newStatus,
          paidAmount: Math.round(newPaid * 100) / 100,
          dueAmount: Math.round(newDue * 100) / 100,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, activeBusiness]
  );

  const markExpensePaid = useCallback(
    async (expense: BusinessExpense) => {
      if (!user || !activeBusiness) return;
      const path = `businesses/${activeBusiness.id}/expenses/${expense.id}`;
      try {
        await updateDoc(doc(db, 'businesses', activeBusiness.id, 'expenses', expense.id), {
          paymentStatus: 'Paid',
          paidAmount: expense.totalAmountBdt,
          dueAmount: 0,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, activeBusiness]
  );

  const deleteExpense = useCallback(
    async (expenseId: string) => {
      if (!user || !activeBusiness) return;
      const path = `businesses/${activeBusiness.id}/expenses/${expenseId}`;
      try {
        await deleteDoc(doc(db, 'businesses', activeBusiness.id, 'expenses', expenseId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, activeBusiness]
  );

  const createExpenseCategory = useCallback(
    async (input: ExpenseCategoryInput) => {
      if (!user || !activeBusiness) return;
      const id = generateFirestoreId('cat');
      const path = `businesses/${activeBusiness.id}/expenseCategories/${id}`;
      try {
        await setDoc(doc(db, 'businesses', activeBusiness.id, 'expenseCategories', id), {
          ownerId: user.uid,
          businessId: activeBusiness.id,
          name: input.name.trim().slice(0, 80),
          photoUrl: input.photoUrl.slice(0, 120000),
          defaultQuantity: Math.max(1, Number(input.defaultQuantity) || 1),
          defaultUnitPrice: Math.max(0, Number(input.defaultUnitPrice) || 0),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, activeBusiness]
  );

  const deleteExpenseCategory = useCallback(
    async (categoryId: string) => {
      if (!user || !activeBusiness) return;
      const path = `businesses/${activeBusiness.id}/expenseCategories/${categoryId}`;
      try {
        await deleteDoc(
          doc(db, 'businesses', activeBusiness.id, 'expenseCategories', categoryId)
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, activeBusiness]
  );

  const createFundEntry = useCallback(
    async (input: FundInput) => {
      if (!user || !activeBusiness) return;
      const id = generateFirestoreId('fnd');
      const path = `businesses/${activeBusiness.id}/funds/${id}`;
      try {
        await setDoc(doc(db, 'businesses', activeBusiness.id, 'funds', id), {
          ownerId: user.uid,
          businessId: activeBusiness.id,
          entryType: input.entryType,
          title: input.title.trim().slice(0, 160),
          amount: Math.max(0, Number(input.amount) || 0),
          paymentMethod: input.paymentMethod,
          fundDate: input.fundDate || getDhakaDateString(),
          notes: input.notes.trim().slice(0, 400),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, activeBusiness]
  );

  const updateFundEntry = useCallback(
    async (fundId: string, input: FundInput) => {
      if (!user || !activeBusiness) return;
      const path = `businesses/${activeBusiness.id}/funds/${fundId}`;
      try {
        await updateDoc(doc(db, 'businesses', activeBusiness.id, 'funds', fundId), {
          entryType: input.entryType,
          title: input.title.trim().slice(0, 160),
          amount: Math.max(0, Number(input.amount) || 0),
          paymentMethod: input.paymentMethod,
          fundDate: input.fundDate || getDhakaDateString(),
          notes: input.notes.trim().slice(0, 400),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, activeBusiness]
  );

  const deleteFundEntry = useCallback(
    async (fundId: string) => {
      if (!user || !activeBusiness) return;
      const path = `businesses/${activeBusiness.id}/funds/${fundId}`;
      try {
        await deleteDoc(doc(db, 'businesses', activeBusiness.id, 'funds', fundId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, activeBusiness]
  );

  const value = useMemo<FirebaseContextValue>(
    () => ({
      user,
      authLoading,
      dataLoading,
      isOnline,
      hasPendingSync,
      userProfile,
      businesses,
      activeBusiness,
      orders,
      expenses,
      expenseCategories,
      funds,
      signInWithGoogle,
      signOutUser,
      selectBusiness,
      createBusiness,
      updateBusiness,
      deleteBusiness,
      createOrder,
      updateOrder,
      updateOrderStatus,
      payOrderDue,
      markOrderPaid,
      markOrderPathaoDispatched,
      deleteOrder,
      createExpense,
      updateExpense,
      payExpenseDue,
      markExpensePaid,
      deleteExpense,
      createExpenseCategory,
      deleteExpenseCategory,
      createFundEntry,
      updateFundEntry,
      deleteFundEntry,
    }),
    [
      user,
      authLoading,
      dataLoading,
      isOnline,
      hasPendingSync,
      userProfile,
      businesses,
      activeBusiness,
      orders,
      expenses,
      expenseCategories,
      funds,
      signInWithGoogle,
      signOutUser,
      selectBusiness,
      createBusiness,
      updateBusiness,
      deleteBusiness,
      createOrder,
      updateOrder,
      updateOrderStatus,
      payOrderDue,
      markOrderPaid,
      markOrderPathaoDispatched,
      deleteOrder,
      createExpense,
      updateExpense,
      payExpenseDue,
      markExpensePaid,
      deleteExpense,
      createExpenseCategory,
      deleteExpenseCategory,
      createFundEntry,
      updateFundEntry,
      deleteFundEntry,
    ]
  );

  return <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>;
}
