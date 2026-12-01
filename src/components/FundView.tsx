import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { FundInput, useAppData } from '../contexts/FirebaseContext';
import { useLanguage } from '../contexts/LanguageContext';
import { downloadCsvFile, formatBDT, getDhakaDateString } from '../lib/utils';
import { FundEntry, FundEntryType, PAYMENT_METHODS, PaymentMethod } from '../types';
import { ModalPortal } from './ModalPortal';

export function FundView({
  openNewTrigger = 0,
  onConsumeNewTrigger,
}: {
  openNewTrigger?: number;
  onConsumeNewTrigger?: () => void;
}) {
  const {
    activeBusiness,
    funds,
    orders,
    expenses,
    createFundEntry,
    updateFundEntry,
    deleteFundEntry,
  } = useAppData();
  const { t, tr } = useLanguage();

  const usdRate = activeBusiness?.usdToBdtRate || 120;

  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [typeFilter, setTypeFilter] = useState<'All' | FundEntryType>('All');
  const [showForm, setShowForm] = useState(false);
  const [editingEntry, setEditingEntry] = useState<FundEntry | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<FundEntry | null>(null);

  const buildEmptyForm = (): FundInput => ({
    entryType: 'Deposit',
    title: '',
    amount: 0,
    paymentMethod: 'Cash',
    fundDate: getDhakaDateString(),
    notes: '',
  });

  const [form, setForm] = useState<FundInput>(buildEmptyForm);

  const openAddModal = () => {
    setEditingEntry(null);
    setForm(buildEmptyForm());
    setFormError('');
    setShowForm(true);
  };

  const openEditModal = (entry: FundEntry) => {
    setEditingEntry(entry);
    setForm({
      entryType: entry.entryType,
      title: entry.title,
      amount: entry.amount,
      paymentMethod: entry.paymentMethod,
      fundDate: entry.fundDate,
      notes: entry.notes,
    });
    setFormError('');
    setShowForm(true);
  };

  useEffect(() => {
    if (openNewTrigger > 0) {
      openAddModal();
      onConsumeNewTrigger?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openNewTrigger]);

  // Live Fund math: Manual Funds + Sales Revenue - Expenses
  const summary = useMemo(() => {
    let totalDeposits = 0;
    let totalWithdrawals = 0;
    for (const f of funds) {
      if (f.entryType === 'Deposit') totalDeposits += f.amount || 0;
      else totalWithdrawals += f.amount || 0;
    }
    const netManualFund = totalDeposits - totalWithdrawals;

    // Product Sales (All non-rejected orders + Paid/Due breakdown)
    let totalSalesRevenue = 0;
    let totalCustomerPaid = 0;
    let totalCustomerDue = 0;
    let paidOrdersTotal = 0;
    let activeOrderCount = 0;

    for (const o of orders) {
      if (o.status !== 'Rejected / Not Received') {
        activeOrderCount += 1;
        totalSalesRevenue += o.totalSpent || 0;
        totalCustomerPaid += o.paidAmount || 0;
        totalCustomerDue += o.dueAmount || 0;
      }
      if (o.status === 'Paid') {
        paidOrdersTotal += o.totalSpent || 0;
      }
    }

    // Expenses Paid & Total Expenses (Paid + Due)
    let totalExpensesPaid = 0;
    let totalExpensesDue = 0;
    let totalExpensesAll = 0;
    for (const e of expenses) {
      const bdt =
        e.currency === 'USD' ? e.totalAmount * usdRate : e.totalAmountBdt || e.totalAmount;
      totalExpensesAll += bdt;
      totalExpensesPaid += e.paidAmount || 0;
      totalExpensesDue += e.dueAmount || 0;
    }

    const availableFundCash = netManualFund + totalCustomerPaid - totalExpensesPaid;
    const netFundAfterAllDues = netManualFund + totalSalesRevenue - totalExpensesAll;

    return {
      totalDeposits,
      totalWithdrawals,
      netManualFund,
      totalSalesRevenue,
      totalCustomerPaid,
      totalCustomerDue,
      paidOrdersTotal,
      activeOrderCount,
      totalExpensesPaid,
      totalExpensesDue,
      totalExpensesAll,
      availableFundCash,
      netFundAfterAllDues,
    };
  }, [funds, orders, expenses, usdRate]);

  const filteredFunds = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return funds.filter((f) => {
      if (typeFilter !== 'All' && f.entryType !== typeFilter) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.paymentMethod.toLowerCase().includes(q) ||
        f.notes.toLowerCase().includes(q)
      );
    });
  }, [funds, typeFilter, deferredSearch]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!form.title.trim()) {
      setFormError(tr('Title is required.', 'শিরোনাম অবশ্যই দিতে হবে।'));
      return;
    }
    if ((Number(form.amount) || 0) <= 0) {
      setFormError(tr('Please enter an amount greater than 0.', '০-এর বেশি টাকার পরিমাণ লিখুন।'));
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      if (editingEntry) {
        await updateFundEntry(editingEntry.id, form);
      } else {
        await createFundEntry(form);
      }
      setShowForm(false);
      setEditingEntry(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save fund entry');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const bizName = (activeBusiness?.name || 'business').replace(/\s+/g, '_');
    const headers = ['Date', 'Type', 'Title', 'Amount_BDT', 'PaymentMethod', 'Notes'];
    const rows: (string | number)[][] = filteredFunds.map((f) => [
      f.fundDate,
      f.entryType,
      f.title,
      f.entryType === 'Deposit' ? f.amount : -f.amount,
      f.paymentMethod,
      f.notes,
    ]);
    rows.push([
      'AVAILABLE FUND BALANCE',
      '',
      'Manual Fund + Sales - Paid Expenses',
      Math.round(summary.availableFundCash),
      '',
      `After All Dues: ${Math.round(summary.netFundAfterAllDues)}`,
    ]);
    downloadCsvFile(`${bizName}_fund_${getDhakaDateString()}.csv`, headers, rows);
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{t('Business Fund')}</h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {t('Live fund balance after selling products and paying business expenses')}
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 border border-slate-300 bg-white hover:bg-sky-50 text-slate-800 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span className="truncate">{t('Export Fund CSV')}</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="icy-btn-tap inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span className="truncate">{t('Add / Withdraw Fund')}</span>
          </button>
        </div>
      </div>

      {/* Main Live Fund Balance Summary Card */}
      <div className="bg-white border border-sky-200 rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3.5 sm:pb-4 border-b border-slate-100">
          <div>
            <p className="text-[11px] sm:text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {t('Available Money in Fund (After Sales & Paid Expenses)')}
            </p>
            <p
              className={`text-2xl sm:text-4xl font-bold font-mono-num mt-1 ${
                summary.availableFundCash >= 0 ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {formatBDT(summary.availableFundCash)}
            </p>
          </div>

          <div className="bg-sky-50 border border-sky-200 rounded-xl px-3.5 py-2.5 sm:px-4 sm:py-3 text-left sm:text-right">
            <p className="text-[11px] sm:text-xs text-slate-500">
              {t('Net Fund After Unpaid Dues (Baki)')}
            </p>
            <p
              className={`text-base sm:text-lg font-bold font-mono-num mt-0.5 ${
                summary.netFundAfterAllDues >= 0 ? 'text-slate-900' : 'text-red-600'
              }`}
            >
              {formatBDT(summary.netFundAfterAllDues)}
            </p>
          </div>
        </div>

        {/* 4-Step Fund Equation Breakdown (Compact 2x2 on mobile, 4x1 on desktop) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          <div className="p-3 sm:p-3.5 rounded-xl bg-sky-50/90 border border-sky-200/80">
            <p className="text-[11px] sm:text-xs text-slate-500 leading-tight">
              {t('Manual Fund Added (Net)')}
            </p>
            <p className="text-base sm:text-xl font-bold font-mono-num text-slate-900 mt-1 truncate">
              {formatBDT(summary.netManualFund)}
            </p>
            <p className="text-[10px] sm:text-[11px] text-slate-500 font-mono-num mt-1 leading-tight">
              +{formatBDT(summary.totalDeposits)} · −{formatBDT(summary.totalWithdrawals)}
            </p>
          </div>

          <div className="p-3 sm:p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
            <p className="text-[11px] sm:text-xs text-emerald-800 font-medium leading-tight">
              {t('+ Product Sales Revenue')}
            </p>
            <p className="text-base sm:text-xl font-bold font-mono-num text-emerald-700 mt-1 truncate">
              +{formatBDT(summary.totalCustomerPaid)}
            </p>
            <p className="text-[10px] sm:text-[11px] text-emerald-800/80 font-mono-num mt-1 leading-tight">
              {summary.activeOrderCount} {tr('orders', 'অর্ডার')} · {t('Due')}:{' '}
              {formatBDT(summary.totalCustomerDue)}
            </p>
          </div>

          <div className="p-3 sm:p-3.5 rounded-xl bg-red-50/60 border border-red-200/80">
            <p className="text-[11px] sm:text-xs text-red-800 font-medium leading-tight">
              {t('− Paid Expenses')}
            </p>
            <p className="text-base sm:text-xl font-bold font-mono-num text-red-600 mt-1 truncate">
              −{formatBDT(summary.totalExpensesPaid)}
            </p>
            <p className="text-[10px] sm:text-[11px] text-red-700 font-mono-num mt-1 leading-tight">
              {tr('Due', 'বাকি')}: {formatBDT(summary.totalExpensesDue)}
            </p>
          </div>

          <div className="p-3 sm:p-3.5 rounded-xl bg-sky-800 text-white">
            <p className="text-[11px] sm:text-xs text-slate-200 leading-tight">
              {t('= Fund Cash Balance')}
            </p>
            <p className="text-base sm:text-xl font-bold font-mono-num mt-1 truncate">
              {formatBDT(summary.availableFundCash)}
            </p>
            <p className="text-[10px] sm:text-[11px] text-slate-300 font-mono-num mt-1 leading-tight">
              {tr('All Exp', 'মোট খরচ')}: {formatBDT(summary.totalExpensesAll)}
            </p>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white border border-sky-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          {(['All', 'Deposit', 'Withdraw'] as const).map((tp) => (
            <button
              key={tp}
              type="button"
              onClick={() => setTypeFilter(tp)}
              className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                typeFilter === tp
                  ? 'bg-sky-800 text-white'
                  : 'bg-sky-100/70 text-slate-700 hover:bg-sky-200/70'
              }`}
            >
              {tp === 'All'
                ? t('All Entries')
                : tp === 'Deposit'
                  ? t('Deposits (+)')
                  : t('Withdrawals (-)')}
            </button>
          ))}
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Search fund title, method, note...')}
            className="w-full min-h-[42px] pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-base sm:text-sm"
          />
        </div>
      </div>

      {/* Fund Entries List */}
      {filteredFunds.length === 0 ? (
        <div className="bg-white border border-sky-200 rounded-xl p-8 sm:p-10 text-center space-y-3">
          <Wallet className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-base font-semibold text-slate-900">{t('No manual fund entries yet')}</p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {tr(
              'Your sales revenue and expenses already calculate automatically above. Add starting cash or deposits anytime.',
              'বিক্রয় ও খরচের হিসাব উপরে স্বয়ংক্রিয়ভাবে যুক্ত আছে। চাইলে হাতে থাকা ফান্ড যোগ করতে পারেন।'
            )}
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t('Add Opening Fund')}
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white border border-sky-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-sky-200 bg-sky-50/90 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">{tr('Date', 'তারিখ')}</th>
                  <th className="py-3 px-4">{tr('Type', 'ধরন')}</th>
                  <th className="py-3 px-4">{tr('Title & Notes', 'বিবরণ ও নোট')}</th>
                  <th className="py-3 px-4">{tr('Channel', 'চ্যানেল')}</th>
                  <th className="py-3 px-4 text-right">{tr('Amount (৳)', 'পরিমাণ (৳)')}</th>
                  <th className="py-3 px-4 text-right">{tr('Actions', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredFunds.map((f) => (
                  <tr key={f.id} className="hover:bg-sky-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono-num text-xs text-slate-600 whitespace-nowrap">
                      {f.fundDate}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {f.entryType === 'Deposit' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <ArrowUpCircle className="w-4 h-4" />
                          {t('Deposit')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                          <ArrowDownCircle className="w-4 h-4" />
                          {t('Withdraw')}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{f.title}</div>
                      {f.notes && <div className="text-xs text-slate-500">{f.notes}</div>}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{f.paymentMethod}</td>
                    <td
                      className={`py-3 px-4 text-right font-mono-num font-bold whitespace-nowrap ${
                        f.entryType === 'Deposit' ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {f.entryType === 'Deposit' ? '+' : '−'}
                      {formatBDT(f.amount)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(f)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(f)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-2.5">
            {filteredFunds.map((f) => (
              <div
                key={f.id}
                className="bg-white border border-sky-200 rounded-xl p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-mono-num text-slate-500">
                      {f.fundDate} · {f.paymentMethod}
                    </p>
                    <h3 className="font-bold text-slate-900 text-base truncate">{f.title}</h3>
                  </div>
                  <span
                    className={`font-mono-num font-bold text-base shrink-0 ${
                      f.entryType === 'Deposit' ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {f.entryType === 'Deposit' ? '+' : '−'}
                    {formatBDT(f.amount)}
                  </span>
                </div>
                {f.notes && <p className="text-xs text-slate-600">{f.notes}</p>}
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => openEditModal(f)}
                    className="min-h-[42px] px-4 py-1.5 text-xs font-semibold text-slate-700 border border-sky-200 hover:bg-sky-50 rounded-lg cursor-pointer"
                  >
                    {t('Edit')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(f)}
                    className="min-h-[42px] px-4 py-1.5 text-xs font-semibold text-red-600 border border-red-200 rounded-lg cursor-pointer"
                  >
                    {t('Delete')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Add / Edit Fund Modal (Portaled to document.body above mobile nav/header) */}
      {showForm && (
        <ModalPortal onClose={() => setShowForm(false)}>
          <div
            className="animate-icy-backdrop fixed inset-0 z-[100] bg-slate-900/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setShowForm(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-icy-modal bg-white border border-sky-200 w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col max-h-[90dvh] shadow-2xl"
            >
              <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0 bg-sky-50/90">
                <div className="w-10 h-1 rounded-full bg-sky-300" />
              </div>
              <div className="px-4 sm:px-5 py-3.5 border-b border-sky-200 bg-sky-50/90 flex items-center justify-between shrink-0">
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  {editingEntry
                    ? tr('Edit Fund Entry', 'ফান্ড এন্ট্রি এডিট')
                    : t('Add / Withdraw Fund')}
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

              <form onSubmit={handleSave} className="flex flex-col flex-1 min-h-0">
                <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain space-y-4 flex-1 min-h-0">
                  {formError && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                      {formError}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    {(['Deposit', 'Withdraw'] as FundEntryType[]).map((tp) => (
                      <button
                        key={tp}
                        type="button"
                        onClick={() => setForm({ ...form, entryType: tp })}
                        className={`min-h-[46px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border leading-tight cursor-pointer transition-colors ${
                          form.entryType === tp
                            ? tp === 'Deposit'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-red-600 text-white border-red-600'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50'
                        }`}
                      >
                        {tp === 'Deposit' ? t('+ Add to Fund') : t('− Withdraw from Fund')}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Title *', 'শিরোনাম *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder={tr(
                        'e.g., Opening Cash Fund, bKash Capital Add',
                        'যেমন: শুরুর নগদ ফান্ড বা বিকাশ জমা'
                      )}
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {tr('Amount (BDT ৳) *', 'টাকার পরিমাণ (৳) *')}
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        required
                        min="0"
                        step="0.01"
                        placeholder="0"
                        value={form.amount === 0 ? '' : form.amount}
                        onChange={(e) =>
                          setForm({ ...form, amount: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {tr('Date', 'তারিখ')}
                      </label>
                      <input
                        type="date"
                        value={form.fundDate}
                        onChange={(e) => setForm({ ...form, fundDate: e.target.value })}
                        className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Payment Channel', 'পেমেন্ট মাধ্যম')}
                    </label>
                    <select
                      value={form.paymentMethod}
                      onChange={(e) =>
                        setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })
                      }
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      {PAYMENT_METHODS.map((pm) => (
                        <option key={pm} value={pm}>
                          {pm}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Notes', 'নোট')}
                    </label>
                    <input
                      type="text"
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      placeholder={tr('Optional remark', 'ঐচ্ছিক নোট')}
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                </div>

                <div className="px-4 sm:px-5 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-3.5 border-t border-sky-200 bg-sky-50/95 flex items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="min-h-[44px] px-4 py-2 border border-sky-200 bg-white hover:bg-sky-50 rounded-lg text-sm font-medium text-slate-700 cursor-pointer"
                  >
                    {t('Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[44px] px-5 py-2 bg-sky-700 hover:bg-sky-800 disabled:opacity-60 text-white rounded-lg text-sm font-semibold cursor-pointer"
                  >
                    {saving ? t('Saving...') : t('Save Entry')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {confirmDelete && (
        <ModalPortal onClose={() => setConfirmDelete(null)}>
          <div
            className="animate-icy-backdrop fixed inset-0 z-[100] bg-slate-900/55 flex items-center justify-center p-4"
            onClick={() => setConfirmDelete(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-icy-modal bg-white border border-sky-200 max-w-sm w-full rounded-2xl p-5 space-y-4 shadow-2xl"
            >
              <h3 className="text-base font-bold text-slate-900">
                {tr('Delete Fund Entry?', 'ফান্ড এন্ট্রি মুছে ফেলবেন?')}
              </h3>
              <p className="text-sm text-slate-600">
                {tr('Remove', 'মুছে ফেলুন')} "{confirmDelete.title}" ({formatBDT(confirmDelete.amount)})?
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(null)}
                  className="min-h-[44px] px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  {t('Cancel')}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteFundEntry(confirmDelete.id);
                    setConfirmDelete(null);
                  }}
                  className="min-h-[44px] px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  {t('Delete')}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
