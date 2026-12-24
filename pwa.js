/* ثبت سرویس‌ورکر برای نصب روی گوشی و کار آفلاین */
if ('serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e));
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  });
}
