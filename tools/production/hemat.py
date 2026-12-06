#!/usr/bin/env python3
"""
MODE HEMAT TOKEN – render NEO AI STUDIO dengan keluaran sesingkat mungkin (lihat docs/HEMAT_TOKEN.md).

  python3 hemat.py render <job.json> [folder_media]
      Pasang mesin suara bila belum ada (diam-diam), render, lalu cetak SATU baris:
      OK <id> <durasi>s | unggah: <path> <path> ...
      Semua log ditulis ke <keluaran>/render.log, tidak ke layar.
      Render berjalan terpisah; bila belum selesai dalam ±8 menit keluar kode 4 dengan baris
      JALAN <id> … | lanjutkan: python3 … hemat.py wait <folder_keluaran>   (ulangi sampai OK)

  python3 hemat.py wait <folder_keluaran>
      Tunggu render yang sedang berjalan (maks ±8 menit), lalu cetak OK/JALAN/GAGAL seperti di atas.
      job.json boleh berupa dokumen mentah atau berkas dari db_get as_file (dibungkus {data: ...}).

  python3 hemat.py result <folder_keluaran> <nama=assetId> [<nama=assetId> ...]
      Cetak objek `result` yang ringkas (log dipangkas) untuk db_write merge.
"""
import json
import os
import re
import shutil
import shlex
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ID = re.compile(r'^[a-f0-9]{32}$')


WAIT_SEC = int(os.environ.get('NEO_WAIT_SEC', '480'))  # tunggu maks ±8 menit per perintah


def load_job(path):
    j = json.load(open(path))
    # db_get as_file bisa membungkus dokumen: {"data": {...}, "version": ...}
    for k in ('data', 'doc', 'document', 'value'):
        if isinstance(j, dict) and 'kind' not in j and isinstance(j.get(k), dict):
            j = j[k]
    return j


def ensure_engine():
    if shutil.which('espeak-ng') and os.path.isdir('/usr/share/mbrola/id1'):
        return
    env = dict(os.environ, DEBIAN_FRONTEND='noninteractive')
    subprocess.run('apt-get update -qq && apt-get install -y -qq espeak-ng mbrola mbrola-id1',
                   shell=True, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if not shutil.which('espeak-ng'):
        sys.exit('GAGAL: espeak-ng tidak terpasang')


def cmd_render(job_path, media_dir=None):
    job = load_job(job_path)
    jid = str(job.get('id', 'job'))
    if job.get('kind') == 'video':
        need = [s['media']['assetId'] for s in (job.get('video') or {}).get('scenes', [])
                if (s.get('media') or {}).get('assetId')]
        ov = ((job.get('video') or {}).get('settings') or {}).get('ownVoice') or {}
        if ov.get('assetId'):
            need.append(ov['assetId'])
        have = os.listdir(media_dir) if media_dir and os.path.isdir(media_dir) else []
        miss = [a for a in need if not any(f.startswith(a) for f in have)]
        if miss:
            print('PERLU read_asset dulu → simpan ke media/<id>.<ext>: ' + ' '.join(miss))
            sys.exit(3)
    ensure_engine()
    out = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(job_path)), 'out-' + re.sub(r'[^\w-]', '_', jid)))
    os.makedirs(out, exist_ok=True)
    clean = os.path.join(out, 'job.json')
    json.dump(job, open(clean, 'w'), ensure_ascii=False)
    rc = os.path.join(out, 'rc')
    if os.path.exists(rc):
        os.remove(rc)
    # render berjalan terpisah (tahan batas waktu perintah di chat): video panjang bisa makan > 10 menit
    cmd = f"{shlex.quote(sys.executable)} {shlex.quote(os.path.join(HERE, 'render.py'))} {shlex.quote(clean)} " \
          f"{shlex.quote(media_dir or os.path.join(out, 'media'))} {shlex.quote(out)} > {shlex.quote(os.path.join(out, 'render.log'))} 2>&1; echo $? > {shlex.quote(rc)}"
    subprocess.Popen(['bash', '-c', cmd], start_new_session=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    cmd_wait(out, jid)


def cmd_wait(out, jid=None, limit=WAIT_SEC):
    import time
    out = os.path.abspath(out)
    jid = jid or json.load(open(os.path.join(out, 'job.json'))).get('id', 'job')
    rc = os.path.join(out, 'rc')
    t0 = time.time()
    while not os.path.exists(rc) and time.time() - t0 < limit:
        time.sleep(5)
    if not os.path.exists(rc):
        last = ''
        try:
            last = open(os.path.join(out, 'render.log')).read().strip().splitlines()[-1][:120]
        except Exception:
            pass
        print(f'JALAN {jid} (render masih berjalan; {last}) | lanjutkan: python3 neo/tools/production/hemat.py wait {out}')
        sys.exit(4)
    if open(rc).read().strip() != '0':
        tail = open(os.path.join(out, 'render.log')).read().strip().splitlines()[-3:]
        sys.exit('GAGAL render: ' + ' | '.join(tail))
    m = json.load(open(os.path.join(out, 'manifest.json')))
    paths = []
    for f in m['files']:
        paths.append(f['path'] if os.path.isabs(f['path']) else os.path.join(out, f['name']))
        if f.get('posterName'):
            paths.append(os.path.join(out, f['posterName']))
    warn = f" | peringatan: {len(m.get('warnings', []))}" if m.get('warnings') else ''
    print(f"OK {jid} {m['durationSec']}s render {m.get('renderSec')}s{warn} | out={out} | unggah: " + ' '.join(paths))


def cmd_result(outdir, pairs):
    up = {}
    for p in pairs:
        name, _, aid = p.rpartition('=')
        up[os.path.basename(name)] = aid
    m = json.load(open(os.path.join(outdir, 'manifest.json')))
    files = []
    for f in m['files']:
        aid = up.get(f['name'])
        if not aid or not ID.match(aid):
            sys.exit(f"aset untuk {f['name']} belum diunggah")
        o = {k: v for k, v in f.items() if k not in ('path', 'posterPath', 'posterName')}
        o['assetId'] = aid
        if f.get('posterName'):
            pid = up.get(f['posterName'])
            if not pid or not ID.match(pid):
                sys.exit(f"poster {f['posterName']} belum diunggah")
            o['posterId'] = pid
        files.append(o)
    import time
    res = {
        'files': files,
        'durationSec': m['durationSec'],
        'timeline': [{**t, **({'text': t['text'][:80]} if isinstance(t.get('text'), str) else {})} for t in m['timeline']],
        'engine': m['engine'],
        'warnings': m.get('warnings', [])[:3],
        'log': (m.get('log') or [])[-3:] + ['mode hemat token'],
        'renderSec': m.get('renderSec'),
        'renderedAt': int(time.time() * 1000),
    }
    print(json.dumps(res, ensure_ascii=False, separators=(',', ':')))


def main():
    a = sys.argv[1:]
    if len(a) >= 2 and a[0] == 'render':
        cmd_render(a[1], a[2] if len(a) > 2 else None)
    elif len(a) >= 2 and a[0] == 'wait':
        cmd_wait(a[1])
    elif len(a) >= 3 and a[0] == 'result':
        cmd_result(a[1], a[2:])
    else:
        print(__doc__)
        sys.exit(2)


if __name__ == '__main__':
    main()
