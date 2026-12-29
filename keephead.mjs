#!/usr/bin/env node
// Último passo da montagem de um site estático: olha as fotos que o HTML usa e escreve em cada <img> como ela deve ser encaixada.
//   keephead <pasta do site> --classe foto,mini
// Rosto: object-position no ponto certo. Arte com texto: inteira, com ela mesma desfocada no fundo. Resto: não toca.
// Nunca derruba a montagem: erro vira aviso, sai 0 e o HTML fica como estava.
import fs from 'node:fs';
import path from 'node:path';
import { REGRA, decide } from './lib/decide.mjs';

const RX = /<img\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi, FOTO = /\.(?:jpe?g|png|webp|avif)$/i;
const MARCA = /;?\/\*kh\*\/.*?\/\*fim\*\//;        // o que esta ferramenta escreveu antes (rodar duas vezes dá o mesmo)
const atributo = (tag, n) => { const m = tag.match(new RegExp(`\\s${n}=(?:"([^"]*)"|'([^']*)')`, 'i')); return m ? m[1] ?? m[2] : null; };

export function paginas(dist) {
  const r = [], anda = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules' && !e.name.startsWith('.')) anda(p); } else if (/\.html?$/i.test(e.name)) r.push(p); } };
  anda(dist); return r.sort();
}
/** Diz qual arquivo do disco uma <img> usa, ou null se ela não é da nossa conta. */
export function localiza({ dist, classes, site, pastas = [] }) {
  return (tag, pagina) => {
    if (classes && !(atributo(tag, 'class') || '').split(/\s+/).some((c) => classes.has(c))) return null;
    let src = (atributo(tag, 'src') || '').replace(/&amp;/g, '&'); if (site && src.startsWith(site)) src = src.slice(site.length) || '/';
    if (!src || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(src)) return null;      // de outro endereço, ou data:
    src = src.replace(/[?#].*$/, ''); try { src = decodeURIComponent(src); } catch { /* % solto no nome */ }
    if (!FOTO.test(src)) return null;
    for (const [url, pasta] of pastas) if (src.startsWith(url)) return path.join(pasta, src.slice(url.length));
    return src.startsWith('/') ? path.join(dist, src) : path.resolve(path.dirname(pagina), src);
  };
}
export function estilo(f) {
  if (f?.arte) return `/*kh*/object-fit:contain;background:url(${f.fundo}) center/cover/*fim*/`;
  if (f?.pos) return `/*kh*/object-position:${f.pos[0]}% ${f.pos[1]}%/*fim*/`;
  return '';
}
export function marca(tag, f) {
  const novo = estilo(f), m = tag.match(/\sstyle=(?:"([^"]*)"|'([^']*)')/i), base = m ? (m[1] ?? m[2]).replace(MARCA, '') : '';
  if (/object-(fit|position)/.test(base) || (m && m[1] == null && novo)) return tag;   // alguém já decidiu esta à mão (ou style com aspas simples): respeita
  const s = [base.replace(/;\s*$/, ''), novo].filter(Boolean).join(';');
  const limpa = m ? tag.replace(m[0], '') : tag;
  if (m && !novo && !MARCA.test(m[1] ?? m[2])) return tag;
  return s ? limpa.replace(/\s*(\/?)>$/, (_, b) => ` style="${s}"${b ? ' /' : ''}>`) : limpa;
}
// Escreve ao lado do site e troca por renomeação: se cair no meio, nenhuma página fica pela metade nem sobra arquivo solto pra publicar.
const grava = (arq, texto, pasta) => { const t = path.join(pasta, `.keephead-${process.pid}.tmp`); fs.writeFileSync(t, texto); fs.renameSync(t, arq); };

export async function roda({ dist, classes, site, pastas, cache, dias = 0, maxSeg = 0, seco = false, soCache = false, arte = true, log = console.log }) {
  dist = path.resolve(dist); cache ??= path.join(dist, '..', '.keephead.json');
  const acha = localiza({ dist, classes: classes && new Set(classes), site: site?.replace(/\/$/, ''), pastas }), nome = (a) => path.relative(dist, a);
  const lista = paginas(dist), usadas = new Set(), t0 = Date.now();
  for (const p of lista) for (const tag of fs.readFileSync(p, 'utf8').match(RX) || []) { const a = acha(tag, p); if (a) usadas.add(a); }
  let c = { regra: REGRA, arte, fotos: {} };
  try { const l = JSON.parse(fs.readFileSync(cache, 'utf8')); if (l.regra === REGRA && l.arte === arte && l.fotos) c = l; } catch { /* sem cache, ou estragado: refaz */ }
  const fila = [], corte = dias ? t0 - dias * 864e5 : 0;
  for (const a of usadas) {
    let s; try { s = fs.statSync(a); } catch { continue; }
    const id = `${s.size}-${Math.round(s.mtimeMs)}`, f = nome(a);
    if (c.fotos[f]?.id === id) continue;                                   // foto trocada com o mesmo nome muda o id
    delete c.fotos[f]; if (s.size && s.mtimeMs >= corte) fila.push({ a, f, id, t: s.mtimeMs });
  }
  fila.sort((x, y) => y.t - x.t || (x.f < y.f ? -1 : 1));
  let feitas = 0, ruins = 0;
  if (fila.length) {
    const sharp = (await import('sharp')).default, { rostos, textos } = await import('./lib/motor.mjs'); sharp.concurrency(1);
    for (const { a, f, id } of fila) {
      if (maxSeg && (Date.now() - t0) / 1000 > maxSeg) break;              // o que faltar fica pra próxima vez
      try {
        const m = await sharp(a).metadata(), deitada = (m.orientation || 1) > 4, prop = deitada ? m.height / m.width : m.width / m.height;
        const vaza = m.hasAlpha && !(await sharp(a).stats()).isOpaque;     // logo com fundo transparente: o desfocado apareceria atrás
        const d = decide({ rostos: await rostos(sharp, a), textos: arte && !vaza ? await textos(sharp, a) : [], prop });
        if (d.arte) d.fundo = 'data:image/webp;base64,' + (await sharp(a).rotate().flatten({ background: '#fff' }).resize({ width: 16, height: 16, fit: 'inside' }).webp({ quality: 30, smartSubsample: true }).toBuffer()).toString('base64');
        c.fotos[f] = { id, ...d }; feitas++;
      } catch (e) { c.fotos[f] = { id, erro: 1 }; ruins++; if (ruins < 4) log(`keephead: ${f} não deu pra ler (${String(e.message).slice(0, 80)})`); }
    }
    if (!seco) grava(cache, JSON.stringify(c), path.dirname(cache));
  }
  let mudou = 0, imgs = 0;
  for (const p of soCache ? [] : lista) {            // --so-cache: olha as fotos sem tocar no HTML
    const html = fs.readFileSync(p, 'utf8'), novo = html.replace(RX, (tag) => { const a = acha(tag, p); if (!a) return tag; const n = marca(tag, c.fotos[nome(a)]); if (n !== tag) imgs++; return n; });
    if (novo !== html) { mudou++; if (!seco) grava(p, novo, path.dirname(cache)); }
  }
  const v = [...usadas].map((a) => c.fotos[nome(a)]).filter(Boolean), r = { paginas: lista.length, mudou, imgs, usadas: usadas.size, feitas, ruins, faltam: fila.length - feitas - ruins, rosto: v.filter((x) => x.pos).length, arte: v.filter((x) => x.arte).length, seg: Math.round((Date.now() - t0) / 1000) };
  log(`keephead: ${r.usadas} fotos em uso, ${r.feitas} olhadas agora, ${r.rosto} com rosto reposicionado, ${r.arte} artes inteiras, ${r.imgs} <img> em ${r.mudou} de ${r.paginas} páginas${seco ? ' (nada gravado)' : ''}${r.faltam ? `, ${r.faltam} pra próxima vez` : ''}${r.ruins ? `, ${r.ruins} ilegíveis` : ''}, ${r.seg}s`);
  return r;
}

const AJUDA = `keephead <pasta do site> --classe foto,mini     só as <img> dessas classes
keephead <pasta do site> --todas                 todas as <img> do próprio site

Use nas imagens que o CSS corta (object-fit: cover). Opções:
  --pasta /media/=../media   a URL /media/ fica nessa pasta do disco (pode repetir)
  --site https://exemplo.com trata as imagens com esse endereço como sendo daqui
  --sem-arte                 só rosto: não procura cartaz com texto
  --dias 30                  só olha foto dos últimos 30 dias
  --max-seg 90               para depois desse tempo; o que faltou fica pra próxima vez
  --cache arquivo.json       onde guardar o que já foi olhado (padrão: .keephead.json ao lado da pasta)
  --so-cache                 só olha as fotos, sem mexer no HTML
  --seco                     mostra a conta sem gravar nada`;

if (process.argv[1] && import.meta.url === new URL(`file://${fs.realpathSync(process.argv[1])}`).href) {
  const a = process.argv.slice(2), op = { pastas: [] }, erro = (m) => { console.error(m + '\n\n' + AJUDA); process.exit(2); };
  const valor = (i) => a[i + 1] === undefined || a[i + 1].startsWith('--') ? erro(`falta o valor de ${a[i]}`) : a[i + 1], num = (i) => { const n = Number(valor(i)); return Number.isFinite(n) && n >= 0 ? n : erro(`${a[i]} pede um número`); };
  if (!a.length || a.includes('--ajuda') || a.includes('--help')) { console.log(AJUDA); process.exit(a.length ? 0 : 2); }
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--classe') op.classes = valor(i++).split(',').map((s) => s.trim()).filter(Boolean); else if (a[i] === '--todas') op.todas = true;
    else if (a[i] === '--pasta') { const [u, ...r] = valor(i++).split('='); if (!r.length) erro('--pasta pede /url/=pasta'); op.pastas.push([u, path.resolve(r.join('='))]); }
    else if (a[i] === '--site') op.site = valor(i++); else if (a[i] === '--cache') op.cache = path.resolve(valor(i++));
    else if (a[i] === '--dias') op.dias = num(i++); else if (a[i] === '--max-seg') op.maxSeg = num(i++);
    else if (a[i] === '--sem-arte') op.arte = false; else if (a[i] === '--so-cache') op.soCache = true; else if (a[i] === '--seco') op.seco = true;
    else if (a[i].startsWith('--') || op.dist) erro(`não conheço ${a[i]}`); else op.dist = a[i];
  }
  if (!op.dist) erro('falta a pasta do site'); if (!op.classes && !op.todas) erro('diga quais imagens: --classe nome ou --todas');
  try { await roda(op); } catch (e) { console.log(`keephead: parou (${String(e.message).slice(0, 160)}), o site segue como estava`); }
}
