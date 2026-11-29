import { describe, expect, it } from 'vitest';
import { buildId } from '../src/app/buildInfo.ts';

describe('Build-Kennung', () => {
  it('Inhalts-Hash aus dem Bundle-Dateinamen, sonst „dev“', () => {
    expect(buildId('https://example.app/assets/index-zO82KlDx.js')).toBe('zO82KlDx');
    expect(buildId('https://example.app/assets/index-BC9zRPZl.js?v=1')).toBe('BC9zRPZl');
    expect(buildId('http://localhost:5173/src/screens/SettingsScreen.tsx')).toBe('dev');
  });
});
