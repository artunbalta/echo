import { broke } from '@/lib/tell';

// what breaks outside a page's own error screen
addEventListener('error', (e) => {
  if (e.error) broke(e.error);
});
addEventListener('unhandledrejection', (e) => {
  if (e.reason instanceof Error && e.reason.name !== 'AbortError') broke(e.reason);
});
