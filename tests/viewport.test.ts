import { describe, expect, it } from 'vitest';
import { appHeight } from '../src/app/viewport.ts';

// iPhone 15 Pro Max: 430 × 932 CSS-Pixel
const base = { innerHeight: 932, visualHeight: 932, screenWidth: 430, screenHeight: 932 };

describe('App-Höhe', () => {
  it('Browser: gemessene Höhe', () => {
    expect(appHeight({ ...base, standalone: false, portrait: true, innerHeight: 750, visualHeight: 740 })).toBe(750);
  });

  it('installierte App: volle Bildschirmhöhe, auch wenn iOS sie zu kurz meldet', () => {
    expect(appHeight({ ...base, standalone: true, portrait: true, innerHeight: 866, visualHeight: 866 })).toBe(932);
  });

  it('installierte App im Querformat: kurze Seite; Android mit gedrehten screen-Werten ebenso', () => {
    expect(appHeight({ ...base, standalone: true, portrait: false, innerHeight: 430 })).toBe(430);
    expect(appHeight({ ...base, standalone: true, portrait: true, screenWidth: 932, screenHeight: 430 })).toBe(932);
  });

  it('ohne Bildschirmwerte: gemessene Höhe', () => {
    expect(appHeight({ ...base, standalone: true, portrait: true, innerHeight: 800, visualHeight: 0, screenWidth: 0, screenHeight: 0 })).toBe(800);
  });
});
