import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process';
import sharp from 'sharp'; import { marca, roda, localiza } from '../keephead.mjs'; import { rostos } from '../lib/motor.mjs';
const nada = () => {}, pos = { pos: [50, 8] }, arte = { arte: true, fundo: 'data:image/webp;base64,AAA=' }, PROG = new URL('../keephead.mjs', import.meta.url).pathname;
const liso = (w = 1200, h = 675) => sharp({ create: { width: w, height: h, channels: 3, background: '#0a3266' } }).jpeg().toBuffer();
const cartaz = () => fs.readFileSync(new URL('../exemplo/fotos/cartaz.jpg', import.meta.url));      // inventado, feito por faz-cartaz.py
const padeira = () => fs.readFileSync(new URL('../exemplo/fotos/padeira.jpg', import.meta.url));    // pessoa que não existe, feita por IA
function site(fotos) {
  const r = fs.mkdtempSync(path.join(os.tmpdir(), 'kh-')), dist = path.join(r, 'dist'), media = path.join(dist, 'media'); fs.mkdirSync(path.join(dist, 'noticia/x'), { recursive: true }); fs.mkdirSync(media);
  for (const [n, b] of Object.entries(fotos)) fs.writeFileSync(path.join(media, n), b);
  const html = `<html><body>${Object.keys(fotos).map((n) => `<img srcset="/media/a-480.webp 480w" class="foto" src="/media/${n}" alt="a > b" width="1200" height="675">`).join('\n')}<img src="/media/logo.jpg" class="logo-neg"></body></html>`;
  fs.writeFileSync(path.join(dist, 'index.html'), html); fs.writeFileSync(path.join(dist, 'noticia/x/index.html'), html);
  return { r, dist, media, classes: ['foto', 'mini'], cache: path.join(r, 'c.json'), html, log: nada, ler: (p = 'index.html') => fs.readFileSync(path.join(dist, p), 'utf8'), por: (p, h) => fs.writeFileSync(path.join(dist, p), h) };
}
test('escreve o estilo, e rodar de novo não muda nada', () => {
  const t = '<img class="mini" src="/media/a.jpg" alt="">', u = marca(t, pos); assert.match(u, /object-position:50% 8%/); assert.equal(marca(u, pos), u);
  assert.equal(marca(u, {}), t); assert.equal(marca(t, {}), t); assert.match(marca(u, arte), /object-fit:contain/); assert.doesNotMatch(marca(u, arte), /object-position/);
});
test('guarda o estilo que já existia e respeita decisão feita à mão', () => {
  const g = '<img class="foto" style="aspect-ratio:4/3" src="/media/a.jpg" />', u = marca(g, pos); assert.match(u, /style="aspect-ratio:4\/3;\/\*kh\*\/object-position:50% 8%/); assert.match(u, / \/>$/); assert.equal(marca(u, pos), u);
  for (const m of ['<img class="foto" style="object-position:left" src="/media/a.jpg">', "<img class='foto' style='color:red' src='/media/a.jpg'>", '<img class="foto" style="color:red;" src="a.jpg">'].slice(0, 2)) assert.equal(marca(m, pos), m);
  const s = '<img class="foto" style="color:red;" src="a.jpg">'; assert.equal(marca(s, {}), s, 'sem nada a dizer, não reescreve a tag');
});
test('acha o arquivo: relativo, da raiz, com ?v=, com espaço, com domínio, em outra pasta', () => {
  const p = '/s/dist/noticia/x/index.html', a = localiza({ dist: '/s/dist', classes: new Set(['foto']), site: 'https://ex.com', pastas: [['/media/', '/fora']] }), t = (src, c = 'foto grande') => a(`<img class="${c}" src="${src}">`, p);
  assert.equal(t('../a.jpg'), '/s/dist/noticia/a.jpg'); assert.equal(t('/img/a.jpg?v=2'), '/s/dist/img/a.jpg'); assert.equal(t('/img/a%20b.PNG'), '/s/dist/img/a b.PNG'); assert.equal(t('https://ex.com/img/a.webp'), '/s/dist/img/a.webp'); assert.equal(t('/media/2026/a.jpg'), '/fora/2026/a.jpg');
  for (const x of ['https://outro.com/a.jpg', '//cdn.com/a.jpg', 'data:image/png;base64,AA', '/logo.svg', '']) assert.equal(t(x), null); assert.equal(t('/a.jpg', 'fotografia'), null, 'classe parecida não conta');
  assert.equal(localiza({ dist: '/s/dist' })("<img src='/a.jpg'>", p), '/s/dist/a.jpg', 'sem lista de classes, vale toda <img>');
});
test('foto de verdade: rosto no alto sobe o corte e a cabeça aparece inteira em 16:9', async () => {
  const s = site({ 'p.jpg': padeira() }), r = await roda(s); assert.equal(r.rosto, 1); assert.equal(r.arte, 0);
  const y = +s.ler().match(/object-position:\d+% (\d+)%/)[1] / 100, [, y0, , y1] = (await rostos(sharp, padeira()))[0], ve = (800 / 1169) / (16 / 9), de = y * (1 - ve);
  assert.ok(de <= y0 && de + ve >= y1, 'com o ponto escolhido o rosto cabe'); assert.ok((1 - ve) / 2 > y0, 'no centro ele seria cortado');
});
test('cartaz vira arte inteira, cache vale e segunda rodada não reescreve página', async () => {
  const s = site({ 'c.jpg': cartaz(), 'azul.jpg': await liso() }), r = await roda(s);
  assert.equal(r.arte, 1); assert.match(s.ler(), /class="foto" src="\/media\/c\.jpg"[^\n]*object-fit:contain;background:url\(data:image\/webp/); assert.doesNotMatch(s.ler().split('\n')[1], /style=/); assert.match(s.ler(), /class="logo-neg"><\/body>/);
  const m = fs.statSync(path.join(s.dist, 'index.html')).mtimeMs, r2 = await roda(s); assert.equal(r2.feitas, 0); assert.equal(r2.mudou, 0); assert.equal(fs.statSync(path.join(s.dist, 'index.html')).mtimeMs, m);
  fs.writeFileSync(path.join(s.media, 'c.jpg'), await liso()); const r3 = await roda(s); assert.equal(r3.feitas, 1); assert.doesNotMatch(s.ler(), /object-fit/, 'foto trocada com o mesmo nome é olhada de novo');
});
test('--sem-arte não mexe em cartaz, e ligar depois olha de novo', async () => {
  const s = site({ 'c.jpg': cartaz() }), antes = s.ler(), r = await roda({ ...s, arte: false }); assert.equal(r.arte, 0); assert.equal(s.ler(), antes); assert.equal((await roda(s)).arte, 1);
});
test('imagem com fundo transparente nunca ganha o desfocado atrás', async () => {
  const { data, info } = await sharp(cartaz()).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); for (let i = 3; i < data.length; i += 4) if (data[i - 3] < 60 && data[i - 2] < 80) data[i] = 0;
  const s = site({ 'logo.png': await sharp(data, { raw: info }).png().toBuffer() }); assert.equal((await roda(s)).arte, 0); assert.equal(s.ler(), s.html);
});
test('foto quebrada, de 0 byte ou sumida não derruba nem suja', async () => {
  const s = site({ 'q.jpg': Buffer.from('nao sou foto'), 'z.jpg': Buffer.alloc(0) }); s.por('index.html', s.html.replace('z.jpg', 'sumida.jpg'));
  const antes = s.ler(), r = await roda(s); assert.equal(r.ruins, 1); assert.equal(s.ler(), antes); const r2 = await roda(s); assert.equal(r2.feitas + r2.ruins, 0, 'não insiste na foto ruim a cada vez');
});
test('cache estragado é refeito', async () => {
  const s = site({ 'c.jpg': cartaz() }); fs.writeFileSync(s.cache, ''); const r = await roda(s); assert.equal(r.arte, 1); assert.ok(JSON.parse(fs.readFileSync(s.cache)).fotos['media/c.jpg'].arte);
});
test('sem tempo: para, deixa o resto pra depois e o site fica válido', async () => {
  const b = cartaz(), s = site({ 'a.jpg': b, 'b.jpg': b, 'c.jpg': b }), r = await roda({ ...s, maxSeg: .0001 }); assert.ok(r.faltam >= 2); const r2 = await roda(s); assert.equal(r2.faltam, 0); assert.equal(r2.arte, 3);
});
test('--dias deixa foto velha de fora', async () => {
  const s = site({ 'v.jpg': cartaz() }); fs.utimesSync(path.join(s.media, 'v.jpg'), new Date(0), new Date(0)); assert.equal((await roda({ ...s, dias: 30 })).feitas, 0); assert.equal((await roda(s)).feitas, 1);
});
test('--seco e --so-cache não tocam no HTML', async () => {
  const s = site({ 'c.jpg': cartaz() }), antes = s.ler(); await roda({ ...s, seco: true }); assert.equal(s.ler(), antes); assert.ok(!fs.existsSync(s.cache));
  const r = await roda({ ...s, soCache: true }); assert.equal(r.feitas, 1); assert.equal(s.ler(), antes); const r2 = await roda(s); assert.equal(r2.feitas, 0); assert.match(s.ler(), /object-fit/);
});
test('título com > e aspas dentro do alt não quebra a tag', async () => {
  const s = site({ 'c.jpg': cartaz() }), alt = 'PIB > 2% e &quot;x&quot; &gt; y'; for (const f of ['index.html', 'noticia/x/index.html']) s.por(f, `<p>a > b</p><img class="foto" src="/media/c.jpg" alt="${alt}" width="9"><p>fim</p>`);
  await roda(s); assert.match(s.ler(), /^<p>a > b<\/p><img class="foto" src="\/media\/c\.jpg" alt="PIB > 2% e &quot;x&quot; &gt; y" width="9" style="[^"]*object-fit:contain[^"]*"><p>fim<\/p>$/);
});
test('linha de comando: erro de uso sai 2, erro na hora sai 0 e avisa, uso certo funciona', () => {
  const x = (...a) => spawnSync(process.execPath, [PROG, ...a], { encoding: 'utf8' }), s = site({ 'c.jpg': cartaz() });
  assert.equal(x(s.dist).status, 2); assert.equal(x(s.dist, '--classe').status, 2); assert.equal(x(s.dist, '--todas', '--dais', '3').status, 2); assert.equal(x(s.dist, '--todas', '--dias', 'x').status, 2); assert.equal(s.ler(), s.html);
  const r = x('/nao/existe', '--todas'); assert.equal(r.status, 0); assert.match(r.stdout, /segue como estava/);
  const ok = x(s.dist, '--classe', 'foto,mini'); assert.equal(ok.status, 0); assert.match(ok.stdout, /1 artes inteiras, 2 <img> em 2 de 2 páginas/); assert.ok(fs.existsSync(path.join(s.r, '.keephead.json')));
});
test('derrubado no meio (SIGKILL): toda página fica inteira, sem sobra no site, e a vez seguinte termina', async () => {
  const s = site({ 'c.jpg': cartaz() }); for (let i = 0; i < 3000; i++) s.por(`noticia/x/p${i}.html`, s.html);
  const p = spawn(process.execPath, [PROG, s.dist, '--classe', 'foto', '--cache', s.cache]);
  await new Promise((ok) => { const v = setInterval(() => { if (/object-fit/.test(s.ler())) { clearInterval(v); p.kill('SIGKILL'); } }, 1); p.on('exit', ok); });
  const arqs = fs.readdirSync(path.join(s.dist, 'noticia/x')); let velhas = 0, novas = 0;
  for (const a of arqs) { assert.ok(a.endsWith('.html')); const h = s.ler('noticia/x/' + a); assert.ok(h.endsWith('</body></html>')); /object-fit/.test(h) ? novas++ : velhas++; }
  assert.ok(velhas > 0 && novas > 0, `caiu no meio de verdade: ${novas} novas, ${velhas} velhas`); const r = await roda(s); assert.equal(r.feitas, 0); assert.equal(r.mudou, velhas);
});
