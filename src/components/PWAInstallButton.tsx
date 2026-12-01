import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { tr } = useLanguage();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`icy-btn-tap inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact
            ? 'min-h-[38px] px-2.5 py-1.5 bg-white/85 backdrop-blur-md border border-sky-200 text-sky-800 hover:bg-sky-50 text-xs shadow-sm'
            : 'min-h-[40px] px-3 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs shadow-sm shadow-sky-600/20'
        }`}
        aria-label={tr('Install App', 'অ্যাপ ইনস্টল')}
        title={tr('Install App on Phone or PC', 'মোবাইল বা পিসিতে অ্যাপ ইনস্টল করুন')}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{compact ? tr('App', 'অ্যাপ') : tr('Install App', 'অ্যাপ ইনস্টল')}</span>
      </button>

      {showGuideModal && (
        <div
          className="animate-icy-backdrop fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-icy-modal bg-white/95 backdrop-blur-xl border border-sky-200 w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {isIOS
                      ? tr('Install on iPhone / iPad', 'আইফোন / আইপ্যাডে ইনস্টল করুন')
                      : tr('Install HisabDesk App', 'হিসাবডেস্ক অ্যাপ ইনস্টল করুন')}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {tr('Works offline & online like a native app', 'অফলাইন ও অনলাইনে অ্যাপের মতো ব্যবহার করুন')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-sky-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-sm text-slate-700 space-y-2 bg-sky-50/80 border border-sky-200 rounded-xl p-3.5 list-decimal list-inside">
                <li>
                  {tr(
                    'Tap the Share icon in the Safari toolbar.',
                    'সাফারি ব্রাউজারের Share বাটনে ট্যাপ করুন।'
                  )}
                </li>
                <li>
                  {tr(
                    'Scroll down and tap "Add to Home Screen".',
                    'নিচে স্ক্রল করে "Add to Home Screen" বাছাই করুন।'
                  )}
                </li>
                <li>
                  {tr(
                    'Tap "Add" to launch HisabDesk from your home screen!',
                    '"Add" ট্যাপ করে হোম স্ক্রিন থেকে অ্যাপ চালান!'
                  )}
                </li>
              </ol>
            ) : (
              <ol className="text-sm text-slate-700 space-y-2 bg-sky-50/80 border border-sky-200 rounded-xl p-3.5 list-decimal list-inside">
                <li>
                  {tr(
                    'Open this page directly in Chrome / Edge (outside preview frame if embedded).',
                    'ক্রোম বা এজ ব্রাউজারে সরাসরি পেজটি খুলুন।'
                  )}
                </li>
                <li>
                  {tr(
                    'Tap the browser menu (⋮) or address bar Install icon.',
                    'ব্রাউজার মেনু (⋮) অথবা অ্যাড্রেস বারে "Install App" আইকনে ক্লিক করুন।'
                  )}
                </li>
                <li>
                  {tr(
                    'Confirm "Install" — all data is saved offline & syncs automatically online.',
                    '"Install" দিন — আপনার সব ডেটা অফলাইনেও সেভ থাকবে এবং অনলাইনে সিঙ্ক হবে।'
                  )}
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full min-h-[44px] bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold rounded-xl cursor-pointer"
            >
              {tr('Got It', 'বুঝেছি')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
