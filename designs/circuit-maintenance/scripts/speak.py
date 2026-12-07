# /// script
# requires-python = ">=3.10,<3.13"
# dependencies = ["kokoro-onnx>=0.4,<0.5", "soundfile>=0.12"]
# ///
"""
Speak lines as WAV files with Kokoro, the voice the repository's films narrate with (src/content/learning-world-film.json voices: FilmCraft's
kokoro-<name>). FilmCraft is a macOS app; this runs the same open Kokoro voices anywhere, through kokoro-onnx. Used by scripts/voice.mjs.

    uv run designs/circuit-maintenance/scripts/speak.py < jobs.jsonl

Each line of stdin is a job, {"text", "path", "voice", "speed"} (voice: a Kokoro voice such as af_heart); each answer on stdout is
{"path", "seconds"} or {"path", "error"}. The model and its voices are read from KOKORO_HOME (default ~/.cache/sidefx/kokoro), fetched once
from kokoro-onnx's own release when missing. Nothing is written in the repository.
"""
import json
import os
import sys
import urllib.request
from pathlib import Path

HOME = Path(os.environ.get("KOKORO_HOME", Path.home() / ".cache" / "sidefx" / "kokoro"))
RELEASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
FILES = ["kokoro-v1.0.onnx", "voices-v1.0.bin"]


def fetched():
    HOME.mkdir(parents=True, exist_ok=True)
    for name in FILES:
        target = HOME / name
        if not target.exists():
            print(f"fetching {name} into {HOME}", file=sys.stderr)
            part = target.with_suffix(target.suffix + ".part")
            urllib.request.urlretrieve(RELEASE + name, part)
            part.rename(target)
    return HOME / FILES[0], HOME / FILES[1]


def main():
    import soundfile as sf
    from kokoro_onnx import Kokoro

    model, voices = fetched()
    kokoro = Kokoro(str(model), str(voices))
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        job = json.loads(line)
        try:
            samples, rate = kokoro.create(job["text"], voice=job["voice"], speed=float(job.get("speed", 1)), lang="en-us")
            Path(job["path"]).parent.mkdir(parents=True, exist_ok=True)
            sf.write(job["path"], samples, rate)
            print(json.dumps({"path": job["path"], "seconds": len(samples) / rate}), flush=True)
        except Exception as error:  # an answer for every job, so the caller knows which line failed
            print(json.dumps({"path": job.get("path"), "error": str(error)}), flush=True)


if __name__ == "__main__":
    main()
