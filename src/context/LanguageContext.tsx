import React, { createContext, useCallback, useContext, useState } from 'react';
import { apiFetch } from '../api';
import { t as translate, type TranslationKey } from '../i18n';
import type { LangCode } from '../types';

interface LanguageContextValue {
  lang: LangCode;
  setLanguage: (nextLang: LangCode, authToken?: string | null) => void;
  syncFromUser: (preferred?: LangCode | null) => void;
  tr: (key: TranslationKey) => string;
}

const STORAGE_KEY = 'smart_ration_lang';

function readInitialLang(): LangCode {
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'kn' || saved === 'hi') return saved;
  } catch {
    // ignore storage restriction
  }
  return 'en';
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLanguage: () => {},
  syncFromUser: () => {},
  tr: (k) => translate('en', k),
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LangCode>(readInitialLang);

  const setLanguage = useCallback((nextLang: LangCode, authToken?: string | null) => {
    setLangState(nextLang);
    try {
      sessionStorage.setItem(STORAGE_KEY, nextLang);
    } catch {
      // ignore
    }
    if (authToken) {
      void apiFetch('/api/auth/language', {
        method: 'PATCH',
        token: authToken,
        body: { lang: nextLang },
      }).catch(() => {
        // non-blocking preference save
      });
    }
  }, []);

  const syncFromUser = useCallback((preferred?: LangCode | null) => {
    if (preferred === 'en' || preferred === 'kn' || preferred === 'hi') {
      setLangState(preferred);
      try {
        sessionStorage.setItem(STORAGE_KEY, preferred);
      } catch {
        // ignore
      }
    }
  }, []);

  const tr = useCallback((key: TranslationKey) => translate(lang, key), [lang]);

  return (
    <LanguageContext.Provider value={{ lang, setLanguage, syncFromUser, tr }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
