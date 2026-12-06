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

# katalog & aturan bersama aplikasi ↔ renderer (satu sumber): src/pm/production/k3d-catalog.json
CATALOG_PATH = os.path.normpath(os.path.join(HERE, '..', '..', 'src', 'pm', 'production', 'k3d-catalog.json'))
with open(CATALOG_PATH, encoding='utf-8') as _f:
    CAT = json.load(_f)
_ids = lambda key: [x['id'] for x in CAT[key]]  # noqa: E731
PLACES, CAMS, ROLES, ACTS, MOODS = _ids('places'), _ids('cams'), _ids('roles'), _ids('acts'), _ids('moods')
PROPS, FXS, TRANS = _ids('props'), _ids('fxs'), _ids('trans')
TAGC = ['merah', 'kuning', 'hijau', 'hitam']
WATER = tuple(CAT['water'])
WORLD_PLACES = CAT['worldPlaces']
PLACE_WORLD = {x['id']: x['world'] for x in CAT['places']}
R = CAT['rules']
KW_PLACE = [(rx, v) for rx, v in R['place']]
KW_ROLE = [(rx, v) for rx, v in R['role']]
KW_MOOD = [(rx, v) for rx, v in R['mood']]
KW_ACT = [(rx, v) for rx, v in R['act']]
KW_PROP = [(rx, v) for rx, v in R['prop']]
KW_FX = [(rx, v) for rx, v in R['fx']]
KW_WORLD = [(w, rx) for w, rx in R['world']]
TAG = re.compile(r'\b(1[0-9]{3}|20[0-9]{2})\b')


def _pick(rules, text, default):
    for rx, v in rules:
        if re.search(rx, text, re.I):
            return v
    return default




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


def pick_cam(i, n, act, mood, role, count, props):
    """kamera sesuai isi adegan (sama dengan pickCam di kartun.ts)"""
    if i == 0:
        return 'lebar'
    if i == n - 1:
        return 'dolly-out'
    if 'pasukan' in props and act in ('jalan', 'obor', 'lari'):
        return 'ikut'
    if act in ('jalan', 'lari'):
        return 'geser'
    if act == 'bicara':
        return 'bahu' if count >= 2 else 'sedang'
    if mood in ('kaget', 'takut'):
        return 'ekstrim' if i % 2 else 'dekat'
    if act == 'serang' or mood == 'marah' or role == 'raja':
        return 'rendah'
    if mood == 'sedih':
        return 'tinggi' if i % 2 else 'dolly-in'
    return ['sedang', 'dolly-in', 'orbit', 'pan', 'udara', 'tilt', 'lebar', 'dekat'][i % 8]


def auto_k3d(scene, i, n, world):
    """tebakan otomatis dari isi adegan (sama dengan autoK3d di src/pm/production/kartun.ts)"""
    text = ' '.join(str(scene.get(k) or '') for k in ('label', 'narration', 'onScreen'))
    homes = WORLD_PLACES.get(world) or WORLD_PLACES['desa']
    rot = homes[(i // 2) % len(homes)]  # tanpa petunjuk: latar berganti tiap 2 adegan
    place = _pick(KW_PLACE, text, rot)
    pw = PLACE_WORLD[place]
    if world == 'antartika' and pw == 'umum':
        place = 'es-kapal' if place in ('laut', 'pelabuhan') else rot
    elif pw not in (world, 'umum') and {pw, world} != {'pantai', 'desa'}:
        place = rot
    props = []
    for rx, v in KW_PROP:
        if re.search(rx, text, re.I) and v not in props and not (v == 'kuda' and 'kuda-putih' in props):
            props.append(v)
    props = props[:3]
    if 'kapal' in props and place not in WATER:
        place = 'es-kapal' if world == 'antartika' else 'pantai'
    fx = _pick(KW_FX, text, None)
    role = _pick(KW_ROLE, text, 'penjelajah' if place.startswith('es-') else 'warga')
    mood = _pick(KW_MOOD, text, 'netral')
    act = _pick(KW_ACT, text, 'diam')
    if mood == 'kaget' and act == 'diam':
        act = 'kaget'
    count = 3 if re.search(r'ribu|pasukan|rombongan', text, re.I) and 'pasukan' not in props else 2 if act == 'bicara' or re.search(r'\bdan\b|bersama|mereka', text, re.I) else 1
    cam = pick_cam(i, n, act, mood, role, count, props)
    if cam in ('dekat', 'ekstrim'):
        count = 1
    second = 'wanita' if role != 'wanita' else 'warga'
    cast = [{'who': role if j == 0 else ('pelaut' if role == 'perwira' else second if act == 'bicara' else role), 'mood': mood, 'act': act if j == 0 or act in ('jalan', 'lari', 'serang', 'obor') else 'diam'} for j in range(count)]
    m = TAG.search(text)
    tag = {'text': 'TAHUN ' + m.group(1), 'color': 'kuning'} if m else None
    light = 'golden' if i == n - 1 or fx == 'malam' else 'day'
    return {'place': place, 'cam': cam, 'light': light, 'cast': cast, 'tag': tag,
            'snow': place in ('es-padang', 'es-dinding'), 'props': props, 'fx': fx, 'trans': 'potong'}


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
                m = {'who': c['who'], 'mood': c.get('mood') if c.get('mood') in MOODS else 'netral', 'act': c.get('act') if c.get('act') in ACTS else 'diam'}
                nm = re.sub(r'\s+', ' ', str(c.get('name') or '')).strip()[:24]
                if nm:
                    m['name'] = nm
                cast.append(m)
        out['cast'] = cast
    t = k.get('tag')
    if isinstance(t, dict) and str(t.get('text') or '').strip():
        out['tag'] = {'text': str(t['text']).strip().upper()[:28], 'color': t.get('color') if t.get('color') in TAGC else 'kuning'}
    elif 'tag' in k:
        out['tag'] = None
    if 'snow' in k: out['snow'] = bool(k['snow'])
    # objek & suasana: pilihan aplikasi bila ada, selain itu tebakan dari naskah
    if isinstance(k.get('props'), list):
        out['props'] = [x for i, x in enumerate(k['props']) if x in PROPS and x not in k['props'][:i]][:4]
    if 'fx' in k:
        out['fx'] = k['fx'] if k.get('fx') in FXS else None
    if k.get('trans') in TRANS:
        out['trans'] = k['trans']
    if 'kapal' in (out.get('props') or []) and out['place'] not in WATER:
        out['props'] = [x for x in out['props'] if x != 'kapal']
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
    # pengawas: satu bagian kadang macet (SwiftShader, 0% CPU) → hentikan & render ulang bagian itu sekali
    limit = max(900, step * 12)  # jauh di atas waktu normal (~1–3 dtk/bingkai)
    errs = []
    for idx, (out, pr) in enumerate(procs):
        cmd = pr.args
        for attempt in range(2):
            try:
                _, err = pr.communicate(timeout=limit)
            except subprocess.TimeoutExpired:
                pr.kill(); pr.communicate()
                err, pr.returncode = f'bagian {idx + 1} macet > {limit} dtk', 1
            if pr.returncode == 0 and os.path.exists(out):
                break
            if attempt == 0:
                log(f'bagian {idx + 1} gagal/macet – dirender ulang sekali')
                pr = subprocess.Popen(cmd, cwd=KARTUN, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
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
