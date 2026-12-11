import type { LangCode } from '../types';

const LANG_LOCALES: Record<LangCode, string> = {
  en: 'en-IN',
  kn: 'kn-IN',
  hi: 'hi-IN',
};

export function isVoiceSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakGuidance(
  text: string,
  lang: LangCode,
  onStateChange?: (speaking: boolean) => void
): boolean {
  if (!isVoiceSupported() || !text.trim()) {
    return false;
  }

  const synth = window.speechSynthesis;
  synth.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  const targetLocale = LANG_LOCALES[lang];
  utterance.lang = targetLocale;
  utterance.rate = 0.95;
  utterance.pitch = 1.0;

  const voices = synth.getVoices();
  const prefix = lang === 'en' ? 'en' : lang;
  const exactMatch = voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase());
  const prefixMatch = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  if (exactMatch) {
    utterance.voice = exactMatch;
  } else if (prefixMatch) {
    utterance.voice = prefixMatch;
  }

  utterance.onstart = () => onStateChange?.(true);
  utterance.onend = () => onStateChange?.(false);
  utterance.onerror = () => onStateChange?.(false);

  synth.speak(utterance);
  return true;
}
