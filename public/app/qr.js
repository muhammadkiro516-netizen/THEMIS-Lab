/* Pembuat kode QR, disalin dari src/lib/qr.ts. */
const QRK = (() => {
/**
 * Pembuat kode QR kecil (mode byte, koreksi galat M, versi 1–10).
 * Mengikuti ISO/IEC 18004; struktur mengikuti pustaka referensi Project Nayuki (MIT).
 * Dipakai untuk QR di landing → /#/peron tanpa menambah dependensi.
 */
const ECC_PER_BLOCK_M = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const NUM_BLOCKS_M = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const FORMAT_M = 0; // bit format tingkat M
function rawDataModules(ver) {
    let r = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
        const na = Math.floor(ver / 7) + 2;
        r -= (25 * na - 10) * na - 55;
        if (ver >= 7)
            r -= 36;
    }
    return r;
}
function dataCodewords(ver) {
    return Math.floor(rawDataModules(ver) / 8) - ECC_PER_BLOCK_M[ver] * NUM_BLOCKS_M[ver];
}
function gfMul(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
        z = (z << 1) ^ ((z >>> 7) * 0x11d);
        z ^= ((y >>> i) & 1) * x;
    }
    return z & 0xff;
}
function rsDivisor(degree) {
    const r = new Array(degree).fill(0);
    r[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++) {
        for (let j = 0; j < r.length; j++) {
            r[j] = gfMul(r[j], root);
            if (j + 1 < r.length)
                r[j] ^= r[j + 1];
        }
        root = gfMul(root, 0x02);
    }
    return r;
}
function rsRemainder(data, div) {
    const r = new Array(div.length).fill(0);
    for (const b of data) {
        const f = b ^ r.shift();
        r.push(0);
        for (let i = 0; i < r.length; i++)
            r[i] ^= gfMul(div[i], f);
    }
    return r;
}
const bit = (x, i) => ((x >>> i) & 1) !== 0;
function makeQr(text) {
    const bytes = Array.from(new TextEncoder().encode(text));
    let ver = 1;
    for (; ver <= 10; ver++) {
        const ccBits = ver <= 9 ? 8 : 16;
        if (4 + ccBits + bytes.length * 8 <= dataCodewords(ver) * 8)
            break;
    }
    if (ver > 10)
        throw new Error("Teks terlalu panjang untuk QR versi 10");
    const size = ver * 4 + 17;
    // ── bit data ──
    const bb = [];
    const put = (v, n) => {
        for (let i = n - 1; i >= 0; i--)
            bb.push((v >>> i) & 1);
    };
    put(0b0100, 4);
    put(bytes.length, ver <= 9 ? 8 : 16);
    for (const b of bytes)
        put(b, 8);
    const cap = dataCodewords(ver) * 8;
    put(0, Math.min(4, cap - bb.length));
    put(0, (8 - (bb.length % 8)) % 8);
    for (let pad = 0xec; bb.length < cap; pad ^= 0xec ^ 0x11)
        put(pad, 8);
    const data = [];
    for (let i = 0; i < bb.length; i += 8) {
        let v = 0;
        for (let k = 0; k < 8; k++)
            v = (v << 1) | bb[i + k];
        data.push(v);
    }
    // ── ECC + interleave ──
    const numBlocks = NUM_BLOCKS_M[ver];
    const eccLen = ECC_PER_BLOCK_M[ver];
    const rawCw = Math.floor(rawDataModules(ver) / 8);
    const numShort = numBlocks - (rawCw % numBlocks);
    const shortLen = Math.floor(rawCw / numBlocks);
    const div = rsDivisor(eccLen);
    const blocks = [];
    for (let i = 0, k = 0; i < numBlocks; i++) {
        const dat = data.slice(k, k + shortLen - eccLen + (i < numShort ? 0 : 1));
        k += dat.length;
        const ecc = rsRemainder(dat, div);
        if (i < numShort)
            dat.push(0);
        blocks.push(dat.concat(ecc));
    }
    const all = [];
    for (let i = 0; i < blocks[0].length; i++)
        for (let j = 0; j < blocks.length; j++)
            if (i !== shortLen - eccLen || j >= numShort)
                all.push(blocks[j][i]);
    // ── pola fungsi ──
    const mod = Array.from({ length: size }, () => new Array(size).fill(false));
    const fn = Array.from({ length: size }, () => new Array(size).fill(false));
    const set = (x, y, d) => {
        mod[y][x] = d;
        fn[y][x] = true;
    };
    for (let i = 0; i < size; i++) {
        set(6, i, i % 2 === 0);
        set(i, 6, i % 2 === 0);
    }
    const finder = (cx, cy) => {
        for (let dy = -4; dy <= 4; dy++)
            for (let dx = -4; dx <= 4; dx++) {
                const d = Math.max(Math.abs(dx), Math.abs(dy));
                const x = cx + dx;
                const y = cy + dy;
                if (x >= 0 && x < size && y >= 0 && y < size)
                    set(x, y, d !== 2 && d !== 4);
            }
    };
    finder(3, 3);
    finder(size - 4, 3);
    finder(3, size - 4);
    if (ver > 1) {
        const na = Math.floor(ver / 7) + 2;
        const step = Math.ceil((ver * 4 + 4) / (na * 2 - 2)) * 2;
        const pos = [6];
        for (let p = size - 7; pos.length < na; p -= step)
            pos.splice(1, 0, p);
        for (let i = 0; i < na; i++)
            for (let j = 0; j < na; j++) {
                if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0))
                    continue;
                for (let dy = -2; dy <= 2; dy++)
                    for (let dx = -2; dx <= 2; dx++)
                        set(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
            }
    }
    const drawFormat = (mask) => {
        const d = (FORMAT_M << 3) | mask;
        let rem = d;
        for (let i = 0; i < 10; i++)
            rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
        const bits = ((d << 10) | rem) ^ 0x5412;
        for (let i = 0; i <= 5; i++)
            set(8, i, bit(bits, i));
        set(8, 7, bit(bits, 6));
        set(8, 8, bit(bits, 7));
        set(7, 8, bit(bits, 8));
        for (let i = 9; i < 15; i++)
            set(14 - i, 8, bit(bits, i));
        for (let i = 0; i < 8; i++)
            set(size - 1 - i, 8, bit(bits, i));
        for (let i = 8; i < 15; i++)
            set(8, size - 15 + i, bit(bits, i));
        set(8, size - 8, true);
    };
    drawFormat(0);
    if (ver >= 7) {
        let rem = ver;
        for (let i = 0; i < 12; i++)
            rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
        const bits = (ver << 12) | rem;
        for (let i = 0; i < 18; i++) {
            const b = bit(bits, i);
            const a = size - 11 + (i % 3);
            const c = Math.floor(i / 3);
            set(a, c, b);
            set(c, a, b);
        }
    }
    // ── kodeword ──
    let i = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6)
            right = 5;
        for (let vert = 0; vert < size; vert++)
            for (let j = 0; j < 2; j++) {
                const x = right - j;
                const up = ((right + 1) & 2) === 0;
                const y = up ? size - 1 - vert : vert;
                if (!fn[y][x] && i < all.length * 8) {
                    mod[y][x] = bit(all[i >>> 3], 7 - (i & 7));
                    i++;
                }
            }
    }
    // ── mask: pilih penalti terkecil (aturan 1, 2, 4) ──
    const maskFn = (m, x, y) => {
        switch (m) {
            case 0: return (x + y) % 2 === 0;
            case 1: return y % 2 === 0;
            case 2: return x % 3 === 0;
            case 3: return (x + y) % 3 === 0;
            case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
            case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
            case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
            default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
        }
    };
    const apply = (m) => {
        for (let y = 0; y < size; y++)
            for (let x = 0; x < size; x++)
                if (!fn[y][x] && maskFn(m, x, y))
                    mod[y][x] = !mod[y][x];
    };
    const penalty = () => {
        let p = 0;
        for (let y = 0; y < size; y++) {
            let run = 1;
            for (let x = 1; x < size; x++) {
                if (mod[y][x] === mod[y][x - 1])
                    run++;
                else {
                    if (run >= 5)
                        p += run - 2;
                    run = 1;
                }
            }
            if (run >= 5)
                p += run - 2;
        }
        for (let x = 0; x < size; x++) {
            let run = 1;
            for (let y = 1; y < size; y++) {
                if (mod[y][x] === mod[y - 1][x])
                    run++;
                else {
                    if (run >= 5)
                        p += run - 2;
                    run = 1;
                }
            }
            if (run >= 5)
                p += run - 2;
        }
        for (let y = 0; y < size - 1; y++)
            for (let x = 0; x < size - 1; x++) {
                const c = mod[y][x];
                if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1])
                    p += 3;
            }
        let dark = 0;
        for (const row of mod)
            for (const c of row)
                if (c)
                    dark++;
        const total = size * size;
        p += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
        return p;
    };
    let best = 0;
    let bestP = Infinity;
    for (let m = 0; m < 8; m++) {
        apply(m);
        drawFormat(m);
        const p = penalty();
        if (p < bestP) {
            bestP = p;
            best = m;
        }
        apply(m); // batalkan (XOR)
    }
    apply(best);
    drawFormat(best);
    return { size, modules: mod, version: ver };
}

return (text) => { const q = makeQr(text); return q; };
})();
