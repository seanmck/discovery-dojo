"""Synthesizes the reel's music bed (music.wav), timed to the scene cuts.

60 BPM (96 BPM slowed by STRETCH), so one bar is 4 s and every scene starts on a bar line.
  python3 music.py && ffmpeg -y -i music.wav -c:a libmp3lame -b:a 192k music.mp3
Needs numpy.
"""
import wave

import numpy as np

SR = 48000
# Matches STRETCH in index.html: cue times below are story seconds, scaled by S().
STRETCH = 1.6
S = lambda x: x * STRETCH  # noqa: E731
DUR = S(55.0)
BEAT = S(60 / 96)  # 60 BPM at 1.6x; a bar still spans each scene step
BAR = 4 * BEAT
N = int(SR * DUR)
t_all = np.arange(N) / SR
rng = np.random.default_rng(7)


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def place(buf, start, sig):
    i = int(start * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[: j - i]


def env_adsr(n, a, r):
    e = np.ones(n)
    na, nr = int(a * SR), int(r * SR)
    e[:na] = np.linspace(0, 1, na)
    if nr:
        e[-nr:] *= np.linspace(1, 0, nr)
    return e


def lowpass(x, cutoff):
    # Zero-phase 12 dB/oct low-pass in the frequency domain.
    size = 1 << int(np.ceil(np.log2(len(x))))
    f = np.fft.rfftfreq(size, 1 / SR)
    y = np.fft.irfft(np.fft.rfft(x, size) / (1 + (f / cutoff) ** 2), size)
    return y[: len(x)]


# Am, Fmaj7, C, G; one chord per bar.
CHORDS = [[57, 60, 64, 69], [53, 57, 60, 64], [55, 60, 64, 67], [55, 59, 62, 67]]
ROOTS = [45, 41, 36, 43]

pad = np.zeros(N)
bass = np.zeros(N)
arp = np.zeros(N)
kick = np.zeros(N)
hats = np.zeros(N)
fx = np.zeros(N)

n_bars = int(np.ceil(DUR / BAR))
for b in range(n_bars):
    start = b * BAR
    if start >= S(50):
        break
    chord = CHORDS[b % 4]
    # Pad: detuned soft saws, long attack, overlapping release.
    n = int((BAR + 0.8) * SR)
    tt = np.arange(n) / SR
    sig = np.zeros(n)
    for m in chord:
        for det in (-0.07, 0.0, 0.07):
            f = hz(m + det)
            for h in range(1, 6):
                sig += np.sin(2 * np.pi * f * h * tt + rng.uniform(0, 6.28)) / (h * 1.6)
    sig *= env_adsr(n, 0.6, 0.9) * 0.026
    place(pad, start, sig)

    if start >= S(5):
        # Bass: eighth-note pulse on the root.
        for k in range(8):
            nb = int(BEAT / 2 * SR)
            tb = np.arange(nb) / SR
            f = hz(ROOTS[b % 4])
            s = np.sin(2 * np.pi * f * tb) + 0.3 * np.sin(4 * np.pi * f * tb)
            s = np.tanh(1.5 * s) * np.exp(-tb * 6) * 0.22
            place(bass, start + k * BEAT / 2, s)
        # Kick on every beat.
        for k in range(4):
            nk = int(0.45 * SR)
            tk = np.arange(nk) / SR
            f = 45 + 95 * np.exp(-tk * 30)
            ph = 2 * np.pi * np.cumsum(f) / SR
            place(kick, start + k * BEAT, np.sin(ph) * np.exp(-tk * 7) * 0.6)
    if S(12.5) <= start:
        # Off-beat hats.
        for k in range(4):
            nh = int(0.06 * SR)
            s = rng.standard_normal(nh)
            s = np.diff(s, prepend=0) * np.exp(-np.arange(nh) / SR * 70) * 0.07
            place(hats, start + k * BEAT + BEAT / 2, s)
    if S(17.5) <= start:
        # Arp: eighth notes up the chord, an octave higher.
        seq = [chord[0], chord[1], chord[2], chord[3], chord[2], chord[1], chord[2], chord[3]]
        for k, m in enumerate(seq):
            na_ = int(0.5 * SR)
            ta = np.arange(na_) / SR
            f = hz(m + 12)
            s = (np.sin(2 * np.pi * f * ta) + 0.25 * np.sin(4 * np.pi * f * ta)) * np.exp(-ta * 9) * 0.065
            place(arp, start + k * BEAT / 2, s)

# Riser into the first downbeat, and a soft swell into the end card.
for a, b_, amp in ((S(3.2), S(5.0), 0.10), (S(47.9), S(50.0), 0.08)):
    n = int((b_ - a) * SR)
    s = rng.standard_normal(n) * np.linspace(0, 1, n) ** 2.5
    place(fx, a, lowpass(s, 2500) * amp * 6)

# End card: impact and a held Am chord.
nk = int(0.8 * SR)
tk = np.arange(nk) / SR
place(kick, S(50.0), np.sin(2 * np.pi * np.cumsum(40 + 80 * np.exp(-tk * 25)) / SR) * np.exp(-tk * 4) * 1.0)
n = int((DUR - S(50.0)) * SR)
tt = np.arange(n) / SR
end = np.zeros(n)
for m in [45, 57, 60, 64, 69, 72]:
    for det in (-0.06, 0.06):
        for h in range(1, 5):
            end += np.sin(2 * np.pi * hz(m + det) * h * tt) / (h * 1.8)
end *= np.exp(-tt * 0.7) * env_adsr(n, 0.02, 0.5) * 0.02
place(pad, S(50.0), end)

# Duck pad and bass under the kick.
duck = np.ones(N)
for k in np.arange(S(5), S(50), BEAT):
    i = int(k * SR)
    nd = int(0.3 * SR)
    j = min(N, i + nd)
    duck[i:j] = np.minimum(duck[i:j], 1 - 0.55 * np.exp(-np.arange(j - i) / SR * 12))

pad_bus = lowpass(pad, 3200) * duck
music_bus = pad_bus + arp

# Cheap stereo reverb: convolve with decaying noise.
ir_len = int(2.2 * SR)
ir_t = np.arange(ir_len) / SR
L, R = np.zeros(N), np.zeros(N)
size = 1 << int(np.ceil(np.log2(N + ir_len)))
X = np.fft.rfft(music_bus, size)
for ch, out in ((0, L), (1, R)):
    ir = rng.standard_normal(ir_len) * np.exp(-ir_t * 3.2)
    ir[: int(0.02 * SR)] = 0
    wet = np.fft.irfft(X * np.fft.rfft(ir, size), size)[:N]
    out += wet / np.max(np.abs(wet)) * 0.25

dry = music_bus + bass * duck + kick + fx
pan = 0.5 + 0.35 * np.sin(2 * np.pi * t_all / BEAT / 2)  # gentle hat movement
left = dry + L + hats * (1 - pan) * 2
right = dry + R + hats * pan * 2

stereo = np.stack([left, right], axis=1)
stereo *= np.minimum(1, t_all / 1.5)[:, None]  # fade in
stereo *= np.clip((DUR - t_all) / 1.2, 0, 1)[:, None]  # fade out
stereo = np.tanh(stereo * 1.2)
stereo /= np.max(np.abs(stereo)) / 0.89  # about -1 dBFS

pcm = (stereo * 32767).astype("<i2")
with wave.open("music.wav", "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print("music.wav")
