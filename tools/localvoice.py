"""Free test voice (Kokoro, Hindi). localvoice.py <home with model and venv> <out dir> <speed> <speaker>, lines as JSON on stdin."""
import json, sys, wave
import numpy as np, sherpa_onnx as s
home, out, speed = sys.argv[1], sys.argv[2], float(sys.argv[3]); m = home + "/kokoro-multi-lang-v1_0/"
tts = s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(kokoro=s.OfflineTtsKokoroModelConfig(
    model=m + "model.onnx", voices=m + "voices.bin", tokens=m + "tokens.txt", data_dir=m + "espeak-ng-data", lang="hi"), num_threads=4)))
for i, t in enumerate(json.load(sys.stdin)):
    r = tts.generate(t, sid=int(sys.argv[4]) if len(sys.argv) > 4 else 31, speed=speed); x = np.array(r.samples)
    with wave.open(f"{out}/{i}.wav", "wb") as w:
        w.setparams((1, 2, r.sample_rate, 0, "NONE", "")); w.writeframes((np.clip(x, -1, 1) * 32000).astype("<i2").tobytes())
