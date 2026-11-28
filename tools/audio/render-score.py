# /// script
# requires-python = ">=3.10"
# dependencies = ["mido==1.3.3", "numpy>=2,<3"]
# ///
"""Arrange the Magenta lines and render seamless stereo cues with FluidSynth and FFmpeg."""
import argparse
import json
import math
import random
import subprocess
import tempfile
import wave
from pathlib import Path

import mido
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
PPQ = 480
RATE = 44100
# Each part is a General MIDI program, gain (CC7), pan (CC10), and room send (CC91).
# The last part uses channel 10 for orchestra percussion.
SCORES = {
    "ashen": (83, [(60, 94, 58, 45), (42, 93, 73, 36), (45, 84, 46, 30), (49, 58, 80, 47), (43, 77, 56, 29), (0, 65, 65, 34)]),
    "frost": (72, [(8, 87, 71, 59), (73, 77, 55, 48), (46, 78, 42, 54), (49, 57, 77, 58), (42, 66, 55, 44), (0, 40, 82, 54)]),
    "fen":   (80, [(71, 85, 58, 39), (75, 78, 80, 43), (12, 76, 44, 36), (48, 45, 83, 46), (32, 84, 58, 24), (0, 64, 71, 38)]),
    "ember": (101, [(42, 100, 54, 30), (60, 94, 73, 37), (48, 85, 42, 32), (44, 67, 83, 35), (43, 87, 58, 25), (0, 73, 69, 33)]),
    "dunes": (90, [(24, 105, 52, 38), (75, 82, 73, 50), (46, 68, 85, 38), (49, 54, 73, 47), (32, 81, 53, 25), (0, 70, 64, 41)]),
}
CHANNELS = [0, 1, 2, 3, 4, 9]
CHORDS = {"Dm": (50, 53, 57), "Bb": (46, 50, 53), "F": (53, 57, 60), "C": (48, 52, 55),
          "F#m": (54, 57, 61), "D": (50, 54, 57), "A": (45, 49, 52), "E": (52, 56, 59),
          "Em": (52, 55, 59), "Cm": (48, 51, 55), "Ab": (44, 48, 51), "Fm": (53, 56, 60),
          "G": (43, 47, 50), "Eb": (51, 55, 58), "Gm": (43, 46, 50)}


def arrange(region, score):
    bpm, parts = SCORES[region]
    rng = random.Random(region)
    bars = 16
    events = []

    def play(channel, beat, duration, pitch, velocity):
        # Keep intentional rests and human attacks identical every time the loop repeats.
        start = round(max(0, beat + rng.uniform(-.009, .009)) * PPQ)
        end = min(round(bars * 4 * PPQ) - 1, start + round(duration * PPQ))
        if end <= start:
            return
        velocity = max(1, min(124, round(velocity + rng.uniform(-2.5, 2.5))))
        events.append((start, 1, mido.Message('note_on', channel=channel, note=pitch, velocity=velocity)))
        events.append((end, 0, mido.Message('note_off', channel=channel, note=pitch, velocity=0)))

    for i, phrase in enumerate(score['phrases']):
        # Two related voices exchange phrases, with the second taking over in the middle.
        solo = (0, 0, 1, 0, 1, 1, 0, 0)[i]
        for j, n in enumerate(phrase):
            beat, dur, note = n['beat'], n['duration'], n['pitch']
            level = 72 + 9 * math.sin(math.pi * (j + .5) / len(phrase)) + (i in (4, 6)) * 5
            if dur <= .3:
                level -= 10
            if region == 'frost' and solo == 0:
                note += 12
            if region == 'ember' and solo == 0 and note >= 63:
                note -= 12
            play(solo, i * 8 + beat, max(.12, dur - (.035 if dur > .4 else .02)), note, level)

    for bar in range(bars):
        start = bar * 4
        root, third, fifth = CHORDS[score['chords'][bar % 4]]
        # Open voicing leaves the low register clear of the drums and the lead.
        middle = sorted((root + 12, third + 12, fifth + 12))
        if middle[0] > 62:
            middle[2] -= 12
        middle = sorted(middle)
        fuller = 4 <= bar <= 13
        if region == 'ashen':
            pattern = [(0, 0), (.75, 2), (1.5, 1), (2.5, 0), (3.25, 2)]
            if bar % 4 == 3:
                pattern = [(0, 0), (1.5, 1), (2, 2)]
            for t, k in pattern:
                play(2, start+t, .27, (root, third, fifth)[k], 67 if t == 0 else 52)
            for t, key in [(0, 41), (2.75, 45)] if fuller else [(0, 41)]:
                if bar % 2 == 0 or fuller:
                    play(9, start+t, .4, key, 58 if t == 0 else 40)
        elif region == 'frost':
            arp = [(0, 0), (.5, 2), (1.5, 1), (2.5, 2), (3.5, 1)]
            for t, k in arp[:5 if fuller else 3]:
                play(2, start+t, .83 if k else 1.1, middle[k] + (12 if t >= 2 else 0), 48 if t else 58)
            if bar in (3, 7, 11, 15):
                play(9, start+3, .75, 81, 31)
        elif region == 'fen':
            for t, k in [(0.5, 0), (1.75, 2), (2.5, 1), (3.25, 2)][:4 if fuller else 2]:
                play(2, start+t, .42, (root, third, fifth)[k]+12, 51 + 9*(k == 0))
            for t, key, vel in [(0, 64, 44), (1.5, 76, 35), (2.75, 63, 47), (3.5, 70, 34)]:
                if fuller or key in (64, 63):
                    play(9, start+t, .24, key, vel)
        elif region == 'ember':
            for t, k in [(0, 0), (.5, 0), (1.5, 2), (2, 0), (2.5, 1), (3.5, 2)]:
                play(2, start+t, .25, (root, third, fifth)[k], 63 if t in (0, 2) else 48)
            for t, key, vel in [(0, 41, 82), (.75, 45, 45), (1.5, 43, 59), (2.5, 41, 71), (3.5, 47, 50)]:
                if fuller or t in (0, 1.5, 2.5):
                    play(9, start+t, .32, key, vel)
        else:
            for t, k in [(0, 0), (.75, 1), (1.5, 2), (2.75, 0), (3.5, 2)]:
                play(2, start+t, .42, (root, third, fifth)[k]+12, 49 if k else 60)
            for t, key, vel in [(0, 64, 70), (.75, 62, 43), (1.5, 63, 59), (2.5, 64, 59), (3.5, 70, 43)]:
                if fuller or t in (0, 1.5, 3.5):
                    play(9, start+t, .25, key, vel)
        if fuller or bar % 2 == 0 or region == 'frost':
            for idx, pitch in enumerate(middle[:2] if not fuller else middle):
                play(3, start + .06*idx, 3.65 - .06*idx, pitch, 42 if not fuller else 53)
        bass = root - (12 if root >= 44 else 0)
        play(4, start, 2.5 if region in ('frost','ashen') else 1.25, bass, 66)
        if fuller and bar % 4 != 3:
            play(4, start+2.5, .95, bass+7, 53)
    midi = mido.MidiFile(type=0, ticks_per_beat=PPQ)
    track = midi.add_track()
    tempo = mido.bpm2tempo(bpm)
    track.append(mido.MetaMessage('set_tempo', tempo=tempo))
    for channel, (program, level, pan, reverb) in zip(CHANNELS, parts):
        if channel != 9:
            track.append(mido.Message('program_change', channel=channel, program=program))
        for cc, value in [(7, level), (10, pan), (91, reverb), (93, 9)]:
            track.append(mido.Message('control_change', channel=channel, control=cc, value=value))
    previous = 0
    for cycle in range(3):
        for tick, _, msg in sorted(events, key=lambda item: item[:2]):
            absolute = cycle * bars * 4 * PPQ + tick
            track.append(msg.copy(time=absolute - previous))
            previous = absolute
    return midi, bars * 4 * tempo / 1_000_000


def master(args, work, region, score):
    midi, seconds = arrange(region, score)
    sequence, recording = work/(region+'.mid'), work/(region+'.wav')
    midi.save(sequence)
    subprocess.run([args.fluidsynth, '-ni', '-q', '-g', '.32', '-r', str(RATE),
                    '-F', str(recording), '-T', 'wav', '-O', 's16', str(args.soundfont), str(sequence)], check=True)
    with wave.open(str(recording)) as wav:
        assert wav.getparams()[:3] == (2, 2, RATE)
        samples = np.frombuffer(wav.readframes(wav.getnframes()), dtype='<i2').reshape(-1, 2)
    # Start inside a running performance, with room tails already present. At the seam
    # the next 65 ms continue the very last sample, then blend into the repeated take.
    first, end = round(seconds*RATE), round(2*seconds*RATE)
    loop = samples[first:end].astype(np.float32) / 32768
    fade = round(.065*RATE)
    mix = np.linspace(0, 1, fade, dtype=np.float32)[:, None]
    mix = .5 - .5 * np.cos(mix * np.pi)
    loop[:fade] = (1-mix)*samples[end:end+fade]/32768 + mix*loop[:fade]
    raw = loop.astype('<f4').tobytes()
    feed = [args.ffmpeg, '-hide_banner', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', 'pipe:0']
    log = subprocess.run(feed+['-af','loudnorm=I=-18.5:TP=-2:LRA=10:print_format=json','-f','null','-'],
                         input=raw, capture_output=True, check=True).stderr.decode()
    stats = json.loads(log[log.rfind('{'):log.rfind('}')+1])
    gain = min(-18.5-float(stats['input_i']), -2.2-float(stats['input_tp']))
    out = ROOT/'assets/audio/music'/(region+'.ogg')
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(feed+['-loglevel','error','-y','-af',f'volume={gain:.3f}dB','-c:a','libvorbis','-q:a','3.7',str(out)],input=raw,check=True)
    print(f'{region}: {seconds:.2f} s, gain {gain:+.2f} dB, {out.stat().st_size:,} bytes',flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--soundfont', type=Path, required=True)
    parser.add_argument('--fluidsynth', default='fluidsynth')
    parser.add_argument('--ffmpeg', default='ffmpeg')
    args = parser.parse_args()
    scores = json.loads(Path(__file__).with_name('phrases.json').read_text(encoding='utf-8'))
    with tempfile.TemporaryDirectory() as temp:
        for key in SCORES:
            master(args, Path(temp), key, scores[key])
