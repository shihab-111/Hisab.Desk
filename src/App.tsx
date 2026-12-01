import React, { useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  Building2,
  CloudOff,
  LayoutDashboard,
  LogOut,
  Receipt,
  RefreshCw,
  ShoppingBag,
  Snowflake,
  Wallet,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { BusinessProfileView } from './components/BusinessProfileView';
import { CustomersOrdersView } from './components/CustomersOrdersView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpensesView } from './components/ExpensesView';
import { FundView } from './components/FundView';
import { LanguageToggle } from './components/LanguageToggle';
import { OverviewDashboard } from './components/OverviewDashboard';
import { PWAInstallButton } from './components/PWAInstallButton';
import { FirebaseProvider, useAppData } from './contexts/FirebaseContext';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import { ActiveTab } from './types';

function WorkspaceShell() {
  const {
    user,
    authLoading,
    dataLoading,
    isOnline,
    hasPendingSync,
    businesses,
    activeBusiness,
    selectBusiness,
    signOutUser,
  } = useAppData();

  const { t, tr } = useLanguage();
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');

  const [newOrderTrigger, setNewOrderTrigger] = useState(0);
  const [newExpenseTrigger, setNewExpenseTrigger] = useState(0);
  const [newFundTrigger, setNewFundTrigger] = useState(0);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-sky-100 via-cyan-50 to-blue-100 flex items-center justify-center p-4">
        <div className="text-sm font-medium text-sky-900">{t('Loading workspace...')}</div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  if (dataLoading && businesses.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-sky-100 via-cyan-50 to-blue-100 flex items-center justify-center p-4">
        <div className="text-sm font-medium text-sky-900">
          {t('Syncing your business profiles...')}
        </div>
      </div>
    );
  }

  if (businesses.length === 0) {
    return <BusinessProfileView onboardingOnly />;
  }

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'overview', label: t('Overview'), icon: LayoutDashboard },
    { id: 'orders', label: t('Customer (Order)'), icon: ShoppingBag },
    { id: 'expenses', label: t('Business Expenses'), icon: Receipt },
    { id: 'fund', label: t('Fund'), icon: Wallet },
    { id: 'businesses', label: t('Business Profiles'), icon: Building2 },
  ];

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-sky-50 via-cyan-50/40 to-blue-100/60 flex flex-col md:flex-row overflow-x-clip">
      {/* Ambient Drifting Icy Aurora Orbs across all workspace pages */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
        <div className="animate-icy-orb absolute -top-20 -right-16 w-80 h-80 rounded-full bg-sky-200/35 blur-3xl" />
        <div className="animate-icy-orb-slow absolute bottom-10 left-1/4 w-96 h-96 rounded-full bg-cyan-200/30 blur-3xl" />
      </div>

      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white/90 backdrop-blur-md border-r border-sky-200 z-30">
        <div className="p-4 border-b border-sky-100 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-base font-bold text-sky-950 tracking-tight whitespace-nowrap">
              <Snowflake className="w-4 h-4 text-sky-600 animate-snowflake-gentle shrink-0" />
              {t('HisabDesk BD')}
            </span>
            {!isOnline ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 shrink-0">
                <CloudOff className="w-3.5 h-3.5" />
                {t('Offline')}
              </span>
            ) : hasPendingSync ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 shrink-0">
                <RefreshCw className="w-3 h-3 animate-spin" />
                {t('Syncing')}
              </span>
            ) : null}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-sky-700 mb-1">
              {t('Active Business')}
            </label>
            <select
              value={activeBusiness?.id || ''}
              onChange={(e) => selectBusiness(e.target.value)}
              className="w-full min-h-[40px] px-2.5 py-1.5 bg-sky-50/80 border border-sky-200 rounded-lg text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <LanguageToggle />
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative w-full min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2.5 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'text-white font-semibold'
                    : 'text-slate-700 hover:bg-sky-50 hover:text-sky-950'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="desktopActiveNav"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-sky-700 shadow-sm shadow-sky-700/25"
                  />
                )}
                <Icon className="relative z-10 w-4 h-4 shrink-0" />
                <span className="relative z-10 truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-sky-100 space-y-2.5">
          <PWAInstallButton />
          <div className="px-2">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {user.displayName || t('Owner')}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={signOutUser}
            className="w-full min-h-[40px] px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {t('Sign Out')}
          </button>
        </div>
      </aside>

      {/* Mobile Compact Sticky Top Bar */}
      <header className="md:hidden sticky top-0 z-30 pt-[env(safe-area-inset-top)] bg-white/92 backdrop-blur-md border-b border-sky-200 px-2.5 py-1.5 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-sky-950 whitespace-nowrap shrink-0">
            <Snowflake className="w-3.5 h-3.5 text-sky-600 animate-snowflake-gentle" />
            <span className="hidden xs:inline">{t('HisabDesk')}</span>
          </span>
          <select
            value={activeBusiness?.id || ''}
            onChange={(e) => selectBusiness(e.target.value)}
            aria-label={tr('Switch active business', 'ব্যবসা পরিবর্তন করুন')}
            className="min-h-[38px] max-w-[130px] sm:max-w-[170px] px-2 py-1 bg-sky-50 border border-sky-200 rounded-lg text-xs font-semibold text-slate-900 truncate"
          >
            {businesses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <LanguageToggle compact />
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => setActiveTab('businesses')}
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg ${
              activeTab === 'businesses'
                ? 'bg-sky-700 text-white'
                : 'text-slate-700 hover:bg-sky-50'
            }`}
            aria-label={t('Business Profiles')}
            title={t('Business Profiles')}
          >
            <Building2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={signOutUser}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-600 hover:text-red-600 hover:bg-red-50"
            aria-label={t('Sign Out')}
            title={t('Sign Out')}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Area with Smooth Tab Transitions */}
      <main className="relative z-10 flex-1 md:pl-64 pb-24 md:pb-8">
        <div className="max-w-7xl mx-auto p-3.5 sm:p-6">
          {!isOnline && (
            <div className="mb-4 px-3.5 py-2 rounded-xl bg-amber-50/95 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2">
              <CloudOff className="w-4 h-4 shrink-0 text-amber-700" />
              <span>{t('Offline Mode — Saved locally, syncs when online')}</span>
            </div>
          )}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              {activeTab === 'overview' && (
                <OverviewDashboard
                  onNavigate={setActiveTab}
                  onQuickAddOrder={() => {
                    setActiveTab('orders');
                    setNewOrderTrigger((n) => n + 1);
                  }}
                  onQuickAddExpense={() => {
                    setActiveTab('expenses');
                    setNewExpenseTrigger((n) => n + 1);
                  }}
                  onQuickAddFund={() => {
                    setActiveTab('fund');
                    setNewFundTrigger((n) => n + 1);
                  }}
                />
              )}

              {activeTab === 'orders' && (
                <CustomersOrdersView
                  openNewTrigger={newOrderTrigger}
                  onConsumeNewTrigger={() => setNewOrderTrigger(0)}
                />
              )}

              {activeTab === 'expenses' && (
                <ExpensesView
                  openNewTrigger={newExpenseTrigger}
                  onConsumeNewTrigger={() => setNewExpenseTrigger(0)}
                />
              )}

              {activeTab === 'fund' && (
                <FundView
                  openNewTrigger={newFundTrigger}
                  onConsumeNewTrigger={() => setNewFundTrigger(0)}
                />
              )}

              {activeTab === 'businesses' && <BusinessProfileView />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile Bottom Tab Bar (thumb-friendly + safe-area padded for installed PWA) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 pb-[env(safe-area-inset-bottom)] bg-white/95 backdrop-blur-md border-t border-sky-200 grid grid-cols-4 items-center">
        {(
          [
            { id: 'overview', label: t('Overview'), icon: LayoutDashboard },
            { id: 'orders', label: t('Orders'), icon: ShoppingBag },
            { id: 'expenses', label: t('Expenses'), icon: Receipt },
            { id: 'fund', label: t('Fund'), icon: Wallet },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative h-14 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? 'text-sky-700 font-semibold' : 'text-slate-600'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobileActiveNav"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-sky-600"
                />
              )}
              <Icon className="w-5 h-5" />
              <span className="text-[10px] truncate max-w-[76px]">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <LanguageProvider>
        <ErrorBoundary>
          <FirebaseProvider>
            <WorkspaceShell />
          </FirebaseProvider>
        </ErrorBoundary>
      </LanguageProvider>
    </MotionConfig>
  );
}
