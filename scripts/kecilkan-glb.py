#!/usr/bin/env python3
"""Mengecilkan tekstur di dalam GLB (PNG besar -> JPEG), geometri tidak disentuh. Pakai: python3 scripts/kecilkan-glb.py public/models/*.glb"""
import sys, json, struct, io
from PIL import Image
for f in sys.argv[1:]:
    b = open(f, 'rb').read(); assert b[:4] == b'glTF'; n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bin0 = 20 + n + 8; blob = b[bin0:]
    views = j['bufferViews']; data = [blob[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in views]; info = []
    for im in j.get('images', []):
        if 'bufferView' not in im: continue
        i = im['bufferView']; p = Image.open(io.BytesIO(data[i])); alpha = p.mode in ('RGBA', 'LA') and p.getchannel('A').getextrema()[0] < 250
        info.append((p.size, p.mode, len(data[i]), alpha))
        if alpha or len(data[i]) < 200_000: continue
        q = p.convert('RGB'); q = q.resize((q.width // 2, q.height // 2), Image.LANCZOS) if q.width > 2200 else q; o = io.BytesIO(); q.save(o, 'JPEG', quality=86, optimize=True)
        if o.tell() < len(data[i]): data[i] = o.getvalue(); im['mimeType'] = 'image/jpeg'
    out = b''
    for v, d in zip(views, data):
        out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(d); out += d
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
    r = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(J) + 8 + len(out)) + struct.pack('<I4s', len(J), b'JSON') + J + struct.pack('<I4s', len(out), b'BIN\0') + out
    open(f, 'wb').write(r); print(f, round(len(b) / 1e6, 1), '->', round(len(r) / 1e6, 1), 'MB', info, j.get('extensionsUsed'))
