import { FISH_SIZE, GX, GZ, getCalib, processFrame, type CamResult } from "@/cabin/vision";
import { setCameraPreset, type CamPresetId } from "@/cabin/layout";

/**
 * Web Worker visi: segmentasi lantai (processFrame) di luar utas utama,
 * agar animasi 3D tidak tersendat. Tabel kalibrasi lensa dihitung di sini.
 *
 *   main → worker  { type: "ref", cam, gen, ref }           bingkai acuan gerbong kosong
 *   main → worker  { type: "frame", id, cam, gen, frame, noise }
 *   worker → main  { type: "result", id, cam, gen, frame, mask, cellOcc, cellRead, cellUnread, result }
 *
 * Semua buffer dikirim sebagai transferable (tanpa salin).
 */

export type ToWorker =
  | { type: "preset"; id: CamPresetId }
  | { type: "ref"; cam: number; gen: number; ref: Uint8Array }
  | { type: "frame"; id: number; cam: number; gen: number; frame: Uint8Array; noise: number };

export interface FromWorker {
  type: "result";
  id: number;
  cam: number;
  gen: number;
  frame: Uint8Array;
  mask: Uint8Array;
  cellOcc: Float32Array;
  cellRead: Float32Array;
  cellUnread: Float32Array;
  result: CamResult;
}

const S2 = FISH_SIZE * FISH_SIZE;
const refs: (Uint8Array | null)[] = [null, null, null, null];
const refGen = [-1, -1, -1, -1];
const masks = [0, 1, 2, 3].map(() => new Uint8Array(S2));
const cellOcc = new Float32Array(GX * GZ);
const cellRead = new Float32Array(GX * GZ);
const cellUnread = new Float32Array(GX * GZ);

getCalib(); // hitung tabel lensa sekali saat worker mulai

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
  postMessage: (msg: FromWorker, transfer: Transferable[]) => void;
};

ctx.onmessage = (e: MessageEvent<ToWorker>) => {
  const msg = e.data;
  if (msg.type === "preset") {
    setCameraPreset(msg.id);
    refs.fill(null);
    refGen.fill(-1);
    getCalib();
    return;
  }
  if (msg.type === "ref") {
    refs[msg.cam] = msg.ref;
    refGen[msg.cam] = msg.gen;
    return;
  }
  const ref = refs[msg.cam];
  const mask = masks[msg.cam];
  let result: CamResult;
  if (!ref || refGen[msg.cam] !== msg.gen) {
    // Acuan belum ada / sudah usang: kembalikan bingkai tanpa hasil.
    result = { coverage: 0, readable: 0, meanLuma: 0, confidence: 0, floorPixels: 0, occPixels: 0, ms: -1 };
  } else {
    result = processFrame(msg.cam, msg.frame, ref, mask, cellOcc, cellRead, cellUnread, msg.noise);
  }
  const out: FromWorker = {
    type: "result",
    id: msg.id,
    cam: msg.cam,
    gen: msg.gen,
    frame: msg.frame,
    mask: mask.slice(),
    cellOcc: cellOcc.slice(),
    cellRead: cellRead.slice(),
    cellUnread: cellUnread.slice(),
    result,
  };
  ctx.postMessage(out, [out.frame.buffer, out.mask.buffer, out.cellOcc.buffer, out.cellRead.buffer, out.cellUnread.buffer]);
};
