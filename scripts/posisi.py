#!/usr/bin/env python3
"""Titik tengah tiap stasiun dan arah relnya, dari shapes.txt + stops.txt (OpenStreetMap lewat ModaHub, ODbL 1.0) -> public/app/posisi.js
Pakai: python3 scripts/posisi.py <folder feeds/krl-jabodetabek>"""
import csv, collections, math, os, re, sys, json
D = sys.argv[1]; R = lambda f: list(csv.DictReader(open(os.path.join(D, f), encoding='utf-8-sig')))
js = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'app', 'jadwal.js')).read(); order = re.search(r"stn: '([^']+)'", js).group(1).split(','); gid = {n: i for i, n in enumerate(order)}
stops = {s['stop_id']: (s['stop_name'].rstrip('.').strip(), float(s['stop_lat']), float(s['stop_lon'])) for s in R('stops.txt')}
shp = collections.defaultdict(list)
for r in R('shapes.txt'): shp[r['shape_id']].append((int(r['shape_pt_sequence']), float(r['shape_pt_lat']), float(r['shape_pt_lon'])))
trips = {t['trip_id']: t for t in R('trips.txt')}; seen = {}
M = 111320
for x in R('stop_times.txt'):
    t = trips[x['trip_id']]; k = (t['shape_id'], x['stop_id'])
    if k in seen: continue
    n, la, lo = stops[x['stop_id']]; p = [(a, b) for _, a, b in sorted(shp[t['shape_id']])]; c = math.cos(math.radians(la))
    xy = [((b - lo) * M * c, (a - la) * M) for a, b in p]
    best = None; acc = [0]
    for i in range(1, len(xy)): acc.append(acc[-1] + math.dist(xy[i], xy[i - 1]))
    for i in range(1, len(xy)):
        (x1, y1), (x2, y2) = xy[i - 1], xy[i]; L = (x2 - x1) ** 2 + (y2 - y1) ** 2 or 1e-9; u = max(0, min(1, -(x1 * (x2 - x1) + y1 * (y2 - y1)) / L)); q = (x1 + u * (x2 - x1), y1 + u * (y2 - y1)); d = math.hypot(*q)
        if best is None or d < best[0]: best = (d, acc[i - 1] + u * math.sqrt(L), q)
    def at(s):
        s = max(0, min(acc[-1], s))
        for i in range(1, len(acc)):
            if acc[i] >= s: u = (s - acc[i - 1]) / ((acc[i] - acc[i - 1]) or 1); return (xy[i - 1][0] + u * (xy[i][0] - xy[i - 1][0]), xy[i - 1][1] + u * (xy[i][1] - xy[i - 1][1]))
        return xy[-1]
    s = best[1]; a, b = at(s - 100), at(s + 100)
    if math.dist(a, b) < 60: continue
    brg = math.degrees(math.atan2(b[0] - a[0], b[1] - a[1])) % 360; ln = math.dist(a, b) / (min(acc[-1], s + 100) - max(0, s - 100))
    seen[k] = (n, la, lo, brg, best[0], ln, t['route_id'], t['trip_id'])
LINES = {'bogor': ['R_BOGOR'], 'nambo': ['R_NAMBO', 'R_BOGOR'], 'cikarang': ['R_CIKARANG'], 'senen': ['R_CIKARANG'], 'rangkas': ['R_RANGKASBITUNG'], 'tangerang': ['R_TANGERANG'], 'priok': ['R_PRIOK']}
# satu nilai per stasiun: sumbu rel (0-179 derajat) memakai rata-rata lingkar, dan mutu: 1 bila simpul stasiun dekat dan relnya lurus
G = collections.defaultdict(list)
for v in seen.values(): G[v[0]].append(v)
out = {}
for n, l in G.items():
    x = sum(math.cos(math.radians(2 * v[3])) for v in l); y = sum(math.sin(math.radians(2 * v[3])) for v in l); ax = math.degrees(math.atan2(y, x)) / 2 % 180
    spread = max(min(abs(v[3] % 180 - ax), 180 - abs(v[3] % 180 - ax)) for v in l); ok = int(max(v[4] for v in l) < 45 and spread < 12 and min(v[5] for v in l) > .97)
    out[n] = [round(l[0][1], 5), round(l[0][2], 5), round(ax), ok]
rows = [out[n] for n in order]
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'app', 'posisi.js'), 'w').write('/* Titik stasiun dan sumbu rel [lintang, bujur, derajat dari utara 0-179, 1 = cukup lurus dan dekat rel]. Dari OpenStreetMap lewat ModaHub by PetakPeta, ODbL 1.0. Dibuat oleh scripts/posisi.py. Urutan = JADWAL.stn */\nconst POSISI = ' + json.dumps(rows, separators=(',', ':')) + ';\n')
print(len(rows), 'stasiun, bisa ditebak:', sum(r[3] for r in rows)); print([n for n in order if not out[n][3]])
