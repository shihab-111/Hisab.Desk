import { Timestamp } from 'firebase/firestore';

export type OrderStatus =
  | 'Pending'
  | 'Paid'
  | 'Rejected / Not Received'
  | 'Not Received Call';

export type NumberOption =
  | 'Call / Phone'
  | 'WhatsApp'
  | 'bKash'
  | 'Nagad'
  | 'Rocket'
  | 'Alternate';

export type ItemType = 'parcel' | 'document';

export type CurrencyCode = 'BDT' | 'USD';

export type PaymentStatus = 'Paid' | 'Partial Paid' | 'Due';

export type PaymentMethod =
  | 'bKash'
  | 'Nagad'
  | 'Rocket'
  | 'Bank Transfer'
  | 'Cash'
  | 'Card';

export type FundEntryType = 'Deposit' | 'Withdraw';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  activeBusinessId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BusinessProfile {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  address: string;
  defaultStoreName: string;
  category: string;
  usdToBdtRate: number;
  nextOrderSerial: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CustomerOrder {
  id: string;
  ownerId: string;
  businessId: string;
  serialNumber: number;
  orderDate: string;
  customerName: string;
  phone: string;
  numberOption: NumberOption;
  district: string;
  zone: string;
  area: string;
  address: string;
  productId: string;
  productName: string;
  productSize: string;
  itemType: ItemType;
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
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BusinessExpense {
  id: string;
  ownerId: string;
  businessId: string;
  title: string;
  description: string;
  category: string;
  expenseDate: string;
  currency: CurrencyCode;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  totalAmountBdt: number;
  paymentStatus: PaymentStatus;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: PaymentMethod;
  adAccountId: string;
  campaignName: string;
  partnerAgency: string;
  modelName: string;
  photographerName: string;
  studioName: string;
  receiptImages: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ExpenseCategory {
  id: string;
  ownerId: string;
  businessId: string;
  name: string;
  photoUrl: string;
  defaultQuantity: number;
  defaultUnitPrice: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FundEntry {
  id: string;
  ownerId: string;
  businessId: string;
  entryType: FundEntryType;
  title: string;
  amount: number;
  paymentMethod: PaymentMethod;
  fundDate: string;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const ORDER_STATUSES: OrderStatus[] = [
  'Paid',
  'Pending',
  'Not Received Call',
  'Rejected / Not Received',
];

export const NUMBER_OPTIONS: NumberOption[] = [
  'Call / Phone',
  'WhatsApp',
  'bKash',
  'Nagad',
  'Rocket',
  'Alternate',
];

export const DELIVERY_CHARGE_PRESETS = [0, 60, 70, 80, 120, 130, 150];

export const PRODUCT_SIZE_PRESETS = ['S', 'M', 'L', 'XL', 'XXL', 'Free Size'];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'bKash',
  'Nagad',
  'Rocket',
  'Bank Transfer',
  'Cash',
  'Card',
];

export const BUILTIN_EXPENSE_CATEGORIES = [
  'Meta/Facebook Ads',
  'Marketing & Promo',
  'Photoshoot/Model',
  'Packaging/Operations',
  'Raw Materials',
  'Rent/Utilities',
] as const;

export const BD_DISTRICTS = [
  'Dhaka',
  'Chattogram',
  'Gazipur',
  'Narayanganj',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Barishal',
  'Rangpur',
  'Mymensingh',
  'Cumilla',
  'Bogura',
  'Cox\'s Bazar',
  'Jessore',
  'Tangail',
  'Savar',
];

export type ActiveTab =
  | 'overview'
  | 'orders'
  | 'expenses'
  | 'fund'
  | 'businesses';

export type PeriodFilter = 'all' | 'today' | '7d' | 'month' | 'custom';
