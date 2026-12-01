import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type AppLanguage = 'en' | 'bn';

const EN_TO_BN: Record<string, string> = {
  // Brand & Login
  'HisabDesk BD': 'হিসাবডেস্ক বিডি',
  'HisabDesk': 'হিসাবডেস্ক',
  'Orders, expenses & live fund — synced online & offline.': 'অর্ডার, খরচ ও লাইভ ফান্ড — অনলাইন ও অফলাইনে স্বয়ংক্রিয় সিঙ্ক।',
  'Multi-Business': 'একাধিক ব্যবসা',
  'Orders & CSV': 'অর্ডার ও সিএসভি',
  'Live Fund & Baki': 'লাইভ ফান্ড ও বাকি',
  'Offline Ready': 'অফলাইন সাপোর্ট',
  'Continue with Google': 'গুগল দিয়ে লগইন করুন',
  'Signing in...': 'লগইন হচ্ছে...',
  'Private & encrypted under your Google account': 'আপনার গুগল অ্যাকাউন্টে সুরক্ষিত ও এনক্রিপ্টেড',
  'Hi!': 'হ্যালো!',

  // Language & Translator
  'English': 'English',
  'বাংলা': 'বাংলা',
  'EN ⇄ বাংলা Translator': 'ইংরেজি ⇄ বাংলা অনুবাদক',
  'App Language': 'অ্যাপের ভাষা',
  'Quick Translator (EN ⇄ বাংলা)': 'দ্রুত অনুবাদক (EN ⇄ বাংলা)',
  'Type English or Bangla word/phrase...': 'ইংরেজি বা বাংলা শব্দ/বাক্য লিখুন...',
  'Copy': 'কপি করুন',
  'Copied': 'কপি হয়েছে',
  'Common Business Phrases': 'সাধারণ ব্যবসার শব্দ ও বাক্য',
  'Close': 'বন্ধ করুন',

  // PWA Install
  'Install App': 'অ্যাপ ইনস্টল',
  'Install': 'ইনস্টল',
  'Install on iPhone / iPad': 'আইফোন / আইপ্যাডে ইনস্টল করুন',
  'Install HisabDesk App': 'হিসাবডেস্ক অ্যাপ ইনস্টল করুন',
  'Use HisabDesk BD like a mobile app — works offline and online anytime.': 'মোবাইল অ্যাপের মতো ব্যবহার করুন — অফলাইন ও অনলাইনে যেকোনো সময় চলে।',

  // Navigation & App Shell
  'Overview': 'ওভারভিউ',
  'Customer (Order)': 'কাস্টমার (অর্ডার)',
  'Orders': 'অর্ডার',
  'Business Expenses': 'ব্যবসার খরচ',
  'Expenses': 'খরচ',
  'Fund': 'ফান্ড',
  'Business Profiles': 'ব্যবসার প্রোফাইল',
  'Active Business': 'সক্রিয় ব্যবসা',
  'Offline': 'অফলাইন',
  'Syncing': 'সিঙ্ক হচ্ছে',
  'Sign Out': 'সাইন আউট',
  'Loading workspace...': 'ওয়ার্কস্পেস লোড হচ্ছে...',
  'Syncing your business profiles...': 'আপনার ব্যবসার প্রোফাইল সিঙ্ক হচ্ছে...',
  'Offline Mode — Saved locally, syncs when online': 'অফলাইন মোড — ফোনে সেভ হচ্ছে, অনলাইনে সিঙ্ক হবে',
  'Owner': 'মালিক',

  // Overview Dashboard
  'Business Overview': 'ব্যবসার ওভারভিউ',
  'New Order': 'নতুন অর্ডার',
  'Log Expense': 'খরচ যোগ করুন',
  'Add Fund': 'ফান্ড যোগ করুন',
  'All Time': 'সব সময়',
  'Today': 'আজ',
  'Last 7 Days': 'গত ৭ দিন',
  'This Month': 'এই মাস',
  'Custom Range': 'কাস্টম তারিখ',
  'to': 'থেকে',
  'Business CSV': 'ব্যবসার সিএসভি',
  'Available Cash in Fund': 'ফান্ডে মোট নগদ টাকা',
  'After sales & paid expenses': 'বিক্রয় ও পরিশোধিত খরচের পর',
  'Product Sales Revenue': 'পণ্য বিক্রয় আয়',
  'Marketing & Ads Spend': 'মার্কেটিং ও বিজ্ঞাপন খরচ',
  'Fund, Sales & Profit Summary': 'ফান্ড, বিক্রয় ও লাভ-ক্ষতির সারসংক্ষেপ',
  'Live totals combined from Fund, Customer Orders, and Business Expenses': 'ফান্ড, কাস্টমার অর্ডার ও ব্যবসায়িক খরচের লাইভ হিসাব',
  'PROFIT': 'লাভ',
  'LOSS': 'ক্ষতি',
  'BREAK-EVEN': 'সমান-সমান',
  'Manual Fund Added (Net)': 'জমা/উত্তোলন ফান্ড (নিট)',
  'Customer Sales (Revenue)': 'কাস্টমার বিক্রয় (আয়)',
  'Total Cost (Business Expenses)': 'মোট খরচ (ব্যবসার ব্যয়)',
  'Cash in Fund (Fund + Sales − Paid)': 'ফান্ডের নগদ টাকা (ফান্ড + বিক্রয় − খরচ)',
  'Net Fund After All Dues': 'সকল বাকি বাদে নিট ফান্ড',
  'Net Profit / Loss (Sales − Cost)': 'নিট লাভ / ক্ষতি (বিক্রয় − খরচ)',
  'Business Cost Breakdown': 'ব্যবসার খরচের বিশ্লেষণ',
  'Marketing & Ads': 'মার্কেটিং ও বিজ্ঞাপন',
  'Model & Photoshoot': 'মডেল ও ফটোশুট',
  'Packaging, Raw, Rent & Other': 'প্যাকেজিং, কাঁচামাল, ভাড়া ও অন্যান্য',
  'Log business expenses to see the cost breakdown.': 'খরচের বিশ্লেষণ দেখতে ব্যবসার খরচ যোগ করুন।',
  'Category Spend Splits': 'ক্যাটাগরি অনুযায়ী খরচ',
  'No expenses logged in this period.': 'এই সময়ে কোনো খরচ নেই।',
  'BD Payment Channel Splits': 'পেমেন্ট চ্যানেল অনুযায়ী খরচ',
  'No channel activity in this period.': 'এই সময়ে কোনো লেনদেন নেই।',
  'Recent Activity': 'সাম্প্রতিক কার্যক্রম',
  'View All Orders': 'সব অর্ডার দেখুন',
  'No activity yet. Start by recording a customer order, logging an expense, or adding fund capital.': 'এখনো কোনো কার্যক্রম নেই। অর্ডার, খরচ বা ফান্ড যোগ করে শুরু করুন।',

  // Customer (Order)
  'Customers & Orders': 'কাস্টমার ও অর্ডার',
  'Manage BD customer orders, paid/due amounts, outcomes, and CSV exports': 'কাস্টমারের অর্ডার, পরিশোধ ও বাকি টাকা, স্ট্যাটাস এবং সিএসভি পরিচালনা করুন',
  'Saved BD Customers': 'সংরক্ষিত কাস্টমার',
  'Recorded Customer Orders': 'মোট রেকর্ডকৃত অর্ডার',
  'Lifetime Customer Value': 'মোট অর্ডার মূল্য',
  'Customer Paid': 'কাস্টমার পরিশোধ',
  'Customer Due (Baki)': 'কাস্টমার বাকি (বকেয়া)',
  'All Orders': 'সব অর্ডার',
  'Pending': 'পেন্ডিং',
  'Not Received Call': 'কল রিসিভ হয়নি',
  'Rejected / Not Received': 'রিজেক্ট / রিসিভ করেনি',
  'Export Selected CSV': 'নির্বাচিত সিএসভি',
  'Export All CSV': 'সব সিএসভি ডাউনলোড',
  'Add Order': 'অর্ডার যোগ করুন',
  'Search by serial, customer name, phone, district, product...': 'সিরিয়াল, নাম, ফোন, জেলা বা পণ্য দিয়ে খুঁজুন...',
  'Select All': 'সব নির্বাচন করুন',
  'Deselect All': 'সব বাদ দিন',
  'No customer orders found': 'কোনো অর্ডার পাওয়া যায়নি',
  'Record your first BD customer order to start tracking serial #1, #2, #3...': 'সিরিয়াল #১, #২, #৩ থেকে হিসাব রাখতে প্রথম অর্ডার যোগ করুন।',
  'Add First Order': 'প্রথম অর্ডার যোগ করুন',
  'Save Order': 'অর্ডার সেভ করুন',
  'Cancel': 'বাতিল',
  'Edit': 'এডিট',
  'Repeat': 'পুনরায় অর্ডার',
  'Delete': 'মুছে ফেলুন',
  'Confirm Delete': 'মুছে ফেলুন',

  // Business Expenses
  'Track business costs, supplier dues (Baki), receipt photos, and custom categories': 'ব্যবসার খরচ, বাকি (বকেয়া), রসিদের ছবি ও কাস্টম ক্যাটাগরি পরিচালনা করুন',
  'Total Expense': 'মোট খরচ',
  'Total Paid': 'মোট পরিশোধিত',
  'Total Due (Baki)': 'মোট বাকি (বকেয়া)',
  'All Status': 'সব স্ট্যাটাস',
  'Paid': 'পরিশোধিত',
  'Partial Paid': 'আংশিক পরিশোধ',
  'Due': 'বাকি',
  'Full Paid': 'সম্পূর্ণ পরিশোধ',
  'Full Due': 'সম্পূর্ণ বাকি',
  'Categories': 'ক্যাটাগরি',
  'Export CSV': 'সিএসভি ডাউনলোড',
  'Log First Expense': 'প্রথম খরচ যোগ করুন',
  'No expenses found': 'কোনো খরচ পাওয়া যায়নি',
  'Pay Due': 'বাকি দিন',
  'Mark Paid': 'পেইড করুন',
  'Save Expense': 'খরচ সেভ করুন',
  'Update Expense': 'খরচ আপডেট করুন',
  'Search title, description, campaign, model...': 'শিরোনাম, বিবরণ, ক্যাম্পেইন দিয়ে খুঁজুন...',

  // Fund View
  'Business Fund': 'ব্যবসার ফান্ড',
  'Live fund balance after selling products and paying business expenses': 'পণ্য বিক্রয় ও ব্যবসায়িক খরচ পরিশোধের পর বর্তমান ফান্ড ব্যালেন্স',
  'Export Fund CSV': 'ফান্ড সিএসভি',
  'Add / Withdraw Fund': 'ফান্ড জমা / উত্তোলন',
  'Available Money in Fund (After Sales & Paid Expenses)': 'ফান্ডে বর্তমান টাকা (বিক্রয় ও পরিশোধিত খরচের পর)',
  'Net Fund After Unpaid Dues (Baki)': 'সকল বাকি বাদে নিট ফান্ড',
  '+ Product Sales Revenue': '+ পণ্য বিক্রয় আয়',
  '− Paid Expenses': '− পরিশোধিত খরচ',
  '= Fund Cash Balance': '= বর্তমান ফান্ড ব্যালেন্স',
  'All Entries': 'সব এন্ট্রি',
  'Deposits (+)': 'জমা (+)',
  'Withdrawals (-)': 'উত্তোলন (-)',
  'Search fund title, method, note...': 'ফান্ডের নাম, চ্যানেল বা নোট খুঁজুন...',
  'No manual fund entries yet': 'এখনো কোনো ফান্ড এন্ট্রি নেই',
  'Add Opening Fund': 'প্রারম্ভিক ফান্ড যোগ করুন',
  '+ Add to Fund': '+ ফান্ডে জমা দিন',
  '− Withdraw from Fund': '− ফান্ড থেকে উত্তোলন',
  'Save Entry': 'এন্ট্রি সেভ করুন',
  'Saving...': 'সেভ হচ্ছে...',
  'Deposit': 'জমা',
  'Withdraw': 'উত্তোলন',

  // Business Profiles
  'Create separate profiles for each of your businesses and switch anytime.': 'প্রতিটি ব্যবসার জন্য আলাদা প্রোফাইল তৈরি করুন এবং যেকোনো সময় পরিবর্তন করুন।',
  'New Business Profile': 'নতুন ব্যবসার প্রোফাইল',
  'Welcome to HisabDesk BD': 'হিসাবডেস্ক বিডি-তে স্বাগতম',
  'Create your first business profile': 'আপনার প্রথম ব্যবসার প্রোফাইল তৈরি করুন',
  'Each business keeps its own customers, orders, expenses, and fund capital completely separate.': 'প্রতিটি ব্যবসার কাস্টমার, অর্ডার, খরচ ও ফান্ড সম্পূর্ণ আলাদাভাবে সংরক্ষিত থাকে।',
  'Business Name *': 'ব্যবসার নাম *',
  'Business Phone': 'ব্যবসার ফোন',
  'USD to BDT Rate (৳)': 'ডলার থেকে টাকা রেট (৳)',
  'Store Name': 'স্টোরের নাম',
  'Business Type': 'ব্যবসার ধরন',
  'Business Address': 'ব্যবসার ঠিকানা',
  'Create Business & Start': 'ব্যবসা তৈরি করে শুরু করুন',
  'Creating Business...': 'ব্যবসা তৈরি হচ্ছে...',
  'Switch Here': 'এটি চালু করুন',
  'Selected Workspace': 'বর্তমানে চালু',
  'Active': 'সক্রিয়',
  'Create Business': 'ব্যবসা তৈরি করুন',
  'Update Business': 'ব্যবসা আপডেট করুন',
};

const QUICK_PHRASE_DICT: { en: string; bn: string }[] = [
  { en: 'Cash on Delivery', bn: 'ক্যাশ অন ডেলিভারি (হাতে পেয়ে টাকা)' },
  { en: 'Delivery Charge', bn: 'ডেলিভারি চার্জ' },
  { en: 'Order Confirmed', bn: 'অর্ডার কনফার্ম করা হয়েছে' },
  { en: 'Order Pending', bn: 'অর্ডার পেন্ডিং আছে' },
  { en: 'Order Received', bn: 'অর্ডার রিসিভ হয়েছে' },
  { en: 'Rejected / Returned', bn: 'রিজেক্ট / রিটার্ন হয়েছে' },
  { en: 'Call Not Received', bn: 'কাস্টমার কল রিসিভ করেনি' },
  { en: 'Full Paid', bn: 'সম্পূর্ণ টাকা পরিশোধ' },
  { en: 'Partial Paid', bn: 'আংশিক টাকা পরিশোধ' },
  { en: 'Due / Baki', bn: 'বাকি / বকেয়া' },
  { en: 'Available Fund', bn: 'ফান্ডে বর্তমান টাকা' },
  { en: 'Profit', bn: 'লাভ / মুনাফা' },
  { en: 'Loss', bn: 'ক্ষতি / লোকসান' },
  { en: 'Expense', bn: 'খরচ / ব্যয়' },
  { en: 'Customer', bn: 'কাস্টমার / ক্রেতা' },
  { en: 'Product', bn: 'পণ্য' },
  { en: 'Quantity', bn: 'পরিমাণ' },
  { en: 'Price', bn: 'দাম / মূল্য' },
  { en: 'Discount', bn: 'ছাড় / ডিসকাউন্ট' },
  { en: 'Advance Payment', bn: 'অগ্রিম পেমেন্ট' },
  { en: 'Parcel', bn: 'পার্সেল' },
  { en: 'Courier', bn: 'কুরিয়ার' },
  { en: 'Address', bn: 'ঠিকানা' },
  { en: 'Phone Number', bn: 'ফোন নম্বর' },
  { en: 'District', bn: 'জেলা' },
  { en: 'Dhaka', bn: 'ঢাকা' },
  { en: 'Inside Dhaka', bn: 'ঢাকার ভেতরে' },
  { en: 'Outside Dhaka', bn: 'ঢাকার বাইরে' },
  { en: 'bKash', bn: 'বিকাশ' },
  { en: 'Nagad', bn: 'নগদ' },
  { en: 'Rocket', bn: 'রকেট' },
  { en: 'Cash', bn: 'নগদ টাকা (ক্যাশ)' },
  { en: 'Bank Transfer', bn: 'ব্যাংক ট্রান্সফার' },
  { en: 'Facebook Ads', bn: 'ফেসবুক বিজ্ঞাপন (অ্যাডস)' },
  { en: 'Packaging', bn: 'প্যাকেজিং খরচ' },
  { en: 'Rent', bn: 'দোকান/অফিস ভাড়া' },
  { en: 'Salary', bn: 'বেতন' },
  { en: 'Supplier', bn: 'সাপ্লায়ার / পাইকার' },
  { en: 'Receipt', bn: 'রসিদ / ভাউচার' },
  { en: 'Thank you for your order!', bn: 'আপনার অর্ডারের জন্য ধন্যবাদ!' },
  { en: 'Your parcel is on the way.', bn: 'আপনার পার্সেল পাঠানো হয়েছে, পথে আছে।' },
  { en: 'Please keep your phone active for delivery.', bn: 'ডেলিভারির জন্য দয়া করে আপনার ফোন খোলা রাখুন।' },
];

const WORD_DICT_EN_TO_BN: Record<string, string> = {
  hi: 'হ্যালো',
  hello: 'হ্যালো',
  welcome: 'স্বাগতম',
  business: 'ব্যবসা',
  order: 'অর্ডার',
  orders: 'অর্ডারসমূহ',
  customer: 'কাস্টমার',
  customers: 'কাস্টমারগণ',
  expense: 'খরচ',
  expenses: 'খরচসমূহ',
  fund: 'ফান্ড',
  money: 'টাকা',
  taka: 'টাকা',
  price: 'দাম',
  total: 'মোট',
  paid: 'পরিশোধিত',
  due: 'বাকি',
  baki: 'বাকি',
  pending: 'পেন্ডিং',
  received: 'রিসিভড',
  rejected: 'রিজেক্টেড',
  delivery: 'ডেলিভারি',
  charge: 'চার্জ',
  product: 'পণ্য',
  quantity: 'পরিমাণ',
  size: 'সাইজ',
  weight: 'ওজন',
  phone: 'ফোন',
  address: 'ঠিকানা',
  district: 'জেলা',
  zone: 'জোন',
  area: 'এলাকা',
  date: 'তারিখ',
  today: 'আজ',
  month: 'মাস',
  profit: 'লাভ',
  loss: 'ক্ষতি',
  sales: 'বিক্রয়',
  revenue: 'আয়',
  deposit: 'জমা',
  withdraw: 'উত্তোলন',
  save: 'সেভ',
  cancel: 'বাতিল',
  delete: 'মুছুন',
  edit: 'এডিট',
  search: 'খুঁজুন',
  export: 'এক্সপোর্ট',
  download: 'ডাউনলোড',
  online: 'অনলাইন',
  offline: 'অফলাইন',
  thanks: 'ধন্যবাদ',
  thank: 'ধন্যবাদ',
  sorry: 'দুঃখিত',
  please: 'দয়া করে',
  confirm: 'কনফার্ম',
  send: 'পাঠান',
  return: 'রিটার্ন',
  call: 'কল',
  courier: 'কুরিয়ার',
  parcel: 'পার্সেল',
  store: 'দোকান / স্টোর',
  shop: 'দোকান',
  marketing: 'মার্কেটিং',
  ads: 'বিজ্ঞাপন',
  rent: 'ভাড়া',
  salary: 'বেতন',
  receipt: 'রসিদ',
  note: 'নোট',
  notes: 'নোট',
  free: 'ফ্রি',
  yes: 'হ্যাঁ',
  no: 'না',
  good: 'ভালো',
  morning: 'সকাল',
  night: 'রাত',
};

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
  t: (enText: string) => string;
  tr: (enText: string, bnText: string) => string;
  quickTranslate: (input: string) => string;
  phraseSuggestions: { en: string; bn: string }[];
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

const STORAGE_KEY = 'hisabdesk_lang';

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'bn' || saved === 'en') return saved;
    }
    return 'en';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, lang);
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((next: AppLanguage) => setLangState(next), []);
  const toggleLang = useCallback(() => setLangState((prev) => (prev === 'en' ? 'bn' : 'en')), []);

  const t = useCallback(
    (enText: string): string => {
      if (lang === 'en') return enText;
      return EN_TO_BN[enText] || enText;
    },
    [lang]
  );

  const tr = useCallback(
    (enText: string, bnText: string): string => {
      return lang === 'bn' ? bnText : enText;
    },
    [lang]
  );

  const quickTranslate = useCallback((rawInput: string): string => {
    const q = rawInput.trim();
    if (!q) return '';
    const qLower = q.toLowerCase();

    // 1. Exact phrase match (EN -> BN or BN -> EN)
    const phraseMatch = QUICK_PHRASE_DICT.find(
      (p) => p.en.toLowerCase() === qLower || p.bn === q
    );
    if (phraseMatch) {
      return phraseMatch.en.toLowerCase() === qLower ? phraseMatch.bn : phraseMatch.en;
    }

    // 2. UI dictionary match
    if (EN_TO_BN[q]) return EN_TO_BN[q];
    for (const [enKey, bnVal] of Object.entries(EN_TO_BN)) {
      if (enKey.toLowerCase() === qLower) return bnVal;
      if (bnVal === q) return enKey;
    }

    // 3. Partial phrase match
    const containsMatch = QUICK_PHRASE_DICT.find(
      (p) => p.en.toLowerCase().includes(qLower) || p.bn.includes(q)
    );
    if (containsMatch && q.length >= 3) {
      return /[\u0980-\u09FF]/.test(q) ? containsMatch.en : containsMatch.bn;
    }

    // 4. Word-by-word fallback translation (works completely offline!)
    const isBanglaInput = /[\u0980-\u09FF]/.test(q);
    if (isBanglaInput) {
      const words = q.split(/\s+/);
      const reverseEntries = Object.entries(WORD_DICT_EN_TO_BN);
      const translatedWords = words.map((w) => {
        const hit = reverseEntries.find(([, bn]) => bn === w || bn.includes(w));
        return hit ? hit[0] : w;
      });
      const result = translatedWords.join(' ');
      return result !== q ? result : `${q} (Tap a common phrase below or switch app language)`;
    } else {
      const words = q.split(/\s+/);
      let matchedAny = false;
      const translatedWords = words.map((w) => {
        const clean = w.toLowerCase().replace(/[.,!?]/g, '');
        if (WORD_DICT_EN_TO_BN[clean]) {
          matchedAny = true;
          return WORD_DICT_EN_TO_BN[clean];
        }
        return w;
      });
      if (matchedAny) return translatedWords.join(' ');
    }

    return '';
  }, []);

  const contextValue = useMemo(
    () => ({
      lang,
      setLang,
      toggleLang,
      t,
      tr,
      quickTranslate,
      phraseSuggestions: QUICK_PHRASE_DICT,
    }),
    [lang, setLang, toggleLang, t, tr, quickTranslate]
  );

  return (
    <LanguageContext.Provider value={contextValue}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
