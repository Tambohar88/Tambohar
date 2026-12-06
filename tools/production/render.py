#!/usr/bin/env python3
"""
NEO AI STUDIO – STEP 11 · Worker produksi audio & video.

Dijalankan oleh Claude di percakapan (container cloud) – lihat docs/PRODUCTION_PROTOCOL.md.
Semua pemrosesan nyata & offline:
  * Text-to-speech  : eSpeak NG 1.51 + suara MBROLA "id1" (bahasa Indonesia)
  * Musik latar     : disintesis otomatis oleh skrip ini (orisinal, tanpa sampel pihak ketiga → bebas royalti)
  * Video           : ffmpeg (libx264 + AAC, MP4), transisi xfade, subtitle libass

Pemakaian:
  python3 render.py <job.json> <folder_media> <folder_keluaran>
    job.json       – isi dokumen production/<id> (bentuk ProductionJob, src/pm/production/types.ts)
    folder_media   – klip/gambar unggahan pengguna, bernama <assetId>.<ext> (boleh kosong)
    folder_keluaran– file hasil + manifest.json

Prasyarat (sekali per container):
  apt-get install -y espeak-ng mbrola mbrola-id1    (ffmpeg, python3-numpy, pillow sudah ada)
"""
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile

import numpy as np
from PIL import Image, ImageDraw, ImageFont

SR = 44100
GAP = 0.4  # jeda antarbagian VO (sama dengan estimasi di aplikasi)
FPS = 30
MAX_FILE = 30 * 1024 * 1024  # batas unggah aset (32 MiB) dengan cadangan
FONT_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
FONT_REG = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
ENGINE_TTS = 'eSpeak NG 1.51 + MBROLA id1 (offline, container cloud Claude)'
ENGINE_VIDEO = 'ffmpeg 6.1 (libx264/AAC) + libass'
ENGINE_MUSIC = 'Synth NEO (musik orisinal dibuat otomatis, bebas royalti)'

LOG = []


def log(msg):
    LOG.append(msg)
    print('·', msg, flush=True)


def sh(args, **kw):
    r = subprocess.run(args, capture_output=True, text=True, **kw)
    if r.returncode != 0:
        raise RuntimeError(f"{args[0]} gagal: {r.stderr.strip()[-800:]}")
    return r.stdout


def duration_of(path):
    return float(sh(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path]).strip())


# ------------------------------------------------------------------ TTS
VOICE_DIR = None


def voices_dir():
    global VOICE_DIR
    if VOICE_DIR:
        return VOICE_DIR
    out = sh(['bash', '-lc', 'dirname "$(find / -path "*espeak-ng-data/voices/!v" -type d 2>/dev/null | head -1)"']).strip()
    if not out or not os.path.isdir(os.path.join(out, '!v')):
        raise RuntimeError('eSpeak NG belum terpasang: apt-get install -y espeak-ng mbrola mbrola-id1')
    VOICE_DIR = os.path.join(out, '!v')
    return VOICE_DIR


# nada dasar (Hz) & rentang intonasi (Hz) – suara wanita disintesis lebih rendah lalu digeser formant ×1.15
PITCH = {'pria': {'rendah': 72, 'normal': 88, 'tinggi': 104}, 'wanita': {'rendah': 140, 'normal': 156, 'tinggi': 172}}
RANGE = {'pria': {'datar': 18, 'normal': 60, 'ekspresif': 120}, 'wanita': {'datar': 25, 'normal': 80, 'ekspresif': 150}}
FORMANT = {'pria': 1.0, 'wanita': 1.15}
BASE_WPM = 150


def clean_text(t):
    t = re.sub(r'\[(jeda|pause)[^\]]*\]', ', ', t, flags=re.I)
    t = re.sub(r'\[[^\]]*\]', ' ', t)  # arahan lain tidak diucapkan
    t = t.replace('*', '').replace('_', ' ').replace('"', '').replace('“', '').replace('”', '')
    t = re.sub(r'\s+', ' ', t).strip()
    return t


# ---- suara NATURAL: Piper (neural VITS, offline) – model Indonesia id_ID news_tts (medium) ----
ENGINE_PIPER = 'Piper neural TTS · id_ID news_tts (offline, container cloud Claude)'
PIPER_URLS = [
    'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-id_ID-news_tts-medium.tar.bz2',
]
PIPER_HF = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/id/id_ID/news_tts/medium/id_ID-news_tts-medium.onnx'
PIPER_DIR = os.path.expanduser('~/.cache/neo-voices')
PIPER_MODEL = os.path.join(PIPER_DIR, 'id_ID-news_tts-medium.onnx')
# geser nada (semiton, formant dijaga) dari suara dasar (wanita, ±255 Hz)
NAT_SEMI = {'natural-wanita': 0, 'natural-tegas': 0, 'natural-pria': -6.5, 'natural-pria-tegas': -6.5}
# suara pria: formant ikut diturunkan ±8% agar warna suara lebih berat (bukan sekadar wanita bernada rendah)
NAT_FORMANT = {'natural-wanita': 1.0, 'natural-tegas': 1.0, 'natural-pria': 0.9, 'natural-pria-tegas': 0.9}
# TEGAS: tempo lebih cepat, nada stabil (sedikit variasi), jeda pendek, artikulasi lebih menonjol
NAT_STYLE = {'natural-tegas': {'speed': 1.08, 'noise': 0.7, 'noise_w': 0.85, 'silence': 0.22, 'presence': 2.5},
             'natural-pria-tegas': {'speed': 1.08, 'noise': 0.7, 'noise_w': 0.85, 'silence': 0.22, 'presence': 3}}
NAT_SPEED = 1.1  # tempo dasar sedikit lebih cepat – cocok untuk Shorts
NAT_PITCH = {'rendah': -2, 'normal': 0, 'tinggi': 2}
NAT_NOISE = {'datar': 0.45, 'normal': 0.667, 'ekspresif': 0.8}
TTS_USED, TTS_NOTES, USED_OWN, AZ_FAIL = set(), [], [], []
_PIPER = {'ok': None}


def piper_ready():
    """pasang piper-tts (PyPI) + unduh model sekali per container. False bila tidak bisa (jaringan)."""
    if _PIPER['ok'] is not None:
        return _PIPER['ok']
    try:
        if subprocess.run([sys.executable, '-c', 'import piper'], capture_output=True).returncode != 0:
            subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', '--break-system-packages', 'piper-tts'], capture_output=True, timeout=600)
            if subprocess.run([sys.executable, '-c', 'import piper'], capture_output=True).returncode != 0:
                subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', 'piper-tts'], capture_output=True, timeout=600)
        if not (os.path.exists(PIPER_MODEL) and os.path.exists(PIPER_MODEL + '.json')):
            os.makedirs(PIPER_DIR, exist_ok=True)
            import urllib.request, tarfile
            done = False
            for u in PIPER_URLS:
                try:
                    tb = os.path.join(PIPER_DIR, 'v.tar.bz2')
                    urllib.request.urlretrieve(u, tb)
                    with tarfile.open(tb) as t:
                        for m in t.getmembers():
                            n = os.path.basename(m.name)
                            if n in ('id_ID-news_tts-medium.onnx', 'id_ID-news_tts-medium.onnx.json') and m.isfile():
                                with t.extractfile(m) as src, open(os.path.join(PIPER_DIR, n), 'wb') as dst:
                                    shutil.copyfileobj(src, dst)
                    os.remove(tb)
                    done = os.path.exists(PIPER_MODEL) and os.path.exists(PIPER_MODEL + '.json')
                    if done:
                        break
                except Exception:
                    continue
            if not done:
                urllib.request.urlretrieve(PIPER_HF, PIPER_MODEL)
                urllib.request.urlretrieve(PIPER_HF + '.json', PIPER_MODEL + '.json')
        ok = subprocess.run([sys.executable, '-c', 'import piper'], capture_output=True).returncode == 0 and os.path.getsize(PIPER_MODEL) > 10_000_000
    except Exception:
        ok = False
    _PIPER['ok'] = ok
    return ok


def tts_natural(text, a, out_wav):
    voice = a.get('voice')
    semi = NAT_SEMI[voice] + NAT_PITCH.get(a.get('pitch', 'normal'), 0)
    sty = NAT_STYLE.get(voice, {})
    rate = min(1.5, max(0.7, float(a.get('rate', 1) or 1))) * NAT_SPEED * sty.get('speed', 1)
    noise = NAT_NOISE.get(a.get('intonation', 'normal'), 0.667) * (sty.get('noise', 0.667) / 0.667)
    words = clean_text(text)
    if not words:
        raise RuntimeError('teks kosong')
    raw = out_wav + '.raw.wav'
    r = subprocess.run([sys.executable, '-m', 'piper', '-m', PIPER_MODEL, '-c', PIPER_MODEL + '.json', '-f', raw,
                        '--length-scale', f'{1 / rate:.3f}', '--noise-scale', f'{noise:.3f}', '--noise-w-scale', str(sty.get('noise_w', 0.8)), '--sentence-silence', str(sty.get('silence', 0.3))],
                       input=words.encode(), capture_output=True)
    if r.returncode != 0 or not os.path.exists(raw):
        raise RuntimeError('Piper gagal: ' + r.stderr.decode(errors='ignore')[-200:])
    # olah suara ala rekaman studio: hangat (220 Hz), jelas (3,2 kHz), desis "s" diredam, kompresi halus
    # tanpa bass: potong dengung < 120 Hz & kurangi 'bum' 250 Hz; kompresi ringan agar tetap luwes
    af = (f"highpass=f=120,equalizer=f=250:t=q:w=1:g=-3,equalizer=f=3200:t=q:w=1.2:g={sty.get('presence', 2)},equalizer=f=7500:t=q:w=1:g=-2,"
          f"deesser=i=0.4,acompressor=threshold=0.2:ratio=1.6:attack=15:release=150:makeup=1.6,alimiter=limit=0.89")
    if semi:
        af = f'rubberband=pitch={2 ** (semi / 12):.5f}:formant=preserved,' + af
    k = NAT_FORMANT[voice]
    if k != 1.0:
        af = f'asetrate={22050 * k:.0f},aresample=22050,atempo={1 / k:.5f},' + af
    sh(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', af, '-ar', str(SR), '-ac', '1', '-c:a', 'pcm_s16le', out_wav])
    os.remove(raw)
    TTS_USED.add('piper')
    return duration_of(out_wav)


# ---- AZURE SPEECH (suara neural resmi, lisensi komersial) – id-ID-ArdiNeural (pria) ----
# Kunci TIDAK pernah ada di kode/halaman: dibaca dari variabel lingkungan AZURE_SPEECH_KEY, atau disisipkan
# otomatis oleh proxy jaringan container Claude Code (kredensial tersimpan untuk host region Azure).
AZ_VOICES = {'azure-ardi': 'id-ID-ArdiNeural'}
ENGINE_AZURE = 'Microsoft Azure Speech · id-ID-ArdiNeural'
AZ_PITCH = {'rendah': '-6%', 'normal': '+0%', 'tinggi': '+6%'}


def tts_azure(text, a, out_wav):
    import urllib.request, urllib.error
    from xml.sax.saxutils import escape
    region = os.environ.get('AZURE_SPEECH_REGION', 'southeastasia')
    url = os.environ.get('AZURE_TTS_URL') or f'https://{region}.tts.speech.microsoft.com/cognitiveservices/v1'
    key = os.environ.get('AZURE_SPEECH_KEY') or 'disisipkan-proxy'
    words = clean_text(text)
    if not words:
        raise RuntimeError('teks kosong')
    rate = min(1.5, max(0.7, float(a.get('rate', 1) or 1))) * 1.05
    ssml = (f"<speak version='1.0' xml:lang='id-ID'><voice name='{AZ_VOICES[a['voice']]}'>"
            f"<prosody rate='{(rate - 1) * 100:+.0f}%' pitch='{AZ_PITCH.get(a.get('pitch', 'normal'), '+0%')}'>{escape(words)}</prosody></voice></speak>")
    req = urllib.request.Request(url, data=ssml.encode('utf-8'), method='POST', headers={
        'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'riff-24khz-16bit-mono-pcm', 'User-Agent': 'neo-ai-studio'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            data = r.read()
    except urllib.error.HTTPError as e:
        raise RuntimeError({401: 'kunci Azure salah/tidak ada', 403: 'akses Azure ditolak (kunci/region)', 429: 'kuota/batas Azure tercapai'}.get(e.code, f'Azure HTTP {e.code}'))
    except Exception as e:
        raise RuntimeError(f'Azure tidak terjangkau ({type(e).__name__})')
    if len(data) < 1000:
        raise RuntimeError('Azure mengembalikan audio kosong')
    raw = out_wav + '.az.wav'
    with open(raw, 'wb') as f:
        f.write(data)
    sh(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', 'highpass=f=70,alimiter=limit=0.89', '-ar', str(SR), '-ac', '1', '-c:a', 'pcm_s16le', out_wav])
    os.remove(raw)
    TTS_USED.add('azure')
    return duration_of(out_wav)


def tts_label():
    return ' + '.join(([ENGINE_AZURE] if 'azure' in TTS_USED else []) + ([ENGINE_PIPER] if 'piper' in TTS_USED else []) + ([ENGINE_TTS] if 'espeak' in TTS_USED or not TTS_USED else []))


def tts(text, a, out_wav):
    """sintesis satu bagian → WAV 44.1 kHz mono. Mengembalikan durasi (detik)."""
    if a.get('voice') in AZ_VOICES:
        if not AZ_FAIL:
            try:
                return tts_azure(text, a, out_wav)
            except RuntimeError as e:
                AZ_FAIL.append(str(e))
                note = f'Suara Ardi (Azure) gagal: {e} → memakai suara Wanita Tegas'
                TTS_NOTES.append(note)
                log(note)
        a = {**a, 'voice': 'natural-tegas'}
    if str(a.get('voice', '')).startswith('natural'):
        if piper_ready():
            return tts_natural(text, a, out_wav)
        note = 'Suara natural (Piper) tidak bisa dipasang di container ini (jaringan) → memakai suara eSpeak/MBROLA'
        if note not in TTS_NOTES:
            TTS_NOTES.append(note)
            log(note)
        a = {**a, 'voice': 'wanita' if a.get('voice') in ('natural-wanita', 'natural-tegas') else 'pria'}
    TTS_USED.add('espeak')
    voice = a.get('voice', 'pria')
    voice = voice if voice in PITCH else 'pria'
    pitch = PITCH[voice].get(a.get('pitch', 'normal'), PITCH[voice]['normal'])
    rng = RANGE[voice].get(a.get('intonation', 'normal'), RANGE[voice]['normal'])
    rate = min(1.5, max(0.7, float(a.get('rate', 1) or 1)))
    var = f'neo_{voice}_{pitch}_{rng}'
    vpath = os.path.join(voices_dir(), var)
    if not os.path.exists(vpath):
        with open(vpath, 'w') as f:
            f.write(f'name {var}\npitch {pitch} {pitch + rng}\n')
    raw = out_wav + '.raw.wav'
    words = clean_text(text)
    if not words:
        raise RuntimeError('teks kosong')
    sh(['espeak-ng', '-v', f'mb-id1+{var}', '-s', str(round(BASE_WPM * rate)), '-w', raw, words])
    k = FORMANT[voice]
    af = 'highpass=f=60,lowpass=f=7600'
    if k != 1.0:
        af = f'asetrate={16000 * k:.0f},aresample=16000,atempo={1 / k:.5f},' + af
    sh(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', af, '-ar', str(SR), '-ac', '1', '-c:a', 'pcm_s16le', out_wav])
    os.remove(raw)
    return duration_of(out_wav)


def read_wav(path):
    import wave
    with wave.open(path) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    return x


def write_wav(path, x, ch=1):
    import wave
    y = np.clip(x, -1, 1)
    y = (y * 32767).astype(np.int16)
    with wave.open(path, 'wb') as w:
        w.setnchannels(ch)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(y.tobytes())


# ------------------------------------------------------------------ subtitle
def chunk_words(text, max_words):
    words = clean_text(text).split()
    out, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) >= max_words or (len(cur) >= max(3, max_words - 3) and re.search(r'[.,!?;:]$', w)):
            out.append(' '.join(cur))
            cur = []
    if cur:
        if out and len(cur) <= 2:
            out[-1] += ' ' + ' '.join(cur)
        else:
            out.append(' '.join(cur))
    return out


def cues_for(text, start, dur, max_words):
    """bagi narasi menjadi potongan subtitle, waktu sebanding jumlah kata (dalam rentang VO yang nyata)"""
    chunks = chunk_words(text, max_words)
    total = sum(len(c.split()) for c in chunks) or 1
    t = start
    out = []
    for c in chunks:
        d = dur * len(c.split()) / total
        out.append((t, t + d, c))
        t += d
    return out


def ts_srt(t):
    ms = int(round(t * 1000))
    return f'{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}'


def ts_ass(t):
    cs = int(round(t * 100))
    return f'{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}'


def write_srt(path, cues):
    with open(path, 'w', encoding='utf-8') as f:
        for i, (a, b, t) in enumerate(cues, 1):
            f.write(f'{i}\n{ts_srt(a)} --> {ts_srt(b)}\n{t}\n\n')


def write_ass(path, cues, W, H):
    vertical = H > W
    size = round(W * (0.058 if vertical else 0.036))
    margin_v = round(H * (0.2 if vertical else 0.08))
    margin_h = round(W * 0.08)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Neo,DejaVu Sans,{size},&H00FFFFFF,&H00FFFFFF,&H00101010,&H80000000,-1,0,0,0,100,100,0,0,1,{max(3, size // 12)},{max(1, size // 30)},2,{margin_h},{margin_h},{margin_v},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""")
        for a, b, t in cues:
            t = t.replace('{', '(').replace('}', ')').replace('\\', '/')
            f.write(f'Dialogue: 0,{ts_ass(a)},{ts_ass(b)},Neo,,0,0,0,,{t}\n')


# ------------------------------------------------------------------ musik orisinal
NOTE = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}
MUSIC = {
    'tenang': {'bpm': 72, 'chords': [('C', 'maj7'), ('A', 'm7'), ('F', 'maj7'), ('G', '6')], 'arp': 'slow', 'drum': False, 'bright': 0.5},
    'misteri': {'bpm': 60, 'chords': [('A', 'm'), ('F', 'maj'), ('D', 'm'), ('E', 'sus4')], 'arp': 'bell', 'drum': False, 'bright': 0.3},
    'semangat': {'bpm': 112, 'chords': [('C', 'maj'), ('G', 'maj'), ('A', 'm'), ('F', 'maj')], 'arp': 'fast', 'drum': True, 'bright': 0.8},
    'dokumenter': {'bpm': 80, 'chords': [('D', 'm'), ('Bb', 'maj'), ('F', 'maj'), ('C', 'maj')], 'arp': 'slow', 'drum': False, 'bright': 0.45},
}
QUAL = {'maj': [0, 4, 7], 'm': [0, 3, 7], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10], '6': [0, 4, 7, 9], 'sus4': [0, 5, 7]}


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def env(n, a, r):
    e = np.ones(n, np.float32)
    na, nr = min(n, int(a * SR)), min(n, int(r * SR))
    if na:
        e[:na] = np.linspace(0, 1, na)
    if nr:
        e[-nr:] *= np.linspace(1, 0, nr)
    return e


def synth_music(preset, seconds, seed=7):
    p = MUSIC.get(preset)
    if not p:
        return None
    rng = np.random.default_rng(seed)
    beat = 60 / p['bpm']
    bar = beat * 4
    loop_len = bar * len(p['chords'])
    n = int(loop_len * SR)
    t = np.arange(n) / SR
    out = np.zeros(n, np.float32)
    for ci, (root, q) in enumerate(p['chords']):
        s0 = int(ci * bar * SR)
        nb = int(bar * SR)
        tt = t[:nb]
        base = 48 + NOTE[root]
        notes = [base + i for i in QUAL[q]]
        # pad: tiap nada 3 osilator sedikit detune + harmonik lembut
        pad = np.zeros(nb, np.float32)
        for m in notes:
            f = hz(m)
            for d in (-0.12, 0, 0.12):
                ff = f * 2 ** (d / 12)
                pad += np.sin(2 * np.pi * ff * tt) + p['bright'] * 0.3 * np.sin(4 * np.pi * ff * tt)
        pad *= env(nb, 0.6, 0.6) * (0.06 / len(notes))
        # bas
        fb = hz(base - 12)
        bass = (np.sin(2 * np.pi * fb * tt) * 0.09 * env(nb, 0.05, 0.4)).astype(np.float32)
        seg = pad + bass
        # arpeggio / lonceng
        step = {'slow': beat, 'fast': beat / 2, 'bell': beat * 2}[p['arp']]
        k = 0
        while k * step < bar - 0.01:
            m = notes[k % len(notes)] + 12 + (12 if p['arp'] == 'bell' else 0)
            a0 = int(k * step * SR)
            ln = min(nb - a0, int(min(step * 1.8, 1.6) * SR))
            if ln > 0:
                tl = np.arange(ln) / SR
                f = hz(m)
                dec = np.exp(-tl * (3.2 if p['arp'] != 'bell' else 1.6))
                tone = (np.sin(2 * np.pi * f * tl) + 0.25 * np.sin(2 * np.pi * 2 * f * tl)) * dec
                vel = 0.05 * (0.85 + 0.3 * rng.random())
                seg[a0:a0 + ln] += (tone * vel).astype(np.float32)
            k += 1
        if p['drum']:
            for b in range(4):
                a0 = int(b * beat * SR)
                ln = min(nb - a0, int(0.25 * SR))
                tl = np.arange(ln) / SR
                kick = np.sin(2 * np.pi * (50 + 70 * np.exp(-tl * 30)) * tl) * np.exp(-tl * 14) * 0.16
                seg[a0:a0 + ln] += kick.astype(np.float32)
                if b % 2 == 1:
                    hl = min(nb - a0, int(0.08 * SR))
                    seg[a0:a0 + hl] += (rng.standard_normal(hl) * np.exp(-np.arange(hl) / SR * 60) * 0.025).astype(np.float32)
        out[s0:s0 + nb] += seg[: max(0, min(nb, n - s0))]
    # sambung halus akhir→awal loop
    xf = int(0.05 * SR)
    out[:xf] *= np.linspace(0, 1, xf)
    out[-xf:] *= np.linspace(1, 0, xf)
    reps = int(math.ceil(seconds / loop_len)) + 1
    full = np.tile(out, reps)[: int(seconds * SR)]
    peak = np.max(np.abs(full)) or 1
    return (full / peak * 0.8).astype(np.float32)


# ------------------------------------------------------------------ visual
PALETTES = [((14, 18, 38), (64, 30, 110)), ((8, 30, 40), (20, 100, 110)), ((30, 14, 20), (120, 40, 60)), ((10, 22, 14), (40, 96, 60))]


def text_card(path, W, H, label, text, idx, num):
    c1, c2 = PALETTES[idx % len(PALETTES)]
    img = Image.new('RGB', (W, H))
    g = np.linspace(0, 1, H)[:, None]
    arr = (np.array(c1)[None, None, :] * (1 - g[..., None]) + np.array(c2)[None, None, :] * g[..., None])
    arr = np.repeat(arr, W, axis=1).astype(np.uint8)
    img = Image.fromarray(arr)
    d = ImageDraw.Draw(img)
    vertical = H > W
    small = ImageFont.truetype(FONT_BOLD, round(W * (0.035 if vertical else 0.02)))
    big = ImageFont.truetype(FONT_BOLD, round(W * (0.075 if vertical else 0.045)))
    pad = round(W * 0.09)
    d.text((pad, round(H * 0.12)), f'{num:02d} · {label.upper()}', font=small, fill=(200, 210, 255))
    # bungkus teks
    words, lines, cur = text.split(), [], ''
    maxw = W - 2 * pad
    for w in words:
        test = (cur + ' ' + w).strip()
        if d.textlength(test, font=big) <= maxw:
            cur = test
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    lines = lines[:6]
    lh = round(big.size * 1.22)
    y = round(H * (0.36 if vertical else 0.34))
    for ln in lines:
        d.text((pad, y), ln, font=big, fill=(255, 255, 255))
        y += lh
    d.rectangle([pad, round(H * 0.12) - round(W * 0.02), pad + round(W * 0.08), round(H * 0.12) - round(W * 0.012)], fill=(0, 229, 255))
    img.save(path, quality=92)


XFADE = {'potong': ('fade', 1 / FPS), 'fade': ('fade', 0.5), 'larut': ('dissolve', 0.5), 'hitam': ('fadeblack', 0.6), 'putih': ('fadewhite', 0.5),
         'geser-kiri': ('slideleft', 0.45), 'geser-atas': ('slideup', 0.45), 'wipe': ('wipeleft', 0.45), 'lingkaran': ('circleopen', 0.6), 'zoom': ('zoomin', 0.5)}


def build_segment(scene, media_dir, W, H, dur, out, idx, num, tmp):
    common = ['-r', str(FPS), '-pix_fmt', 'yuv420p', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-t', f'{dur:.3f}']
    m = scene.get('media')
    src = None
    if m and m.get('assetId'):
        for f in os.listdir(media_dir) if os.path.isdir(media_dir) else []:
            if f.startswith(m['assetId']):
                src = os.path.join(media_dir, f)
        if not src:
            raise RuntimeError(f"media adegan {num} ({m.get('name')}) tidak ditemukan di folder media")
    if src and m.get('type') == 'video':
        vf = f'scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},setsar=1,fps={FPS}'
        sh(['ffmpeg', '-v', 'error', '-y', '-stream_loop', '-1', '-i', src, '-vf', vf] + common + [out])
        return 'klip video'
    if src:
        img = src
        kind = 'gambar'
    else:
        img = os.path.join(tmp, f'card{idx}.jpg')
        text_card(img, W, H, scene.get('label', ''), scene.get('onScreen') or scene.get('subtitle') or scene.get('narration', '')[:140], idx, num)
        kind = 'kartu teks'
    frames = max(1, int(round(dur * FPS)))
    zoom = '1+0.10*on/%d' % frames  # Ken Burns pelan
    W2, H2 = W * 2, H * 2
    vf = (f'scale={W2}:{H2}:force_original_aspect_ratio=increase,crop={W2}:{H2},'
          f"zoompan=z='{zoom}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={W}x{H}:fps={FPS},setsar=1")
    sh(['ffmpeg', '-v', 'error', '-y', '-loop', '1', '-i', img, '-vf', vf] + common + [out])
    return kind


# ------------------------------------------------------------------ pekerjaan
def slug(s):
    s = re.sub(r'[^a-z0-9]+', '-', (s or 'neo').lower()).strip('-')
    return (s or 'neo')[:40]


def zip_pack(path, files):
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_STORED) as z:  # tanpa kompresi → bisa diekstrak langsung di aplikasi
        for name, src in files:
            z.write(src, name)


def encode_audio_outputs(voice, outdir, base):
    """voice: np.float32 mono → wav, mp3, m4a (pratinjau)"""
    wav = os.path.join(outdir, f'{base}.wav')
    write_wav(wav, voice)
    norm = os.path.join(outdir, f'{base}.norm.wav')
    sh(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', str(SR), '-c:a', 'pcm_s16le', norm])
    os.replace(norm, wav)
    mp3 = os.path.join(outdir, f'{base}.mp3')
    sh(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '128k', mp3])
    m4a = os.path.join(outdir, f'{base}-preview.mp4')
    sh(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-f', 'mp4', m4a])
    return wav, mp3, m4a


def run_audio(job, outdir, tmp):
    a = job.get('audio') or {}
    segs = [s for s in job.get('segments') or [] if clean_text(s.get('text', ''))]
    if not segs:
        raise RuntimeError('tidak ada teks untuk diucapkan')
    parts, timeline, cues, t = [], [], [], 0.0
    for i, s in enumerate(segs):
        f = os.path.join(tmp, f'seg{i}.wav')
        d = tts(s['text'], a, f)
        if i:
            parts.append(np.zeros(int(GAP * SR), np.float32))
            t += GAP
        parts.append(read_wav(f))
        timeline.append({'key': s.get('key', f'seg{i}'), 'label': s.get('label', ''), 'start': round(t, 2), 'end': round(t + d, 2)})
        cues += cues_for(s['text'], t, d, 9)
        t += d
        log(f"TTS {s.get('label') or i}: {d:.1f} dtk")
    voice = np.concatenate(parts)
    base = slug(job.get('title') or job.get('projectName')) + '-vo'
    wav, mp3, m4a = encode_audio_outputs(voice, tmp, base)
    m4a_out = os.path.join(outdir, os.path.basename(m4a))
    shutil.move(m4a, m4a_out)
    m4a = m4a_out
    srt = os.path.join(tmp, f'{base}.srt')
    write_srt(srt, cues)
    info = os.path.join(tmp, 'INFO.txt')
    with open(info, 'w') as f:
        f.write(info_text(job, a, t))
    pack = os.path.join(outdir, f'{base}.zip')
    zip_pack(pack, [('voice.mp3', mp3), ('voice.wav', wav), ('subtitle.srt', srt), ('INFO.txt', info)])
    dur = duration_of(m4a)
    files = [
        {'path': m4a, 'role': 'audio-preview', 'format': 'm4a', 'label': 'Voice over (pratinjau, AAC)', 'durationSec': round(dur, 2)},
        {'path': pack, 'role': 'audio-pack', 'format': 'zip', 'label': 'Paket audio: MP3 + WAV + subtitle SRT', 'durationSec': round(dur, 2),
         'contains': ['voice.mp3', 'voice.wav', 'subtitle.srt', 'INFO.txt'], 'mp3Entry': 'voice.mp3'},
    ]
    return files, round(dur, 2), timeline, [tts_label(), 'ffmpeg (MP3/WAV/AAC)']


def info_text(job, a, dur):
    return (f"NEO AI STUDIO – hasil produksi\nJudul: {job.get('title')}\nProyek: {job.get('projectName')}\n"
            f"Suara: {a.get('voice')} · kecepatan ×{a.get('rate')} · nada {a.get('pitch')} · intonasi {a.get('intonation')}\n"
            f"Durasi: {dur:.1f} dtk\nMesin TTS: {tts_label()}\nDibuat: {time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime())}\n")


# ---- REKAMAN SUARA SENDIRI: satu rekaman naskah utuh → dipotong per adegan pada jeda ----
def find_media(media_dir, asset_id):
    for f in os.listdir(media_dir) if media_dir and os.path.isdir(media_dir) else []:
        if f.startswith(asset_id):
            return os.path.join(media_dir, f)
    return None


def split_own_voice(src, narrations, tmp):
    """potong rekaman pada jeda terdekat dengan posisi yang diharapkan (berdasarkan jumlah kata tiap adegan).
    Mengembalikan [(wav, durasi)] sebanyak adegan."""
    full = os.path.join(tmp, 'own.wav')
    # suara asli: hanya bersihkan dengung rendah & desis ringan, samakan kerasnya
    sh(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vn', '-af', 'highpass=f=80,afftdn=nf=-30,loudnorm=I=-16:TP=-1.5:LRA=11',
        '-ar', str(SR), '-ac', '1', '-c:a', 'pcm_s16le', full])
    x = read_wav(full)
    hop = int(SR * 0.02)
    nfr = len(x) // hop
    if nfr < 10:
        raise RuntimeError('rekaman suara terlalu pendek')
    rms = np.sqrt(np.mean(x[: nfr * hop].reshape(nfr, hop) ** 2, axis=1) + 1e-12)
    thr = max(0.008, 0.12 * float(np.percentile(rms, 95)))
    on = rms > thr
    idx = np.nonzero(on)[0]
    if not len(idx):
        raise RuntimeError('rekaman suara tidak berisi suara')
    a0, b0 = int(idx[0]), int(idx[-1]) + 1
    runs, k = [], a0
    while k < b0:  # jeda di dalam ucapan
        if not on[k]:
            j = k
            while j < b0 and not on[j]:
                j += 1
            if j - k >= 10:  # ≥ 0,2 dtk
                runs.append(((k + j) / 2, j - k))
            k = j
        else:
            k += 1
    n = len(narrations)
    words = [max(1, len(clean_text(t).split())) for t in narrations]
    cum = np.cumsum(words) / sum(words)
    span = b0 - a0
    cuts, last = [], a0
    for i in range(n - 1):
        tgt = a0 + span * cum[i]
        best, bs = None, 1e9
        for c, ln in runs:
            if c <= last + 15 or c >= b0 - 15 * (n - 1 - i):
                continue
            sc = abs(c - tgt) / span - 0.35 * min(ln, 50) / 50
            if sc < bs:
                best, bs = c, sc
        c = best if best is not None and abs(best - tgt) < span * 0.25 else max(last + 15, tgt)
        cuts.append(c)
        last = c
    bounds = [a0] + cuts + [b0]
    out = []
    for i in range(n):
        s0, s1 = int(bounds[i]), int(bounds[i + 1])
        seg_on = np.nonzero(on[s0:s1])[0]
        if len(seg_on):
            s1 = s0 + int(seg_on[-1]) + 1
            s0 = s0 + int(seg_on[0])
        y = x[max(0, s0 * hop - int(0.06 * SR)): min(len(x), s1 * hop + int(0.12 * SR))]
        f = os.path.join(tmp, f'own{i}.wav')
        write_wav(f, y)
        out.append((f, len(y) / SR))
    log(f'Rekaman suara sendiri: {len(x) / SR:.1f} dtk → {n} bagian ({len(runs)} jeda terdeteksi)')
    return out


def run_video(job, media_dir, outdir, tmp):
    v = job.get('video') or {}
    st = v.get('settings') or {}
    a = job.get('audio') or {}
    scenes = [s for s in v.get('scenes') or [] if s.get('include', True)]
    if not scenes:
        raise RuntimeError('tidak ada adegan yang disertakan')
    use_voice = st.get('voice', True)
    kartun3d = st.get('style') == 'kartun3d'
    if kartun3d:  # kartun 3D: potongan keras antaradegan (kamera yang bergerak)
        scenes = [dict(s, transition='potong') for s in scenes]
    # 1) VO per adegan + durasi akhir adegan
    plan, warnings = [], []
    own = None
    ov = st.get('ownVoice') or {}
    if use_voice and ov.get('assetId'):
        src = find_media(media_dir, ov['assetId'])
        if not src:
            raise RuntimeError('rekaman suara belum diunduh ke folder media')
        spoken = [i for i, s in enumerate(scenes) if clean_text(s.get('narration', ''))]
        parts = split_own_voice(src, [scenes[i]['narration'] for i in spoken], tmp)
        own = {i: parts[k] for k, i in enumerate(spoken)}
        USED_OWN.append(1)
    for i, s in enumerate(scenes):
        tr_next = XFADE.get(scenes[i + 1].get('transition', 'fade'), XFADE['fade']) if i + 1 < len(scenes) else ('fade', 0)
        vo, vd = None, 0.0
        if own is not None:
            if i in own:
                vo, vd = own[i]
        elif use_voice and clean_text(s.get('narration', '')):
            vo = os.path.join(tmp, f'vo{i}.wav')
            vd = tts(s['narration'], a, vo)
        want = max(1.0, float(s.get('duration') or 3))
        need = vd + 0.15 + tr_next[1] + 0.15 if vo else 0
        dur = max(want, need)
        if dur > want + 0.05:
            warnings.append(f"Adegan {i + 1} ({s.get('label')}): durasi {want:.1f} dtk → {dur:.1f} dtk agar voice over ({vd:.1f} dtk) tidak terpotong")
        plan.append({'scene': s, 'vo': vo, 'vd': vd, 'dur': dur})
    # transisi masuk ke adegan i (adegan pertama tanpa transisi)
    for i, p in enumerate(plan):
        p['tin'] = XFADE.get(p['scene'].get('transition', 'fade'), XFADE['fade']) if i else ('fade', 0)
        p['tin'] = (p['tin'][0], min(p['tin'][1], p['dur'] * 0.4, plan[i - 1]['dur'] * 0.4 if i else 0))
    t = 0.0
    for i, p in enumerate(plan):
        p['start'] = t - p['tin'][1] if i else 0.0
        t = p['start'] + p['dur']
    total = t
    log(f'Total durasi: {total:.1f} dtk · {len(plan)} adegan')
    # 2) trek audio: VO + musik (ducking) → stereo 44.1 kHz
    n = int(math.ceil(total * SR))
    voice = np.zeros(n, np.float32)
    cues = []
    max_words = 4 if kartun3d else 6
    for p in plan:
        if p['vo']:
            x = read_wav(p['vo'])
            s0 = int((p['start'] + 0.15) * SR)
            voice[s0:s0 + len(x)] += x[: max(0, n - s0)]
            cues += [(a0, b0, c) for a0, b0, c in cues_for(p['scene'].get('subtitle') or p['scene']['narration'], p['start'] + 0.15, p['vd'], max_words)]
        elif st.get('subtitles', True) and (p['scene'].get('subtitle') or '').strip():
            cues += cues_for(p['scene']['subtitle'], p['start'] + 0.2, max(0.5, p['dur'] - 0.4), max_words)
    if np.max(np.abs(voice)) > 0:
        voice = voice / np.max(np.abs(voice)) * 0.9
    music_id = st.get('music', 'none')
    mix = voice.copy()
    music = synth_music(music_id, total) if music_id and music_id != 'none' else None
    if music is not None:
        vol = max(0, min(100, int(st.get('musicVolume', 25)))) / 100
        # ducking: musik turun saat ada suara
        envv = np.abs(voice)
        k = int(0.25 * SR)
        envv = np.convolve(envv, np.ones(k, np.float32) / k, mode='same')
        envv = np.clip(envv / (np.max(envv) or 1) * 3, 0, 1)
        duck = 1 - 0.65 * envv
        fade = np.ones(n, np.float32)
        fi, fo = int(1.0 * SR), int(min(2.5, total / 3) * SR)
        fade[:fi] = np.linspace(0, 1, fi)
        fade[-fo:] = np.linspace(1, 0, fo)
        music = np.pad(music, (0, max(0, n - len(music))))[:n]
        mix = mix + music * vol * duck * fade
        log(f'Musik: {music_id} · volume {int(vol * 100)}%')
    mixwav = os.path.join(tmp, 'mix.wav')
    write_wav(mixwav, mix / max(1.0, float(np.max(np.abs(mix)))))
    mixnorm = os.path.join(tmp, 'mix-norm.wav')
    sh(['ffmpeg', '-v', 'error', '-y', '-i', mixwav, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', str(SR), '-ac', '2', mixnorm])

    base = slug(job.get('title') or job.get('projectName'))
    files = []
    res = st.get('resolution', '1080p')
    short = 1080 if res == '1080p' else 720
    long_ = 1920 if res == '1080p' else 1280
    srt_files = []
    formats = st.get('formats') or ['9:16']
    if kartun3d:
        if '16:9' in formats:
            warnings.append('Kartun 3D dibuat tegak 9:16 (Shorts/Reels/TikTok); format 16:9 dilewati')
        formats, res = ['9:16'], '1080p'
    for aspect in formats:
        W, H = (short, long_) if aspect == '9:16' else (long_, short)
        if kartun3d:
            W, H = 1080, 1920
        tag = aspect.replace(':', 'x')
        log(f'Render {aspect} {W}×{H}…')
        if kartun3d:
            import kartun
            budget = MAX_FILE * 8 / total - 180_000
            vbr = int(max(600_000, min(8_000_000, budget)))
            mp4 = os.path.join(outdir, f'{base}-{tag}-kartun3d.mp4')
            kartun.render(job, st, plan, cues, mixnorm, total, mp4, log, vbr)
            size = os.path.getsize(mp4)
            if size > MAX_FILE:
                raise RuntimeError(f'file {aspect} terlalu besar ({size / 1e6:.1f} MB)')
            poster = os.path.join(outdir, f'{base}-{tag}-poster.jpg')
            sh(['ffmpeg', '-v', 'error', '-y', '-ss', f'{min(2.0, total / 2):.2f}', '-i', mp4, '-frames:v', '1', '-q:v', '4', '-vf', f'scale={W // 2}:{H // 2}', poster])
            d = duration_of(mp4)
            files.append({'path': mp4, 'role': 'video', 'format': 'mp4', 'aspect': aspect, 'width': W, 'height': H, 'durationSec': round(d, 2),
                          'label': 'Video Kartun 3D 9:16 1080p (Shorts/Reels/TikTok)', 'posterPath': poster})
            srt = os.path.join(tmp, f'subtitle-{tag}.srt')
            write_srt(srt, cues)
            srt_files.append((f'subtitle-{tag}.srt', srt))
            log(f'{aspect}: {d:.1f} dtk · {size / 1e6:.1f} MB · Kartun 3D')
            continue
        segs, kinds = [], []
        for i, p in enumerate(plan):
            f = os.path.join(tmp, f'{tag}-s{i}.mp4')
            kinds.append(build_segment(p['scene'], media_dir, W, H, p['dur'], f, i, i + 1, tmp))
            segs.append(f)
        # rantai xfade
        inputs = []
        for f in segs:
            inputs += ['-i', f]
        chain, last, acc = [], '0:v', plan[0]['dur']
        for i in range(1, len(segs)):
            tr, td = plan[i]['tin']
            off = acc - td
            out = f'v{i}'
            chain.append(f'[{last}][{i}:v]xfade=transition={tr}:duration={td:.3f}:offset={off:.3f}[{out}]')
            last = out
            acc = off + plan[i]['dur']
        vchain = ';'.join(chain)
        sub_filter = ''
        if st.get('subtitles', True) and cues:
            ass = os.path.join(tmp, f'{tag}.ass')
            write_ass(ass, cues, W, H)
            sub_filter = f",subtitles={ass}:fontsdir=/usr/share/fonts/truetype/dejavu"
        vlabel = f'[{last}]' if chain else '[0:v]'
        fc = (vchain + ';' if vchain else '') + f'{vlabel}format=yuv420p{sub_filter}[vout]'
        # batasi bitrate agar file ≤ ~30 MiB (batas penyimpanan aset)
        budget = MAX_FILE * 8 / total - 180_000
        vbr = int(max(600_000, min(8_000_000 if res == '1080p' else 4_000_000, budget)))
        mp4 = os.path.join(outdir, f'{base}-{tag}-{res}.mp4')
        sh(['ffmpeg', '-v', 'error', '-y'] + inputs + ['-i', mixnorm, '-filter_complex', fc, '-map', '[vout]', '-map', f'{len(segs)}:a',
            '-c:v', 'libx264', '-preset', 'medium', '-profile:v', 'high', '-b:v', str(vbr), '-maxrate', str(int(vbr * 1.3)), '-bufsize', str(vbr * 2),
            '-r', str(FPS), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-ar', str(SR), '-movflags', '+faststart', '-t', f'{total:.3f}', mp4])
        size = os.path.getsize(mp4)
        if size > MAX_FILE:
            raise RuntimeError(f'file {aspect} terlalu besar ({size / 1e6:.1f} MB)')
        poster = os.path.join(outdir, f'{base}-{tag}-poster.jpg')
        sh(['ffmpeg', '-v', 'error', '-y', '-ss', f'{min(1.0, total / 2):.2f}', '-i', mp4, '-frames:v', '1', '-q:v', '4', '-vf', f'scale={W // 2}:{H // 2}', poster])
        d = duration_of(mp4)
        files.append({'path': mp4, 'role': 'video', 'format': 'mp4', 'aspect': aspect, 'width': W, 'height': H, 'durationSec': round(d, 2),
                      'label': f"Video {aspect} {res} ({'Shorts/Reels/TikTok' if aspect == '9:16' else 'YouTube'})", 'posterPath': poster})
        srt = os.path.join(tmp, f'subtitle-{tag}.srt')
        write_srt(srt, cues)
        srt_files.append((f'subtitle-{tag}.srt', srt))
        log(f"{aspect}: {d:.1f} dtk · {size / 1e6:.1f} MB · visual: {', '.join(sorted(set(kinds)))}")
    # paket: audio terpisah + subtitle
    pack_files = list(srt_files)
    if np.max(np.abs(voice)) > 0:
        wav, mp3, _ = encode_audio_outputs(voice, tmp, 'voice')
        pack_files += [('voice.mp3', mp3), ('voice.wav', wav)]
    if music is not None:
        mw = os.path.join(tmp, 'music.wav')
        write_wav(mw, music[:n] * 0.8)
        mm = os.path.join(tmp, 'music.mp3')
        sh(['ffmpeg', '-v', 'error', '-y', '-i', mw, '-c:a', 'libmp3lame', '-b:a', '160k', mm])
        pack_files.append(('music.mp3', mm))
    info = os.path.join(tmp, 'INFO.txt')
    with open(info, 'w') as f:
        f.write(info_text(job, a, total) + f"Musik: {music_id} ({ENGINE_MUSIC})\nVideo: {ENGINE_VIDEO}\n" + '\n'.join(warnings) + '\n')
    pack_files.append(('INFO.txt', info))
    pack = os.path.join(outdir, f'{base}-paket.zip')
    zip_pack(pack, pack_files)
    files.append({'path': pack, 'role': 'video-pack', 'format': 'zip', 'label': 'Paket: subtitle SRT, voice over MP3/WAV, musik MP3', 'contains': [n_ for n_, _ in pack_files],
                  **({'mp3Entry': 'voice.mp3'} if any(n_ == 'voice.mp3' for n_, _ in pack_files) else {})})
    timeline = [{'key': p['scene'].get('key', str(i)), 'label': p['scene'].get('label', ''), 'start': round(p['start'], 2), 'end': round(p['start'] + p['dur'], 2)} for i, p in enumerate(plan)]
    for w in warnings:
        log('⚠ ' + w)
    engines = (['Kartun 3D NEO (Remotion + three.js)'] if kartun3d else [ENGINE_VIDEO]) + (['Rekaman suara sendiri (dipotong otomatis per adegan)'] if USED_OWN else [tts_label()] if use_voice else []) + ([ENGINE_MUSIC] if music is not None else [])
    return files, round(total, 2), timeline, engines, warnings


def main():
    if len(sys.argv) != 4:
        print(__doc__)
        sys.exit(2)
    job = json.load(open(sys.argv[1]))
    media_dir, outdir = sys.argv[2], sys.argv[3]
    os.makedirs(outdir, exist_ok=True)
    tmp = tempfile.mkdtemp(prefix='neo-prod-')
    t0 = time.time()
    warnings = []
    try:
        if job.get('kind') == 'audio':
            files, dur, timeline, engines = run_audio(job, outdir, tmp)
        elif job.get('kind') == 'video':
            files, dur, timeline, engines, warnings = run_video(job, media_dir, outdir, tmp)
        else:
            raise RuntimeError('jenis pekerjaan tidak dikenal')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    warnings = list(warnings) + [n for n in TTS_NOTES if n not in warnings]
    for f in files:
        f['sizeBytes'] = os.path.getsize(f['path'])
        f['name'] = os.path.basename(f['path'])
        if f.get('posterPath'):
            f['posterName'] = os.path.basename(f['posterPath'])
    manifest = {'jobId': job.get('id'), 'kind': job.get('kind'), 'durationSec': dur, 'files': files, 'timeline': timeline,
                'engine': ' · '.join(engines), 'warnings': warnings, 'log': LOG, 'renderSec': round(time.time() - t0, 1)}
    with open(os.path.join(outdir, 'manifest.json'), 'w') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print(json.dumps({k: manifest[k] for k in ('durationSec', 'renderSec')}), flush=True)


if __name__ == '__main__':
    main()
