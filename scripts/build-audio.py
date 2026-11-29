"""Erzeugt die vorab gesprochenen Audio-Clips der App (SPEC.md Abschnitt 6).

Stimme: Piper es_ES-davefx-medium (Spanisch, Spanien, Lizenz CC0), Tempo length_scale 1.55
(Nutzerentscheidung 29.11.2026), MP3 mono 32 kbit/s.

Für jeden Text, den die App vorliest, entsteht public/audio/<fnv1a32>.mp3; die Liste der Clips steht in
src/data/audio.json. Der Dateiname ist der FNV-1a-Hash (32 bit, hex) des NFC-normalisierten Textes – dieselbe
Funktion rechnet die App (src/audio/clips.ts). Vorhandene Clips werden nicht neu erzeugt.

Aufruf (eigene Python-Umgebung mit scripts/requirements-audio.txt; Modell außerhalb des Repos):
  python -X utf8 scripts/build-audio.py --model PFAD/es_ES-davefx-medium.onnx [--clean]

Texte: Wort mit Artikel, Wort ohne Artikel, Beispielsatz, „Häufig gehört“-Formen, feste Texte (FIXED_TEXTS).
"""

from __future__ import annotations

import argparse
import json
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORDS_DIR = ROOT / "data" / "words"
AUDIO_DIR = ROOT / "public" / "audio"
MANIFEST = ROOT / "src" / "data" / "audio.json"

VOICE = "es_ES-davefx-medium"
LENGTH_SCALE = 1.55
BITRATE_KBPS = 32

# Texte, die nicht aus den Wortpaketen kommen (müssen exakt so in der App stehen, siehe tests/audioClips.test.ts)
FIXED_TEXTS = [
    "Hola, ¿qué tal? Vamos a aprender español.",  # Einstellungen → Probe abspielen (src/config/audio.ts)
]


def normalize(text: str) -> str:
    return unicodedata.normalize("NFC", text).strip()


def fnv1a32(text: str) -> str:
    h = 0x811C9DC5
    for b in normalize(text).encode("utf-8"):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


def collect_texts() -> list[str]:
    texts: set[str] = set(FIXED_TEXTS)
    for path in sorted(WORDS_DIR.glob("words-*.json")):
        for w in json.loads(path.read_text(encoding="utf-8")):
            texts.add(w["es"])
            if w.get("article"):
                texts.add(f"{w['article']} {w['es']}")
            texts.add(w["exampleEs"])
            texts.update(w.get("forms", {}).get("heard", []))
    return sorted(normalize(t) for t in texts if normalize(t))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True, help="Pfad zu es_ES-davefx-medium.onnx")
    ap.add_argument("--clean", action="store_true", help="Clips löschen, die zu keinem Text mehr gehören")
    args = ap.parse_args()

    import lameenc
    from piper import PiperVoice, SynthesisConfig

    texts = collect_texts()
    by_hash: dict[str, str] = {}
    for t in texts:
        h = fnv1a32(t)
        if h in by_hash and by_hash[h] != t:
            raise SystemExit(f"Hash-Kollision: {by_hash[h]!r} und {t!r} → {h}")
        by_hash[h] = t

    voice = PiperVoice.load(args.model)
    sample_rate = voice.config.sample_rate
    config = SynthesisConfig(length_scale=LENGTH_SCALE)
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)

    created = 0
    for i, (h, text) in enumerate(sorted(by_hash.items()), start=1):
        out = AUDIO_DIR / f"{h}.mp3"
        if out.exists():
            continue
        pcm = b"".join(chunk.audio_int16_bytes for chunk in voice.synthesize(text, config))
        enc = lameenc.Encoder()
        enc.set_bit_rate(BITRATE_KBPS)
        enc.set_in_sample_rate(sample_rate)
        enc.set_out_sample_rate(sample_rate)
        enc.set_channels(1)
        enc.set_quality(2)
        out.write_bytes(enc.encode(pcm) + enc.flush())
        created += 1
        if created % 200 == 0:
            print(f"{i}/{len(by_hash)} …")

    removed = 0
    if args.clean:
        for f in AUDIO_DIR.glob("*.mp3"):
            if f.stem not in by_hash:
                f.unlink()
                removed += 1

    MANIFEST.write_text(
        json.dumps(
            {"voice": VOICE, "license": "CC0", "lengthScale": LENGTH_SCALE, "bitrateKbps": BITRATE_KBPS, "clips": sorted(by_hash)},
            ensure_ascii=False,
            indent=0,
        )
        + "\n",
        encoding="utf-8",
    )
    size = sum(f.stat().st_size for f in AUDIO_DIR.glob("*.mp3"))
    print(f"{len(by_hash)} Texte, {created} neu, {removed} entfernt, {size / 1_048_576:.1f} MB in public/audio/")


if __name__ == "__main__":
    main()
