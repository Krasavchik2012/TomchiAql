import React, { useEffect, useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

// Keep captured prompt across AuthScreen <-> App transitions
let sharedDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<() => void>();
let globalListenersAttached = false;

function notifyPromptListeners() {
  for (const fn of promptListeners) {
    fn();
  }
}

function ensureGlobalPWAListeners() {
  if (globalListenersAttached || typeof window === 'undefined') return;
  globalListenersAttached = true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    sharedDeferredPrompt = e as BeforeInstallPromptEvent;
    notifyPromptListeners();
  });

  window.addEventListener('appinstalled', () => {
    sharedDeferredPrompt = null;
    notifyPromptListeners();
  });
}

export function usePWAInstall() {
  const [hasPrompt, setHasPrompt] = useState<boolean>(() => Boolean(sharedDeferredPrompt));
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    ensureGlobalPWAListeners();

    const checkStandalone = () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    setIsInstalled(checkStandalone());

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const onSync = () => {
      setHasPrompt(Boolean(sharedDeferredPrompt));
      setIsInstalled(checkStandalone());
    };
    promptListeners.add(onSync);
    onSync();

    const onInstalled = () => {
      setIsInstalled(true);
      setHasPrompt(false);
    };
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      promptListeners.delete(onSync);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    if (!sharedDeferredPrompt) return false;
    await sharedDeferredPrompt.prompt();
    const { outcome } = await sharedDeferredPrompt.userChoice;
    if (outcome === 'accepted') {
      sharedDeferredPrompt = null;
      setHasPrompt(false);
      setIsInstalled(true);
      notifyPromptListeners();
      return true;
    }
    return false;
  };

  return {
    isInstallable: hasPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

interface PWAInstallButtonProps {
  variant?: 'auth' | 'sidebar' | 'compact';
  onNotify?: (msg: string) => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'sidebar',
  onNotify,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok && onNotify) {
        onNotify('TOMCHIAQL v2 ilovasi qurilmangizga o‘rnatildi.');
      }
      return;
    }
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'auth'
      ? 'w-full px-4 py-2.5 rounded-xl border border-[#C8E3D4] bg-[#EBF6F0] hover:bg-[#DDF0E6] text-[#0E573D] text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors'
      : variant === 'compact'
      ? 'px-3 py-1.5 rounded-xl border border-[#C8E3D4] bg-[#EBF6F0] hover:bg-[#DDF0E6] text-[#0E573D] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors'
      : 'w-full px-3 py-2.5 rounded-xl border border-[#C8E3D4] bg-[#EBF6F0] hover:bg-[#DDF0E6] text-[#0E573D] text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        <Download className="w-4 h-4 shrink-0" />
        <span>Ilovani yuklash</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-[#DCE5DF] rounded-2xl p-6 shadow-xl space-y-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#EBF6F0] text-[#136F4E] flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#11261E]">
                    TOMCHIAQL v2 ilovasini o‘rnatish
                  </h3>
                  <p className="text-xs text-[#5E7268]">
                    Oflayn rejimda ham dalada tez va qulay ishlaydi
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-[#5E7268] hover:bg-[#F0F5F2]"
                aria-label="Yopish"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2 text-xs text-[#31483E] leading-relaxed">
                <li>
                  <strong>1.</strong> Safari pastki panelidagi <strong>Ulashish</strong> (kvadrat ichida
                  yuqoriga strelka) tugmasini bosing.
                </li>
                <li>
                  <strong>2.</strong> Pastga tushib <strong>«Asosiy ekranga qo‘shish»</strong> (Add to
                  Home Screen) ni tanlang.
                </li>
                <li>
                  <strong>3.</strong> Yuqori o‘ngdagi <strong>Qo‘shish</strong> tugmasini bosing — ilova
                  ekranda paydo bo‘ladi.
                </li>
              </ol>
            ) : (
              <div className="space-y-3 text-xs text-[#31483E] leading-relaxed">
                <p>
                  <strong>Android (Chrome):</strong> Brauzerning o‘ng yuqori menyusini (<strong>⋮</strong>)
                  oching va <strong>«Ilovani o‘rnatish»</strong> yoki{' '}
                  <strong>«Asosiy ekranga qo‘shish»</strong> tugmasini bosing.
                </p>
                <p>
                  <strong>Kompyuter (Chrome / Edge):</strong> Manzil satrining o‘ng chetidagi o‘rnatish
                  ikonkasini bosing yoki menyudan <strong>«TOMCHIAQL v2 ilovasini o‘rnatish»</strong> ni
                  tanlang.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-xs font-semibold transition-colors"
            >
              Tushunarli
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="no-print fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg max-w-[90vw]">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Oflayn rejim — ma’lumotlar qurilmada saqlanmoqda</span>
    </div>
  );
};
