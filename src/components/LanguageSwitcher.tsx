import { Globe } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { LangCode } from '../types';

interface LanguageSwitcherProps {
  authToken?: string | null;
  dark?: boolean;
}

const LANGUAGES: Array<{ code: LangCode; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
  { code: 'hi', label: 'हिन्दी' },
];

export function LanguageSwitcher({ authToken, dark = false }: LanguageSwitcherProps) {
  const { lang, setLanguage } = useLanguage();

  return (
    <div
      className={`inline-flex items-center gap-1 p-1 rounded-lg border shrink-0 ${
        dark ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'
      }`}
      role="group"
      aria-label="Language selector"
    >
      <Globe className={`w-3.5 h-3.5 mx-1 shrink-0 ${dark ? 'text-amber-400' : 'text-slate-500'}`} />
      {LANGUAGES.map((item) => {
        const active = lang === item.code;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => setLanguage(item.code, authToken)}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              active
                ? dark
                  ? 'bg-red-700 text-white'
                  : 'bg-white text-slate-900 shadow-sm'
                : dark
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
