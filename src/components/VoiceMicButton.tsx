import React from 'react';
import { Mic, MicOff } from 'lucide-react';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { useAppSettings } from '../contexts/AppSettingsContext';

interface VoiceMicButtonProps {
  onTranscript: (text: string) => void;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
  onError?: (msg: string) => void;
}

export function VoiceMicButton({
  onTranscript,
  label = 'Speak to fill',
  size = 'sm',
  className = '',
  onError,
}: VoiceMicButtonProps) {
  const { settings } = useAppSettings();
  const voice = useVoiceInput({
    language: settings.language,
    onFinalTranscript: (text) => {
      onTranscript(text);
    },
  });

  const handleClick = () => {
    if (!voice.supported) {
      onError?.('Voice typing requires Chrome, Edge, or Android browser.');
      return;
    }
    voice.toggle();
  };

  const dims = size === 'sm' ? 'h-9 w-9' : 'h-10 w-10';

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={voice.isListening ? 'Stop listening' : label}
      aria-pressed={voice.isListening}
      title={voice.isListening ? 'Listening… tap to stop' : voice.supported ? label : 'Voice typing not supported in this browser'}
      className={`${dims} inline-flex items-center justify-center rounded-xl border transition-all shrink-0 ${
        voice.isListening
          ? 'bg-rose-600 border-rose-600 text-white animate-pulse shadow-sm'
          : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[var(--bb-primary)] hover:text-[var(--bb-primary)]'
      } ${className}`}
    >
      {voice.isListening ? (
        <MicOff className="w-4 h-4" aria-hidden="true" />
      ) : (
        <Mic className="w-4 h-4" aria-hidden="true" />
      )}
    </button>
  );
}
