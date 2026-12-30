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
G = collections.defaultdict(list)
for (sh, st), v in seen.items(): G[v[0]].append(v)
out = {}; w = []
for n, l in G.items():
    # sumbu rel: gabungkan arah pergi dan pulang (beda 180 derajat)
    ax = [(v[3] % 180) for v in l]; ref = ax[0]; dif = max(min(abs(a - ref), 180 - abs(a - ref)) for a in ax); off = max(v[4] for v in l); st = min(v[5] for v in l)
    w.append((dif, n, round(off), round(st, 3))); out[n] = l
w.sort(reverse=True); print('beda sumbu antarlintas:', w[:10]); print('jarak ke rel terbesar:', sorted(((x[2], x[1]) for x in w), reverse=True)[:8]); print('melengkung:', sorted((x[3], x[1]) for x in w)[:8])
json.dump({n: [[v[1], v[2], round(v[3], 1), v[6]] for v in l] for n, l in out.items()}, open('/tmp/pos.json', 'w')); print(len(out))
