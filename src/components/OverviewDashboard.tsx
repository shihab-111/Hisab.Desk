import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  Plus,
  Receipt,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useAppData } from '../contexts/FirebaseContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  downloadCsvFile,
  formatBDT,
  getDhakaDateString,
  isDateInPeriod,
  normalizeBdPhone,
} from '../lib/utils';
import { ActiveTab, PAYMENT_METHODS, PeriodFilter } from '../types';

interface OverviewDashboardProps {
  onNavigate: (tab: ActiveTab) => void;
  onQuickAddFund: () => void;
  onQuickAddExpense: () => void;
  onQuickAddOrder: () => void;
}

export function OverviewDashboard({
  onNavigate,
  onQuickAddFund,
  onQuickAddExpense,
  onQuickAddOrder,
}: OverviewDashboardProps) {
  const { activeBusiness, orders, expenses, funds } = useAppData();
  const { t, tr } = useLanguage();

  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [customStart, setCustomStart] = useState(() => getDhakaDateString(-30));
  const [customEnd, setCustomEnd] = useState(() => getDhakaDateString());

  const usdRate = activeBusiness?.usdToBdtRate || 120;

  const getExpenseBdt = (exp: (typeof expenses)[number]) => {
    if (exp.currency === 'USD') {
      return exp.totalAmount * usdRate;
    }
    return exp.totalAmountBdt || exp.totalAmount;
  };

  const periodExpenses = useMemo(
    () =>
      expenses.filter((e) =>
        isDateInPeriod(e.expenseDate, period, customStart, customEnd)
      ),
    [expenses, period, customStart, customEnd]
  );

  const periodOrders = useMemo(
    () =>
      orders.filter((o) =>
        isDateInPeriod(o.orderDate, period, customStart, customEnd)
      ),
    [orders, period, customStart, customEnd]
  );

  const periodExpenseTotal = useMemo(
    () => periodExpenses.reduce((sum, e) => sum + getExpenseBdt(e), 0),
    [periodExpenses, usdRate]
  );

  const allTimeExpenseStats = useMemo(() => {
    let total = 0;
    let paid = 0;
    let due = 0;
    for (const e of expenses) {
      total += getExpenseBdt(e);
      paid += e.paidAmount || 0;
      due += e.dueAmount || 0;
    }
    return { total, paid, due };
  }, [expenses, usdRate]);

  const marketingSpend = useMemo(() => {
    return periodExpenses
      .filter(
        (e) =>
          e.category === 'Meta/Facebook Ads' ||
          e.category === 'Marketing & Promo'
      )
      .reduce((sum, e) => sum + getExpenseBdt(e), 0);
  }, [periodExpenses, usdRate]);

  const marketingShare =
    periodExpenseTotal > 0 ? (marketingSpend / periodExpenseTotal) * 100 : 0;

  // Fund Stats
  const fundStats = useMemo(() => {
    let deposits = 0;
    let withdrawals = 0;
    for (const f of funds) {
      if (f.entryType === 'Deposit') deposits += f.amount || 0;
      else withdrawals += f.amount || 0;
    }
    return {
      deposits,
      withdrawals,
      netManual: deposits - withdrawals,
    };
  }, [funds]);

  // Customer Sales (excluding Rejected / Not Received)
  const salesStats = useMemo(() => {
    const activePeriodOrders = periodOrders.filter(
      (o) => o.status !== 'Rejected / Not Received'
    );
    const periodRevenue = activePeriodOrders.reduce((s, o) => s + (o.totalSpent || 0), 0);
    const periodPaid = activePeriodOrders.reduce((s, o) => s + (o.paidAmount || 0), 0);
    const periodDue = activePeriodOrders.reduce((s, o) => s + (o.dueAmount || 0), 0);

    const allActiveOrders = orders.filter(
      (o) => o.status !== 'Rejected / Not Received'
    );
    const allTimeRevenue = allActiveOrders.reduce((s, o) => s + (o.totalSpent || 0), 0);
    const allTimePaid = allActiveOrders.reduce((s, o) => s + (o.paidAmount || 0), 0);
    const allTimeDue = allActiveOrders.reduce((s, o) => s + (o.dueAmount || 0), 0);
    const uniqueCustomers = new Set(
      orders.map((o) => normalizeBdPhone(o.phone)).filter(Boolean)
    ).size;

    return {
      periodRevenue,
      periodPaid,
      periodDue,
      allTimeRevenue,
      allTimePaid,
      allTimeDue,
      periodOrderCount: periodOrders.length,
      allOrderCount: orders.length,
      uniqueCustomers,
    };
  }, [periodOrders, orders]);

  const availableFundBalance =
    fundStats.netManual + salesStats.allTimePaid - allTimeExpenseStats.paid;
  const netProfit = salesStats.allTimeRevenue - allTimeExpenseStats.total;
  const netFundAfterAllDues =
    fundStats.netManual + salesStats.allTimeRevenue - allTimeExpenseStats.total;

  const profitBadge =
    netProfit > 0 ? 'PROFIT' : netProfit < 0 ? 'LOSS' : 'BREAK-EVEN';

  // Cost Breakdown Buckets (period)
  const costBreakdown = useMemo(() => {
    let ads = 0;
    let modelPhoto = 0;
    let opsOther = 0;

    for (const e of periodExpenses) {
      const bdt = getExpenseBdt(e);
      if (e.category === 'Meta/Facebook Ads' || e.category === 'Marketing & Promo') {
        ads += bdt;
      } else if (e.category === 'Photoshoot/Model') {
        modelPhoto += bdt;
      } else {
        opsOther += bdt;
      }
    }

    const totalCompare = ads + modelPhoto + opsOther;

    return {
      totalCompare,
      buckets: [
        { label: 'Marketing & Ads', amount: ads, color: 'bg-blue-600' },
        { label: 'Model & Photoshoot', amount: modelPhoto, color: 'bg-amber-500' },
        { label: 'Packaging, Raw, Rent & Other', amount: opsOther, color: 'bg-slate-600' },
      ],
    };
  }, [periodExpenses, usdRate]);

  const categorySplits = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of periodExpenses) {
      const prev = map.get(e.category) || 0;
      map.set(e.category, prev + getExpenseBdt(e));
    }
    return Array.from(map.entries())
      .map(([name, amount]) => ({
        name,
        amount,
        pct: periodExpenseTotal > 0 ? (amount / periodExpenseTotal) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [periodExpenses, periodExpenseTotal, usdRate]);

  const channelSplits = useMemo(() => {
    const map = new Map<string, number>();
    for (const method of PAYMENT_METHODS) {
      map.set(method, 0);
    }
    for (const e of periodExpenses) {
      const prev = map.get(e.paymentMethod) || 0;
      map.set(e.paymentMethod, prev + getExpenseBdt(e));
    }
    return Array.from(map.entries())
      .map(([name, amount]) => ({
        name,
        amount,
        pct: periodExpenseTotal > 0 ? (amount / periodExpenseTotal) * 100 : 0,
      }))
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount);
  }, [periodExpenses, periodExpenseTotal, usdRate]);

  // Live Recent Activity Feed
  const recentActivities = useMemo(() => {
    type ActivityItem = {
      id: string;
      type: 'Order' | 'Expense' | 'Fund';
      title: string;
      subtitle: string;
      amountText: string;
      date: string;
    };

    const items: ActivityItem[] = [];

    orders.slice(0, 5).forEach((o) => {
      items.push({
        id: `ord_${o.id}`,
        type: 'Order',
        title: `#${o.serialNumber} ${o.customerName}`,
        subtitle: `${o.productName} · ${o.status}`,
        amountText: `+${formatBDT(o.totalSpent)}`,
        date: o.orderDate,
      });
    });

    expenses.slice(0, 5).forEach((e) => {
      items.push({
        id: `exp_${e.id}`,
        type: 'Expense',
        title: e.title,
        subtitle: `${e.category} · ${e.paymentStatus} (${e.paymentMethod})`,
        amountText: `-${formatBDT(getExpenseBdt(e))}`,
        date: e.expenseDate,
      });
    });

    funds.slice(0, 4).forEach((f) => {
      items.push({
        id: `fnd_${f.id}`,
        type: 'Fund',
        title: f.title,
        subtitle: `${f.entryType} · ${f.paymentMethod}`,
        amountText: `${f.entryType === 'Deposit' ? '+' : '-'}${formatBDT(f.amount)}`,
        date: f.fundDate,
      });
    });

    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
  }, [orders, expenses, funds, usdRate]);

  const handleExportBusinessCsv = () => {
    const bizName = (activeBusiness?.name || 'business').replace(/\s+/g, '_');
    const headers = ['Section', 'Metric', 'Amount_BDT', 'Details'];
    const rows: (string | number)[][] = [
      ['Fund', 'Available Cash in Fund', Math.round(availableFundBalance), 'Manual Fund + Sales - Paid Expenses'],
      ['Fund', 'Manual Fund Added (Net)', Math.round(fundStats.netManual), `Deposits ${Math.round(fundStats.deposits)} - Withdrawals ${Math.round(fundStats.withdrawals)}`],
      ['Fund', 'Net Fund After All Dues', Math.round(netFundAfterAllDues), `Pending Expense Due: ${Math.round(allTimeExpenseStats.due)}`],
      ['Sales', 'Customer Sales (All-Time)', Math.round(salesStats.allTimeRevenue), `${salesStats.allOrderCount} orders`],
      ['Expenses', 'Total Business Expenses (All-Time)', Math.round(allTimeExpenseStats.total), `Paid: ${Math.round(allTimeExpenseStats.paid)} | Due: ${Math.round(allTimeExpenseStats.due)}`],
      ['Expenses', 'Period Business Expenses', Math.round(periodExpenseTotal), `${periodExpenses.length} entries`],
      ['Summary', 'Net Profit / Loss', Math.round(netProfit), profitBadge],
    ];
    downloadCsvFile(`${bizName}_overview_${getDhakaDateString()}.csv`, headers, rows);
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            {activeBusiness?.name || tr('Business', 'ব্যবসা')} {t('Overview')}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {tr('Real-time control center', 'রিয়েল-টাইম কন্ট্রোল সেন্টার')} · {tr('USD Rate:', 'ডলার রেট:')}{' '}
            <span className="font-mono-num font-medium">৳{usdRate}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onQuickAddOrder}
            className="icy-shimmer icy-btn-tap inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t('New Order')}
          </button>
          <button
            type="button"
            onClick={onQuickAddExpense}
            className="icy-btn-tap inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 bg-sky-700 hover:bg-sky-800 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Receipt className="w-4 h-4" />
            {t('Log Expense')}
          </button>
          <button
            type="button"
            onClick={onQuickAddFund}
            className="icy-btn-tap inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 bg-white/90 backdrop-blur-sm hover:bg-sky-50 border border-sky-200 text-slate-800 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Wallet className="w-4 h-4" />
            {t('Add Fund')}
          </button>
        </div>
      </div>

      {/* Period Selector + CSV Export Strip */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 bg-white/90 backdrop-blur-sm border border-sky-200 rounded-xl p-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 md:pb-0">
          {(
            [
              ['all', t('All Time')],
              ['today', t('Today')],
              ['7d', t('Last 7 Days')],
              ['month', t('This Month')],
              ['custom', t('Custom Range')],
            ] as [PeriodFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriod(key)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                period === key
                  ? 'bg-sky-700 text-white'
                  : 'bg-sky-100/70 text-slate-700 hover:bg-sky-200/70'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {period === 'custom' && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="flex-1 min-w-[130px] min-h-[38px] px-2.5 py-1 border border-slate-300 rounded-lg text-base sm:text-xs font-mono-num"
            />
            <span className="text-xs text-slate-500">{t('to')}</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="flex-1 min-w-[130px] min-h-[38px] px-2.5 py-1 border border-slate-300 rounded-lg text-base sm:text-xs font-mono-num"
            />
          </div>
        )}

        <button
          type="button"
          onClick={handleExportBusinessCsv}
          className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 border border-sky-200 bg-white/90 backdrop-blur-sm hover:bg-sky-50 text-slate-700 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          {t('Business CSV')}
        </button>
      </div>

      {/* Top 4 Business KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.04 }}
          onClick={() => onNavigate('fund')}
          className="icy-card-hover bg-white/90 backdrop-blur-sm border border-sky-200 hover:border-emerald-400 rounded-xl p-4 sm:p-5 cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">{t('Available Cash in Fund')}</p>
          <p
            className={`text-2xl font-bold font-mono-num mt-1.5 ${
              availableFundBalance >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {formatBDT(availableFundBalance)}
          </p>
          <p className="text-xs text-slate-600 mt-1.5 font-mono-num">
            {t('After sales & paid expenses')}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.09 }}
          onClick={() => onNavigate('orders')}
          className="icy-card-hover bg-white/90 backdrop-blur-sm border border-sky-200 hover:border-sky-400 rounded-xl p-4 sm:p-5 cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">{t('Product Sales Revenue')}</p>
          <p className="text-2xl font-bold text-slate-900 font-mono-num mt-1.5">
            {formatBDT(salesStats.periodRevenue)}
          </p>
          <p className="text-xs text-slate-600 mt-1.5 font-mono-num">
            {salesStats.periodOrderCount} {tr('orders in period', 'টি অর্ডার')} · {salesStats.uniqueCustomers} {tr('customers', 'কাস্টমার')}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.14 }}
          onClick={() => onNavigate('expenses')}
          className="icy-card-hover bg-white/90 backdrop-blur-sm border border-sky-200 hover:border-sky-400 rounded-xl p-4 sm:p-5 cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">{t('Business Expenses')}</p>
          <p className="text-2xl font-bold text-slate-900 font-mono-num mt-1.5">
            {formatBDT(periodExpenseTotal)}
          </p>
          <p className="text-xs text-slate-600 mt-1.5">
            {periodExpenses.length} {tr('transactions in period', 'টি লেনদেন')}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.19 }}
          onClick={() => onNavigate('expenses')}
          className="icy-card-hover bg-white/90 backdrop-blur-sm border border-sky-200 hover:border-sky-400 rounded-xl p-4 sm:p-5 cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">{t('Marketing & Ads Spend')}</p>
          <p className="text-2xl font-bold text-slate-900 font-mono-num mt-1.5">
            {formatBDT(marketingSpend)}
          </p>
          <p className="text-xs text-slate-600 mt-1.5 font-mono-num">
            {marketingShare.toFixed(1)}% {tr('share of period expenses', 'মোট খরচের অংশ')}
          </p>
        </motion.div>
      </div>

      {/* Business Fund, Profit & Loss Summary Card */}
      <div className="bg-white/90 backdrop-blur-sm border border-sky-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {t('Fund, Sales & Profit Summary')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('Live totals combined from Fund, Customer Orders, and Business Expenses')}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 text-sm font-bold">
            {netProfit > 0 ? (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <ArrowUpRight className="w-4 h-4" />
                {t(profitBadge)}
              </span>
            ) : netProfit < 0 ? (
              <span className="inline-flex items-center gap-1 text-red-600">
                <ArrowDownRight className="w-4 h-4" />
                {t(profitBadge)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-slate-700">
                <TrendingUp className="w-4 h-4" />
                {t(profitBadge)}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          <div className="space-y-1">
            <p className="text-xs text-slate-500">{t('Manual Fund Added (Net)')}</p>
            <p className="text-xl font-bold text-slate-900 font-mono-num">
              {formatBDT(fundStats.netManual)}
            </p>
            <p className="text-xs text-slate-600 font-mono-num">
              {tr('Deposits', 'জমা')} {formatBDT(fundStats.deposits)} · {tr('Withdrawals', 'উত্তোলন')} {formatBDT(fundStats.withdrawals)}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-slate-500">{t('Customer Sales (Revenue)')}</p>
            <p className="text-xl font-bold text-emerald-700 font-mono-num">
              {formatBDT(salesStats.allTimeRevenue)}
            </p>
            <p className="text-xs text-slate-600 font-mono-num">
              {t('Paid')}: {formatBDT(salesStats.allTimePaid)} · {t('Due')}: {formatBDT(salesStats.allTimeDue)}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-slate-500">{t('Total Cost (Business Expenses)')}</p>
            <p className="text-xl font-bold text-slate-900 font-mono-num">
              {formatBDT(allTimeExpenseStats.total)}
            </p>
            <p className="text-xs text-slate-600 font-mono-num">
              {t('Paid')}: {formatBDT(allTimeExpenseStats.paid)} · {t('Due')}: {formatBDT(allTimeExpenseStats.due)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 bg-sky-50/80 -mx-5 sm:-mx-6 -mb-5 sm:-mb-6 px-5 sm:px-6 py-4 rounded-b-xl">
          <div>
            <p className="text-xs text-slate-500">{t('Cash in Fund (Fund + Sales − Paid)')}</p>
            <p
              className={`text-lg font-bold font-mono-num mt-0.5 ${
                availableFundBalance >= 0 ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {formatBDT(availableFundBalance)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{t('Net Fund After All Dues')}</p>
            <p className="text-lg font-bold text-slate-900 font-mono-num mt-0.5">
              {formatBDT(netFundAfterAllDues)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{t('Net Profit / Loss (Sales − Cost)')}</p>
            <p
              className={`text-lg font-bold font-mono-num mt-0.5 ${
                netProfit > 0 ? 'text-emerald-700' : netProfit < 0 ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              {netProfit >= 0 ? '+' : ''}
              {formatBDT(netProfit)}
            </p>
          </div>
        </div>
      </div>

      {/* Cost Breakdown & Splits */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white/90 backdrop-blur-sm border border-sky-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">{t('Business Cost Breakdown')}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {tr('Period expenses breakdown', 'খরচের খাতভিত্তিক হিসাব')} (USD = ৳{usdRate})
            </p>
          </div>

          {costBreakdown.totalCompare > 0 ? (
            <>
              <div className="h-3.5 w-full rounded-full overflow-hidden bg-slate-100 flex">
                {costBreakdown.buckets.map((b) => {
                  const pct = (b.amount / costBreakdown.totalCompare) * 100;
                  if (pct <= 0) return null;
                  return (
                    <motion.div
                      key={b.label}
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.6, ease: 'easeOut' }}
                      className={`${b.color} h-full`}
                      title={`${t(b.label)}: ${formatBDT(b.amount)} (${pct.toFixed(1)}%)`}
                    />
                  );
                })}
              </div>

              <div className="space-y-3 pt-1">
                {costBreakdown.buckets.map((b, idx) => {
                  const pct =
                    costBreakdown.totalCompare > 0
                      ? (b.amount / costBreakdown.totalCompare) * 100
                      : 0;
                  return (
                    <div key={b.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{t(b.label)}</span>
                        <span className="font-mono-num font-semibold text-slate-900">
                          {formatBDT(b.amount)} ({pct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, pct)}%` }}
                          transition={{ duration: 0.65, delay: 0.08 * idx, ease: 'easeOut' }}
                          className={`h-full ${b.color} rounded-full`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500 py-6 text-center">
              {t('Log business expenses to see the cost breakdown.')}
            </p>
          )}
        </div>

        <div className="bg-white/90 backdrop-blur-sm border border-sky-200 rounded-xl p-5 space-y-5">
          <div className="space-y-3">
            <h3 className="text-base font-bold text-slate-900">{t('Category Spend Splits')}</h3>
            {categorySplits.length > 0 ? (
              <div className="space-y-2">
                {categorySplits.map((c) => (
                  <div
                    key={c.name}
                    className="flex items-center justify-between text-xs py-1 border-b border-sky-100 last:border-0"
                  >
                    <span className="font-medium text-slate-700">{c.name}</span>
                    <span className="font-mono-num text-slate-900 font-semibold">
                      {formatBDT(c.amount)} · {c.pct.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">{t('No expenses logged in this period.')}</p>
            )}
          </div>

          <div className="space-y-3 pt-3 border-t border-sky-100">
            <h3 className="text-base font-bold text-slate-900">{t('BD Payment Channel Splits')}</h3>
            {channelSplits.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {channelSplits.map((ch) => (
                  <div
                    key={ch.name}
                    className="p-2.5 rounded-lg bg-sky-50/90 border border-sky-200/80 flex items-center justify-between"
                  >
                    <span className="text-xs font-semibold text-slate-700">{ch.name}</span>
                    <span className="text-xs font-mono-num font-bold text-slate-900">
                      {formatBDT(ch.amount)} ({ch.pct.toFixed(0)}%)
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">{t('No channel activity in this period.')}</p>
            )}
          </div>
        </div>
      </div>

      {/* Live Recent Activity Feed */}
      <div className="bg-white/90 backdrop-blur-sm border border-sky-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">{t('Recent Activity')}</h3>
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            {t('View All Orders')}
          </button>
        </div>

        {recentActivities.length > 0 ? (
          <div className="divide-y divide-sky-100">
            {recentActivities.map((act, idx) => (
              <motion.div
                key={act.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.03 }}
                className="py-3 px-2 -mx-2 rounded-lg hover:bg-sky-50/70 transition-colors flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{act.title}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {t(act.type)} · {act.subtitle} · {act.date}
                  </p>
                </div>
                <span
                  className={`font-mono-num font-bold text-sm shrink-0 ${
                    act.amountText.startsWith('+')
                      ? 'text-emerald-700'
                      : 'text-slate-900'
                  }`}
                >
                  {act.amountText}
                </span>
              </motion.div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500 py-4 text-center">
            {t('No activity yet. Start by recording a customer order, logging an expense, or adding fund capital.')}
          </p>
        )}
      </div>
    </div>
  );
}
