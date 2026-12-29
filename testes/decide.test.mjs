import test from 'node:test'; import assert from 'node:assert/strict';
import { decide, ehArte, foco, ponto, visto } from '../lib/decide.mjs';
const caixas = [.75, 1, 4 / 3, 1.5, 1.6, 16 / 9, 21 / 9], linha = (y, x0 = .1, x1 = .7, h = .06) => [x0, y, x1, y + h, .9, .93];

test('o ponto deixa a faixa dentro do corte em toda caixa onde ela couber, e mexe o mínimo', () => {
  for (let a = 0; a <= .95; a += .05) for (let t = .05; a + t <= 1; t += .05) for (let min = .3; min < .99; min += .1) {
    const p = ponto(a, a + t, min) / 100;
    for (let c = Math.max(t, min); c <= 1; c += .03) { const ini = p * (1 - c); assert.ok(ini <= a + .0051 && ini + c >= a + t - .0051, `${a} ${t} ${min} ${c}`); }   // % inteiro erra no máximo meio por cento
    if (a >= (1 - min) / 2 && a + t <= (1 + min) / 2) assert.equal(p, .5, 'se o centro já serve, não mexe');
  }
});
test('retrato em pé: a cabeça fica inteira em todas as caixas comuns', () => {
  const rosto = [.35, .1, .65, .32, .9], prop = .75, p = foco([rosto], prop); assert.ok(p[1] < 20);
  for (const c of caixas) { const v = visto(prop, c)[1], y = (1 - v) * p[1] / 100; assert.ok(y <= rosto[1] + .005 && y + v >= rosto[3] - .005, `caixa ${c}`); }
});
test('rosto no meio: não mexe', () => assert.deepEqual(decide({ rostos: [[.42, .4, .58, .6, .9]], textos: [], prop: 1.5 }), {}));
test('sem rosto e sem texto: não mexe', () => assert.deepEqual(decide({ rostos: [], textos: [], prop: 1.5 }), {}));
test('gente pequena no fundo não manda no corte', () => assert.deepEqual(decide({ rostos: [[.01, .02, .03, .06, .9]], textos: [], prop: 1.5 }), {}));
test('grupo que não cabe: solta o menor, fica com o maior', () => {
  const p = foco([[.4, .02, .6, .22, .9], [.4, .85, .56, .99, .9]], .75); assert.ok(p[1] < 10);
});
test('cartaz com texto inteiro é arte; placa cortada no fundo não é', () => {
  const cartaz = [.1, .25, .4, .6, .8].map((y) => linha(y)); assert.equal(ehArte(cartaz), true);
  assert.equal(ehArte(cartaz.map((l, i) => i < 2 ? [0, ...l.slice(1)] : l)), false);
  assert.equal(ehArte([linha(.1), linha(.3)]), false);
  assert.equal(ehArte(cartaz.map((l) => [...l.slice(0, 5), .4])), false, 'letra torta (carro, placa, roupa) não conta');
});
test('retrato com texto pequeno em volta continua retrato', () => {
  const d = decide({ rostos: [[.2, .02, .8, .7, .9]], textos: [.1, .3, .5, .7, .9].map((y) => linha(y, .02, .4, .04)), prop: .75 }); assert.ok(!d.arte);
});
