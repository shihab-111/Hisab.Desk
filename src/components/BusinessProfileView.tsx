import React, { useState } from 'react';
import { Building2, Check, Edit3, Plus, Trash2, X } from 'lucide-react';
import { useAppData } from '../contexts/FirebaseContext';
import { useLanguage } from '../contexts/LanguageContext';
import { BusinessProfile } from '../types';
import { LanguageToggle } from './LanguageToggle';
import { PWAInstallButton } from './PWAInstallButton';

interface BusinessFormState {
  name: string;
  phone: string;
  address: string;
  defaultStoreName: string;
  category: string;
  usdToBdtRate: string;
}

const emptyForm: BusinessFormState = {
  name: '',
  phone: '+8801',
  address: '',
  defaultStoreName: '',
  category: 'Fashion & Apparel',
  usdToBdtRate: '120',
};

export function BusinessProfileView({ onboardingOnly = false }: { onboardingOnly?: boolean }) {
  const {
    businesses,
    activeBusiness,
    selectBusiness,
    createBusiness,
    updateBusiness,
    deleteBusiness,
  } = useAppData();
  const { t, tr } = useLanguage();

  const [showForm, setShowForm] = useState(onboardingOnly);
  const [editingBiz, setEditingBiz] = useState<BusinessProfile | null>(null);
  const [form, setForm] = useState<BusinessFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const openCreate = () => {
    setEditingBiz(null);
    setForm(emptyForm);
    setError('');
    setShowForm(true);
  };

  const openEdit = (biz: BusinessProfile) => {
    setEditingBiz(biz);
    setForm({
      name: biz.name,
      phone: biz.phone,
      address: biz.address,
      defaultStoreName: biz.defaultStoreName,
      category: biz.category,
      usdToBdtRate: String(biz.usdToBdtRate || 120),
    });
    setError('');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Business name is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        defaultStoreName: form.defaultStoreName.trim() || form.name.trim(),
        category: form.category.trim() || 'Retail',
        usdToBdtRate: Number(form.usdToBdtRate) || 120,
      };
      if (editingBiz) {
        await updateBusiness(editingBiz.id, payload);
      } else {
        await createBusiness(payload);
      }
      if (!onboardingOnly) {
        setShowForm(false);
      }
      setEditingBiz(null);
      setForm(emptyForm);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save business profile');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setSaving(true);
    try {
      await deleteBusiness(id);
      setConfirmDeleteId(null);
    } finally {
      setSaving(false);
    }
  };

  if (onboardingOnly) {
    return (
      <div className="relative min-h-screen bg-gradient-to-br from-sky-100 via-cyan-50 to-blue-100 flex flex-col p-4">
        <div className="w-full flex items-center justify-end gap-2 pt-[env(safe-area-inset-top)] pb-3 sm:fixed sm:top-4 sm:right-4 sm:w-auto sm:p-0 z-20">
          <PWAInstallButton compact />
          <LanguageToggle compact />
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-icy-modal max-w-lg w-full bg-white/90 backdrop-blur-sm border border-sky-200 rounded-2xl p-6 sm:p-8 space-y-5 shadow-xl shadow-sky-900/10">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-sky-700 text-sm font-semibold">
              <Building2 className="w-5 h-5" />
              <span>{t('Welcome to HisabDesk BD')}</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              {t('Create your first business profile')}
            </h1>
            <p className="text-sm text-slate-600">
              {t('Each business keeps its own customers, orders, expenses, and fund capital completely separate.')}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('Business Name *')}
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Dhaka Style Studio"
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('Business Phone')}
                </label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+8801XXXXXXXXX"
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('USD to BDT Rate (৳)')}
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  value={form.usdToBdtRate}
                  onChange={(e) => setForm({ ...form, usdToBdtRate: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('Store Name')}
                </label>
                <input
                  type="text"
                  value={form.defaultStoreName}
                  onChange={(e) => setForm({ ...form, defaultStoreName: e.target.value })}
                  placeholder={tr('Optional store name', 'ঐচ্ছিক স্টোরের নাম')}
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('Business Type')}
                </label>
                <input
                  type="text"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder={tr('e.g., Fashion, Electronics', 'যেমন: ফ্যাশন, ইলেকট্রনিক্স')}
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('Business Address')}
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder={tr('Shop/Office address', 'দোকান/অফিসের ঠিকানা')}
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="icy-shimmer w-full min-h-[48px] bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-semibold text-sm rounded-xl transition-colors cursor-pointer"
            >
              {saving ? t('Creating Business...') : t('Create Business & Start')}
            </button>
          </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{t('Business Profiles')}</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {t('Create separate profiles for each of your businesses and switch anytime.')}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="icy-shimmer icy-btn-tap inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t('New Business Profile')}
        </button>
      </div>

      {showForm && (
        <div className="animate-icy-enter bg-white/90 backdrop-blur-sm border border-sky-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              {editingBiz ? `${t('Edit')} ${editingBiz.name}` : t('New Business Profile')}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {error && (
              <div className="sm:col-span-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('Business Name *')}</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Phone', 'ফোন')}</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('Store Name')}</label>
              <input
                type="text"
                value={form.defaultStoreName}
                onChange={(e) => setForm({ ...form, defaultStoreName: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Category', 'ক্যাটাগরি')}</label>
              <input
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('USD to BDT Rate (৳)')}</label>
              <input
                type="number"
                min="1"
                step="0.5"
                value={form.usdToBdtRate}
                onChange={(e) => setForm({ ...form, usdToBdtRate: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Address', 'ঠিকানা')}</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div className="sm:col-span-2 flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="min-h-[44px] px-4 py-2 border border-sky-200 text-slate-700 text-sm font-medium rounded-lg hover:bg-sky-50 cursor-pointer"
              >
                {t('Cancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 py-2 bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold rounded-lg disabled:opacity-60 cursor-pointer"
              >
                {saving ? t('Saving...') : editingBiz ? t('Update Business') : t('Create Business')}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {businesses.map((biz) => {
          const isActive = biz.id === activeBusiness?.id;
          return (
            <div
              key={biz.id}
              className={`icy-card-hover animate-icy-enter bg-white/90 backdrop-blur-sm rounded-xl p-5 border transition-colors flex flex-col justify-between gap-4 ${
                isActive ? 'border-sky-600 ring-1 ring-sky-600' : 'border-sky-200'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{biz.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {biz.category} · {tr('Store', 'স্টোর')}: {biz.defaultStoreName || biz.name}
                    </p>
                  </div>
                  {isActive && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      {t('Active')}
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-600 space-y-1 pt-1">
                  {biz.phone && <p>{tr('Phone', 'ফোন')}: {biz.phone}</p>}
                  {biz.address && <p className="line-clamp-2">{tr('Address', 'ঠিকানা')}: {biz.address}</p>}
                  <p className="font-mono-num">1 USD = ৳{biz.usdToBdtRate} · {tr('Next Order', 'পরবর্তী অর্ডার')} #{biz.nextOrderSerial}</p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-sky-100">
                {!isActive ? (
                  <button
                    type="button"
                    onClick={() => selectBusiness(biz.id)}
                    className="min-h-[40px] px-3.5 py-1.5 bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {t('Switch Here')}
                  </button>
                ) : (
                  <span className="text-xs font-medium text-sky-700">{t('Selected Workspace')}</span>
                )}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(biz)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                    aria-label={`${t('Edit')} ${biz.name}`}
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  {businesses.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(biz.id)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                      aria-label={`${t('Delete')} ${biz.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {confirmDeleteId === biz.id && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg space-y-2">
                  <p className="text-xs text-red-800 font-medium">
                    {tr(
                      `Delete "${biz.name}" and all its orders, expenses, and fund entries?`,
                      `"${biz.name}" এবং এর সব অর্ডার, খরচ ও ফান্ড এন্ট্রি মুছে ফেলবেন?`
                    )}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDelete(biz.id)}
                      disabled={saving}
                      className="min-h-[36px] px-3 py-1 bg-red-600 text-white text-xs font-semibold rounded-md cursor-pointer"
                    >
                      {t('Confirm Delete')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[36px] px-3 py-1 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-md cursor-pointer"
                    >
                      {t('Cancel')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
