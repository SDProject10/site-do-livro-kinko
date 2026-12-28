"""Records every spoken line with Kokoro (Apache-2.0, runs offline) and packs them into js/voices.js.
Usage: python tools/voices.py <kokoro.onnx> <voices.bin> [work dir]   needs: kokoro-onnx soundfile numpy ffmpeg"""
import re, sys, json, base64, subprocess, os, hashlib
from concurrent.futures import ThreadPoolExecutor
try: import soundfile as sf
except ImportError: sf = None
HERE = os.path.dirname(os.path.abspath(__file__)); JS = os.path.join(HERE, '..', 'js')
# who: voice, speed, ffmpeg colour
WHO = {
  'Odile': ('bf_emma', 1.04, 'highpass=f=260,lowpass=f=4300,acrusher=bits=11:mix=0.18,volume=1.25'),   # over the radio
  'Kite': ('af_heart', 1.1, 'highpass=f=90'),
  'Tomé': ('pm_alex', 1.0, 'asetrate=24000*0.93,aresample=24000,atempo=1.05,bass=g=3'),
  'Inês': ('if_sara', 1.08, 'highpass=f=90'),
  'Vó Lina': ('pf_dora', 0.92, 'asetrate=24000*0.95,aresample=24000,tremolo=f=6:d=0.12'),
  'Bento': ('am_puck', 1.12, 'asetrate=24000*1.17,aresample=24000,atempo=0.93'),
  'The Concept': ('bm_lewis', 0.86, 'BLANK'),
  'mag1': ('am_onyx', 1.12, 'lowpass=f=6500'), 'mag2': ('am_fenrir', 1.15, 'lowpass=f=6500'), 'mag3': ('am_eric', 1.15, 'lowpass=f=6500'), 'big': ('am_onyx', 0.98, 'asetrate=24000*0.84,aresample=24000,atempo=1.08,bass=g=4'),
}
# short shouts, picked at random by the game: speaker -> event -> lines
BARKS = {
  'Kite': {'p1': ['Clear!', 'Lights out!'], 'p2': ['Coming through!', 'Blink and miss it!'], 'p3': ['Heads up!', 'Down we go!'], 'p4': ['Get over here, all of you.', 'Group hug!'], 'surge': ['The storm is mine!'], 'dodge': ['Too slow.', 'Nearly!', 'Not today.'], 'hurt': ['Ow. Rude.', 'That stung.'], 'low': ['I need a second.'], 'finish': ['Good night.', 'And stay down.'], 'clear': ['All quiet up here.', 'Tidy. I like tidy.', 'Anyone else? No? Good.'], 'swing': ['Woo hoo!', 'Best view in the city.'], 'car': ['Sorry! I will pay for that!', 'It was double parked.', 'You are insured, right?'], 'throw': ['Special delivery!', 'Catch!']},
  'mag1': {'see': ['There! The one with the scarf!', 'Kite is here, spread out!'], 'hit': ['Take that!', 'Got you!'], 'hurt': ['Argh!', 'My ribs!'], 'block': ['Is that all?', 'Saw it coming.']},
  'mag2': {'see': ['Heads up, on the roof!', 'You picked the wrong roof.'], 'hit': ['Stay down!', 'Ha!'], 'hurt': ['Ugh!', 'Hey!'], 'block': ['Nice try.', 'Too easy.']},
  'mag3': {'see': ['Oh no. Not again.', 'Somebody shoot that thing!'], 'hit': ['Eat this!', 'Yes!'], 'hurt': ['Ow, ow, ow!', 'Not the face!'], 'block': ['Nope!', 'Missed me!']},
  'big': {'see': ['Mine.', 'I will fold you in half.'], 'hit': ['Crunch.', 'Flat.'], 'hurt': ['Hmph.', 'That tickles.'], 'block': ['No.', 'Weak.']},
  'Tomé': {'power': ['Ten tons, coming down!', 'Mind your toes!'], 'join': ['We have got your back, Kite.']},
  'Inês': {'power': ['Here, here, and here.', 'Which one of me is it?']},
  'Vó Lina': {'power': ['Hold still, dear. One stitch.', 'There. Good as yesterday.']},
  'Bento': {'power': ['Skip!', 'You just lost three seconds!']},
  'The Concept': {'cut': ['Struck out.', 'Unnecessary.', 'Delete.'], 'blink': ['You are late.', 'I was always here.'], 'hurt': ['That will be edited.'], 'call': ['Copy.', 'Again.']},
}
SAY = [('press {link} again', 'link again'), ('press {surge}', 'press the storm key'), ('{link}', 'your link'), ('{powers}', 'the four storm keys'), ('{surge}', 'the storm key'), ('Tomé', 'Tomeh'), ('Inês', 'Eeness'), ('Vó Lina', 'Voh Leena'), ('Odile', 'Ohdeel')]
key = lambda t: hashlib.md5(t.encode()).hexdigest()[:10]
def script():
  out = {}; names = '|'.join(['Odile', 'Tomé', 'Inês', 'Vó Lina', 'Bento', 'The Concept']); lit = r"'((?:[^'\\]|\\.)*)'"; un = lambda s: re.sub(r'\\u([0-9a-f]{4})', lambda m: chr(int(m[1], 16)), s).replace("\\'", "'")
  for f in ['story.js', 'anormal.js', 'main.js', 'combat.js']:
    s = open(os.path.join(JS, f), encoding='utf8').read(); seen = set()
    for m in re.finditer(r"\['(" + names + r")', " + lit + r"\]", s): out[un(m[2])] = m[1]; seen.add(m[2])
    for m in re.finditer(lit + r", '(" + names + r")'", s): out[un(m[1])] = m[2]; seen.add(m[1])
    for m in re.finditer(lit, s):
      t = m[1]
      if t in seen or len(t) < 30 or not re.search(r'[.!?]$', t) or ' ' not in t or '=' in t or f != 'story.js' or 'text: ' in s[max(0, m.start() - 6):m.start()]: continue
      out[un(t)] = 'Odile'
  return out
def main():
  from kokoro_onnx import Kokoro
  work = sys.argv[3] if len(sys.argv) > 3 else '/tmp/voices'; os.makedirs(work, exist_ok=True); k = None; jobs = []; idx = {}; bank = {}
  for t, w in script().items(): jobs.append((key(t), w, t)); idx[t] = key(t)
  for w, ev in BARKS.items():
    for e, L in ev.items(): bank.setdefault(w, {})[e] = [key(w + t) for t in L]; jobs += [(key(w + t), w, t) for t in L]
  for id_, w, t in jobs:
    p = f'{work}/{id_}.wav'
    if os.path.exists(p): continue
    k = k or Kokoro(sys.argv[1], sys.argv[2]); s = t
    for a, b in SAY: s = s.replace(a, b)
    v, sp, _ = WHO[w]; a, sr = k.create(s, voice=v, speed=sp, lang='en-gb' if v[0] == 'b' else 'en-us'); sf.write(p, a, sr)
  def enc(j):
    id_, w, t = j; f = WHO[w][2]; src = f'{work}/{id_}.wav'; o = f'{work}/{id_}.mp3'; trim = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse'
    g = f'[0:a]{trim},{f},loudnorm=I=-17:TP=-2,aresample=24000[o]' if f != 'BLANK' else f'[0:a]{trim},asplit=3[a][b][c];[a]asetrate=24000*0.8,aresample=24000,atempo=1.25[x];[b]asetrate=24000*0.6,aresample=24000,atempo=1.667,volume=0.7[y];[c]asetrate=24000*1.03,aresample=24000,atempo=0.971,adelay=26,volume=0.45[z];[x][y][z]amix=3:normalize=0,aecho=0.8:0.5:45|90:0.3|0.18,loudnorm=I=-17:TP=-2,aresample=24000[o]'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-filter_complex', g, '-map', '[o]', '-ac', '1', '-b:a', '40k', '-map_metadata', '-1', o], check=True); return id_, base64.b64encode(open(o, 'rb').read()).decode()
  with ThreadPoolExecutor(4) as ex: data = dict(ex.map(enc, jobs))
  with open(os.path.join(JS, 'voices.js'), 'w', encoding='utf8') as f: f.write('// Generated by tools/voices.py. Do not edit by hand.\nexport const LINES = ' + json.dumps(idx, ensure_ascii=False) + ';\nexport const BARKS = ' + json.dumps(bank, ensure_ascii=False) + ';\nexport const CLIPS = ' + json.dumps(data) + ';\n')
  print(len(idx), 'story lines,', len(jobs) - len(idx), 'shouts,', round(os.path.getsize(os.path.join(JS, 'voices.js')) / 1e6, 2), 'MB')
if __name__ == '__main__':
  if sys.argv[1:] == ['list']:
    for t, w in script().items(): print(f'{w:10} {t}')
  else: main()
