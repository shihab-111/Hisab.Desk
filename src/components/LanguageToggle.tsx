import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Copy, Languages, Search, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

interface LanguageToggleProps {
  compact?: boolean;
  darkSurface?: boolean;
}

export function LanguageToggle({ compact = false }: LanguageToggleProps) {
  const { lang, setLang, tr, quickTranslate, phraseSuggestions } = useLanguage();
  const [showTranslator, setShowTranslator] = useState(false);
  const [query, setQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const liveResult = useMemo(() => quickTranslate(query), [query, quickTranslate]);

  const filteredPhrases = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return phraseSuggestions.slice(0, 12);
    return phraseSuggestions.filter(
      (p) => p.en.toLowerCase().includes(q) || p.bn.includes(query.trim())
    );
  }, [query, phraseSuggestions]);

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Ignore clipboard failure silently
    }
  };

  return (
    <>
      <div className="inline-flex items-center gap-1 rounded-xl bg-white/85 backdrop-blur-md border border-sky-200/90 p-1 shadow-sm shadow-sky-900/5 shrink-0">
        <button
          type="button"
          onClick={() => setLang('en')}
          className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
            lang === 'en'
              ? 'bg-sky-700 text-white shadow-xs'
              : 'text-slate-700 hover:bg-sky-50'
          }`}
          aria-label="Switch to English"
        >
          EN
        </button>
        <button
          type="button"
          onClick={() => setLang('bn')}
          className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
            lang === 'bn'
              ? 'bg-sky-700 text-white shadow-xs'
              : 'text-slate-700 hover:bg-sky-50'
          }`}
          aria-label="বাংলা ভাষায় পরিবর্তন করুন"
        >
          বাংলা
        </button>
        <button
          type="button"
          onClick={() => setShowTranslator(true)}
          title={tr('Quick EN ⇄ বাংলা Translator', 'দ্রুত ইংরেজি ⇄ বাংলা অনুবাদক')}
          aria-label={tr('Open English to Bangla Translator', 'ইংরেজি থেকে বাংলা অনুবাদক খুলুন')}
          className="min-h-[30px] min-w-[30px] px-1.5 py-1 rounded-lg text-sky-700 hover:bg-sky-100 flex items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer"
        >
          <Languages className="w-3.5 h-3.5 shrink-0" />
          {!compact && (
            <span className="hidden sm:inline whitespace-nowrap">
              {tr('Translate', 'অনুবাদ')}
            </span>
          )}
        </button>
      </div>

      {showTranslator && (
        <div
          className="animate-icy-backdrop fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowTranslator(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-icy-modal bg-white/95 backdrop-blur-xl border border-sky-200 w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
          >
            <div className="px-4 py-3.5 border-b border-sky-200 bg-sky-50/90 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
                  <ArrowLeftRight className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 truncate">
                    {tr('English ⇄ বাংলা Translator', 'ইংরেজি ⇄ বাংলা অনুবাদক')}
                  </h3>
                  <p className="text-[11px] text-slate-600 truncate">
                    {tr('Works offline & online anytime', 'অফলাইন ও অনলাইন যেকোনো সময় ব্যবহারযোগ্য')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTranslator(false)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-sky-100 cursor-pointer"
                aria-label={tr('Close', 'বন্ধ করুন')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4 pb-6">
              {/* App-wide Language Switch */}
              <div className="p-3 rounded-xl bg-sky-50/80 border border-sky-200 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-800">
                  {tr('App Interface Language', 'সম্পূর্ণ অ্যাপের ভাষা')}
                </span>
                <div className="inline-flex rounded-lg bg-white border border-sky-200 p-0.5">
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`min-h-[32px] px-3 rounded-md text-xs font-bold cursor-pointer ${
                      lang === 'en' ? 'bg-sky-700 text-white' : 'text-slate-700'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('bn')}
                    className={`min-h-[32px] px-3 rounded-md text-xs font-bold cursor-pointer ${
                      lang === 'bn' ? 'bg-sky-700 text-white' : 'text-slate-700'
                    }`}
                  >
                    বাংলা
                  </button>
                </div>
              </div>

              {/* Quick Lookup Input */}
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={tr(
                      'Type English or Bangla word/phrase...',
                      'ইংরেজি বা বাংলা শব্দ/বাক্য লিখুন...'
                    )}
                    className="w-full min-h-[44px] pl-9 pr-9 py-2 bg-white border border-sky-200 rounded-xl text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {query.trim() && (
                  <div className="p-3 rounded-xl bg-gradient-to-r from-sky-50 to-cyan-50 border border-sky-200 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-sky-700">
                        {tr('Translation', 'অনুবাদ')}
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-0.5 break-words">
                        {liveResult ||
                          tr(
                            'No exact match — select a business phrase below.',
                            'সঠিক মিল পাওয়া যায়নি — নিচের তালিকা থেকে দেখুন।'
                          )}
                      </p>
                    </div>
                    {liveResult && (
                      <button
                        type="button"
                        onClick={() => handleCopy(liveResult, 'live')}
                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white border border-sky-200 text-xs font-semibold text-sky-700 hover:bg-sky-50 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {copiedKey === 'live' ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            {tr('Copied', 'কপি হয়েছে')}
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            {tr('Copy', 'কপি')}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Common Business & E-commerce Dictionary */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-600">
                  {tr('Common Business Phrases (Tap to Copy)', 'প্রয়োজনীয় ব্যবসার শব্দ (কপি করতে ট্যাপ করুন)')}
                </p>
                <div className="divide-y divide-sky-100 border border-sky-200 rounded-xl bg-white overflow-hidden">
                  {filteredPhrases.map((p, idx) => (
                    <button
                      key={p.en}
                      type="button"
                      onClick={() => handleCopy(lang === 'bn' ? p.bn : `${p.en} — ${p.bn}`, `p_${idx}`)}
                      className="w-full px-3 py-2.5 text-left hover:bg-sky-50/80 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">{p.en}</p>
                        <p className="text-xs text-sky-800 truncate mt-0.5">{p.bn}</p>
                      </div>
                      <span className="text-[11px] font-semibold text-sky-700 shrink-0 inline-flex items-center gap-1">
                        {copiedKey === `p_${idx}` ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            {tr('Copied', 'কপি')}
                          </>
                        ) : (
                          <Copy className="w-3.5 h-3.5 opacity-60" />
                        )}
                      </span>
                    </button>
                  ))}
                  {filteredPhrases.length === 0 && (
                    <p className="p-4 text-xs text-center text-slate-500">
                      {tr('No matching phrases found.', 'কোনো মিল পাওয়া যায়নি।')}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
