"""Render Cinderwatch's one-shots from authored scores and a neural waveform generator.

Install torch, numpy, scipy, huggingface_hub, matplotlib, librosa and tqdm in
an offline-production environment. Provide ffmpeg with libmp3lame on PATH.
Run: python tools/audio/render_fx.py [--model-dir PATH] [--device cpu|cuda]

Only MP3 files ship. The pinned NVIDIA BigVGAN-v2 model (MIT) interprets the
log-mel score. Dry attacks are mixed back in for precise timing in-game.
Model: https://huggingface.co/nvidia/bigvgan_v2_22khz_80band_256x
"""
import argparse
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy import signal

RATE = 22050
MODEL = "nvidia/bigvgan_v2_22khz_80band_256x"
REVISION = "633ff708ed5b74903e86ff1298cf4a98e921c513"
OUT = Path(__file__).resolve().parents[2] / "assets" / "audio" / "fx"


def seconds(length):
    return np.arange(round(length * RATE)) / RATE


def envelope(t, attack, tail):
    return -np.expm1(-t / attack) * np.exp(-t / tail)


def add(track, onset, sound, level=1):
    start = round(onset * RATE)
    length = min(len(sound), len(track) - start)
    track[start:start + length] += level * sound[:length]


def peak(x):
    return x / max(np.max(np.abs(x)), 1e-8)


def noise(rng, t, low, high):
    sos = signal.butter(2, (low, high), fs=RATE, btype="bandpass", output="sos")
    return peak(signal.sosfilt(sos, rng.normal(size=t.size)))


def pitched(t, hz):
    return np.sin(np.cumsum(np.broadcast_to(hz, t.shape)) * (2 * np.pi / RATE))


def resonator(t, fundamental, modes, decay):
    result = np.zeros_like(t)
    for ratio, gain in modes:
        result += gain * pitched(t, fundamental * ratio) * envelope(t, .002, decay / ratio ** .45)
    return result


WOOD = [(1, 1), (1.61, .48), (2.79, .37), (4.41, .13)]
GLASS = [(1, 1), (2.71, .23), (4.08, .12), (5.42, .055)]
IRON = [(1, 1), (1.47, .59), (2.22, .38), (2.74, .18), (3.41, .15), (4.93, .07)]


def membrane(rng, hz, length=.65):
    t = seconds(length)
    hz = hz * (1 + .7 * np.exp(-t / .022))
    return (resonator(t, hz, [(1, 1), (1.51, .36), (2.11, .18)], .15)
            + .8 * noise(rng, t, 210, 1300) * envelope(t, .004, .033))


def horn(rng, hz, length, formant, breath=.16):
    t = seconds(length)
    pitch = hz * (1 - .035*np.exp(-t/.09) + .0023*np.sin(t*31))
    phase = np.cumsum(pitch) * 2*np.pi/RATE
    tone = np.zeros_like(t)
    for n in range(1, 16):
        strength = (1.2 / n ** 1.25) + .26 * np.exp(-((n * hz - formant) / 180) ** 2)
        tone += strength * np.sin(n * phase)
    release = np.clip((length - t) / .22, 0, 1) ** 1.6
    shape = -np.expm1(-t/.075) * release * (.88 + .12*np.sin(t * 5))
    return shape * (tone + breath * noise(rng, t, 240, 2400))


def briar(rng, bed, attacks):
    t = seconds(.67)
    # A woody tension creak gives way to stalks snapping shut in sequence.
    wood = noise(rng, t, 240, 1600) * (.54+.46*np.sin(60*t+190*t*t))
    leaves = noise(rng, t, 800, 4100) * np.sin(np.pi*np.minimum(t/.31,1))**2
    add(bed, 0, .8*wood*envelope(t, .02, .12) + .25*leaves)
    for onset, frequency in [(0.008,330), (.050,270), (.115,400), (.162,202), (.179,610)]:
        knock = resonator(t, frequency, WOOD, .045)
        add(bed, onset, knock, .28)
        add(attacks, onset, noise(rng,t,480,5300)*envelope(t,.0012,.009), .61)
    add(bed, .16, membrane(rng, 112, .32), .52)


def prism(rng, bed, attacks):
    t = seconds(.66)
    # Crystal strikes bloom into a short cutting beam, then two quieter reflections.
    edge = resonator(t, 720*(1-.012*np.exp(-t/.035)), GLASS, .12)
    ribbon = pitched(t, 1020+900*np.exp(-t/.048)) * envelope(t, .012, .073)
    add(bed, .008, edge, .77)
    add(bed, .046, ribbon, .38)
    add(bed, .077, resonator(t,1068,GLASS,.084), .26)
    add(bed, .142, resonator(t,713,GLASS,.062), .14)
    add(attacks, 0, noise(rng,t,1200,5700)*envelope(t,.0012,.021), .62)


def cannon(rng, bed, attacks):
    t = seconds(.92)
    pressure = np.tanh(2.2*(noise(rng,t,45,530) + .38*noise(rng,t,440,2700)))
    add(bed, 0, pressure * envelope(t,.004,.100), 1.1)
    add(bed, .006, pitched(t,48+78*np.exp(-t/.032))*envelope(t,.008,.125), .9)
    add(bed, .067, noise(rng,t,65,470)*envelope(t,.014,.16), .66)
    add(bed, .145, resonator(t,115,IRON,.075), .18)
    add(attacks, 0, noise(rng,t,440,5300)*envelope(t,.0008,.017), .9)
    add(attacks, .026, noise(rng,t,180,1700)*envelope(t,.002,.026), .51)


def ashen(rng, bed, attacks):
    t = seconds(1.34)
    add(bed, .03, horn(rng, 110, .48, 460), .68)
    add(bed, .55, horn(rng, 146.83, .90, 550), .74)
    for onset, level in [(0,1), (.52,.7)]:
        add(bed, onset, membrane(rng,76), .58 * level)
        add(attacks, onset, noise(rng,t,420,1780)*envelope(t,.004,.033), .44*level)


def frost(rng, bed, attacks):
    t = seconds(1.38)
    # Ice is brittle at the attack; a sustained bowed-glass tone carries the alarm.
    bow = horn(rng, 185, 1.12, 760, .28)
    add(bed, .30, bow, .42)
    for onset, hz, gain in [(0,369.99,1),(.23,554.37,.59),(.53,185,.89),(.58,740,.25)]:
        add(bed, onset, resonator(t,hz,GLASS,.31), gain)
        add(attacks, onset, noise(rng,t,1200,5500)*envelope(t,.001,.018), .44*gain)


def fen(rng, bed, attacks):
    t = seconds(.72)
    # Hide drum and hollow reeds interlock with a sequence of rising water bubbles.
    for onset, hz, gain in [(0,82.41,1),(.19,123.47,.45),(.54,82.41,.9)]:
        add(bed, onset, membrane(rng,hz), gain)
        add(attacks, onset, resonator(t,340,WOOD,.032), .31)
    add(bed, .17, horn(rng,123.47,.41,850,.30), .46)
    add(bed, .61, horn(rng,82.41,.72,660,.29), .6)
    for onset, hz in [(.15,275),(.24,330),(.47,221),(.75,310),(.83,245)]:
        add(bed, onset, pitched(t,hz*(1+.65*(1-np.exp(-t/.032))))*envelope(t,.008,.035), .28)


def ember(rng, bed, attacks):
    t = seconds(1.48)
    for onset, hz, gain in [(0,130.81,1),(.47,98,.57),(.66,65.41,.95)]:
        add(bed, onset, resonator(t,hz,IRON,.245), gain)
        add(attacks, onset, noise(rng,t,480,3900)*envelope(t,.001,.032), .58)
    furnace = noise(rng,t,70,580)*(.72+.28*np.sin(t*43))
    add(bed, .17, furnace*envelope(t,.10,.37), 1.08)
    add(bed, .66, membrane(rng,63), .82)


def dunes(rng, bed, attacks):
    t = seconds(1.55)
    for onset, hz, gain in [(0,110,1),(.22,174,.52),(.36,199,.49),(.57,86,.82)]:
        add(bed, onset, membrane(rng,hz,.44), gain)
        add(attacks, onset, noise(rng,t,950,3500)*envelope(t,.0008,.025), gain*.42)
    add(bed, .12, horn(rng,220,.39,945,.31), .43)
    add(bed, .55, horn(rng,146.83,.79,870,.33), .54)
    sand = noise(rng,t,1100,4300)*(.58+.42*np.sin(t*85))
    add(bed, .37, sand*envelope(t,.06,.22), .6)


SCORES = {
    "briar": (.69, briar), "prism": (.67, prism), "cannon": (.92, cannon),
    "arrival-ashen": (1.65, ashen), "arrival-frost": (1.62, frost),
    "arrival-fen": (1.51, fen), "arrival-ember": (1.65, ember), "arrival-dunes": (1.55, dunes),
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model-dir", type=Path, help="Existing snapshot of the pinned model")
    parser.add_argument("--device", choices=("cuda","cpu"), default=None)
    parser.add_argument("--out", type=Path, default=OUT)
    args = parser.parse_args()
    import torch
    from huggingface_hub import snapshot_download

    model_dir = args.model_dir or Path(snapshot_download(MODEL, revision=REVISION,
        allow_patterns=["*.py", "config.json", "bigvgan_generator.pt", "LICENSE"]))
    sys.path.insert(0, str(model_dir.resolve()))
    from bigvgan import BigVGAN, load_hparams_from_json
    from meldataset import get_mel_spectrogram

    torch.set_num_threads(4)
    device = args.device or ("cuda" if torch.cuda.is_available() else "cpu")
    model = BigVGAN(load_hparams_from_json(model_dir/"config.json"), use_cuda_kernel=False)
    state = torch.load(model_dir/"bigvgan_generator.pt", map_location="cpu", weights_only=True)
    model.load_state_dict(state["generator"])
    del state
    model.remove_weight_norm()
    model.eval().to(device)
    args.out.mkdir(exist_ok=True, parents=True)

    with torch.inference_mode():
        for seed, (name, (duration, score)) in enumerate(SCORES.items(), 721):
            frames = round(duration * RATE)
            body, attack = np.zeros(frames), np.zeros(frames)
            score(np.random.default_rng(seed), body, attack)
            # Padding gives the generator context without consuming the first attack.
            body = np.pad(.73*peak(body), (1024, 1024))
            tensor = torch.from_numpy(body.astype(np.float32))[None].to(device)
            mel = get_mel_spectrogram(tensor, model.h)
            neural = model(mel)[0,0].cpu().numpy()[1024:1024+frames]
            mixed = .78*peak(neural) + .30*attack
            # Keep low-end energy above the small-speaker and limiter trouble band.
            hp = signal.butter(2, 39, btype="highpass", fs=RATE, output="sos")
            mixed = signal.sosfilt(hp, mixed)
            mixed[:16] *= np.linspace(0,1,16)
            mixed[-280:] *= np.linspace(1,0,280)
            samples = np.array(.73*peak(mixed), dtype="<f4")
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE),
                "-ac", "1", "-i", "pipe:0", "-map_metadata", "-1", "-c:a", "libmp3lame",
                "-b:a", "80k", str(args.out/(name+".mp3"))], input=samples.tobytes(), check=True)
            print(f"{name}: {frames/RATE:.2f}s, neural peak {np.max(np.abs(neural)):.3f}")


if __name__ == "__main__":
    main()
