import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { isVoiceSupported, speakGuidance, stopSpeaking } from '../utils/voice';

interface SpeakButtonProps {
  text: string;
  label?: string;
  compact?: boolean;
  className?: string;
}

export function SpeakButton({ text, label, compact = false, className = '' }: SpeakButtonProps) {
  const { lang, tr } = useLanguage();
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (speaking) stopSpeaking();
    };
  }, [speaking]);

  if (!isVoiceSupported()) return null;

  const handleToggle = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    speakGuidance(text, lang, setSpeaking);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={speaking ? tr('stopVoice') : label || tr('listenGuide')}
      title={speaking ? tr('stopVoice') : label || tr('listenGuide')}
      className={`inline-flex items-center gap-1.5 rounded-lg border font-semibold transition-colors whitespace-nowrap shrink-0 ${
        compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs'
      } ${
        speaking
          ? 'bg-red-700 text-white border-red-700 hover:bg-red-800'
          : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
      } ${className}`}
    >
      {speaking ? <VolumeX className="w-3.5 h-3.5 shrink-0" /> : <Volume2 className="w-3.5 h-3.5 shrink-0" />}
      <span>{speaking ? tr('stopVoice') : label || tr('listenGuide')}</span>
    </button>
  );
}
