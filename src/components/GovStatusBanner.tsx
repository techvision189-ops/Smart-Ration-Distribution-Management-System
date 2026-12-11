import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { GovConnectionStatus } from '../types';

interface GovStatusBannerProps {
  govConnection: GovConnectionStatus | null;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function GovStatusBanner({ govConnection, onRefresh, refreshing }: GovStatusBannerProps) {
  const { lang, tr } = useLanguage();
  if (!govConnection) return null;

  const formattedTime = (() => {
    const dt = new Date(govConnection.lastUpdatedAt);
    if (Number.isNaN(dt.getTime())) return govConnection.lastUpdatedAt;
    return dt.toLocaleString(lang === 'kn' ? 'kn-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  })();

  const translatedHeadline = govConnection.connected ? tr('govStatusConnected') : tr('govStatusDisconnected');

  return (
    <div
      className={`rounded-xl border p-4 ${
        govConnection.connected
          ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
          : 'bg-amber-50 border-amber-200 text-amber-950'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {govConnection.connected ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-display font-semibold">
              <span>{lang === 'en' ? govConnection.statusMessage : translatedHeadline}</span>
              <span className="text-slate-400" aria-hidden="true">
                ·
              </span>
              <span className="text-xs font-sans font-semibold text-slate-700">{govConnection.dataLabel}</span>
            </div>
            <p className="text-xs leading-relaxed opacity-90">{govConnection.disclaimer}</p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-700 pt-0.5">
              <span>
                {lang === 'kn' ? 'ಮೂಲ' : lang === 'hi' ? 'स्रोत' : 'Source'}:{' '}
                <span className="font-medium">{govConnection.sourceName}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {lang === 'kn' ? 'ಕೊನೆಯ ನವೀಕರಣ' : lang === 'hi' ? 'अंतिम अपडेट' : 'Last Checked'}: {formattedTime}
              </span>
            </div>
          </div>
        </div>

        {onRefresh && (
          <button
            type="button"
            disabled={refreshing}
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing
              ? lang === 'kn'
                ? 'ಪರಿಶೀಲಿಸುತ್ತಿದೆ...'
                : lang === 'hi'
                  ? 'जाँच हो रही है...'
                  : 'Checking...'
              : lang === 'kn'
                ? 'ಸರ್ಕಾರಿ API ಪರಿಶೀಲಿಸಿ'
                : lang === 'hi'
                  ? 'सरकारी API जाँचें'
                  : 'Check Official API'}
          </button>
        )}
      </div>
    </div>
  );
}
