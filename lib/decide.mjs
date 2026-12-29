// Regras: o que fazer com cada foto a partir dos rostos e das linhas de texto. Sem modelo e sem arquivo: só conta.
export const REGRA = 1;                            // mudou a regra? suba o número e o cache refaz sozinho
const LARGA = 1.8, ESTREITA = 4 / 3;               // as caixas comuns: de 4:3 até 16:9
const MAIS_LARGA = 21 / 9, MAIS_ESTREITA = .75;    // as raras: manchete 21:9 e retrato 3:4
const area = (r) => (r[2] - r[0]) * (r[3] - r[1]);
const une = (cs) => [Math.min(...cs.map((c) => c[0])), Math.min(...cs.map((c) => c[1])), Math.max(...cs.map((c) => c[2])), Math.max(...cs.map((c) => c[3]))];
export const visto = (prop, caixa) => [Math.min(1, caixa / prop), Math.min(1, prop / caixa)];   // fração visível em x e y

// ---- arte com texto (cartaz, tabela, aviso, slide)
// Texto de arte é horizontal (enche o próprio retângulo: 'reta' de 0,8 pra cima) e está inteiro dentro da imagem.
// Letra de carro, placa, roupa e tela filmada sai torta ou em perspectiva; faixa de fundo sai cortada na borda.
export function linhas(ts) { return ts.filter((t) => t[3] - t[1] >= .025 && t[2] - t[0] >= .04); }
export function medidaArte(ts) {
  const l = linhas(ts), dentro = l.filter((t) => t[0] > .008 && t[1] > .008 && t[2] < .992 && t[3] < .992), retas = dentro.filter((t) => t[5] >= .8);
  return { n: retas.length, borda: l.length - dentro.length, dentro: dentro.length, area: retas.reduce((s, t) => s + area(t), 0) };
}
export function ehArte(ts, rostos = []) {
  const m = medidaArte(ts), rosto = Math.max(0, ...rostos.map(area));
  return ((m.n >= 2 && m.area >= .10) || (m.n >= 8 && m.area >= .06)) && m.borda <= m.dentro / 8 && rosto < 2 * m.area;
}

// ---- rosto
export const principais = (rs) => { const v = rs.filter((r) => r[2] - r[0] >= .03), m = Math.max(0, ...v.map(area)); return v.filter((r) => area(r) >= .35 * m); };
const cabeca = (r) => { const h = r[3] - r[1], w = r[2] - r[0]; return [Math.max(0, r[0] - .08 * w), Math.max(0, r[1] - .28 * h), Math.min(1, r[2] + .08 * w), Math.min(1, r[3] + .08 * h)]; };
// Um número por eixo que serve pra qualquer proporção de caixa. O que importa vai de a até b (fração da foto) e a caixa mais
// apertada mostra uma fração c do eixo. Pra não cortar, a posição p tem que ficar entre (b-c)/(1-c) e a/(1-c). Caixa menos
// apertada só alarga esse intervalo, então quem serve na mais apertada serve em todas: pega o ponto mais perto do centro (50%).
// Se nem na mais apertada cabe, a/(1-(b-a)) é a posição que serve em todas as caixas onde couber.
export const ponto = (a, b, c) => {
  const t = b - a; if (c >= .995) return 50;
  const p = t > c ? (t >= .995 ? .5 : a / (1 - t)) : Math.min(a / (1 - c), Math.max((b - c) / (1 - c), .5));
  return Math.round(Math.min(1, Math.max(0, p)) * 100);
};
/** Devolve [x%, y%], ou null quando o centro já serve em qualquer caixa. */
export function foco(rostos, prop) {
  const ps = principais(rostos).map(cabeca); if (!ps.length) return null;
  const eixo = (i) => {
    const c = visto(prop, i ? LARGA : ESTREITA)[i]; let cs = ps;
    while (cs.length > 1 && une(cs)[i + 2] - une(cs)[i] > c) cs = cs.slice(0, -1);   // nem na caixa comum cabem todos: solta o menor
    const u = une(cs), v = visto(prop, i ? MAIS_LARGA : MAIS_ESTREITA)[i];
    return ponto(u[i], u[i + 2], v);
  };
  const p = [eixo(0), eixo(1)];
  return p[0] === 50 && p[1] === 50 ? null : p;
}
/** Decisão da foto: {arte: true} | {pos: [x, y]} | {} (fica como está). */
export function decide({ rostos, textos, prop }) {
  if (ehArte(textos, rostos)) return { arte: true };
  const pos = foco(rostos, prop); return pos ? { pos } : {};
}
