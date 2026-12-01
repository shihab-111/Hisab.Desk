import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Download,
  Edit3,
  Plus,
  Repeat,
  Search,
  Square,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { OrderInput, useAppData } from '../contexts/FirebaseContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ModalPortal } from './ModalPortal';
import {
  downloadCsvFile,
  formatBDT,
  getDhakaDateString,
  normalizeBdPhone,
} from '../lib/utils';
import {
  BD_DISTRICTS,
  CustomerOrder,
  DELIVERY_CHARGE_PRESETS,
  NUMBER_OPTIONS,
  ORDER_STATUSES,
  OrderStatus,
  PRODUCT_SIZE_PRESETS,
} from '../types';

interface CustomersOrdersViewProps {
  openNewTrigger?: number;
  onConsumeNewTrigger?: () => void;
}

type StatusFilter = 'All' | OrderStatus;
type OrderPayMode = 'full_paid' | 'partial' | 'full_due';

export function CustomersOrdersView({
  openNewTrigger = 0,
  onConsumeNewTrigger,
}: CustomersOrdersViewProps) {
  const {
    activeBusiness,
    orders,
    createOrder,
    updateOrder,
    updateOrderStatus,
    payOrderDue,
    markOrderPaid,
    deleteOrder,
  } = useAppData();
  const { t, tr } = useLanguage();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [showForm, setShowForm] = useState(false);
  const [editingOrder, setEditingOrder] = useState<CustomerOrder | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Pay Due mini modal
  const [payDueTarget, setPayDueTarget] = useState<CustomerOrder | null>(null);
  const [payDueInput, setPayDueInput] = useState('');
  const [payingDue, setPayingDue] = useState(false);

  const [confirmDeleteOrder, setConfirmDeleteOrder] = useState<CustomerOrder | null>(null);

  const buildEmptyForm = (): OrderInput => ({
    orderDate: getDhakaDateString(),
    customerName: '',
    phone: '+8801',
    numberOption: 'Call / Phone',
    district: 'Dhaka',
    zone: '',
    area: '',
    address: '',
    productId: '',
    productName: '',
    productSize: 'Free Size',
    itemType: 'parcel',
    weight: 0.5,
    storeName: activeBusiness?.defaultStoreName || activeBusiness?.name || '',
    merchantOrderId: '',
    quantity: 1,
    unitPrice: 0,
    deliveryCharge: 70,
    totalSpent: 70,
    paidAmount: 0,
    dueAmount: 70,
    status: 'Pending',
    pathaoDispatched: false,
    notes: '',
  });

  const [form, setForm] = useState<OrderInput>(buildEmptyForm);
  const [payMode, setPayMode] = useState<OrderPayMode>('full_due');

  useEffect(() => {
    if (openNewTrigger > 0) {
      setEditingOrder(null);
      setForm(buildEmptyForm());
      setPayMode('full_due');
      setFormError('');
      setShowForm(true);
      onConsumeNewTrigger?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openNewTrigger]);

  const customerLifetimeMap = useMemo(() => {
    const map = new Map<string, { orderCount: number; totalSpent: number }>();
    for (const o of orders) {
      const key = normalizeBdPhone(o.phone) || o.customerName.trim().toLowerCase();
      const prev = map.get(key) || { orderCount: 0, totalSpent: 0 };
      map.set(key, {
        orderCount: prev.orderCount + 1,
        totalSpent: prev.totalSpent + (o.totalSpent || 0),
      });
    }
    return map;
  }, [orders]);

  const summary = useMemo(() => {
    const uniqueCustomers = customerLifetimeMap.size;
    const totalOrders = orders.length;
    let totalPaid = 0;
    let totalDue = 0;
    const counts: Record<StatusFilter, number> = {
      All: orders.length,
      Paid: 0,
      Pending: 0,
      'Not Received Call': 0,
      'Rejected / Not Received': 0,
    };
    for (const o of orders) {
      if (counts[o.status] !== undefined) {
        counts[o.status] += 1;
      }
      if (o.status !== 'Rejected / Not Received') {
        totalPaid += o.paidAmount || 0;
        totalDue += o.dueAmount || 0;
      }
    }
    return { uniqueCustomers, totalOrders, totalPaid, totalDue, counts };
  }, [orders, customerLifetimeMap]);

  const filteredOrders = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(o.serialNumber).includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.productName.toLowerCase().includes(q) ||
        o.merchantOrderId.toLowerCase().includes(q) ||
        o.district.toLowerCase().includes(q) ||
        o.address.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, deferredSearch]);

  const computedOrderTotal =
    Math.max(1, Number(form.quantity) || 1) * Math.max(0, Number(form.unitPrice) || 0) +
    Math.max(0, Number(form.deliveryCharge) || 0);

  const syncPricingAndPayment = (
    nextQty: number,
    nextUnitPrice: number,
    nextDelivery: number
  ) => {
    const total =
      Math.max(1, nextQty) * Math.max(0, nextUnitPrice) + Math.max(0, nextDelivery);
    setForm((prev) => {
      let paid = prev.paidAmount;
      let due = prev.dueAmount;
      if (payMode === 'full_paid' || prev.status === 'Paid') {
        paid = total;
        due = 0;
      } else if (prev.status === 'Rejected / Not Received') {
        paid = 0;
        due = 0;
      } else if (payMode === 'full_due') {
        paid = 0;
        due = total;
      } else {
        paid = Math.min(total, Math.max(0, prev.paidAmount));
        due = Math.max(0, Math.round((total - paid) * 100) / 100);
      }
      return {
        ...prev,
        quantity: nextQty,
        unitPrice: nextUnitPrice,
        deliveryCharge: nextDelivery,
        totalSpent: total,
        paidAmount: Math.round(paid * 100) / 100,
        dueAmount: Math.round(due * 100) / 100,
      };
    });
  };

  const handlePayModeChange = (mode: OrderPayMode) => {
    setPayMode(mode);
    const total = computedOrderTotal;
    if (mode === 'full_paid') {
      setForm((prev) => ({
        ...prev,
        paidAmount: total,
        dueAmount: 0,
        status: prev.status === 'Rejected / Not Received' ? 'Paid' : 'Paid',
      }));
    } else if (mode === 'full_due') {
      setForm((prev) => ({
        ...prev,
        paidAmount: 0,
        dueAmount: total,
        status: prev.status === 'Paid' ? 'Pending' : prev.status,
      }));
    } else {
      const existingPartial =
        form.paidAmount > 0 && form.paidAmount < total
          ? form.paidAmount
          : Math.round((total / 2) * 100) / 100;
      setForm((prev) => ({
        ...prev,
        paidAmount: existingPartial,
        dueAmount: Math.max(0, Math.round((total - existingPartial) * 100) / 100),
        status: prev.status === 'Paid' ? 'Pending' : prev.status,
      }));
    }
  };

  const handlePaidInputChange = (val: string) => {
    const total = computedOrderTotal;
    const paid = Math.max(0, Math.min(total, Number(val) || 0));
    const due = Math.max(0, Math.round((total - paid) * 100) / 100);
    if (due <= 0.01 && total > 0) {
      setPayMode('full_paid');
      setForm((prev) => ({
        ...prev,
        paidAmount: total,
        dueAmount: 0,
        status: 'Paid',
      }));
    } else if (paid <= 0) {
      setPayMode('full_due');
      setForm((prev) => ({
        ...prev,
        paidAmount: 0,
        dueAmount: total,
        status: prev.status === 'Paid' ? 'Pending' : prev.status,
      }));
    } else {
      setPayMode('partial');
      setForm((prev) => ({
        ...prev,
        paidAmount: paid,
        dueAmount: due,
        status: prev.status === 'Paid' ? 'Pending' : prev.status,
      }));
    }
  };

  const handleDueInputChange = (val: string) => {
    const total = computedOrderTotal;
    const due = Math.max(0, Math.min(total, Number(val) || 0));
    const paid = Math.max(0, Math.round((total - due) * 100) / 100);
    if (due <= 0.01 && total > 0) {
      setPayMode('full_paid');
      setForm((prev) => ({
        ...prev,
        paidAmount: total,
        dueAmount: 0,
        status: 'Paid',
      }));
    } else if (paid <= 0) {
      setPayMode('full_due');
      setForm((prev) => ({
        ...prev,
        paidAmount: 0,
        dueAmount: total,
        status: prev.status === 'Paid' ? 'Pending' : prev.status,
      }));
    } else {
      setPayMode('partial');
      setForm((prev) => ({
        ...prev,
        paidAmount: paid,
        dueAmount: due,
        status: prev.status === 'Paid' ? 'Pending' : prev.status,
      }));
    }
  };

  const handleFormStatusChange = (nextStatus: OrderStatus) => {
    const total = computedOrderTotal;
    if (nextStatus === 'Paid') {
      setPayMode('full_paid');
      setForm((prev) => ({
        ...prev,
        status: nextStatus,
        paidAmount: total,
        dueAmount: 0,
      }));
    } else if (nextStatus === 'Rejected / Not Received') {
      setPayMode('full_due');
      setForm((prev) => ({
        ...prev,
        status: nextStatus,
        paidAmount: 0,
        dueAmount: 0,
      }));
    } else {
      setForm((prev) => {
        const nextPaid = prev.status === 'Paid' ? 0 : Math.min(total, prev.paidAmount);
        const nextDue = Math.max(0, Math.round((total - nextPaid) * 100) / 100);
        setPayMode(nextPaid > 0 ? 'partial' : 'full_due');
        return {
          ...prev,
          status: nextStatus,
          paidAmount: nextPaid,
          dueAmount: nextDue,
        };
      });
    }
  };

  const openNewModal = () => {
    setEditingOrder(null);
    setForm(buildEmptyForm());
    setPayMode('full_due');
    setFormError('');
    setShowForm(true);
  };

  const openEditModal = (order: CustomerOrder) => {
    setEditingOrder(order);
    const total = order.totalSpent || 0;
    const paid = Math.min(total, Math.max(0, order.paidAmount || 0));
    const due = Math.max(0, Math.round((total - paid) * 100) / 100);
    setPayMode(
      order.status === 'Paid' || (due <= 0.01 && total > 0)
        ? 'full_paid'
        : paid > 0
          ? 'partial'
          : 'full_due'
    );
    setForm({
      orderDate: order.orderDate,
      customerName: order.customerName,
      phone: order.phone,
      numberOption: order.numberOption,
      district: order.district,
      zone: order.zone,
      area: order.area,
      address: order.address,
      productId: order.productId,
      productName: order.productName,
      productSize: order.productSize,
      itemType: order.itemType,
      weight: order.weight,
      storeName: order.storeName,
      merchantOrderId: order.merchantOrderId,
      quantity: order.quantity,
      unitPrice: order.unitPrice,
      deliveryCharge: order.deliveryCharge,
      totalSpent: total,
      paidAmount: paid,
      dueAmount: due,
      status: order.status,
      pathaoDispatched: order.pathaoDispatched,
      notes: order.notes,
    });
    setFormError('');
    setShowForm(true);
  };

  const openRepeatModal = (order: CustomerOrder) => {
    setEditingOrder(null);
    setPayMode('full_due');
    setForm({
      orderDate: getDhakaDateString(),
      customerName: order.customerName,
      phone: order.phone,
      numberOption: order.numberOption,
      district: order.district,
      zone: order.zone,
      area: order.area,
      address: order.address,
      productId: order.productId,
      productName: order.productName,
      productSize: order.productSize,
      itemType: order.itemType,
      weight: order.weight,
      storeName: order.storeName || activeBusiness?.defaultStoreName || '',
      merchantOrderId: '',
      quantity: order.quantity,
      unitPrice: order.unitPrice,
      deliveryCharge: order.deliveryCharge,
      totalSpent: order.totalSpent,
      paidAmount: 0,
      dueAmount: order.totalSpent,
      status: 'Pending',
      pathaoDispatched: false,
      notes: '',
    });
    setFormError('');
    setShowForm(true);
  };

  const validateForm = (): string | null => {
    if (!form.customerName.trim())
      return tr('Customer name is required.', 'কাস্টমারের নাম অবশ্যই দিতে হবে।');
    if (form.phone.trim().length < 5)
      return tr('Valid BD phone number is required.', 'সঠিক বাংলাদেশি ফোন নম্বর দিন।');
    if (!form.productName.trim())
      return tr('Product name is required.', 'পণ্যের নাম অবশ্যই দিতে হবে।');
    return null;
  };

  const handleSaveOrder = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (saving) return;
    const err = validateForm();
    if (err) {
      setFormError(err);
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const normalizedPhone = normalizeBdPhone(form.phone);
      const total = computedOrderTotal;
      const paid =
        form.status === 'Paid'
          ? total
          : form.status === 'Rejected / Not Received'
            ? 0
            : Math.min(total, Math.max(0, Number(form.paidAmount) || 0));
      const due =
        form.status === 'Rejected / Not Received'
          ? 0
          : Math.max(0, Math.round((total - paid) * 100) / 100);

      const payload: OrderInput = {
        ...form,
        phone: normalizedPhone,
        totalSpent: total,
        paidAmount: Math.round(paid * 100) / 100,
        dueAmount: due,
        pathaoDispatched: false,
      };

      if (editingOrder) {
        await updateOrder(editingOrder.id, payload);
      } else {
        await createOrder(payload);
      }
      setShowForm(false);
      setEditingOrder(null);
    } catch (errSave) {
      setFormError(errSave instanceof Error ? errSave.message : 'Failed to save order');
    } finally {
      setSaving(false);
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allVisibleSelected =
    filteredOrders.length > 0 && filteredOrders.every((o) => selectedIds.has(o.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        filteredOrders.forEach((o) => next.delete(o.id));
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        filteredOrders.forEach((o) => next.add(o.id));
        return next;
      });
    }
  };

  const exportOrdersToCsv = (list: CustomerOrder[], label: string) => {
    const bizName = (activeBusiness?.name || 'business').replace(/\s+/g, '_');
    const headers = [
      'Serial Number',
      'Customer Name',
      'Customer & Phone',
      'Delivery Location',
      'Product & Qty',
      'Order Total',
      'Outcome Status',
      'Delivery Charge',
      'Product Name',
      'Size',
    ];

    const sorted = [...list].sort((a, b) => a.serialNumber - b.serialNumber);
    const totalSpentSum = sorted.reduce((s, o) => s + (o.totalSpent || 0), 0);
    const totalDeliverySum = sorted.reduce((s, o) => s + (o.deliveryCharge || 0), 0);

    const rows: (string | number)[][] = sorted.map((o) => [
      o.serialNumber,
      o.customerName,
      `${o.customerName} (${o.phone})`,
      [o.district, o.zone, o.area, o.address].filter(Boolean).join(', '),
      `${o.productName}${o.productSize ? ` (${o.productSize})` : ''} x ${o.quantity}`,
      o.totalSpent,
      o.status,
      o.deliveryCharge,
      o.productName,
      o.productSize || '',
    ]);

    rows.push([
      'TOTAL',
      `${sorted.length} Orders`,
      '',
      '',
      '',
      totalSpentSum,
      '',
      totalDeliverySum,
      '',
      '',
    ]);

    downloadCsvFile(
      `${bizName}_orders_${label}_${getDhakaDateString()}.csv`,
      headers,
      rows
    );
  };

  const getStatusColor = (status: OrderStatus) => {
    switch (status) {
      case 'Paid':
        return 'text-emerald-700 bg-emerald-50 border-emerald-200';
      case 'Rejected / Not Received':
        return 'text-red-700 bg-red-50 border-red-200';
      case 'Not Received Call':
        return 'text-amber-800 bg-amber-50 border-amber-200';
      default:
        return 'text-slate-700 bg-slate-100 border-sky-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            {t('Customers & Orders')}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {t('Manage BD customer orders, paid/due amounts, outcomes, and CSV exports')}
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="icy-shimmer icy-btn-tap inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t('Add Order')}
        </button>
      </div>

      {/* Top 4 Live Summary Cards (Mobile 2x2, Desktop 4x1) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bg-white border border-sky-200 rounded-xl p-3.5 sm:p-4">
          <p className="text-xs font-medium text-slate-500">{t('Saved BD Customers')}</p>
          <p className="text-xl sm:text-2xl font-bold text-slate-900 font-mono-num mt-1">
            {summary.uniqueCustomers.toLocaleString('en-US')}
          </p>
        </div>
        <div className="bg-white border border-sky-200 rounded-xl p-3.5 sm:p-4">
          <p className="text-xs font-medium text-slate-500">{t('Recorded Customer Orders')}</p>
          <p className="text-xl sm:text-2xl font-bold text-slate-900 font-mono-num mt-1">
            {summary.totalOrders.toLocaleString('en-US')}
          </p>
        </div>
        <div className="bg-white border border-sky-200 rounded-xl p-3.5 sm:p-4">
          <p className="text-xs font-medium text-slate-500">{t('Customer Paid')} (৳)</p>
          <p className="text-xl sm:text-2xl font-bold text-emerald-700 font-mono-num mt-1">
            {formatBDT(summary.totalPaid)}
          </p>
        </div>
        <div className="bg-white border border-sky-200 rounded-xl p-3.5 sm:p-4">
          <p className="text-xs font-medium text-slate-500">{t('Customer Due (Baki)')}</p>
          <p className="text-xl sm:text-2xl font-bold text-red-600 font-mono-num mt-1">
            {formatBDT(summary.totalDue)}
          </p>
        </div>
      </div>

      {/* Clickable Outcome Category Counters & Filters */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap">
        {(
          [
            ['All', 'All Orders'],
            ['Paid', 'Paid'],
            ['Pending', 'Pending'],
            ['Not Received Call', 'Not Received Call'],
            ['Rejected / Not Received', 'Rejected / Not Received'],
          ] as [StatusFilter, string][]
        ).map(([key, label]) => {
          const active = statusFilter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`icy-btn-tap min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-sky-700 text-white border-sky-700'
                  : 'bg-white/90 backdrop-blur-sm text-slate-700 border-sky-200 hover:bg-sky-50/90'
              }`}
            >
              {t(label)} · <span className="font-mono-num">{summary.counts[key]}</span>
            </button>
          );
        })}
      </div>

      {/* Search + Bulk Actions & CSV Export Bar */}
      <div className="bg-white/90 backdrop-blur-sm border border-sky-200 rounded-xl p-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Search by serial, customer name, phone, district, product...')}
            className="w-full min-h-[44px] pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleSelectAllVisible}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 border border-slate-300 bg-white/90 backdrop-blur-sm hover:bg-sky-50/90 text-slate-700 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            {allVisibleSelected ? (
              <CheckSquare className="w-4 h-4 text-emerald-600" />
            ) : (
              <Square className="w-4 h-4 text-slate-400" />
            )}
            {allVisibleSelected ? t('Deselect All') : t('Select All')}
          </button>

          <button
            type="button"
            disabled={selectedIds.size === 0}
            onClick={() =>
              exportOrdersToCsv(
                orders.filter((o) => selectedIds.has(o.id)),
                'selected'
              )
            }
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 border border-slate-300 bg-white/90 backdrop-blur-sm hover:bg-sky-50/90 disabled:opacity-40 text-slate-800 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {t('Export Selected CSV')} ({selectedIds.size})
          </button>

          <button
            type="button"
            disabled={orders.length === 0}
            onClick={() => exportOrdersToCsv(filteredOrders, 'all')}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 bg-sky-700 hover:bg-sky-800 disabled:opacity-40 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {t('Export All CSV')}
          </button>
        </div>
      </div>

      {/* Empty State */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white/90 backdrop-blur-sm border border-sky-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900">
            {orders.length === 0
              ? t('No customer orders found')
              : tr('No matching orders found', 'কোনো মিল থাকা অর্ডার পাওয়া যায়নি')}
          </p>
          <p className="text-sm text-slate-500">
            {orders.length === 0
              ? t('Record your first BD customer order to start tracking serial #1, #2, #3...')
              : tr('Try clearing your search or switching the status filter above.', 'সার্চ পরিষ্কার করুন বা উপরের স্ট্যাটাস ফিল্টার পরিবর্তন করুন।')}
          </p>
          {orders.length === 0 && (
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 bg-emerald-600 text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {t('Add First Order')}
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table (PC) */}
          <div className="hidden lg:block bg-white/90 backdrop-blur-sm border border-sky-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-sky-200 bg-sky-50/90 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-3 w-10">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      aria-label={t('Select All')}
                      className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3">{tr('Serial # & Date', 'সিরিয়াল ও তারিখ')}</th>
                  <th className="py-3 px-3">{tr('Customer & Phone', 'কাস্টমার ও ফোন')}</th>
                  <th className="py-3 px-3">{tr('Delivery Location', 'ডেলিভারি ঠিকানা')}</th>
                  <th className="py-3 px-3">{tr('Product & Qty', 'পণ্য ও পরিমাণ')}</th>
                  <th className="py-3 px-3 text-right">{tr('Total / Paid / Due', 'মোট / পরিশোধ / বাকি')}</th>
                  <th className="py-3 px-3">{tr('Outcome Status', 'অর্ডার স্ট্যাটাস')}</th>
                  <th className="py-3 px-3 text-right">{tr('Actions', 'অ্যাকশন')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredOrders.map((order) => {
                  const custKey =
                    normalizeBdPhone(order.phone) || order.customerName.trim().toLowerCase();
                  const custStats = customerLifetimeMap.get(custKey);
                  return (
                    <tr key={order.id} className="hover:bg-sky-50/80 transition-colors">
                      <td className="py-3 px-3 align-top">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(order.id)}
                          onChange={() => toggleSelectOne(order.id)}
                          aria-label={`Select order ${order.serialNumber}`}
                          className="w-4 h-4 mt-1 rounded accent-emerald-600 cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <div className="font-mono-num font-bold text-slate-900">
                          #{order.serialNumber}
                        </div>
                        <div className="font-mono-num text-xs text-slate-500">
                          {order.orderDate}
                        </div>
                        {order.merchantOrderId && (
                          <div className="text-[11px] text-slate-400 font-mono-num mt-0.5">
                            {order.merchantOrderId}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="font-semibold text-slate-900">{order.customerName}</div>
                        <div className="text-xs text-slate-600 font-mono-num">
                          {order.phone} · {order.numberOption}
                        </div>
                        {custStats && custStats.orderCount > 1 && (
                          <div className="text-[11px] text-emerald-700 font-medium mt-0.5 font-mono-num">
                            {custStats.orderCount} {tr('orders', 'অর্ডার')} · {tr('Lifetime', 'মোট')} {formatBDT(custStats.totalSpent)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top max-w-[220px]">
                        <div className="text-xs font-medium text-slate-800">
                          {[order.district, order.zone, order.area].filter(Boolean).join(' / ') || 'BD'}
                        </div>
                        <div className="text-xs text-slate-500 line-clamp-2">{order.address}</div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="font-medium text-slate-900">{order.productName}</div>
                        <div className="text-xs text-slate-500 font-mono-num">
                          {order.productSize ? `${order.productSize} · ` : ''}
                          {tr('Qty', 'সংখ্যা')} {order.quantity} × {formatBDT(order.unitPrice)} + {tr('Del', 'ডেলি')} {formatBDT(order.deliveryCharge)}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top text-right whitespace-nowrap font-mono-num">
                        <div className="font-bold text-slate-900">
                          {formatBDT(order.totalSpent)}
                        </div>
                        {order.status !== 'Rejected / Not Received' && (
                          <>
                            <div className="text-xs text-emerald-700 font-semibold">
                              {t('Paid')}: {formatBDT(order.paidAmount)}
                            </div>
                            {order.dueAmount > 0 && (
                              <div className="text-xs text-red-600 font-bold">
                                {t('Due')}: {formatBDT(order.dueAmount)}
                              </div>
                            )}
                          </>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top">
                        <select
                          value={order.status}
                          onChange={(e) =>
                            updateOrderStatus(order.id, e.target.value as OrderStatus)
                          }
                          aria-label={`Order #${order.serialNumber} status`}
                          className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg border cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-500 ${getStatusColor(
                            order.status
                          )}`}
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {t(st)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {order.dueAmount > 0 && order.status !== 'Rejected / Not Received' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setPayDueTarget(order);
                                  setPayDueInput(String(Math.round(order.dueAmount)));
                                }}
                                className="min-h-[36px] px-2 py-1 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                title={t('Pay Due')}
                              >
                                <Wallet className="w-3.5 h-3.5" />
                                {t('Pay Due')}
                              </button>
                              <button
                                type="button"
                                onClick={() => markOrderPaid(order)}
                                className="min-h-[36px] px-2 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                title={t('Mark Paid')}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {t('Paid')}
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => openRepeatModal(order)}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                            title={tr('Repeat Order (+1)', 'একই কাস্টমারের নতুন অর্ডার (+১)')}
                          >
                            <Repeat className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(order)}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                            title={t('Edit')}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOrder(order)}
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
            {filteredOrders.map((order) => {
              const custKey =
                normalizeBdPhone(order.phone) || order.customerName.trim().toLowerCase();
              const custStats = customerLifetimeMap.get(custKey);
              return (
                <div
                  key={order.id}
                  className="bg-white border border-sky-200 rounded-xl p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(order.id)}
                        onChange={() => toggleSelectOne(order.id)}
                        className="w-5 h-5 mt-0.5 rounded accent-emerald-600 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs font-mono-num text-slate-600">
                          <span className="font-bold text-slate-900 text-sm">
                            #{order.serialNumber}
                          </span>
                          <span>·</span>
                          <span>{order.orderDate}</span>
                        </div>
                        <h3 className="font-bold text-slate-900 text-base mt-0.5 truncate">
                          {order.customerName}
                        </h3>
                        <p className="text-xs text-slate-600 font-mono-num truncate">
                          {order.phone} · {order.numberOption}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-num font-bold text-base text-slate-900">
                        {formatBDT(order.totalSpent)}
                      </div>
                      {custStats && custStats.orderCount > 1 && (
                        <div className="text-[11px] text-emerald-700 font-mono-num">
                          {custStats.orderCount} {tr('orders', 'অর্ডার')}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Paid & Due Strip */}
                  {order.status !== 'Rejected / Not Received' && (
                    <div className="flex items-center justify-between gap-2 text-xs font-mono-num bg-white border border-sky-100 rounded-lg px-3 py-2">
                      <span className="font-semibold text-emerald-700">
                        {t('Paid')}: {formatBDT(order.paidAmount)}
                      </span>
                      <span
                        className={`font-bold ${
                          order.dueAmount > 0 ? 'text-red-600' : 'text-slate-500'
                        }`}
                      >
                        {t('Due')}: {formatBDT(order.dueAmount)}
                      </span>
                    </div>
                  )}

                  <div className="text-xs text-slate-600 space-y-1 bg-sky-50/80 border border-sky-100 rounded-lg p-2.5">
                    <p className="font-semibold text-slate-800">
                      {order.productName} {order.productSize ? `(${order.productSize})` : ''} × {order.quantity}
                    </p>
                    <p className="font-mono-num">
                      {tr('Price', 'দাম')} {formatBDT(order.unitPrice)} · {tr('Delivery', 'ডেলিভারি')} {formatBDT(order.deliveryCharge)}
                    </p>
                    <p className="text-slate-500">
                      {[order.district, order.zone, order.area].filter(Boolean).join(', ')} — {order.address}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={order.status}
                      onChange={(e) =>
                        updateOrderStatus(order.id, e.target.value as OrderStatus)
                      }
                      className={`min-h-[42px] px-3 py-1.5 text-sm font-semibold rounded-lg border flex-1 ${getStatusColor(
                        order.status
                      )}`}
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {t(st)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {order.dueAmount > 0 && order.status !== 'Rejected / Not Received' && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPayDueTarget(order);
                          setPayDueInput(String(Math.round(order.dueAmount)));
                        }}
                        className="min-h-[42px] px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        {t('Pay Due')}
                      </button>
                      <button
                        type="button"
                        onClick={() => markOrderPaid(order)}
                        className="min-h-[42px] px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {t('Mark Paid')}
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openRepeatModal(order)}
                      className="min-h-[42px] px-2 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Repeat className="w-3.5 h-3.5" />
                      {tr('Repeat', 'পুনরায়')}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(order)}
                      className="min-h-[42px] px-2 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      {t('Edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOrder(order)}
                      className="min-h-[42px] px-2 py-1.5 text-xs font-semibold text-red-600 bg-red-50/70 border border-red-200 rounded-lg flex items-center justify-center gap-1 cursor-pointer"
                      aria-label={t('Delete')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {t('Delete')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Add / Edit Customer Order Modal */}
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
                  {editingOrder
                    ? `${tr('Edit Order', 'অর্ডার এডিট')} #${editingOrder.serialNumber}`
                    : tr('New Customer Order', 'নতুন কাস্টমার অর্ডার')}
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

              <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain space-y-5 flex-1 min-h-0">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {formError}
                </div>
              )}

              {/* Section: Contact & Location */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  {tr('1. Contact & Delivery Location', '১. যোগাযোগ ও ডেলিভারি ঠিকানা')}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Order Date *', 'অর্ডারের তারিখ *')}
                    </label>
                    <input
                      type="date"
                      value={form.orderDate}
                      onChange={(e) => setForm({ ...form, orderDate: e.target.value })}
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Customer Name *', 'কাস্টমারের নাম *')}
                    </label>
                    <input
                      type="text"
                      value={form.customerName}
                      onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                      placeholder={tr('Full name', 'পূর্ণ নাম')}
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('BD Phone (+8801XXXXXXXXX) *', 'মোবাইল নম্বর (+8801XXXXXXXXX) *')}
                    </label>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+88017XXXXXXXX"
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Number Option', 'নম্বরের মাধ্যম')}
                    </label>
                    <select
                      value={form.numberOption}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          numberOption: e.target.value as CustomerOrder['numberOption'],
                        })
                      }
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm bg-white"
                    >
                      {NUMBER_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('District', 'জেলা')}
                    </label>
                    <input
                      type="text"
                      list="bd-districts-list"
                      value={form.district}
                      onChange={(e) => setForm({ ...form, district: e.target.value })}
                      placeholder="Dhaka"
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm"
                    />
                    <datalist id="bd-districts-list">
                      {BD_DISTRICTS.map((d) => (
                        <option key={d} value={d} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Zone', 'জোন')}
                    </label>
                    <input
                      type="text"
                      value={form.zone}
                      onChange={(e) => setForm({ ...form, zone: e.target.value })}
                      placeholder={tr('e.g., Mirpur', 'যেমন: মিরপুর')}
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Area', 'এলাকা')}
                    </label>
                    <input
                      type="text"
                      value={form.area}
                      onChange={(e) => setForm({ ...form, area: e.target.value })}
                      placeholder={tr('e.g., Mirpur 10', 'যেমন: মিরপুর ১০')}
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {tr('Full Delivery Address', 'সম্পূর্ণ ডেলিভারি ঠিকানা')}
                  </label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder={tr('House, Road, Block, Landmark...', 'বাসা, রোড, ব্লক, এলাকা...')}
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm"
                  />
                </div>
              </div>

              {/* Section: Product, Pricing & Paid/Due */}
              <div className="space-y-3 pt-4 border-t border-sky-200">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  {tr('2. Product, Pricing & Payment', '২. পণ্য, মূল্য ও পরিশোধ')}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Product Name *', 'পণ্যের নাম *')}
                    </label>
                    <input
                      type="text"
                      value={form.productName}
                      onChange={(e) => setForm({ ...form, productName: e.target.value })}
                      placeholder={tr('Product title', 'পণ্যের নাম লিখুন')}
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Product Size', 'পণ্যের সাইজ')}
                    </label>
                    <input
                      type="text"
                      value={form.productSize}
                      onChange={(e) => setForm({ ...form, productSize: e.target.value })}
                      placeholder={tr('Size (e.g., M, L, 42)', 'সাইজ (যেমন: M, L, 42)')}
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {PRODUCT_SIZE_PRESETS.map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setForm({ ...form, productSize: sz })}
                          className={`px-2.5 py-1 text-xs font-medium rounded border cursor-pointer ${
                            form.productSize === sz
                              ? 'bg-sky-700 text-white border-sky-700'
                              : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Quantity', 'পরিমাণ')}
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={form.quantity}
                      onChange={(e) =>
                        syncPricingAndPayment(
                          Math.max(1, Number(e.target.value) || 1),
                          form.unitPrice,
                          form.deliveryCharge
                        )
                      }
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Tk per Product (৳)', 'প্রতি পণ্যের দাম (৳)')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.unitPrice}
                      onChange={(e) =>
                        syncPricingAndPayment(
                          form.quantity,
                          Math.max(0, Number(e.target.value) || 0),
                          form.deliveryCharge
                        )
                      }
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Delivery Charge (৳)', 'ডেলিভারি চার্জ (৳)')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.deliveryCharge}
                      onChange={(e) =>
                        syncPricingAndPayment(
                          form.quantity,
                          form.unitPrice,
                          Math.max(0, Number(e.target.value) || 0)
                        )
                      }
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num"
                    />
                  </div>
                </div>

                <div>
                  <span className="text-xs text-slate-500 mr-2">
                    {tr('Quick Delivery Presets:', 'দ্রুত ডেলিভারি চার্জ:')}
                  </span>
                  <div className="inline-flex flex-wrap gap-1.5 mt-1">
                    {DELIVERY_CHARGE_PRESETS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() =>
                          syncPricingAndPayment(form.quantity, form.unitPrice, amt)
                        }
                        className={`px-2.5 py-1 text-xs font-mono-num font-semibold rounded border cursor-pointer ${
                          form.deliveryCharge === amt
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                        }`}
                      >
                        ৳{amt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Order Total Banner */}
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-900">
                    {tr('Order Total (Qty × Price + Del)', 'মোট বিল (সংখ্যা × দাম + ডেলিভারি)')}
                  </span>
                  <span className="text-lg font-bold font-mono-num text-emerald-700">
                    {formatBDT(computedOrderTotal)}
                  </span>
                </div>

                {/* Customer Paid & Due Tracking Box */}
                <div className="p-3.5 bg-sky-50/90 border border-sky-200 rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700 mr-1">
                      {tr('Customer Payment:', 'কাস্টমারের পেমেন্ট:')}
                    </span>
                    {(
                      [
                        ['full_paid', tr('Full Paid', 'সম্পূর্ণ পরিশোধ')],
                        ['partial', tr('Partial / Advance', 'আংশিক / অগ্রিম')],
                        ['full_due', tr('Full Due', 'সম্পূর্ণ বাকি')],
                      ] as [OrderPayMode, string][]
                    ).map(([mode, lbl]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => handlePayModeChange(mode)}
                        className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                          payMode === mode
                            ? 'bg-sky-700 text-white border-sky-700'
                            : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-emerald-800 mb-1">
                        {tr('Customer Paid (৳)', 'কাস্টমার দিয়েছে (৳)')}
                      </label>
                      <input
                        type="number"
                        min="0"
                        max={computedOrderTotal}
                        step="0.01"
                        value={form.paidAmount}
                        onChange={(e) => handlePaidInputChange(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-red-700 mb-1">
                        {tr('Customer Due / Baki (৳)', 'কাস্টমারের বাকি (৳)')}
                      </label>
                      <input
                        type="number"
                        min="0"
                        max={computedOrderTotal}
                        step="0.01"
                        value={form.dueAmount}
                        onChange={(e) => handleDueInputChange(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Outcome Status', 'অর্ডার স্ট্যাটাস')}
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) =>
                        handleFormStatusChange(e.target.value as OrderStatus)
                      }
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm bg-white"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {t(st)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tr('Notes (Optional)', 'নোট (ঐচ্ছিক)')}
                    </label>
                    <input
                      type="text"
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      placeholder={tr('Courier note or special request', 'কুরিয়ার নোট বা বিশেষ নির্দেশনা')}
                      className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="px-4 sm:px-5 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-3.5 border-t border-sky-200 bg-sky-50/95 flex flex-wrap items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="min-h-[44px] px-4 py-2 border border-sky-200 bg-white hover:bg-sky-50 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
              >
                {t('Cancel')}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveOrder()}
                className="min-h-[44px] px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                {saving
                  ? t('Saving...')
                  : editingOrder
                  ? tr('Update Order', 'অর্ডার আপডেট করুন')
                  : t('Save Order')}
              </button>
            </div>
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
                {t('Pay Due')} · #{payDueTarget.serialNumber} {payDueTarget.customerName}
              </h3>
              <p className="text-xs text-slate-600 font-mono-num">
                {tr('Remaining Due:', 'অবশিষ্ট বাকি:')} {formatBDT(payDueTarget.dueAmount)}
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {tr('Amount Paid Now (৳)', 'এখন পরিশোধের পরিমাণ (৳)')}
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
                  disabled={payingDue}
                  onClick={async () => {
                    const amt = Number(payDueInput) || 0;
                    if (amt > 0) {
                      setPayingDue(true);
                      try {
                        await payOrderDue(payDueTarget, amt);
                      } finally {
                        setPayingDue(false);
                      }
                    }
                    setPayDueTarget(null);
                  }}
                  className="min-h-[44px] px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  {tr('Record Payment', 'পেমেন্ট সেভ করুন')}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteOrder && (
        <ModalPortal onClose={() => setConfirmDeleteOrder(null)}>
          <div
            className="animate-icy-backdrop fixed inset-0 z-[100] bg-slate-900/55 flex items-center justify-center p-4"
            onClick={() => setConfirmDeleteOrder(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-icy-modal bg-white border border-sky-200 max-w-sm w-full rounded-2xl p-5 space-y-4 shadow-2xl"
            >
              <h3 className="text-base font-bold text-slate-900">
                {tr(
                  `Delete Order #${confirmDeleteOrder.serialNumber}?`,
                  `অর্ডার #${confirmDeleteOrder.serialNumber} মুছে ফেলবেন?`
                )}
              </h3>
              <p className="text-sm text-slate-600">
                {tr(
                  `This will permanently remove ${confirmDeleteOrder.customerName}'s order (${formatBDT(confirmDeleteOrder.totalSpent)}).`,
                  `${confirmDeleteOrder.customerName}-এর অর্ডার (${formatBDT(confirmDeleteOrder.totalSpent)}) স্থায়ীভাবে মুছে যাবে।`
                )}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOrder(null)}
                  className="min-h-[44px] px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  {t('Cancel')}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteOrder(confirmDeleteOrder.id);
                    setConfirmDeleteOrder(null);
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
