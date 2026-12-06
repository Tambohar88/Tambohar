#!/usr/bin/env python3
"""
Unggah YouTube untuk NEO AI STUDIO – dijalankan Claude (bukan halaman), lewat API resmi YouTube Data v3.

Kredensial OAuth HANYA dari environment variable yang diisi pengguna sendiri di pengaturan environment Claude:
  YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN
Skrip ini tidak pernah mencetak nilai kredensial atau access token.

Perintah:
  python3 youtube.py check                      → JSON status sambungan (kanal) untuk accounts/youtube.oauth
  python3 youtube.py plan  post.json            → JSON rencana unggah (tanpa jaringan) – untuk diperiksa dulu
  python3 youtube.py upload post.json video.mp4 → unggah resumable; privat + publishAt bila dijadwalkan;
                                                  lalu MEMBACA ULANG video di YouTube dan melaporkan apa adanya.

post.json = isi dokumen posts/<id> dari database artifact (status harus "uploading", sudah APPROVE).
Keluaran selalu satu baris JSON di stdout; kode keluar 0 bila berhasil, 1 bila gagal (JSON berisi "error").
"""
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

OAUTH_URL = os.environ.get('YT_OAUTH_URL', 'https://oauth2.googleapis.com/token')
API = os.environ.get('YT_API_BASE', 'https://www.googleapis.com')
MIN_LEAD = 15 * 60  # detik – jadwal minimal ke depan
CHUNK = 8 * 1024 * 1024  # kelipatan 256 KiB
LIMITS = {'title': 100, 'description': 5000, 'tags': 500}


class Fail(Exception):
    pass


def out(obj, code=0):
    print(json.dumps(obj, ensure_ascii=False))
    sys.exit(code)


def http(method, url, body=None, headers=None, timeout=120):
    req = urllib.request.Request(url, data=body, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, dict(r.headers), r.read()
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read()


def api_error(status, raw):
    try:
        j = json.loads(raw)
        e = j.get('error')
        if isinstance(e, dict):
            reasons = ','.join(x.get('reason', '') for x in e.get('errors', []) if isinstance(x, dict))
            return f"HTTP {status}: {e.get('message', '')}" + (f' [{reasons}]' if reasons else '')
        if isinstance(e, str):
            return f"HTTP {status}: {e} – {j.get('error_description', '')}"
    except Exception:
        pass
    return f'HTTP {status}: {raw[:200]!r}'


def access_token():
    cid, sec, ref = (os.environ.get(k, '').strip() for k in ('YT_CLIENT_ID', 'YT_CLIENT_SECRET', 'YT_REFRESH_TOKEN'))
    missing = [k for k, v in (('YT_CLIENT_ID', cid), ('YT_CLIENT_SECRET', sec), ('YT_REFRESH_TOKEN', ref)) if not v]
    if missing:
        raise Fail('environment variable belum diisi: ' + ', '.join(missing) + ' (isi di pengaturan environment Claude, lalu mulai sesi baru)')
    body = urllib.parse.urlencode({'client_id': cid, 'client_secret': sec, 'refresh_token': ref, 'grant_type': 'refresh_token'}).encode()
    st, _, raw = http('POST', OAUTH_URL, body, {'Content-Type': 'application/x-www-form-urlencoded'})
    if st != 200:
        msg = api_error(st, raw)
        if 'invalid_grant' in msg:
            msg += ' → refresh token kedaluwarsa/dicabut. Buat ulang di OAuth Playground (pastikan aplikasi "In production").'
        elif 'invalid_client' in msg:
            msg += ' → Client ID/secret salah.'
        raise Fail('login OAuth gagal: ' + msg)
    tok = json.loads(raw).get('access_token')
    if not tok:
        raise Fail('login OAuth gagal: tidak ada access token')
    return tok


def get_json(tok, path):
    st, _, raw = http('GET', API + path, headers={'Authorization': 'Bearer ' + tok})
    if st != 200:
        raise Fail(api_error(st, raw))
    return json.loads(raw)


def cmd_check():
    try:
        tok = access_token()
        j = get_json(tok, '/youtube/v3/channels?part=snippet&mine=true')
        items = j.get('items') or []
        if not items:
            raise Fail('akun Google ini belum punya kanal YouTube')
        ch = items[0]
        out({'state': 'ready', 'channelId': ch['id'], 'channelTitle': ch.get('snippet', {}).get('title', ''), 'checkedAt': int(time.time() * 1000)})
    except Fail as e:
        out({'state': 'error', 'detail': str(e)[:300], 'checkedAt': int(time.time() * 1000)}, 1)


def fit_tags(tags):
    res, n = [], 0
    for t in tags or []:
        t = str(t).replace('<', '').replace('>', '').strip().lstrip('#')
        if not t:
            continue
        cost = len(t) + (2 if ' ' in t else 0) + (1 if res else 0)
        if n + cost > LIMITS['tags']:
            break
        res.append(t)
        n += cost
    return res


def plan(post, now=None):
    """rencana unggah yang SAMA dengan yang ditampilkan NEO (youtubePlan) – menolak bila syarat tidak terpenuhi"""
    now = now or time.time()
    if post.get('platform') != 'youtube':
        raise Fail('posting ini bukan untuk YouTube')
    if post.get('status') != 'uploading':
        raise Fail(f"status posting \"{post.get('status')}\" – hanya posting yang dikirim ke antrean (uploading) yang boleh diunggah")
    if not post.get('approvedAt') or not post.get('approvedHash'):
        raise Fail('posting belum di-APPROVE pengguna')
    if post.get('youtube'):
        raise Fail('posting ini sudah pernah diunggah (videoId ' + str(post['youtube'].get('videoId')) + ') – tidak diunggah dua kali')
    if not post.get('media'):
        raise Fail('posting tidak punya video')
    c = post.get('content') or {}
    title = (c.get('title') or '').strip()
    if not title:
        raise Fail('judul YouTube kosong')
    if len(title) > LIMITS['title']:
        raise Fail(f'judul {len(title)} huruf (maks {LIMITS["title"]})')
    desc = c.get('description') or ''
    if len(desc) > LIMITS['description']:
        raise Fail(f'deskripsi {len(desc)} huruf (maks {LIMITS["description"]})')
    status = {'selfDeclaredMadeForKids': False, 'containsSyntheticMedia': True, 'embeddable': True}
    sch = post.get('scheduledAt')
    if sch:
        lead = sch / 1000 - now
        if lead < 0:
            raise Fail('jadwal sudah lewat – ubah jadwal di NEO lalu APPROVE ulang')
        if lead < MIN_LEAD:
            raise Fail('jadwal kurang dari 15 menit lagi – ubah jadwal di NEO')
        status['privacyStatus'] = 'private'
        status['publishAt'] = datetime.fromtimestamp(sch / 1000, timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
        mode = 'scheduled'
    else:
        p = c.get('privacy') or 'private'
        status['privacyStatus'] = p if p in ('public', 'unlisted', 'private') else 'private'
        mode = 'now'
    snippet = {'title': title, 'description': desc, 'tags': fit_tags(c.get('tags')), 'categoryId': str(c.get('categoryId') or 22), 'defaultLanguage': 'id', 'defaultAudioLanguage': 'id'}
    return {'mode': mode, 'body': {'snippet': snippet, 'status': status}}


def upload(tok, body, path):
    size = os.path.getsize(path)
    if size <= 0:
        raise Fail('file video kosong')
    st, h, raw = http('POST', API + '/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
                      json.dumps(body).encode(), {'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json; charset=UTF-8',
                                                  'X-Upload-Content-Length': str(size), 'X-Upload-Content-Type': 'video/mp4'})
    loc = {k.lower(): v for k, v in h.items()}.get('location')
    if st != 200 or not loc:
        raise Fail('memulai unggah gagal: ' + api_error(st, raw))
    pos, tries = 0, 0
    with open(path, 'rb') as f:
        while True:
            f.seek(pos)
            chunk = f.read(CHUNK)
            end = pos + len(chunk) - 1
            st, h, raw = http('PUT', loc, chunk, {'Authorization': 'Bearer ' + tok, 'Content-Length': str(len(chunk)),
                                                   'Content-Range': f'bytes {pos}-{end}/{size}'}, timeout=600)
            if st in (200, 201):
                return json.loads(raw)
            if st == 308:
                rng = {k.lower(): v for k, v in h.items()}.get('range')
                pos = int(rng.split('-')[1]) + 1 if rng else 0
                tries = 0
                continue
            if st in (500, 502, 503, 504) and tries < 5:
                tries += 1
                time.sleep(2 ** tries)
                st2, h2, raw2 = http('PUT', loc, b'', {'Authorization': 'Bearer ' + tok, 'Content-Range': f'bytes */{size}'})
                if st2 in (200, 201):
                    return json.loads(raw2)
                rng = {k.lower(): v for k, v in h2.items()}.get('range')
                pos = int(rng.split('-')[1]) + 1 if rng else 0
                continue
            raise Fail('unggah gagal: ' + api_error(st, raw))


def iso_ms(s):
    if not s:
        return None
    return int(datetime.strptime(s.replace('Z', '+00:00')[:19], '%Y-%m-%dT%H:%M:%S').replace(tzinfo=timezone.utc).timestamp() * 1000)


def cmd_plan(pj):
    try:
        p = plan(json.load(open(pj)))
        out({'ok': True, **p})
    except Fail as e:
        out({'error': str(e)}, 1)


def cmd_upload(pj, video):
    try:
        post = json.load(open(pj))
        p = plan(post)
        tok = access_token()
        v = upload(tok, p['body'], video)
        vid = v.get('id')
        if not vid:
            raise Fail('YouTube tidak mengembalikan id video')
        # baca ulang dari YouTube: laporkan status SEBENARNYA (proyek belum diaudit bisa terkunci privat)
        items = get_json(tok, f'/youtube/v3/videos?part=status&id={vid}').get('items') or []
        s = items[0]['status'] if items else v.get('status', {})
        priv = s.get('privacyStatus', 'private')
        pub = iso_ms(s.get('publishAt'))
        want = p['body']['status']
        warn = None
        if p['mode'] == 'scheduled' and not pub:
            warn = 'YouTube TIDAK menyimpan jadwal tayang – video tetap privat. Kemungkinan proyek API belum diaudit Google (video unggahan API terkunci privat). Atur jadwal manual di YouTube Studio.'
        elif p['mode'] == 'now' and priv != want['privacyStatus']:
            warn = f"Diminta {want['privacyStatus']}, YouTube menyimpan {priv} – kemungkinan proyek API belum diaudit Google."
        is_short = post.get('media', {}).get('aspect') == '9:16'
        url = f'https://youtube.com/shorts/{vid}' if is_short else f'https://youtu.be/{vid}'
        status = 'scheduled' if p['mode'] == 'scheduled' and pub else 'published'
        out({'ok': True, 'status': status, 'videoId': vid, 'url': url, 'privacy': priv, 'publishAt': pub,
             'uploadStatus': s.get('uploadStatus'), 'warning': warn, 'uploadedAt': int(time.time() * 1000)})
    except Fail as e:
        out({'error': str(e)[:400]}, 1)


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['check']:
        cmd_check()
    elif a[:1] == ['plan'] and len(a) == 2:
        cmd_plan(a[1])
    elif a[:1] == ['upload'] and len(a) == 3:
        cmd_upload(a[1], a[2])
    else:
        print(__doc__)
        sys.exit(2)
