# keephead

**Seu site corta a cabeça das pessoas nas fotos? Isto acerta o corte, depois do build, sem mexer no seu código.**

![A mesma página antes e depois](exemplo/antes-depois.png)

*A padeira não existe (foto feita por IA) e a feira também não. English: see [README.en.md](README.en.md).*

Site com `object-fit: cover` corta a foto pelo centro. Foto em pé numa caixa deitada vira pescoço e avental. O keephead passa uma vez pela pasta pronta do site, olha cada foto e escreve na própria `<img>` como ela deve ser encaixada:

- **Rosto:** `object-position` no ponto em que a cabeça fica inteira.
- **Cartaz, tabela, aviso:** aparece inteiro, com ele mesmo desfocado no fundo.
- **O resto:** não toca.

Funciona com qualquer gerador que solte uma pasta de HTML: Astro, Hugo, Eleventy, Jekyll. Roda no processador, sem placa de vídeo e sem mandar foto pra lugar nenhum.

## Usar

Node 20 ou mais novo.

```bash
npm install -D github:Ppedro96/keephead
npx keephead dist --classe foto,mini
```

No `package.json`, depois do build:

```json
"build": "astro build && keephead dist --classe foto,mini"
```

`--classe` recebe as classes das imagens que o seu CSS corta. Se forem todas, use `--todas`. Pra ver a conta sem gravar nada, `--seco`.

| Opção | O que faz |
|---|---|
| `--pasta /media/=../media` | a URL `/media/` fica em outra pasta do disco (pode repetir) |
| `--site https://exemplo.com` | trata as imagens com esse endereço como sendo daqui |
| `--sem-arte` | só rosto, sem procurar cartaz |
| `--dias 30` | só olha foto dos últimos 30 dias |
| `--max-seg 90` | para depois desse tempo; o que faltou fica pra próxima vez |
| `--cache arquivo.json` | onde guardar o que já foi olhado |

Cada foto leva de 1 a 2,5 segundos, uma vez só. O resultado fica no `.keephead.json`, ao lado da pasta do site. Guarde esse arquivo entre um build e outro (no CI, no cache).

## Garantias

- Erro vira aviso e sai com 0: o site publica como estava.
- Rodar de novo com as mesmas fotos não muda nenhum byte.
- `object-fit` ou `object-position` que você escreveu no `style` da imagem é respeitado.
- Não cria arquivo de imagem. O fundo desfocado são umas centenas de bytes dentro do HTML.
- Não reconhece ninguém. Acha onde tem rosto e onde tem texto, e guarda só o ponto de corte.

## Quanto acerta

702 fotos de 20 sites de notícia, nas 1.662 caixas que o navegador desenhou, no celular e no computador. São 458 usos com rosto e 138 com arte. *Rosto cortado* é cabeça com menos de 85% à vista quando caberia inteira.

| | Rosto cortado | Piorou | Arte cortada | Piorou |
|---|---|---|---|---|
| Centro (o padrão do navegador) | 38 | | 69 | |
| [smartcrop.js](https://github.com/jwagner/smartcrop.js) | 41 | 18 | 66 | 3 |
| [sharp](https://github.com/lovell/sharp) `attention` | 55 | 37 | 66 | 4 |
| **keephead** | **19** | 2 | **22** | 2 |

- A prova é nossa. O gabarito de rosto veio de outro detector (CenterFace), conferido no olho. As fotos são de terceiros e não estão aqui.
- smartcrop e sharp procuram contraste e cor, não cabeça. Foram feitos pra outra coisa.
- Achar cartaz é a parte mais fraca: nas fotos separadas só pra prova, pegou 10 de 17 e marcou 2 a mais. Cartaz com pouco texto e logotipo escapam, e ficam cortados no centro como antes.

## Como decide

**Rosto.** Se as cabeças vão de `a` até `b` e a caixa mais apertada mostra uma fração `c` da foto, a posição tem que ficar entre `(b-c)/(1-c)` e `a/(1-c)`. Quem serve na caixa mais apertada serve em todas, então basta um número por foto, igual no celular e no computador. Se o grupo não cabe, solta o rosto menor.

**Arte.** Duas linhas de texto ou mais, horizontais e inteiras dentro da imagem, somando 10% da área. Letra de carro, placa e roupa sai torta, e é isso que separa cartaz de foto. Na dúvida, é foto.

## Limites

- Só `<img>` com `src` no HTML. Não vê `background-image` do CSS nem imagem posta por JavaScript.
- Só arquivo que está no disco: imagem de CDN fica de fora.
- Rosto de costas, de perfil fechado ou muito pequeno pode não ser visto.
- Cabelo volumoso pode encostar na borda: ele acha o rosto e estima o resto da cabeça.
- Escreve no atributo `style`. Site com política de segurança (CSP) que proíbe estilo na tag vai ignorar.
- Testado em Linux. No Windows, não.

## Testar

```bash
npm install && npm test        # 23 testes, um deles derruba o programa no meio da gravação
```

## De onde veio

Nasceu na [Insight 360](https://insight360.marketing), pra site de notícia que recebe foto de todo tipo e não tem ninguém escolhendo o corte.

Os modelos em `modelos/` são de fora: [YuNet](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet) (MIT) pro rosto e o detector do [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) (Apache 2.0) pro texto, na conversão do [RapidOCR](https://github.com/RapidAI/RapidOCR). As licenças estão na mesma pasta. O resto do código é nosso, com [licença MIT](LICENSE).
