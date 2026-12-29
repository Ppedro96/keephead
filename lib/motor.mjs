// Os dois modelos (rosto e texto) rodando em wasm, no processador, sem binário nativo e sem placa de vídeo.
import fs from 'node:fs';
import * as ort from 'onnxruntime-web/wasm';

ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error';
const M = new URL('../modelos/', import.meta.url), sig = {};
const abre = (n) => (sig[n] ??= ort.InferenceSession.create(fs.readFileSync(new URL(n, M))));
export const ROSTO = 'face_detection_yunet_2023mar.onnx', TEXTO = 'PP-OCRv6_det_small.onnx';

async function pixels(sharp, foto, lado) {
  const { data, info } = await sharp(foto).rotate().flatten({ background: '#fff' }).toColourspace('srgb')
    .resize({ width: lado, height: lado, fit: 'inside' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { d: data, w: info.width, h: info.height, k: info.channels };
}
const iou = (a, b) => {
  const i = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  return i / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - i || 1);
};
const lim = (v) => Math.min(1, Math.max(0, v));

/** Rostos (YuNet). Devolve [[x0, y0, x1, y1, nota]] em fração da imagem, do maior pro menor. */
export async function rostos(sharp, foto, nota = .7) {
  const { d, w, h, k } = await pixels(sharp, foto, 640), n = 640 * 640, x = new Float32Array(3 * n);   // BGR 0-255, sobra em preto
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = (j * w + i) * k, q = j * 640 + i; x[q] = d[p + 2]; x[n + q] = d[p + 1]; x[2 * n + q] = d[p]; }
  const s = await (await abre(ROSTO)).run({ input: new ort.Tensor('float32', x, [1, 3, 640, 640]) }), r = [];
  for (const p of [8, 16, 32]) {
    const c = s[`cls_${p}`].data, o = s[`obj_${p}`].data, b = s[`bbox_${p}`].data, L = 640 / p;
    for (let i = 0; i < c.length; i++) {
      const v = Math.sqrt(c[i] * o[i]); if (v < nota) continue;
      const cx = (i % L + b[4 * i]) * p, cy = (Math.floor(i / L) + b[4 * i + 1]) * p, lw = Math.exp(b[4 * i + 2]) * p, lh = Math.exp(b[4 * i + 3]) * p;
      r.push([(cx - lw / 2) / w, (cy - lh / 2) / h, (cx + lw / 2) / w, (cy + lh / 2) / h, v]);
    }
  }
  r.sort((a, b) => b[4] - a[4]); const fica = []; for (const y of r) if (fica.every((z) => iou(y, z) < .3)) fica.push(y);
  return fica.map((y) => [...y.slice(0, 4).map(lim), +y[4].toFixed(3)]).sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1]));
}

/** Linhas de texto (PP-OCR, só acha onde está, não lê): [x0, y0, x1, y1, nota, reta]. reta é quanto a linha enche o próprio
 * retângulo: perto de 1 em texto de arte, que é horizontal; cai em letra torta, em curva ou em perspectiva (carro, placa, roupa). */
export async function textos(sharp, foto, lado = 544) {
  const { d, w, h, k } = await pixels(sharp, foto, lado), W = Math.ceil(w / 32) * 32, H = Math.ceil(h / 32) * 32, n = W * H, x = new Float32Array(3 * n);
  const m = [.485, .456, .406], s = [.229, .224, .225];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const p = (Math.min(j, h - 1) * w + Math.min(i, w - 1)) * k, q = j * W + i; for (let c = 0; c < 3; c++) x[c * n + q] = (d[p + 2 - c] / 255 - m[c]) / s[c]; }
  const S = await abre(TEXTO), P = (await S.run({ [S.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, H, W]) }))[S.outputNames[0]].data;
  const visto = new Uint8Array(n), pilha = new Int32Array(n), r = [];
  for (let z = 0; z < n; z++) {
    if (visto[z] || P[z] < .3) continue;
    let t = 0, soma = 0, q = 0, x0 = W, y0 = H, x1 = 0, y1 = 0; pilha[t++] = z; visto[z] = 1;
    while (t) {
      const v = pilha[--t], i = v % W, j = (v - i) / W; soma += P[v]; q++; if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j;
      for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const e = i + a, f = j + b, u = f * W + e; if (e >= 0 && f >= 0 && e < W && f < H && !visto[u] && P[u] >= .3) { visto[u] = 1; pilha[t++] = u; } }
    }
    const lw = x1 - x0 + 1, lh = y1 - y0 + 1; if (q < 12 || lh < 3 || soma / q < .6) continue;
    const g = lw * lh * 1.6 / (2 * (lw + lh));    // o PP-OCR marca o miolo da linha: devolve o tamanho cheio
    r.push([lim((x0 - g) / w), lim((y0 - g) / h), lim((x1 + 1 + g) / w), lim((y1 + 1 + g) / h), +(soma / q).toFixed(3), +(q / (lw * lh)).toFixed(3)]);
  }
  return r;
}
export { pixels };
