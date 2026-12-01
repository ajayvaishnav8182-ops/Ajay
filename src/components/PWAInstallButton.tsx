import { Download, Share2, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'footer';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className={
          variant === 'footer'
            ? 'inline-flex items-center gap-1.5 rounded-md border border-[#D4A64A]/65 bg-[#4D1016] px-3 py-1.5 text-xs font-semibold text-[#F2D58B] transition-colors hover:bg-[#6D1B23] cursor-pointer whitespace-nowrap'
            : 'inline-flex items-center gap-1.5 rounded-full border border-[#D4A64A]/70 bg-[#4D1016] px-2.5 py-0.5 text-[11px] font-semibold text-[#F2D58B] transition-colors hover:bg-[#7A2029] cursor-pointer whitespace-nowrap'
        }
      >
        <Download className="h-3 w-3" aria-hidden="true" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'footer'
              ? 'inline-flex items-center gap-1.5 rounded-md border border-[#D4A64A]/65 bg-[#4D1016] px-3 py-1.5 text-xs font-semibold text-[#F2D58B] transition-colors hover:bg-[#6D1B23] cursor-pointer whitespace-nowrap'
              : 'inline-flex items-center gap-1.5 rounded-full border border-[#D4A64A]/70 bg-[#4D1016] px-2.5 py-0.5 text-[11px] font-semibold text-[#F2D58B] transition-colors hover:bg-[#7A2029] cursor-pointer whitespace-nowrap'
          }
        >
          <Share2 className="h-3 w-3" aria-hidden="true" />
          <span>Install on iOS</span>
        </button>

        {showIOSGuide ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-heading"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="relative w-full max-w-sm rounded-2xl border-2 border-[#D4A64A]/70 bg-[#FBF5E9] p-6 text-[#2D1610] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close iOS install instructions"
                className="absolute right-3 top-3 rounded-full p-1.5 text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <h3
                id="ios-install-heading"
                className="font-display text-2xl font-bold text-[#5C141B]"
              >
                Install Akshat Jyoti
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#6B4D40]">
                1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                <br />
                2. Scroll down and select <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-md bg-[#6D1B23] py-2 text-sm font-semibold text-[#FFF7E8] hover:bg-[#541218] cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        ) : null}
      </>
    );
  }

  return null;
}
