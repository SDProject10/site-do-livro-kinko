"""Every sound of the game, made from maths (no recordings). python sounds/build.py   needs numpy."""
import numpy as np, os, wave
R = 32000
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "out"); os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)
t_ = lambda s: np.arange(int(R * s)) / R
noise = lambda s: rng.standard_normal(int(R * s))
def band(x, lo, hi):
    f = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / R)
    g = 1 / (1 + (lo / np.maximum(q, 1)) ** 6) / (1 + (q / hi) ** 6)
    return np.fft.irfft(f * g, len(x))
def modes(s, list_, jitter=0.0):
    t = t_(s); out = np.zeros_like(t)
    for f, a, d in list_: out += a * np.sin(2 * np.pi * f * (1 + jitter * rng.standard_normal()) * t + rng.random() * 0.4) * np.exp(-t / d)
    return out
def env(x, attack, decay):
    t = np.arange(len(x)) / R
    return x * np.minimum(1, t / max(attack, 1e-5)) * np.exp(-t / decay)
def room(x, amount=0.18, size=1.0):  # a few early reflections and a short tail
    out = np.concatenate([x, np.zeros(int(R * 0.35))]); dry = out.copy()
    for d, g in ((0.017, .5), (0.029, .4), (0.041, .32), (0.059, .22), (0.083, .15), (0.113, .1), (0.157, .06)):
        n = int(R * d * size); out[n:] += amount * g * 2 * band(dry, 150, 4200)[:-n]
    return out
def save(name, x, peak=0.9, fade=0.01):
    x = np.asarray(x, float); x = x / np.max(np.abs(x)) * peak
    if fade:
        n = int(R * fade); x[-n:] *= np.linspace(1, 0, n)
    with wave.open(os.path.join(OUT, name + ".wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((x * 32767).astype("<i2").tobytes())
    print(f"{name:12} {len(x) / R:5.2f} s")

# the ball on artificial grass: soft thud, hollow rubber note, a little sand
def bounce(k):
    x = modes(.16, [(178 * k, 1, .022), (402 * k, .55, .015), (905 * k, .2, .008)])
    return room(x + .5 * env(band(noise(.16), 1800, 7000), .0006, .012), .10)
for i, k in enumerate((1, 1.06, .95)): save(f"bounce{i + 1}", bounce(k), .8)
# foam racket with holes: the dry 'pock' of padel. Soft, normal, hard
def racket(k, bright, body):
    x = modes(.2, [(355 * k, 1, .020), (690 * k, .8, .014), (1180 * k, .5 * bright, .009), (2150 * k, .32 * bright, .005), (3400 * k, .15 * bright, .003)])
    x += body * modes(.2, [(128 * k, .9, .03)]) + .55 * bright * env(band(noise(.2), 1400, 9000), .0003, .0045)
    return room(x, .16)
save("hit1", racket(.88, .35, .2), .7); save("hit2", racket(1, .8, .35), .85); save("hit3", racket(1.07, 1.35, .8), .97)
save("frame", room(modes(.2, [(980, 1, .02), (1730, .8, .016), (2790, .6, .012), (4100, .4, .007)]) + .4 * env(band(noise(.2), 2500, 9000), .0003, .004), .12), .7)
# tempered glass, 10-12 mm: a deep knock with a short bright ring, and the frame rattling after it
def glass(k):
    x = modes(.5, [(142 * k, 1, .055), (233 * k, .7, .045), (417 * k, .5, .035), (871 * k, .35, .03), (1640 * k, .28, .035), (2920 * k, .2, .03), (4470 * k, .1, .02)])
    r = np.zeros_like(x)
    for d in (.03, .052, .071, .096): n = int(R * d); r[n:] += .16 * env(modes(.5 - d, [(610, 1, .01), (1290, .6, .008)]), .0005, .02)[:len(r) - n]
    return room(x + r + .35 * env(band(noise(.5), 900, 6000), .0004, .006), .2, 1.2)
for i, k in enumerate((1, 1.09)): save(f"glass{i + 1}", glass(k), .9)
# welded mesh: a spray of small metal notes
def mesh():
    x = np.zeros(int(R * .6))
    for _ in range(26):
        at = int(R * abs(rng.normal(0, .06))); f = rng.uniform(1300, 6200); n = len(x) - at
        x[at:] += rng.uniform(.2, 1) * modes(.6, [(f, 1, rng.uniform(.015, .07)), (f * 1.51, .5, .02)])[:n]
    return room(x + .8 * modes(.6, [(210, 1, .03), (330, .7, .03)]), .12)
save("mesh", mesh(), .75)
save("net", room(env(band(noise(.3), 200, 1700), .004, .05) + .5 * modes(.3, [(120, 1, .04)]), .06), .6)
for i in range(3):  # shoes on sand and carpet
    x = env(band(noise(.14), 500, 3200), .006, .028); n = int(R * .035); x[n:] += .5 * env(band(noise(.14), 1200, 5200), .004, .02)[:-n]
    save(f"step{i + 1}", x + .5 * modes(.14, [(92, 1, .02)]), .5)
save("slide", env(band(noise(.32), 700, 4200), .05, .09), .5)
t = t_(.26); sweep = np.sin(np.pi * t / .26) ** 2; w = noise(.26)
save("whoosh", (band(w, 350, 1100) + .7 * band(w, 900, 2400) * np.sin(np.pi * t / .26)) * sweep, .5)
# voices as filtered noise and many small tones: no words, no one's voice
def voices(s, busy, low=240, high=2100):
    x = band(noise(s), low, high) * .6
    for f, g in ((420, .9), (650, .8), (1050, .5), (1500, .3)):
        m = band(noise(s), .3, busy); m = m / np.std(m); x += g * band(noise(s), f * .82, f * 1.2) * np.clip(.6 + .5 * m, 0, 3) * 2.2
    return x / np.std(x)
def claps(s, rate, rise, fall):
    x = np.zeros(int(R * s) + R)
    n = int(rate * s)
    for at in rng.random(n) * s:
        g = min(1, at / rise) * min(1, max(0, (s - at) / fall)); i = int(at * R); c = env(band(noise(.05), rng.uniform(700, 1300), rng.uniform(2200, 4200)), .0008, rng.uniform(.006, .014))
        x[i:i + len(c)] += g * rng.uniform(.3, 1) * c
    return x[:int(R * s)]
save("clap", room(claps(2.6, 190, .12, 1.7), .25, 1.6), .7, .2)
n = int(R * 2.8); t = np.arange(n) / R
shape = np.minimum(1, t / .25) * np.exp(-np.maximum(0, t - .7) / .75)
save("cheer", voices(2.8, 9, 300, 2900) * shape * .45 + claps(2.8, 260, .3, 1.6) * 2.4, .85, .3)
t = t_(1.1); save("ooh", band(sum(np.sin(2 * np.pi * np.cumsum(f * (1.05 - .16 * t)) / R + rng.random() * 6) * rng.uniform(.4, 1) for f in rng.normal(215, 40, 34)) + .5 * noise(1.1), 180, 900) * np.minimum(1, t / .15) * np.exp(-np.maximum(0, t - .35) / .3), .6, .15)
def loop(x, s, cross=.8):  # the end melts into the start
    a, c = int(R * s), int(R * cross); k = np.linspace(0, 1, c); out = x[:a].copy(); out[:c] = x[:c] * np.sqrt(k) + x[a:a + c] * np.sqrt(1 - k); return out
save("crowd", loop(voices(6.8, 5) + .1 * band(noise(6.8), 60, 300), 6), .32, 0)
save("sea", loop(band(noise(9.8), 120, 1500) * (.45 + .4 * np.sin(2 * np.pi * np.arange(int(R * 9.8)) / R / 4.5)) + .15 * band(noise(9.8), 1500, 5000) * np.clip(np.sin(2 * np.pi * np.arange(int(R * 9.8)) / R / 4.5 - .6), 0, 1), 9), .35, 0)
save("city", loop(band(noise(8.8), 45, 260) + .16 * band(noise(8.8), 260, 900), 8), .32, 0)
save("hall", loop(band(noise(6.8), 70, 330) * .8 + .1 * voices(6.8, 3, 200, 900), 6), .2, 0)
# interface: soft wood and glass notes
note = lambda f, d: modes(d * 5, [(f, 1, d), (2 * f, .25, d * .6), (3.01 * f, .1, d * .35)]) * np.minimum(1, t_(d * 5) / .002)
def tune(list_, d, gap):
    x = np.zeros(int(R * (gap * len(list_) + d * 5)))
    for i, f in enumerate(list_): n = note(f, d); a = int(R * gap * i); x[a:a + len(n)] += n
    return x
save("tap", note(740, .018), .35); save("good", tune([784, 1175], .07, .06), .4); save("perfect", tune([784, 1175, 1568], .09, .055), .45); save("wrong", tune([330, 262], .07, .09), .4)
save("game", tune([523, 659, 784], .16, .1), .5); save("win", tune([523, 659, 784, 1047, 1319], .24, .12), .55); save("star", tune([1047, 1568], .16, .07), .42); save("drop", note(500, .03), .3)
