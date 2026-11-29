// Kennung des ausgelieferten App-Codes: der Inhalts-Hash im Dateinamen des Bundles
// (z. B. /assets/index-zO82KlDx.js → „zO82KlDx“). Er ändert sich nur, wenn sich der Code ändert –
// anders als ein Build-Datum, das jeden Deploy zu einer „neuen Version“ machte.
export function buildId(moduleUrl: string = import.meta.url): string {
  const m = /-([A-Za-z0-9_-]{6,})\.js(?:\?.*)?$/.exec(new URL(moduleUrl).pathname);
  return m?.[1] ?? 'dev';
}
