"""Generate the 16-bar melodic lines with Magenta's chord_pitches_improv checkpoint.

Run with Python and NumPy: python tools/audio/generate-phrases.py
Only the resulting score is used by the static game. Downloads are pinned and cached
under the system temporary directory. No model service or GPU is needed.

Checkpoint catalog: https://github.com/magenta/magenta-js/tree/master/music/checkpoints
Reference architecture: https://github.com/magenta/magenta-js/tree/master/music/src/music_rnn
The NumPy forward pass follows the checkpoint's TensorFlow BasicLSTMCell gate order
and the reference's next-step chord conditioning. The primers, harmonic plans,
register constraints and phrase selection below are specific to Cinderwatch.
"""

import hashlib
import json
import os
import tempfile
import urllib.request
from pathlib import Path

# These single-row matrix multiplies are quicker with one BLAS worker.
os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["MKL_NUM_THREADS"] = "1"
import numpy as np

MODEL_URL = "https://storage.googleapis.com/magentadata/js/checkpoints/music_rnn/chord_pitches_improv/"
CHECKPOINT_FILES = {
    "config.json": ("1527638944114190", "d94dbaf436fddaea5648f79361fa8096b173444b76d1db12ee799b3be8806267"),
    "weights_manifest.json": ("1527638944438172", "c235ba9f70255d672cc2ce1b3f33196f40d7cb9ad52056a907712f5d6c6086c9"),
    "group1-shard1of2": ("1527638944982930", "c360ed7ddd966979509852b79530027bc8de1805644286f556f6a8e7a4edcc44"),
    "group1-shard2of2": ("1527638946024145", "0d92b23e3050a82521a8ed408ac6188d7a32d8ed61b095f80f5829a2d4872857"),
}
# Each primer is an original four-bar monophonic phrase (quarter-note start, length, MIDI note).
# The recurrent model generates all sixteen bars of the released lead.
SCORES = {
    "ashen": {
        "chords": ["Dm", "Bb", "F", "C"], "mode": [2, 4, 5, 7, 9, 10, 0],
        "register": [57, 76], "seed": 5803, "density": 6.5,
        "primer": [(0, 1.5, 62), (1.75, .5, 65), (2.5, 1, 69), (4, 2, 65), (6.25, 1.5, 62),
                   (8, 1, 65), (9.5, .5, 67), (10, 1.5, 69), (12, 1.5, 67), (14, .75, 64), (15, .5, 62)],
    },
    "frost": {
        "chords": ["F#m", "D", "A", "E"], "mode": [6, 8, 9, 11, 1, 2, 4],
        "register": [61, 81], "seed": 7217, "density": 5,
        "primer": [(.5, 1.5, 73), (2.5, 1, 76), (4, 2.5, 74), (7, .5, 69),
                   (8.5, 2, 73), (11, .75, 69), (12.5, 1.5, 71), (14.5, 1, 68)],
    },
    "fen": {
        "chords": ["Em", "A", "Em", "D"], "mode": [4, 6, 7, 9, 11, 1, 2],
        "register": [55, 74], "seed": 2941, "density": 5.5,
        "primer": [(.75, 1.25, 64), (2.25, .5, 67), (3, .75, 66), (4.5, 1.25, 61), (6.25, .5, 64),
                   (7.25, .5, 69), (8.75, 1.25, 67), (10.5, .5, 71), (11.25, .5, 67), (12.5, 1.5, 66), (15, .5, 62)],
    },
    "ember": {
        "chords": ["Cm", "Ab", "Fm", "G"], "mode": [0, 2, 3, 5, 7, 8, 10],
        "register": [55, 75], "seed": 9751, "density": 7.5,
        "primer": [(0, .75, 60), (1, .5, 67), (1.75, .5, 63), (2.5, 1, 60), (4, .75, 68), (5, .75, 67),
                   (6, 1.5, 63), (8, .75, 65), (9, .5, 68), (9.75, .5, 65), (10.5, 1, 60), (12, 1, 62), (13.5, 1.5, 59)],
    },
    "dunes": {
        "chords": ["Dm", "Eb", "Gm", "A"], "mode": [2, 3, 5, 7, 9, 10, 0],
        "register": [56, 78], "seed": 3181, "density": 6,
        "primer": [(0, 1.5, 62), (1.75, .25, 63), (2, .75, 65), (3, .5, 62), (4.5, 1.5, 67),
                   (6.25, .5, 63), (7, .5, 62), (8, 2, 67), (10.5, .5, 70), (11.25, .5, 69), (12, 1.5, 64), (14, 1.5, 61)],
    },
}


def load_checkpoint():
    cache = Path(tempfile.gettempdir()) / "cinderwatch-music-checkpoints"
    cache.mkdir(exist_ok=True)
    content = {}
    for name, (generation, digest) in CHECKPOINT_FILES.items():
        path = cache / name
        data = path.read_bytes() if path.exists() else b""
        if hashlib.sha256(data).hexdigest() != digest:
            with urllib.request.urlopen(f"{MODEL_URL}{name}?generation={generation}", timeout=60) as response:
                data = response.read()
            if hashlib.sha256(data).hexdigest() != digest:
                raise ValueError(f"Checkpoint checksum mismatch: {name}")
            path.write_bytes(data)
        content[name] = data
    manifest, = json.loads(content["weights_manifest.json"])
    binary = b"".join(content[name] for name in manifest["paths"])
    tensors = {}
    offset = 0
    for tensor in manifest["weights"]:
        length = int(np.prod(tensor["shape"]))
        tensors[tensor["name"]] = np.frombuffer(binary, dtype="<f4", count=length, offset=offset).reshape(tensor["shape"])
        offset += length * 4
    if offset != len(binary):
        raise ValueError("Incomplete checkpoint manifest")
    return tensors


def chord_notes(symbol):
    root = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}[symbol[0]]
    root = (root + symbol.count("#") - symbol.count("b")) % 12
    return [root, (root + (3 if symbol.endswith("m") else 4)) % 12, (root + 7) % 12]


def encode_chord(symbol):
    root, third, fifth = chord_notes(symbol)
    control = np.zeros(37, np.float32)
    control[[1 + root, 13 + root, 13 + third, 13 + fifth, 25 + root]] = 1
    return control


def note_events(primer):
    events = np.zeros(64, np.int32)
    for beat, duration, pitch in primer:
        onset, end = round(beat * 4), round((beat + duration) * 4)
        events[onset] = pitch - 48 + 2
        if end < len(events):
            events[end] = 1
    return events


def decode(events):
    notes = []
    active = None
    for step, event in enumerate([*events, 1]):
        if not event:
            continue
        if active is not None:
            onset, pitch = active
            notes.append({"beat": onset / 4, "duration": (step - onset) / 4, "pitch": int(pitch)})
        active = (step, event + 46) if event >= 2 else None
    return notes


def sigmoid(x):
    return 1 / (1 + np.exp(-np.clip(x, -40, 40)))


class Improviser:
    def __init__(self, weights):
        prefix = "rnn/multi_rnn_cell/cell_{}/basic_lstm_cell/"
        self.cells = [(weights[prefix.format(i) + "kernel"], weights[prefix.format(i) + "bias"]) for i in range(3)]
        self.projection = weights["fully_connected/weights"]
        self.bias = weights["fully_connected/biases"]
        self.events = np.eye(38, dtype=np.float32)

    def continue_phrase(self, primer, chord_controls, masks, rng):
        h = np.zeros((3, 256), np.float32)
        c = np.zeros_like(h)
        result = []
        for step in range(len(primer) + 64):
            if step < len(primer):
                event = primer[step]
            else:
                logits = h[-1] @ self.projection + self.bias
                bar = (step // 16) % 4
                logits = np.where(masks[bar], logits / .85, -np.inf)
                probs = np.exp(logits - logits.max())
                probs /= probs.sum()
                event = rng.choice(38, p=probs)
                result.append(int(event))
            # The control vector predicts the next event, immediately after this one.
            x = np.concatenate((chord_controls[((step + 1) // 16) % 4], self.events[event]))
            for i, (kernel, bias) in enumerate(self.cells):
                gates = np.concatenate((x, h[i])) @ kernel + bias
                input_gate, proposed, forget_gate, output_gate = np.split(gates, 4)
                c[i] = sigmoid(forget_gate + 1) * c[i] + sigmoid(input_gate) * np.tanh(proposed)
                h[i] = sigmoid(output_gate) * np.tanh(c[i])
                x = h[i]
        return result


def score_candidate(events, expected_density):
    # Keep breathable phrases with an identifiable contour instead of long silences or rapid runs.
    score = 0
    for half in [events[:32], events[32:]]:
        notes = decode(half)
        if not notes:
            return -100
        span = max(n["pitch"] for n in notes) - min(n["pitch"] for n in notes)
        score -= abs(len(notes) - expected_density)
        score -= max(0, 4 - span) + max(0, span - 15)
        score -= sum(abs(b["pitch"] - a["pitch"]) > 9 for a, b in zip(notes, notes[1:])) * 1.5
        score -= 2 * max(0, notes[0]["beat"] - 1.5)
    return score


def arrange(model, spec):
    rng = np.random.default_rng(spec["seed"])
    controls = [encode_chord(s) for s in spec["chords"]]
    lo, hi = spec["register"]
    masks = []
    for symbol in spec["chords"]:
        allowed = set(spec["mode"]) | set(chord_notes(symbol))
        masks.append([True, True] + [lo <= pitch <= hi and pitch % 12 in allowed for pitch in range(48, 84)])
    primer = note_events(spec["primer"])
    phrases = []
    for cycle in range(4):
        candidates = [model.continue_phrase(primer, controls, masks, rng) for _ in range(4)]
        selected = max(candidates, key=lambda candidate: score_candidate(candidate, spec["density"]))
        phrases.extend([decode(selected[:32]), decode(selected[32:])])
        # Return to the original thematic seed in the third cycle, then develop the new answer.
        primer = note_events(spec["primer"]) if cycle == 1 else selected
    return {"chords": spec["chords"], "beatsPerPhrase": 8, "phrases": phrases}


if __name__ == "__main__":
    model = Improviser(load_checkpoint())
    score = {biome: arrange(model, spec) for biome, spec in SCORES.items()}
    output = Path(__file__).with_name("phrases.json")
    # One readable JSON array per two-bar phrase.
    parts = []
    for biome, data in score.items():
        phrases = ",\n      ".join(json.dumps(phrase, separators=(",", ":")) for phrase in data["phrases"])
        parts.append(f'  "{biome}": {{\n    "chords": {json.dumps(data["chords"])},\n    "beatsPerPhrase": 8,\n    "phrases": [\n      {phrases}\n    ]\n  }}')
    output.write_text("{\n" + ",\n".join(parts) + "\n}\n", encoding="utf-8")
