export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface PwaUpdateController {
  checkNow: () => void;
  applyUpdate: () => void;
}

export function registerPwaLifecycle(options: {
  onWaitingUpdate: (worker: ServiceWorker) => void;
  isBusyOrDirty: () => boolean;
}): PwaUpdateController {
  let registration: ServiceWorkerRegistration | null = null;
  let lastCheck = 0;
  let reloading = false;
  let userApprovedUpdate = false;

  const checkNow = () => {
    if (!registration) return;
    const now = Date.now();
    if (now - lastCheck < 60_000) return;
    lastCheck = now;
    registration.update().catch(() => {});
  };

  const applyUpdate = () => {
    if (!registration?.waiting) return;
    if (options.isBusyOrDirty()) return;
    userApprovedUpdate = true;
    registration.waiting.postMessage({ type: 'SKIP_WAITING' });
  };

  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          registration = reg;
          if (reg.waiting) {
            options.onWaitingUpdate(reg.waiting);
          }
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                options.onWaitingUpdate(installing);
              }
            });
          });
        })
        .catch(() => {});
    });

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading || !userApprovedUpdate || options.isBusyOrDirty()) return;
      reloading = true;
      window.location.reload();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkNow();
      }
    });

    window.addEventListener('online', () => {
      checkNow();
    });
  }

  return { checkNow, applyUpdate };
}
