// App-Höhe per Script statt nur 100dvh: iOS meldet beim Kaltstart der installierten App die Höhe oft
// zunächst falsch (zu kurz) und korrigiert sie erst später – teils ohne resize-Ereignis, sodass das
// Layout erst nach einem Tab-Wechsel stimmte. Wir messen beim Start, bei jeder Größenänderung und
// einige Male kurz danach nach und setzen --app-height (Rückfall in CSS: 100dvh).

const RECHECK_MS = [50, 250, 750, 1500, 3000];

function measure(): void {
  const h = Math.round(Math.max(window.innerHeight, window.visualViewport?.height ?? 0));
  if (h > 0) document.documentElement.style.setProperty('--app-height', `${h}px`);
}

function measureSoon(): void {
  measure();
  requestAnimationFrame(measure);
  RECHECK_MS.forEach((ms) => setTimeout(measure, ms));
}

export function trackViewportHeight(): void {
  measureSoon();
  window.addEventListener('resize', measure);
  window.addEventListener('orientationchange', measureSoon);
  window.addEventListener('pageshow', measureSoon);
  window.visualViewport?.addEventListener('resize', measure);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') measureSoon();
  });
}
