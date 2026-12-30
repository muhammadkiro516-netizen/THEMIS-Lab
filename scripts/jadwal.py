#!/usr/bin/env python3
"""Membuat public/app/jadwal.js dari GTFS KRL Jabodetabek (ModaHub by PetakPeta, ODbL 1.0).
Pakai: python3 scripts/jadwal.py <folder feeds/krl-jabodetabek>"""
import csv, collections, sys, os
D = sys.argv[1]
R = lambda f: list(csv.DictReader(open(os.path.join(D, f), encoding='utf-8-sig')))
BOGOR = ['Bogor','Cilebut','Bojong Gede','Citayam','Depok','Depok Baru','Pondok Cina','Universitas Indonesia','Universitas Pancasila','Lenteng Agung','Tanjung Barat','Pasar Minggu','Pasar Minggu Baru','Duren Kalibata','Cawang','Tebet','Manggarai','Cikini','Gondangdia','Juanda','Sawah Besar','Mangga Besar','Jayakarta','Jakarta Kota']
name = {s['stop_id']: s['stop_name'].rstrip('.').strip() for s in R('stops.txt')}
trips = {t['trip_id']: t for t in R('trips.txt')}
S = collections.defaultdict(list)
for x in R('stop_times.txt'): S[x['trip_id']].append(x)
for l in S.values(): l.sort(key=lambda x: int(x['stop_sequence']))
order = list(BOGOR)
for t, l in sorted(S.items(), key=lambda q: -len(q[1])):
    for x in l:
        n = name[x['stop_id']]
        if n not in order: order.append(n)
gid = {n: i for i, n in enumerate(order)}
mn = lambda t: int(t[:2]) * 60 + int(t[3:5])
pats, rows = {}, []
for tid, l in S.items():
    t = trips[tid]; p = tuple(gid[name[x['stop_id']]] for x in l); pats.setdefault(p, len(pats))
    prev = start = mn(l[0]['arrival_time']); out = []
    for i, x in enumerate(l):
        a, b = mn(x['arrival_time']), mn(x['departure_time']); assert b >= a >= prev, tid
        out.append((str(a - prev) if i else '') + ('+%d' % (b - a) if b > a else '')); prev = a
    rows.append((start, '|'.join([t['trip_short_name'], str(pats[p]), '1' if t['service_id'] == 'S_WEEKDAY' else '0', str(start), ','.join(out)])))
rows.sort(); info = R('feed_info.txt')[0]; no = [r[1].split('|')[0] for r in rows]; assert len(set(no)) == len(no), 'nomor ganda'
js = f"""/* Jadwal KRL Commuter Line Jabodetabek, GAPEKA 2026 (berlaku 1 Desember 2026). Dibuat oleh scripts/jadwal.py, jangan disunting tangan.
   Sumber: ModaHub by PetakPeta (modahub.petakpeta.com) dan (c) kontributor OpenStreetMap, ODbL 1.0. Versi {info['feed_version']}.
   Bukan feed resmi operator. Asal jam: KP-DJKA 116 Tahun 2026; jam di sebagian stasiun dihitung ModaHub, bisa meleset 1-2 menit.
   Basis data turunan ini juga berlisensi ODbL 1.0.
   stn: nama stasiun. pola: urutan stasiun yang disinggahi. rows: nomor KA | pola | 1 = hanya Senin-Jumat | menit mulai | selisih menit (+lama berhenti). */
const JADWAL = {{ v: '{info['feed_version']}', from: '{info['feed_start_date']}', to: '{info['feed_end_date']}',
stn: '{','.join(order)}'.split(','),
pola: '{' '.join(','.join(map(str, p)) for p in pats)}'.split(' ').map(p => p.split(',').map(Number)),
rows: `
""" + '\n'.join(r[1] for r in rows) + "`.trim().split('\\n') };\nif (typeof module !== 'undefined') module.exports = JADWAL;\n"
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'app', 'jadwal.js'); open(out, 'w').write(js); print(len(rows), 'KA', len(order), 'stasiun', len(pats), 'pola', len(js), 'byte'); print(order[24:])
