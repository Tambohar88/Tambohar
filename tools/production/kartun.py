"""
NEO AI STUDIO · gaya video "Kartun 3D" (dipanggil render.py bila video.settings.style == "kartun3d").

Dunia 3D, tokoh khas NEO (blangkon batik, syal bergaris), kamera dan teks dibuat oleh komposisi Remotion
`NEO` di tools/kartun (data-driven: tidak ada kode yang ditulis per video). Skrip ini hanya:
  1. menyusun props cerita dari adegan pekerjaan produksi (+ tebakan otomatis bila adegan belum diatur),
  2. menyalin audio campuran (VO + musik) ke tools/kartun/public/neo/<id>/,
  3. menjalankan `npx remotion render` dan mengembalikan path MP4.
"""
import glob
import json
import os
import re
import shutil
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
KARTUN = os.path.normpath(os.path.join(HERE, '..', 'kartun'))
ENGINE_K3D = 'Kartun 3D NEO (Remotion + three.js, dunia & tokoh orisinal)'

PLACES = ['es-basis', 'es-kapal', 'es-dinding', 'es-padang', 'es-hijau', 'desa-rumah', 'desa-sawah', 'desa-pasar', 'desa-hutan',
          'kota-jalan', 'kota-gedung', 'kota-taman', 'pantai']
CAMS = ['lebar', 'sedang', 'dekat', 'udara', 'orbit', 'geser', 'naik']
ROLES = ['penjelajah', 'pelaut', 'perwira', 'ilmuwan', 'warga', 'wanita', 'anak', 'tentara', 'penguin']
ACTS = ['diam', 'jalan', 'lambai', 'kaget', 'duduk']
MOODS = ['netral', 'senang', 'tertawa', 'kaget', 'serius', 'cemas', 'sedih', 'bingung']
TAGC = ['merah', 'kuning', 'hijau', 'hitam']

KW_PLACE = [
    (r'kapal|laut|pelabuhan|armada|pesawat|bandara|operasi', 'es-kapal'),
    (r'dinding|tembok|tebing|gunung es|raksasa', 'es-dinding'),
    (r'hijau|oasis|danau|dunia lain|tersembunyi|surga', 'es-hijau'),
    (r'penguin|padang|badai|salju|kutub|antar?tika', 'es-padang'),
    (r'markas|basis|pangkalan|kamp|stasiun|ekspedisi|tenda', 'es-basis'),
    (r'sawah|padi|petani|ladang', 'desa-sawah'),
    (r'pasar|jual|dagang|warung', 'desa-pasar'),
    (r'hutan|pohon|rimba', 'desa-hutan'),
    (r'desa|kampung|rumah', 'desa-rumah'),
    (r'pantai|pulau|ombak', 'pantai'),
    (r'gedung|kantor|perusahaan|pencakar', 'kota-gedung'),
    (r'taman|park', 'kota-taman'),
    (r'kota|jalan|mobil|lalu lintas', 'kota-jalan'),
]
KW_ROLE = [(r'pelaut|angkatan laut|kapal', 'pelaut'), (r'laksamana|jenderal|komandan|perwira|kapten', 'perwira'), (r'ilmuwan|peneliti|profesor|dokter', 'ilmuwan'),
           (r'tentara|prajurit|pasukan|militer', 'tentara'), (r'anak|siswa|murid', 'anak'), (r'ibu|wanita|perempuan|gadis', 'wanita'),
           (r'penguin', 'penguin'), (r'penjelajah|ekspedisi|pendaki|petualang', 'penjelajah'), (r'warga|orang|penduduk|petani|pedagang', 'warga')]
KW_MOOD = [(r'kaget|mengejutkan|terkejut|aneh|misteri|rahasia', 'kaget'), (r'lucu|tertawa|konyol', 'tertawa'), (r'takut|cemas|bahaya|hilang', 'cemas'),
           (r'sedih|gagal|mati|tewas|tragis', 'sedih'), (r'rumor|konon|benarkah|\?', 'bingung'), (r'misi|operasi|resmi|perintah', 'serius'), (r'berhasil|senang|indah', 'senang')]
TAG = re.compile(r'\b(1[0-9]{3}|20[0-9]{2})\b')


def _pick(rules, text, default):
    for rx, v in rules:
        if re.search(rx, text, re.I):
            return v
    return default


KW_WORLD = [('antartika', r'antar?tika|kutub|es\b|salju|beku|penguin|gletser|ekspedisi'), ('pantai', r'pantai|pulau|ombak|laut|nelayan|pesisir'),
            ('kota', r'kota|gedung|jalan raya|mobil|kantor|perusahaan|modern|apartemen'), ('desa', r'desa|kampung|sawah|petani|hutan|pasar|gunung|candi|situs|kerajaan|raja')]
PLACE_WORLD = {p: ('antartika' if p.startswith('es-') else 'desa' if p.startswith('desa') else 'kota' if p.startswith('kota') else 'pantai') for p in PLACES}


def detect_world(texts):
    allt = ' '.join(texts)
    best, n = 'desa', 0
    for w, rx in KW_WORLD:
        c = len(re.findall(rx, allt, re.I))
        if c > n:
            best, n = w, c
    return best


def world_default(world):
    return {'antartika': 'es-basis', 'desa': 'desa-rumah', 'kota': 'kota-jalan', 'pantai': 'pantai'}.get(world or '', 'es-basis')


def auto_k3d(scene, i, n, world):
    """tebakan otomatis bila adegan belum diatur di aplikasi"""
    text = ' '.join(str(scene.get(k) or '') for k in ('label', 'narration', 'onScreen'))
    place = _pick(KW_PLACE, text, world_default(world))
    pw = PLACE_WORLD[place]
    if pw != world and {pw, world} != {'pantai', 'desa'}:
        place = world_default(world)
    role = _pick(KW_ROLE, text, 'penjelajah' if place.startswith('es-') else 'warga')
    mood = _pick(KW_MOOD, text, 'netral')
    cams = ['lebar', 'sedang', 'dekat', 'orbit', 'geser', 'sedang', 'dekat', 'naik']
    cam = 'lebar' if i == 0 else 'naik' if i == n - 1 else cams[i % len(cams)]
    count = 1 if cam == 'dekat' else 3 if 'ribu' in text or 'pasukan' in text else 2 if cam in ('sedang', 'orbit') else 1
    cast = [{'who': role if j == 0 else ('pelaut' if role == 'perwira' else role), 'mood': mood, 'act': 'kaget' if mood == 'kaget' and j == 0 else 'diam'} for j in range(count)]
    if cam == 'geser':
        cast = [{'who': role, 'mood': mood, 'act': 'jalan'}]
    m = TAG.search(text)
    tag = {'text': 'TAHUN ' + m.group(1), 'color': 'kuning'} if m else None
    return {'place': place, 'cam': cam, 'light': 'golden' if i == n - 1 else 'day', 'cast': cast, 'tag': tag, 'snow': place in ('es-padang', 'es-dinding')}


def clean_k3d(k, fallback):
    """validasi ketat (data dari aplikasi)"""
    if not isinstance(k, dict):
        return fallback
    out = dict(fallback)
    if k.get('place') in PLACES: out['place'] = k['place']
    if k.get('cam') in CAMS: out['cam'] = k['cam']
    if k.get('light') in ('day', 'golden'): out['light'] = k['light']
    if isinstance(k.get('cast'), list):
        cast = []
        for c in k['cast'][:5]:
            if isinstance(c, dict) and c.get('who') in ROLES:
                cast.append({'who': c['who'], 'mood': c.get('mood') if c.get('mood') in MOODS else 'netral', 'act': c.get('act') if c.get('act') in ACTS else 'diam'})
        out['cast'] = cast
    t = k.get('tag')
    if isinstance(t, dict) and str(t.get('text') or '').strip():
        out['tag'] = {'text': str(t['text']).strip().upper()[:28], 'color': t.get('color') if t.get('color') in TAGC else 'kuning'}
    elif 'tag' in k:
        out['tag'] = None
    if 'snow' in k: out['snow'] = bool(k['snow'])
    return out


def mix_sfx(mix_wav, scenes, out):
    """tambahkan efek kartun ke audio campuran: whoosh di setiap potongan adegan, pop saat label muncul"""
    import numpy as np
    import wave

    def read(p):
        with wave.open(p) as w:
            ch, sr, n = w.getnchannels(), w.getframerate(), w.getnframes()
            x = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768
        x = x.reshape(-1, ch)
        if ch == 1:
            x = np.repeat(x, 2, axis=1)
        return x[:, :2], sr
    base, sr = read(mix_wav)
    cues = [(s['a'], 'whoosh', 0.22) for s in scenes[1:]] + [(s['a'] + 0.08, 'pop', 0.3) for s in scenes if s['k'].get('tag')]
    cache = {}
    for t0, name, vol in cues:
        if name not in cache:
            fx, fsr = read(os.path.join(KARTUN, 'public', 'sfx', name + '.wav'))
            if fsr != sr:
                idx = np.clip((np.arange(int(len(fx) * sr / fsr)) * fsr / sr).astype(int), 0, len(fx) - 1)
                fx = fx[idx]
            cache[name] = fx
        fx = cache[name]
        a = int(t0 * sr)
        if a >= len(base):
            continue
        b = min(len(base), a + len(fx))
        base[a:b] += fx[: b - a] * vol
    peak = float(np.max(np.abs(base))) or 1
    base = base / max(1.0, peak / 0.97)
    with wave.open(out, 'w') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((base * 32767).astype(np.int16).tobytes())


def chrome():
    for pat in ('/opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell',
                os.path.expanduser('~/.cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell')):
        hits = sorted(glob.glob(pat))
        if hits:
            return hits[-1]
    return None


def ensure_deps(log):
    if not os.path.isdir(os.path.join(KARTUN, 'node_modules', 'remotion')):
        log('Memasang mesin Kartun 3D (npm ci, sekali per container)…')
        r = subprocess.run(['npm', 'ci', '--no-audit', '--no-fund'], cwd=KARTUN, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
        if r.returncode != 0:
            raise RuntimeError('npm ci gagal: ' + r.stderr.strip().splitlines()[-1][:200])


def render(job, settings, plan, cues, mix_wav, total, out_mp4, log, vbr):
    ensure_deps(log)
    jid = re.sub(r'[^\w-]', '_', str(job.get('id') or 'job'))[:60]
    pub = os.path.join(KARTUN, 'public', 'neo', jid)
    os.makedirs(pub, exist_ok=True)
    world = (settings.get('kartun') or {}).get('world') or 'otomatis'
    if world not in ('antartika', 'desa', 'kota', 'pantai'):
        world = detect_world([' '.join(str(p['scene'].get(k) or '') for k in ('label', 'narration', 'onScreen')) for p in plan])
    n = len(plan)
    scenes = []
    for i, p in enumerate(plan):
        auto = auto_k3d(p['scene'], i, n, world)
        k = clean_k3d(p['scene'].get('k3d'), auto)
        scenes.append({'a': round(p['start'], 3), 'b': round(p['start'] + p['dur'], 3), 'k': k})
    kh = settings.get('kartun') or {}
    hook = None
    if str(kh.get('hookA') or '').strip():
        hook = {'topic': str(kh.get('topic') or '').upper()[:30], 'a': str(kh['hookA']).upper()[:26], 'b': str(kh.get('hookB') or '').upper()[:26]}
    props = {'frames': int(round(total * 30)), 'title': job.get('title') or '', 'hook': hook, 'scenes': scenes,
             'cues': [{'a': round(a, 3), 'b': round(b, 3), 'text': t} for a, b, t in cues],
             'audio': None, 'subtitles': bool(settings.get('subtitles', True))}
    pj = os.path.join(pub, 'props.json')
    with open(pj, 'w') as f:
        json.dump(props, f, ensure_ascii=False)
    cpus = os.cpu_count() or 2
    frames = props['frames']
    parts = max(1, min(cpus, 8, frames // 90))
    base = ['npx', 'remotion', 'render', 'src/index.tsx', 'NEO', f'--props={pj}', '--gl=angle', '--log=error']
    ch = chrome()
    if ch:
        base.append(f'--browser-executable={ch}')
    log(f'Render Kartun 3D: {n} adegan · {total:.1f} dtk · dunia {world} · {parts} bagian paralel')
    work = os.path.join(pub, 'parts')
    os.makedirs(work, exist_ok=True)
    # renderer grafis (SwiftShader) memakai 1 inti per browser → bagi video menjadi beberapa rentang bingkai
    procs = []
    step = -(-frames // parts)
    for i in range(parts):
        a, b = i * step, min(frames, (i + 1) * step) - 1
        if a > b:
            continue
        out = os.path.join(work, f'p{i:02d}.mp4')
        procs.append((out, subprocess.Popen(base + [out, f'--frames={a}-{b}', '--concurrency=1', '--codec=h264', '--crf=14', '--muted'],
                                            cwd=KARTUN, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)))
    audio = os.path.join(work, 'audio.wav')
    try:
        mix_sfx(mix_wav, scenes, audio)
        audio_ok = True
    except Exception as e:  # tanpa efek suara pun tetap jalan
        log(f'efek suara dilewati: {e}')
        shutil.copy(mix_wav, audio)
        audio_ok = True
    errs = []
    for out, pr in procs:
        _, err = pr.communicate()
        if pr.returncode != 0 or not os.path.exists(out):
            errs.append((err or '').strip().splitlines()[-1:] or ['?'])
    if not audio_ok:
        errs.append(['audio?'])
    if errs:
        shutil.rmtree(pub, ignore_errors=True)
        raise RuntimeError('render Kartun 3D gagal: ' + ' | '.join(e[0] for e in errs)[:400])
    lst = os.path.join(work, 'list.txt')
    with open(lst, 'w') as f:
        f.write(''.join(f"file '{o}'\n" for o, _ in procs))
    r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-i', audio, '-map', '0:v', '-map', '1:a',
                        '-c:v', 'libx264', '-preset', 'medium', '-profile:v', 'high', '-b:v', str(vbr), '-maxrate', str(int(vbr * 1.3)), '-bufsize', str(vbr * 2),
                        '-pix_fmt', 'yuv420p', '-r', '30', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-movflags', '+faststart', '-t', f'{frames / 30:.3f}', out_mp4],
                       stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    shutil.rmtree(pub, ignore_errors=True)
    for d in glob.glob('/tmp/remotion-*') + glob.glob(os.path.join(os.environ.get('TMPDIR', '/tmp'), 'remotion-*')):
        shutil.rmtree(d, ignore_errors=True)
    if r.returncode != 0 or not os.path.exists(out_mp4):
        raise RuntimeError('penggabungan video gagal: ' + (r.stderr or '').strip()[-300:])
    return scenes
