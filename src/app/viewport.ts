// App-Höhe per Script statt nur 100dvh.
// iOS meldet in der installierten App (transparente Statusleiste, viewport-fit=cover) die Fensterhöhe
// immer wieder zu kurz – beim Kaltstart und nach dem Drehen ins Querformat und zurück –, sodass unten
// ein leerer Streifen bleibt. innerHeight und visualViewport sind dann beide falsch und korrigieren sich
// oft erst nach einem Tab-Wechsel. In der installierten App füllt die Seite aber stets den ganzen
// Bildschirm; dort nehmen wir deshalb direkt die Bildschirmhöhe (screen.*), die iOS nie falsch meldet.
// Im Browser bleibt es bei der gemessenen Höhe. Ergebnis in --app-height (Rückfall in CSS: 100dvh).
import { isStandalone } from './platform.ts';

const RECHECK_MS = [50, 250, 750, 1500, 3000];

export interface ViewportInput {
  standalone: boolean;
  portrait: boolean;
  innerHeight: number;
  visualHeight: number;
  screenWidth: number;
  screenHeight: number;
}

/** Höhe der App in CSS-Pixeln. Rein, getestet. */
export function appHeight(v: ViewportInput): number {
  const measured = Math.round(Math.max(v.innerHeight, v.visualHeight));
  if (!v.standalone || v.screenWidth <= 0 || v.screenHeight <= 0) return measured;
  // iOS liefert screen.width/height immer im Hochformat, Android dreht sie mit – daher lange/kurze Seite.
  const long = Math.max(v.screenWidth, v.screenHeight);
  const short = Math.min(v.screenWidth, v.screenHeight);
  return v.portrait ? long : short;
}

function isPortrait(): boolean {
  const type = screen.orientation?.type;
  return type ? type.startsWith('portrait') : window.innerWidth <= window.innerHeight;
}

function measure(): void {
  const h = appHeight({
    standalone: isStandalone(),
    portrait: isPortrait(),
    innerHeight: window.innerHeight,
    visualHeight: window.visualViewport?.height ?? 0,
    screenWidth: screen.width,
    screenHeight: screen.height,
  });
  if (h > 0) document.documentElement.style.setProperty('--app-height', `${h}px`);
}

function measureSoon(): void {
  measure();
  requestAnimationFrame(measure);
  RECHECK_MS.forEach((ms) => setTimeout(measure, ms));
}

export function trackViewportHeight(): void {
  measureSoon();
  window.addEventListener('resize', measureSoon);
  window.addEventListener('orientationchange', measureSoon);
  screen.orientation?.addEventListener('change', measureSoon);
  window.addEventListener('pageshow', measureSoon);
  window.visualViewport?.addEventListener('resize', measure);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') measureSoon();
  });
}
