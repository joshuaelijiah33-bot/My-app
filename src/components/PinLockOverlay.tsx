import React, { useState } from 'react';
import { Delete, Fingerprint, Lock } from 'lucide-react';
import { useAppSettings } from '../contexts/AppSettingsContext';

export function PinLockOverlay() {
  const { isLocked, unlockApp, settings, t } = useAppSettings();
  const [digits, setDigits] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isLocked) return null;

  const handleDigit = (d: string) => {
    if (digits.length >= 4) return;
    const next = digits + d;
    setDigits(next);
    setError(null);
    if (next.length === 4) {
      const ok = unlockApp(next);
      if (!ok) {
        setError(t('wrongPin'));
        window.setTimeout(() => setDigits(''), 250);
      } else {
        setDigits('');
      }
    }
  };

  const handleBackspace = () => {
    setDigits((prev) => prev.slice(0, -1));
    setError(null);
  };

  const handleBiometricHint = () => {
    if (typeof window !== 'undefined' && 'PublicKeyCredential' in window) {
      setError('Use your 4-digit PIN to unlock in this browser preview.');
    } else {
      setError('Biometric unlock is not supported on this device. Please use your PIN.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bb-canvas flex items-center justify-center p-6"
      role="dialog"
      aria-modal="true"
      aria-label="App PIN Lock"
    >
      <div className="w-full max-w-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl p-6 space-y-6 text-center">
        <div className="space-y-2">
          <div className="w-12 h-12 rounded-2xl bb-soft-bg mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            {t('appName')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t('enterPin')}</p>
        </div>

        <div className="flex items-center justify-center gap-3" aria-live="polite">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`w-3.5 h-3.5 rounded-full border-2 transition-colors ${
                digits.length > i
                  ? 'bg-[var(--bb-primary)] border-[var(--bb-primary)]'
                  : 'border-slate-300 dark:border-slate-600'
              }`}
            />
          ))}
        </div>

        {error && (
          <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}

        <div className="grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => handleDigit(num)}
              className="h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-lg font-semibold font-mono text-slate-900 dark:text-slate-100 active:scale-95 transition-all"
            >
              {num}
            </button>
          ))}
          {settings.biometricEnabled ? (
            <button
              type="button"
              onClick={handleBiometricHint}
              aria-label="Biometric unlock"
              className="h-14 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 flex items-center justify-center active:scale-95 transition-all"
            >
              <Fingerprint className="w-5 h-5" />
            </button>
          ) : (
            <div />
          )}
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-lg font-semibold font-mono text-slate-900 dark:text-slate-100 active:scale-95 transition-all"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Delete last digit"
            className="h-14 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center active:scale-95 transition-all"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
