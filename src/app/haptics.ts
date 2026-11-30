// Kurzes haptisches Feedback („Tick“), z. B. beim Wechsel des Buchstabens in der Lexikon-Leiste.
// Safari auf dem iPhone kennt navigator.vibrate nicht. Ab iOS 18 löst aber das Umschalten eines
// Schalters (<input type="checkbox" switch>) ein haptisches Feedback aus – das nutzen wir über ein
// unsichtbares Label. Andere Geräte: navigator.vibrate, sonst still.

let label: HTMLLabelElement | null = null;

function switchLabel(): HTMLLabelElement {
  if (label) return label;
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.id = 'haptic-tick-switch';
  input.tabIndex = -1;
  input.setAttribute('aria-hidden', 'true');
  label = document.createElement('label');
  label.htmlFor = input.id;
  label.setAttribute('aria-hidden', 'true');
  for (const el of [input, label]) {
    Object.assign(el.style, { position: 'fixed', left: '-100px', top: '0', width: '1px', height: '1px', opacity: '0', pointerEvents: 'none' });
  }
  document.body.append(input, label);
  return label;
}

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function hapticTick(): void {
  try {
    if (isIOS()) switchLabel().click();
    else navigator.vibrate?.(8);
  } catch {
    // kein Feedback möglich – egal
  }
}
