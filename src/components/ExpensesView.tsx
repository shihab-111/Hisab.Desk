import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FolderCog,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { ExpenseInput, useAppData } from '../contexts/FirebaseContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ModalPortal } from './ModalPortal';
import {
  compressImageToDataUrl,
  downloadCsvFile,
  formatBDT,
  formatMoney,
  getDhakaDateString,
  isDateInPeriod,
} from '../lib/utils';
import {
  BUILTIN_EXPENSE_CATEGORIES,
  BusinessExpense,
  CurrencyCode,
  PAYMENT_METHODS,
  PaymentMethod,
  PaymentStatus,
  PeriodFilter,
} from '../types';

interface ExpensesViewProps {
  openNewTrigger?: number;
  onConsumeNewTrigger?: () => void;
}

type PaymentFilter = 'All' | PaymentStatus;

export function ExpensesView({
  openNewTrigger = 0,
  onConsumeNewTrigger,
}: ExpensesViewProps) {
  const {
    activeBusiness,
    expenses,
    expenseCategories,
    createExpense,
    updateExpense,
    payExpenseDue,
    markExpensePaid,
    deleteExpense,
    createExpenseCategory,
    deleteExpenseCategory,
  } = useAppData();
  const { t, tr } = useLanguage();

  const usdRate = activeBusiness?.usdToBdtRate || 120;

  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [customStart, setCustomStart] = useState(() => getDhakaDateString(-30));
  const [customEnd, setCustomEnd] = useState(() => getDhakaDateString());
  const [statusFilter, setStatusFilter] = useState<PaymentFilter>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);

  const [showForm, setShowForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState<BusinessExpense | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Pay Due mini modal
  const [payDueTarget, setPayDueTarget] = useState<BusinessExpense | null>(null);
  const [payDueInput, setPayDueInput] = useState('');

  // Lightbox for receipt images
  const [lightboxImages, setLightboxImages] = useState<string[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  // Manage Custom Categories modal
  const [showCatModal, setShowCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatQty, setNewCatQty] = useState('1');
  const [newCatPrice, setNewCatPrice] = useState('0');
  const [newCatPhoto, setNewCatPhoto] = useState('');
  const [catError, setCatError] = useState('');

  // Delete confirm
  const [confirmDeleteExp, setConfirmDeleteExp] = useState<BusinessExpense | null>(null);

  const allCategoryNames = useMemo(() => {
    const customNames = expenseCategories.map((c) => c.name);
    return Array.from(new Set([...BUILTIN_EXPENSE_CATEGORIES, ...customNames]));
  }, [expenseCategories]);

  const buildEmptyForm = (): ExpenseInput => ({
    title: '',
    description: '',
    category: 'Meta/Facebook Ads',
    expenseDate: getDhakaDateString(),
    currency: 'BDT',
    quantity: 1,
    unitPrice: 0,
    totalAmount: 0,
    totalAmountBdt: 0,
    paymentStatus: 'Paid',
    paidAmount: 0,
    dueAmount: 0,
    paymentMethod: 'bKash',
    adAccountId: '',
    campaignName: '',
    partnerAgency: '',
    modelName: '',
    photographerName: '',
    studioName: '',
    receiptImages: [],
  });

  const [form, setForm] = useState<ExpenseInput>(buildEmptyForm);

  useEffect(() => {
    if (openNewTrigger > 0) {
      setEditingExpense(null);
      setForm(buildEmptyForm());
      setFormError('');
      setShowForm(true);
      onConsumeNewTrigger?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openNewTrigger]);

  // Sync calculated totals cleanly whenever qty, unitPrice, currency, or paymentStatus changes
  const calcTotalOriginal =
    Math.max(1, Number(form.quantity) || 1) * Math.max(0, Number(form.unitPrice) || 0);
  const calcTotalBdt =
    form.currency === 'USD' ? calcTotalOriginal * usdRate : calcTotalOriginal;

  const handlePaymentModeChange = (mode: PaymentStatus) => {
    if (mode === 'Paid') {
      setForm((prev) => ({
        ...prev,
        paymentStatus: 'Paid',
        paidAmount: Math.round(calcTotalBdt * 100) / 100,
        dueAmount: 0,
      }));
    } else if (mode === 'Due') {
      setForm((prev) => ({
        ...prev,
        paymentStatus: 'Due',
        paidAmount: 0,
        dueAmount: Math.round(calcTotalBdt * 100) / 100,
      }));
    } else {
      const half = Math.round((calcTotalBdt / 2) * 100) / 100;
      setForm((prev) => ({
        ...prev,
        paymentStatus: 'Partial Paid',
        paidAmount: half,
        dueAmount: Math.max(0, Math.round((calcTotalBdt - half) * 100) / 100),
      }));
    }
  };

  const handlePaidInputChange = (val: string) => {
    const paid = Math.max(0, Math.min(calcTotalBdt, Number(val) || 0));
    const due = Math.max(0, Math.round((calcTotalBdt - paid) * 100) / 100);
    const status: PaymentStatus =
      due <= 0.01 && calcTotalBdt > 0 ? 'Paid' : paid > 0 ? 'Partial Paid' : 'Due';
    setForm((prev) => ({
      ...prev,
      paidAmount: paid,
      dueAmount: due,
      paymentStatus: status,
    }));
  };

  const handleDueInputChange = (val: string) => {
    const due = Math.max(0, Math.min(calcTotalBdt, Number(val) || 0));
    const paid = Math.max(0, Math.round((calcTotalBdt - due) * 100) / 100);
    const status: PaymentStatus =
      due <= 0.01 && calcTotalBdt > 0 ? 'Paid' : paid > 0 ? 'Partial Paid' : 'Due';
    setForm((prev) => ({
      ...prev,
      paidAmount: paid,
      dueAmount: due,
      paymentStatus: status,
    }));
  };

  const syncTotalsOnNumberChange = (
    nextQty: number,
    nextPrice: number,
    nextCurrency: CurrencyCode
  ) => {
    const orig = Math.max(1, nextQty) * Math.max(0, nextPrice);
    const bdt = nextCurrency === 'USD' ? orig * usdRate : orig;
    setForm((prev) => {
      let paid = prev.paidAmount;
      let due = prev.dueAmount;
      if (prev.paymentStatus === 'Paid') {
        paid = bdt;
        due = 0;
      } else if (prev.paymentStatus === 'Due') {
        paid = 0;
        due = bdt;
      } else {
        paid = Math.min(bdt, prev.paidAmount);
        due = Math.max(0, bdt - paid);
      }
      return {
        ...prev,
        quantity: nextQty,
        unitPrice: nextPrice,
        currency: nextCurrency,
        totalAmount: Math.round(orig * 100) / 100,
        totalAmountBdt: Math.round(bdt * 100) / 100,
        paidAmount: Math.round(paid * 100) / 100,
        dueAmount: Math.round(due * 100) / 100,
      };
    });
  };

  const handleCategorySelect = (catName: string) => {
    const customCat = expenseCategories.find((c) => c.name === catName);
    if (customCat && !editingExpense) {
      const nextQty = customCat.defaultQuantity || 1;
      const nextPrice = customCat.defaultUnitPrice || 0;
      const orig = nextQty * nextPrice;
      const bdt = form.currency === 'USD' ? orig * usdRate : orig;
      setForm((prev) => ({
        ...prev,
        category: catName,
        quantity: nextQty,
        unitPrice: nextPrice,
        totalAmount: orig,
        totalAmountBdt: bdt,
        paidAmount: prev.paymentStatus === 'Paid' ? bdt : prev.paymentStatus === 'Due' ? 0 : prev.paidAmount,
        dueAmount: prev.paymentStatus === 'Due' ? bdt : prev.paymentStatus === 'Paid' ? 0 : Math.max(0, bdt - prev.paidAmount),
      }));
    } else {
      setForm((prev) => ({ ...prev, category: catName }));
    }
  };

  const handleReceiptFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remainingSlots = 10 - form.receiptImages.length;
    const slice = files.slice(0, remainingSlots);
    try {
      const compressed = await Promise.all(
        slice.map((f) => compressImageToDataUrl(f, 800, 0.6))
      );
      setForm((prev) => ({
        ...prev,
        receiptImages: [...prev.receiptImages, ...compressed].slice(0, 10),
      }));
    } catch {
      setFormError(tr('Could not process one of the selected receipt images.', 'রসিদের ছবি প্রসেস করা যায়নি।'));
    }
    e.target.value = '';
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setFormError(tr('Expense title is required.', 'খরচের শিরোনাম অবশ্যই দিতে হবে।'));
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const totalOrig = Math.round(calcTotalOriginal * 100) / 100;
      const totalBdt = Math.round(calcTotalBdt * 100) / 100;
      let paid = Math.min(totalBdt, Math.max(0, Number(form.paidAmount) || 0));
      let due = Math.max(0, Math.round((totalBdt - paid) * 100) / 100);
      if (form.paymentStatus === 'Paid') {
        paid = totalBdt;
        due = 0;
      } else if (form.paymentStatus === 'Due') {
        paid = 0;
        due = totalBdt;
      }

      const payload: ExpenseInput = {
        ...form,
        totalAmount: totalOrig,
        totalAmountBdt: totalBdt,
        paidAmount: Math.round(paid * 100) / 100,
        dueAmount: Math.round(due * 100) / 100,
      };

      if (editingExpense) {
        await updateExpense(editingExpense.id, payload);
      } else {
        await createExpense(payload);
      }
      setShowForm(false);
      setEditingExpense(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save expense');
    } finally {
      setSaving(false);
    }
  };

  // Period + category + search filtered list (before status filter for live counts)
  const baseFiltered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return expenses.filter((e) => {
      if (!isDateInPeriod(e.expenseDate, period, customStart, customEnd)) return false;
      if (categoryFilter !== 'All' && e.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.campaignName.toLowerCase().includes(q) ||
        e.partnerAgency.toLowerCase().includes(q) ||
        e.modelName.toLowerCase().includes(q)
      );
    });
  }, [expenses, period, customStart, customEnd, categoryFilter, deferredSearch]);

  const statusCounts = useMemo(() => {
    const counts: Record<PaymentFilter, number> = {
      All: baseFiltered.length,
      Paid: 0,
      'Partial Paid': 0,
      Due: 0,
    };
    let totalExpense = 0;
    let totalPaid = 0;
    let totalDue = 0;

    for (const e of baseFiltered) {
      counts[e.paymentStatus] = (counts[e.paymentStatus] || 0) + 1;
      const bdt = e.currency === 'USD' ? e.totalAmount * usdRate : e.totalAmountBdt || e.totalAmount;
      totalExpense += bdt;
      totalPaid += e.paidAmount || 0;
      totalDue += e.dueAmount || 0;
    }

    return { counts, totalExpense, totalPaid, totalDue };
  }, [baseFiltered, usdRate]);

  const filteredExpenses = useMemo(() => {
    if (statusFilter === 'All') return baseFiltered;
    return baseFiltered.filter((e) => e.paymentStatus === statusFilter);
  }, [baseFiltered, statusFilter]);

  const handleExportCsv = () => {
    const bizName = (activeBusiness?.name || 'business').replace(/\s+/g, '_');
    const headers = [
      'Date',
      'Title',
      'Category',
      'Description',
      'Currency',
      'Quantity',
      'UnitPrice',
      'TotalAmount',
      'TotalAmount_BDT',
      'PaidAmount_BDT',
      'DueAmount_BDT',
      'PaymentStatus',
      'PaymentMethod',
      'AdAccountId',
      'CampaignName',
      'PartnerAgency',
      'ModelName',
      'PhotographerName',
      'StudioName',
      'ReceiptCount',
    ];

    let sumBdt = 0;
    let sumPaid = 0;
    let sumDue = 0;

    const rows: (string | number | boolean)[][] = filteredExpenses.map((e) => {
      const bdt = e.currency === 'USD' ? e.totalAmount * usdRate : e.totalAmountBdt || e.totalAmount;
      sumBdt += bdt;
      sumPaid += e.paidAmount || 0;
      sumDue += e.dueAmount || 0;
      return [
        e.expenseDate,
        e.title,
        e.category,
        e.description,
        e.currency,
        e.quantity,
        e.unitPrice,
        e.totalAmount,
        Math.round(bdt),
        Math.round(e.paidAmount || 0),
        Math.round(e.dueAmount || 0),
        e.paymentStatus,
        e.paymentMethod,
        e.adAccountId,
        e.campaignName,
        e.partnerAgency,
        e.modelName,
        e.photographerName,
        e.studioName,
        e.receiptImages?.length || 0,
      ];
    });

    rows.push([
      'TOTAL',
      `${filteredExpenses.length} Entries`,
      '',
      '',
      'BDT',
      '',
      '',
      '',
      Math.round(sumBdt),
      Math.round(sumPaid),
      Math.round(sumDue),
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
    ]);

    downloadCsvFile(`${bizName}_expenses_${getDhakaDateString()}.csv`, headers, rows);
  };

  const openEdit = (exp: BusinessExpense) => {
    setEditingExpense(exp);
    setForm({
      title: exp.title,
      description: exp.description,
      category: exp.category,
      expenseDate: exp.expenseDate,
      currency: exp.currency,
      quantity: exp.quantity,
      unitPrice: exp.unitPrice,
      totalAmount: exp.totalAmount,
      totalAmountBdt: exp.totalAmountBdt,
      paymentStatus: exp.paymentStatus,
      paidAmount: exp.paidAmount,
      dueAmount: exp.dueAmount,
      paymentMethod: exp.paymentMethod,
      adAccountId: exp.adAccountId,
      campaignName: exp.campaignName,
      partnerAgency: exp.partnerAgency,
      modelName: exp.modelName,
      photographerName: exp.photographerName,
      studioName: exp.studioName,
      receiptImages: exp.receiptImages || [],
    });
    setFormError('');
    setShowForm(true);
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) {
      setCatError(tr('Category name is required.', 'ক্যাটাগরির নাম অবশ্যই দিতে হবে।'));
      return;
    }
    setCatError('');
    await createExpenseCategory({
      name: newCatName.trim(),
      photoUrl: newCatPhoto,
      defaultQuantity: Math.max(1, Number(newCatQty) || 1),
      defaultUnitPrice: Math.max(0, Number(newCatPrice) || 0),
    });
    setNewCatName('');
    setNewCatQty('1');
    setNewCatPrice('0');
    setNewCatPhoto('');
  };

  const getPaymentBadgeClass = (status: PaymentStatus) => {
    if (status === 'Paid') return 'text-emerald-700 bg-emerald-50 border-emerald-200';
    if (status === 'Partial Paid') return 'text-amber-800 bg-amber-50 border-amber-200';
    return 'text-red-700 bg-red-50 border-red-200';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            {t('Business Expenses')}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {t('Track business costs, supplier dues (Baki), receipt photos, and custom categories')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCatModal(true)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 border border-slate-300 bg-white/90 backdrop-blur-sm hover:bg-sky-50/90 text-slate-800 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderCog className="w-4 h-4" />
            {t('Categories')}
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingExpense(null);
              setForm(buildEmptyForm());
              setFormError('');
              setShowForm(true);
            }}
            className="icy-shimmer icy-btn-tap inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t('Log Expense')}
          </button>
        </div>
      </div>

      {/* Top 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
        <div className="bg-white border border-sky-200 rounded-xl p-3.5 sm:p-4">
          <p className="text-xs font-medium text-slate-500">{t('Total Expense')} (BDT)</p>
          <p className="text-2xl font-bold text-slate-900 font-mono-num mt-1">
            {formatBDT(statusCounts.totalExpense)}
          </p>
        </div>
        <div className="bg-white border border-sky-200 rounded-xl p-3.5 sm:p-4">
          <p className="text-xs font-medium text-slate-500">{t('Total Paid')} (BDT)</p>
          <p className="text-2xl font-bold text-emerald-700 font-mono-num mt-1">
            {formatBDT(statusCounts.totalPaid)}
          </p>
        </div>
        <div className="bg-white border border-sky-200 rounded-xl p-3.5 sm:p-4">
          <p className="text-xs font-medium text-slate-500">{t('Total Due (Baki)')}</p>
          <p className="text-2xl font-bold text-red-600 font-mono-num mt-1">
            {formatBDT(statusCounts.totalDue)}
          </p>
        </div>
      </div>

      {/* Payment Status Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap">
        {(
          [
            ['All', 'All Status'],
            ['Paid', 'Paid'],
            ['Partial Paid', 'Partial Paid'],
            ['Due', 'Due'],
          ] as [PaymentFilter, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatusFilter(key)}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              statusFilter === key
                ? 'bg-sky-700 text-white border-sky-700'
                : 'bg-white/90 backdrop-blur-sm text-slate-700 border-sky-200 hover:bg-sky-50/90'
            }`}
          >
            {t(label)} · <span className="font-mono-num">{statusCounts.counts[key]}</span>
          </button>
        ))}
      </div>

      {/* Date Filters + Category + Search + CSV */}
      <div className="bg-white/90 backdrop-blur-sm border border-sky-200 rounded-xl p-3 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap">
            {(
              [
                ['all', 'All Time'],
                ['today', 'Today'],
                ['7d', 'Last 7 Days'],
                ['month', 'This Month'],
                ['custom', 'Custom Range'],
              ] as [PeriodFilter, string][]
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPeriod(k)}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                  period === k
                    ? 'bg-sky-700 text-white'
                    : 'bg-sky-100/70 text-slate-700 hover:bg-sky-200/70'
                }`}
              >
                {t(lbl)}
              </button>
            ))}
            {period === 'custom' && (
              <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto mt-1 sm:mt-0 sm:ml-1 shrink-0">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="flex-1 min-w-[125px] min-h-[38px] px-2 border border-slate-300 rounded-lg text-base sm:text-xs font-mono-num"
                />
                <span className="text-xs text-slate-500">-</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="flex-1 min-w-[125px] min-h-[38px] px-2 border border-slate-300 rounded-lg text-base sm:text-xs font-mono-num"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="flex-1 sm:flex-initial min-w-[140px] min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-lg text-base sm:text-xs font-medium bg-white/90 backdrop-blur-sm"
            >
              <option value="All">{tr('All Categories', 'সব ক্যাটাগরি')}</option>
              {allCategoryNames.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={filteredExpenses.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 bg-sky-700 hover:bg-sky-800 disabled:opacity-40 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {t('Export CSV')}
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Search title, description, campaign, model...')}
            className="w-full min-h-[42px] pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      {/* Expense List */}
      {filteredExpenses.length === 0 ? (
        <div className="bg-white/90 backdrop-blur-sm border border-sky-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900">{t('No expenses found')}</p>
          <p className="text-sm text-slate-500">
            {tr(
              'Log your ads, photoshoot, packaging, raw material, or vendor expenses to track paid and due balances.',
              'অ্যাডস, ফটোশুট, প্যাকেজিং, কাঁচামাল বা অন্যান্য খরচ যোগ করে পেইড ও বাকি হিসাব রাখুন।'
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingExpense(null);
              setForm(buildEmptyForm());
              setShowForm(true);
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t('Log First Expense')}
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block bg-white/90 backdrop-blur-sm border border-sky-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-sky-200 bg-sky-50/90 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-3">{tr('Date & Title', 'তারিখ ও শিরোনাম')}</th>
                  <th className="py-3 px-3">{tr('Category & Details', 'ক্যাটাগরি ও বিবরণ')}</th>
                  <th className="py-3 px-3">{tr('Method', 'মাধ্যম')}</th>
                  <th className="py-3 px-3 text-right">{tr('Total (BDT)', 'মোট (টাকা)')}</th>
                  <th className="py-3 px-3 text-right">{tr('Paid / Due', 'পরিশোধ / বাকি')}</th>
                  <th className="py-3 px-3">{tr('Status & Receipts', 'স্ট্যাটাস ও রসিদ')}</th>
                  <th className="py-3 px-3 text-right">{tr('Actions', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredExpenses.map((exp) => {
                  const bdt =
                    exp.currency === 'USD'
                      ? exp.totalAmount * usdRate
                      : exp.totalAmountBdt || exp.totalAmount;
                  return (
                    <tr key={exp.id} className="hover:bg-sky-50/80 transition-colors">
                      <td className="py-3 px-3 align-top">
                        <div className="font-mono-num text-xs text-slate-500">
                          {exp.expenseDate}
                        </div>
                        <div className="font-semibold text-slate-900">{exp.title}</div>
                        {exp.description && (
                          <div className="text-xs text-slate-500 line-clamp-1">
                            {exp.description}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="font-medium text-slate-800">{exp.category}</div>
                        <div className="text-xs text-slate-500 font-mono-num">
                          {exp.quantity} × {formatMoney(exp.unitPrice, exp.currency)}
                          {exp.campaignName ? ` · ${exp.campaignName}` : ''}
                          {exp.partnerAgency ? ` · ${exp.partnerAgency}` : ''}
                          {exp.modelName ? ` · ${exp.modelName}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top text-xs font-medium text-slate-700 whitespace-nowrap">
                        {exp.paymentMethod}
                      </td>
                      <td className="py-3 px-3 align-top text-right font-mono-num whitespace-nowrap">
                        <div className="font-bold text-slate-900">{formatBDT(bdt)}</div>
                        {exp.currency === 'USD' && (
                          <div className="text-[11px] text-slate-500">
                            {formatMoney(exp.totalAmount, 'USD')}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top text-right font-mono-num whitespace-nowrap">
                        <div className="text-xs text-emerald-700 font-semibold">
                          {t('Paid')}: {formatBDT(exp.paidAmount)}
                        </div>
                        {exp.dueAmount > 0 && (
                          <div className="text-xs text-red-600 font-bold">
                            {t('Due')}: {formatBDT(exp.dueAmount)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="flex flex-col items-start gap-1.5">
                          <span
                            className={`px-2 py-0.5 text-xs font-semibold rounded border ${getPaymentBadgeClass(
                              exp.paymentStatus
                            )}`}
                          >
                            {t(exp.paymentStatus)}
                          </span>
                          {exp.receiptImages?.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setLightboxImages(exp.receiptImages);
                                setLightboxIndex(0);
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                            >
                              <ImageIcon className="w-3.5 h-3.5" />
                              {exp.receiptImages.length} {tr('receipt(s)', 'টি রসিদ')}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {exp.dueAmount > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setPayDueTarget(exp);
                                  setPayDueInput(String(Math.round(exp.dueAmount)));
                                }}
                                className="min-h-[36px] px-2.5 py-1 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Wallet className="w-3.5 h-3.5" />
                                {t('Pay Due')}
                              </button>
                              <button
                                type="button"
                                onClick={() => markExpensePaid(exp)}
                                className="min-h-[36px] px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {t('Mark Paid')}
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(exp)}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                            title={t('Edit')}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteExp(exp)}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                            title={t('Delete')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="lg:hidden space-y-2.5">
            {filteredExpenses.map((exp) => {
              const bdt =
                exp.currency === 'USD'
                  ? exp.totalAmount * usdRate
                  : exp.totalAmountBdt || exp.totalAmount;
              return (
                <div
                  key={exp.id}
                  className="bg-white border border-sky-200 rounded-xl p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-mono-num text-slate-500">
                        {exp.expenseDate} · {exp.category}
                      </p>
                      <h3 className="font-bold text-slate-900 text-base mt-0.5">
                        {exp.title}
                      </h3>
                    </div>
                    <div className="text-right font-mono-num">
                      <p className="font-bold text-base text-slate-900">{formatBDT(bdt)}</p>
                      <span
                        className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded border mt-0.5 ${getPaymentBadgeClass(
                          exp.paymentStatus
                        )}`}
                      >
                        {t(exp.paymentStatus)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs bg-sky-50/90 border border-sky-100 rounded-lg p-2.5 font-mono-num">
                    <span>{tr('Method:', 'মাধ্যম:')} {exp.paymentMethod}</span>
                    <span>
                      {t('Paid')} {formatBDT(exp.paidAmount)}
                      {exp.dueAmount > 0 ? (
                        <strong className="text-red-600 ml-2">
                          {t('Due')} {formatBDT(exp.dueAmount)}
                        </strong>
                      ) : null}
                    </span>
                  </div>

                  {exp.receiptImages?.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setLightboxImages(exp.receiptImages);
                        setLightboxIndex(0);
                      }}
                      className="w-full min-h-[40px] px-3 py-1.5 bg-blue-50 text-blue-700 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4" />
                      {tr(`View ${exp.receiptImages.length} Receipt Photo(s)`, `${exp.receiptImages.length}টি রসিদের ছবি দেখুন`)}
                    </button>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {exp.dueAmount > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setPayDueTarget(exp);
                            setPayDueInput(String(Math.round(exp.dueAmount)));
                          }}
                          className="flex-1 min-h-[42px] px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg cursor-pointer"
                        >
                          {t('Pay Due')}
                        </button>
                        <button
                          type="button"
                          onClick={() => markExpensePaid(exp)}
                          className="flex-1 min-h-[42px] px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg cursor-pointer"
                        >
                          {t('Mark Paid')}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(exp)}
                      className="min-h-[42px] px-3 py-1.5 text-xs font-semibold text-slate-700 border border-sky-200 hover:bg-sky-50 rounded-lg cursor-pointer"
                    >
                      {t('Edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteExp(exp)}
                      className="min-h-[42px] px-3 py-1.5 text-xs font-semibold text-red-600 border border-red-200 rounded-lg cursor-pointer"
                    >
                      {t('Delete')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Add / Edit Expense Modal */}
      {showForm && (
        <ModalPortal onClose={() => setShowForm(false)}>
          <div
            className="animate-icy-backdrop fixed inset-0 z-[100] bg-slate-900/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setShowForm(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-icy-modal bg-white border border-sky-200 w-full sm:max-w-2xl max-h-[90dvh] rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col shadow-2xl"
            >
              <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0 bg-sky-50/90">
                <div className="w-10 h-1 rounded-full bg-sky-300" />
              </div>
              <div className="px-4 sm:px-5 py-3.5 border-b border-sky-200 bg-sky-50/90 flex items-center justify-between shrink-0">
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  {editingExpense
                    ? tr('Edit Business Expense', 'ব্যবসার খরচ এডিট করুন')
                    : tr('Log Business Expense', 'ব্যবসার খরচ যোগ করুন')}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  aria-label={t('Close')}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-sky-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveExpense} className="flex flex-col flex-1 min-h-0">
                <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain space-y-4 flex-1 min-h-0">
                  {formError && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                      {formError}
                    </div>
                  )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {tr('Title *', 'শিরোনাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder={tr('e.g., Eid Collection Facebook Ads', 'যেমন: ঈদ কালেকশন ফেসবুক অ্যাডস')}
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {tr('Dhaka Date *', 'তারিখ *')}
                  </label>
                  <input
                    type="date"
                    value={form.expenseDate}
                    onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {tr('Category', 'ক্যাটাগরি')}
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => handleCategorySelect(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm bg-white"
                  >
                    {allCategoryNames.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {tr('Payment Method', 'পেমেন্ট মাধ্যম')}
                  </label>
                  <select
                    value={form.paymentMethod}
                    onChange={(e) =>
                      setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })
                    }
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm bg-white"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Dedicated Category Metadata Fields */}
              {form.category === 'Meta/Facebook Ads' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-blue-50/70 border border-blue-200 rounded-xl">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Ad Account ID', 'অ্যাড অ্যাকাউন্ট আইডি')}
                    </label>
                    <input
                      type="text"
                      value={form.adAccountId}
                      onChange={(e) => setForm({ ...form, adAccountId: e.target.value })}
                      placeholder="act_123456789"
                      className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Campaign Name', 'ক্যাম্পেইনের নাম')}
                    </label>
                    <input
                      type="text"
                      value={form.campaignName}
                      onChange={(e) => setForm({ ...form, campaignName: e.target.value })}
                      placeholder={tr('Conversion Campaign #1', 'কনভার্সন ক্যাম্পেইন #১')}
                      className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-base sm:text-sm"
                    />
                  </div>
                </div>
              )}

              {form.category === 'Marketing & Promo' && (
                <div className="p-3 bg-sky-50/90 border border-sky-200 rounded-xl">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {tr('Partner / Agency Name', 'এজেন্সি / ইনফ্লুয়েন্সারের নাম')}
                  </label>
                  <input
                    type="text"
                    value={form.partnerAgency}
                    onChange={(e) => setForm({ ...form, partnerAgency: e.target.value })}
                    placeholder={tr('Influencer or agency name', 'এজেন্সি বা ইনফ্লুয়েন্সারের নাম')}
                    className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-base sm:text-sm"
                  />
                </div>
              )}

              {form.category === 'Photoshoot/Model' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-amber-50/70 border border-amber-200 rounded-xl">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Model', 'মডেল')}
                    </label>
                    <input
                      type="text"
                      value={form.modelName}
                      onChange={(e) => setForm({ ...form, modelName: e.target.value })}
                      className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Photographer', 'ফটোগ্রাফার')}
                    </label>
                    <input
                      type="text"
                      value={form.photographerName}
                      onChange={(e) =>
                        setForm({ ...form, photographerName: e.target.value })
                      }
                      className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Studio', 'স্টুডিও')}
                    </label>
                    <input
                      type="text"
                      value={form.studioName}
                      onChange={(e) => setForm({ ...form, studioName: e.target.value })}
                      className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-base sm:text-sm"
                    />
                  </div>
                </div>
              )}

              {/* Quantity x Price & Currency */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {tr('Currency', 'মুদ্রা')}
                  </label>
                  <select
                    value={form.currency}
                    onChange={(e) =>
                      syncTotalsOnNumberChange(
                        form.quantity,
                        form.unitPrice,
                        e.target.value as CurrencyCode
                      )
                    }
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm bg-white"
                  >
                    <option value="BDT">BDT (৳)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {tr('Quantity', 'পরিমাণ')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={form.quantity}
                    onChange={(e) =>
                      syncTotalsOnNumberChange(
                        Math.max(1, Number(e.target.value) || 1),
                        form.unitPrice,
                        form.currency
                      )
                    }
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {tr('Per Piece', 'প্রতি পিস')} ({form.currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.unitPrice}
                    onChange={(e) =>
                      syncTotalsOnNumberChange(
                        form.quantity,
                        Math.max(0, Number(e.target.value) || 0),
                        form.currency
                      )
                    }
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num"
                  />
                </div>
                <div className="bg-sky-50/90 border border-sky-200 rounded-lg p-2.5 flex flex-col justify-center">
                  <span className="text-[11px] text-slate-500">{tr('Total (BDT)', 'মোট (টাকা)')}</span>
                  <span className="text-base font-bold font-mono-num text-slate-900">
                    {formatBDT(calcTotalBdt)}
                  </span>
                </div>
              </div>

              {/* Payment & Due Tracking */}
              <div className="p-3.5 bg-sky-50/90 border border-sky-200 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700 mr-1">
                    {tr('Payment Type:', 'পেমেন্টের ধরন:')}
                  </span>
                  {(
                    [
                      ['Paid', 'Full Paid'],
                      ['Partial Paid', 'Partial Paid'],
                      ['Due', 'Full Due'],
                    ] as [PaymentStatus, string][]
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => handlePaymentModeChange(val)}
                      className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                        form.paymentStatus === val
                          ? 'bg-sky-700 text-white border-sky-700'
                          : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                      }`}
                    >
                      {t(lbl)}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Paid Amount (BDT ৳)', 'পরিশোধিত টাকা (৳)')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.paidAmount}
                      onChange={(e) => handlePaidInputChange(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Due / Baki Amount (BDT ৳)', 'বাকি / বকেয়া টাকা (৳)')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.dueAmount}
                      onChange={(e) => handleDueInputChange(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {tr('Description / Vendor Notes', 'বিবরণ / নোট')}
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder={tr('Optional details about this expense...', 'খরচ সম্পর্কে অতিরিক্ত বিবরণ...')}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm"
                />
              </div>

              {/* Receipt Photos (up to 10) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">
                    {tr('Receipt Photos', 'রসিদের ছবি')} ({form.receiptImages.length}/10)
                  </label>
                  {form.receiptImages.length < 10 && (
                    <label className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer">
                      <ImageIcon className="w-4 h-4" />
                      {tr('Attach Photos', 'ছবি যোগ করুন')}
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleReceiptFilesChange}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {form.receiptImages.length > 0 && (
                  <div className="grid grid-cols-5 gap-2">
                    {form.receiptImages.map((imgUrl, idx) => (
                      <div key={idx} className="relative group aspect-square rounded-lg overflow-hidden border border-slate-200">
                        <img
                          src={imgUrl}
                          alt={`Receipt ${idx + 1}`}
                          className="w-full h-full object-cover cursor-pointer"
                          onClick={() => {
                            setLightboxImages(form.receiptImages);
                            setLightboxIndex(idx);
                          }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              receiptImages: prev.receiptImages.filter((_, i) => i !== idx),
                            }))
                          }
                          className="absolute top-1 right-1 w-6 h-6 bg-black/70 text-white rounded-full flex items-center justify-center text-xs"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

                </div>

                <div className="px-4 sm:px-5 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-3.5 border-t border-sky-200 bg-sky-50/95 flex items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="min-h-[44px] px-4 py-2 border border-sky-200 bg-white hover:bg-sky-50 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
                  >
                    {t('Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[44px] px-5 py-2 bg-sky-700 hover:bg-sky-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    {saving
                      ? t('Saving...')
                      : editingExpense
                      ? t('Update Expense')
                      : t('Save Expense')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Pay Due Quick Modal */}
      {payDueTarget && (
        <ModalPortal onClose={() => setPayDueTarget(null)}>
          <div
            className="animate-icy-backdrop fixed inset-0 z-[100] bg-slate-900/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setPayDueTarget(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-icy-modal bg-white border border-sky-200 w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 space-y-4 shadow-2xl"
            >
              <h3 className="text-base font-bold text-slate-900">
                {t('Pay Due')} · {payDueTarget.title}
              </h3>
              <p className="text-xs text-slate-600 font-mono-num">
                {tr('Remaining Due:', 'অবশিষ্ট বাকি:')} {formatBDT(payDueTarget.dueAmount)}
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {tr('Payment Amount (BDT ৳)', 'পরিশোধের পরিমাণ (৳)')}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="1"
                  max={payDueTarget.dueAmount}
                  step="0.01"
                  value={payDueInput}
                  onChange={(e) => setPayDueInput(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPayDueTarget(null)}
                  className="min-h-[44px] px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  {t('Cancel')}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const amt = Number(payDueInput) || 0;
                    if (amt > 0) {
                      await payExpenseDue(payDueTarget, amt);
                    }
                    setPayDueTarget(null);
                  }}
                  className="min-h-[44px] px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  {tr('Record Payment', 'পেমেন্ট সেভ করুন')}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Manage Custom Categories Modal */}
      {showCatModal && (
        <ModalPortal onClose={() => setShowCatModal(false)}>
          <div
            className="animate-icy-backdrop fixed inset-0 z-[100] bg-slate-900/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setShowCatModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-icy-modal bg-white border border-sky-200 w-full sm:max-w-lg max-h-[90dvh] rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col shadow-2xl"
            >
              <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0 bg-sky-50/90">
                <div className="w-10 h-1 rounded-full bg-sky-300" />
              </div>
              <div className="px-4 sm:px-5 py-3.5 border-b border-sky-200 bg-sky-50/90 flex items-center justify-between shrink-0">
                <h3 className="text-base font-bold text-slate-900">
                  {tr('Manage Expense Categories', 'খরচের ক্যাটাগরি পরিচালনা')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCatModal(false)}
                  aria-label={t('Close')}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-sky-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 overflow-y-auto overscroll-contain space-y-5 flex-1 min-h-0">
              <form onSubmit={handleAddCategory} className="space-y-3 bg-sky-50/90 p-3.5 rounded-xl border border-sky-200">
                <p className="text-xs font-bold text-slate-700">
                  {tr('Add Custom Category', 'নতুন ক্যাটাগরি যোগ করুন')}
                </p>
                {catError && <p className="text-xs text-red-600">{catError}</p>}
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder={tr('Category Name (e.g., Courier Polybags)', 'ক্যাটাগরির নাম (যেমন: কুরিয়ার পলিব্যাগ)')}
                  className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-base sm:text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-0.5">
                      {tr('Default Qty', 'ডিফল্ট পরিমাণ')}
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={newCatQty}
                      onChange={(e) => setNewCatQty(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-0.5">
                      {tr('Default Per-Piece (৳)', 'ডিফল্ট দর (৳)')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={newCatPrice}
                      onChange={(e) => setNewCatPrice(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 cursor-pointer">
                    <ImageIcon className="w-4 h-4" />
                    {newCatPhoto ? tr('Photo Ready', 'ছবি প্রস্তুত') : tr('Category Photo', 'ক্যাটাগরির ছবি')}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          const url = await compressImageToDataUrl(f, 200, 0.7);
                          setNewCatPhoto(url);
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="submit"
                    className="min-h-[38px] px-4 py-1.5 bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {tr('Add Category', 'ক্যাটাগরি যোগ করুন')}
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-500 uppercase">
                  {tr('Custom Categories', 'কাস্টম ক্যাটাগরিসমূহ')}
                </p>
                {expenseCategories.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    {tr('No custom categories yet.', 'এখনো কোনো কাস্টম ক্যাটাগরি নেই।')}
                  </p>
                ) : (
                  expenseCategories.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between p-2.5 border border-sky-200 rounded-lg"
                    >
                      <div className="flex items-center gap-2.5">
                        {c.photoUrl ? (
                          <img
                            src={c.photoUrl}
                            alt={c.name}
                            className="w-9 h-9 rounded-lg object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400">
                            <FolderCog className="w-4 h-4" />
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{c.name}</p>
                          <p className="text-xs text-slate-500 font-mono-num">
                            {tr('Default:', 'ডিফল্ট:')} {c.defaultQuantity} × {formatBDT(c.defaultUnitPrice)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteExpenseCategory(c.id)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* Full-Screen Receipt Lightbox */}
      {lightboxImages.length > 0 && (
        <ModalPortal onClose={() => setLightboxImages([])}>
          <div
            className="animate-icy-backdrop fixed inset-0 z-[110] bg-black/92 flex items-center justify-center p-4"
            onClick={() => setLightboxImages([])}
          >
            <button
              type="button"
              onClick={() => setLightboxImages([])}
              aria-label={t('Close')}
              className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>

            {lightboxImages.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((i) => (i - 1 + lightboxImages.length) % lightboxImages.length);
                }}
                className="absolute left-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            <img
              src={lightboxImages[lightboxIndex]}
              alt={`Receipt ${lightboxIndex + 1}`}
              onClick={(e) => e.stopPropagation()}
              className="animate-icy-modal max-h-[85vh] max-w-[90vw] object-contain rounded-lg"
            />

            {lightboxImages.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((i) => (i + 1) % lightboxImages.length);
                }}
                className="absolute right-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}

            <div className="absolute bottom-4 text-xs text-white font-mono-num">
              {lightboxIndex + 1} / {lightboxImages.length}
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Delete Confirmation */}
      {confirmDeleteExp && (
        <ModalPortal onClose={() => setConfirmDeleteExp(null)}>
          <div
            className="animate-icy-backdrop fixed inset-0 z-[100] bg-slate-900/55 flex items-center justify-center p-4"
            onClick={() => setConfirmDeleteExp(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-icy-modal bg-white border border-sky-200 max-w-sm w-full rounded-2xl p-5 space-y-4 shadow-2xl"
            >
              <h3 className="text-base font-bold text-slate-900">
                {tr('Delete Expense?', 'খরচটি মুছে ফেলবেন?')}
              </h3>
              <p className="text-sm text-slate-600">
                {tr(
                  `Remove "${confirmDeleteExp.title}" (${formatBDT(confirmDeleteExp.totalAmountBdt)})?`,
                  `"${confirmDeleteExp.title}" (${formatBDT(confirmDeleteExp.totalAmountBdt)}) মুছে ফেলবেন?`
                )}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteExp(null)}
                  className="min-h-[44px] px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  {t('Cancel')}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteExpense(confirmDeleteExp.id);
                    setConfirmDeleteExp(null);
                  }}
                  className="min-h-[44px] px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  {t('Confirm Delete')}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
