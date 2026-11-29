import { describe, expect, it } from 'vitest';
import {
  betterVoiceAvailable,
  chooseVoice,
  hasHighQualitySpainVoice,
  spanishVoices,
  voiceQuality,
  type VoiceInfo,
} from '../src/audio/voices.ts';

const v = (name: string, lang: string, voiceURI = name): VoiceInfo => ({ name, lang, voiceURI });

const monica = v('Mónica', 'es-ES');
const monicaCompact = v('Mónica (compact)', 'es-ES', 'com.apple.voice.compact.es-ES.Monica');
const monicaEnhanced = v('Mónica (Erweitert)', 'es-ES', 'com.apple.voice.enhanced.es-ES.Monica');
const monicaPremium = v('Mónica (Premium)', 'es-ES', 'com.apple.voice.premium.es-ES.Monica');
const eddy = v('Eddy (Spanisch (Spanien))', 'es-ES', 'com.apple.eloquence.es-ES.Eddy');
const paulina = v('Paulina', 'es-MX');
const paulinaEnhanced = v('Paulina (Enhanced)', 'es-MX', 'com.apple.voice.enhanced.es-MX.Paulina');
const argentina = v('Diego', 'es-AR');
const anna = v('Anna', 'de-DE');

describe('Qualität der Stimmen', () => {
  it('erkennt Premium, Erweitert, Kompakt und Spaßstimmen an voiceURI oder Namen', () => {
    expect(voiceQuality(monicaPremium)).toBe('premium');
    expect(voiceQuality(monicaEnhanced)).toBe('enhanced');
    expect(voiceQuality(v('Mónica (Verbessert)', 'es-ES', 'x'))).toBe('enhanced');
    expect(voiceQuality(monicaCompact)).toBe('compact');
    expect(voiceQuality(monica)).toBe('standard');
    expect(voiceQuality(eddy)).toBe('novelty');
    expect(voiceQuality(v('Grandma', 'es-ES', 'x'))).toBe('novelty');
  });
});

describe('Stimmenwahl', () => {
  it('1. gespeicherte Stimme hat Vorrang', () => {
    expect(chooseVoice([monica, paulina], 'Paulina')).toBe(paulina);
    expect(chooseVoice([monicaPremium, monicaCompact], monicaCompact.voiceURI)).toBe(monicaCompact);
  });

  it('gespeicherte, aber nicht mehr vorhandene Stimme → normale Reihenfolge', () => {
    expect(chooseVoice([monica, paulina], 'weg')).toBe(monica);
  });

  it('2. es-ES in bester Qualität: Premium vor Erweitert vor Standard vor Kompakt', () => {
    expect(chooseVoice([monicaCompact, monica, monicaEnhanced, monicaPremium])).toBe(monicaPremium);
    expect(chooseVoice([monicaCompact, monica, monicaEnhanced])).toBe(monicaEnhanced);
    expect(chooseVoice([monicaCompact, monica])).toBe(monica);
  });

  it('Spaßstimmen nur, wenn es sonst nichts gibt', () => {
    expect(chooseVoice([eddy, monicaCompact])).toBe(monicaCompact);
    expect(chooseVoice([eddy])).toBe(eddy);
  });

  it('3. es-ES auch als Kompakt vor es-MX in Erweitert', () => {
    expect(chooseVoice([paulinaEnhanced, monicaCompact])).toBe(monicaCompact);
  });

  it('4. es-MX vor anderen spanischen Varianten', () => {
    expect(chooseVoice([argentina, paulina])).toBe(paulina);
  });

  it('5. irgendeine spanische Stimme, Unterstrich-Schreibweise wird erkannt', () => {
    expect(chooseVoice([anna, argentina])).toBe(argentina);
    const android = v('Spanish', 'es_ES');
    expect(chooseVoice([anna, android])).toBe(android);
  });

  it('keine spanische Stimme → undefined', () => {
    expect(chooseVoice([anna])).toBeUndefined();
    expect(chooseVoice([])).toBeUndefined();
  });

  it('Auswahlliste: nur Spanisch, es-ES zuerst, beste Qualität oben', () => {
    expect(spanishVoices([anna, argentina, paulina, monicaCompact, monicaPremium]).map((x) => x.name)).toEqual([
      'Mónica (Premium)',
      'Mónica (compact)',
      'Paulina',
      'Diego',
    ]);
  });
});

describe('Hinweise in den Einstellungen', () => {
  it('bessere Stimme verfügbar, wenn eine schlechtere gespeichert ist', () => {
    const all = [monicaCompact, monicaEnhanced];
    expect(betterVoiceAvailable(all, monicaCompact)).toBe(monicaEnhanced);
    expect(betterVoiceAvailable(all, monicaEnhanced)).toBeUndefined();
  });

  it('erkennt, ob schon eine Premium- oder Erweitert-Stimme für Spanien da ist', () => {
    expect(hasHighQualitySpainVoice([monicaCompact, paulinaEnhanced])).toBe(false);
    expect(hasHighQualitySpainVoice([monicaEnhanced])).toBe(true);
  });
});
