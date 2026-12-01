import React from 'react';
import { useLanguage } from '../contexts/LanguageContext';

interface LanguageToggleProps {
  compact?: boolean;
  darkSurface?: boolean;
}

export function LanguageToggle({ compact = false }: LanguageToggleProps) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      role="group"
      aria-label="Language switcher (English / বাংলা)"
      className="inline-flex items-center gap-0.5 rounded-xl bg-sky-50/90 backdrop-blur-md border border-sky-200/90 p-0.5 shadow-sm shadow-sky-900/5 shrink-0 whitespace-nowrap"
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        aria-label="Switch to English"
        className={`min-h-[32px] ${
          compact ? 'px-2 text-[11px]' : 'px-2.5 text-xs'
        } py-1 rounded-lg font-bold transition-colors whitespace-nowrap cursor-pointer ${
          lang === 'en'
            ? 'bg-sky-700 text-white shadow-xs'
            : 'text-sky-900 hover:bg-sky-100/80'
        }`}
      >
        {compact ? 'EN' : 'English'}
      </button>
      <button
        type="button"
        onClick={() => setLang('bn')}
        aria-pressed={lang === 'bn'}
        aria-label="বাংলা ভাষায় পরিবর্তন করুন"
        className={`min-h-[32px] ${
          compact ? 'px-2 text-[11px]' : 'px-2.5 text-xs'
        } py-1 rounded-lg font-bold transition-colors whitespace-nowrap cursor-pointer ${
          lang === 'bn'
            ? 'bg-sky-700 text-white shadow-xs'
            : 'text-sky-900 hover:bg-sky-100/80'
        }`}
      >
        বাংলা
      </button>
    </div>
  );
}
