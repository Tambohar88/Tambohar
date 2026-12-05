#!/usr/bin/env python3
"""
Ubah manifest.json (keluaran render.py) + daftar aset hasil unggah → objek `result` untuk production/<id>.

  python3 result.py <manifest.json> <uploads.json>

uploads.json = {"<nama file>": "<opaque_id aset>", ...} (dari jawaban upload_asset).
Hanya file yang benar-benar terunggah yang dimasukkan; file yang tidak ada id-nya membuat skrip gagal.
"""
import json
import re
import sys
import time

ID = re.compile(r'^[a-f0-9]{32}$')


def main():
    m = json.load(open(sys.argv[1]))
    up = json.load(open(sys.argv[2]))
    files = []
    for f in m['files']:
        aid = up.get(f['name'])
        if not aid or not ID.match(aid):
            sys.exit(f"aset untuk {f['name']} belum diunggah")
        out = {k: v for k, v in f.items() if k not in ('path', 'posterPath', 'posterName')}
        out['assetId'] = aid
        if f.get('posterName'):
            pid = up.get(f['posterName'])
            if not pid or not ID.match(pid):
                sys.exit(f"poster {f['posterName']} belum diunggah")
            out['posterId'] = pid
        files.append(out)
    res = {
        'files': files,
        'durationSec': m['durationSec'],
        'timeline': m['timeline'],
        'engine': m['engine'],
        'warnings': m.get('warnings', []),
        'log': m.get('log', []),
        'renderSec': m.get('renderSec'),
        'renderedAt': int(time.time() * 1000),
    }
    print(json.dumps(res, ensure_ascii=False))


if __name__ == '__main__':
    main()
