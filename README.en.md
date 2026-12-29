# keephead

**Does your site cut people's heads off in photos? This fixes the crop after the build, without touching your code.**

![The same page before and after](exemplo/antes-depois.png)

*The baker does not exist (AI-made photo). Neither does the fair.*

With `object-fit: cover`, browsers crop from the center. A portrait photo in a landscape box becomes a neck and an apron. keephead goes once over the built folder, looks at each photo and writes on the `<img>` itself how it should fit:

- **Faces:** `object-position` at the point where the head is whole.
- **Posters, tables, notices:** shown whole, over a blurred copy of themselves.
- **Everything else:** untouched.

It works with anything that outputs a folder of HTML: Astro, Hugo, Eleventy, Jekyll. It runs on the CPU and sends no photo anywhere. Option names, messages and code comments are in Portuguese.

## Use

Node 20 or newer.

```bash
npm install -D github:Ppedro96/keephead
npx keephead dist --classe photo,thumb     # only <img> with these classes
npx keephead dist --todas                  # every local <img>
```

| Option | Meaning |
|---|---|
| `--pasta /media/=../media` | the `/media/` URL lives in another folder (repeatable) |
| `--site https://example.com` | treat images with this origin as local |
| `--sem-arte` | faces only, do not look for posters |
| `--dias 30` | only photos from the last 30 days |
| `--max-seg 90` | stop after this many seconds and continue next time |
| `--cache file.json` | where to keep results (default: `.keephead.json` next to the folder) |
| `--seco` | dry run |

Each photo takes 1 to 2.5 seconds, once. Keep `.keephead.json` between builds.

Errors become warnings and the exit code stays 0, so your site still ships. Running it again on the same photos changes no bytes. An `object-fit` or `object-position` you wrote in the image's `style` is respected.

## Results

702 photos from 20 news sites, in the 1,662 boxes the browser actually drew. 458 uses have a face and 138 are posters. *Cut face* means less than 85% of a head visible when it would have fit.

| | Cut faces | Made worse | Cut posters | Made worse |
|---|---|---|---|---|
| Center (browser default) | 38 | | 69 | |
| [smartcrop.js](https://github.com/jwagner/smartcrop.js) | 41 | 18 | 66 | 3 |
| [sharp](https://github.com/lovell/sharp) `attention` | 55 | 37 | 66 | 4 |
| **keephead** | **19** | 2 | **22** | 2 |

The benchmark is ours. Face ground truth came from a different detector (CenterFace), checked by eye. The photos belong to third parties and are not included. smartcrop and sharp look for contrast and color, not heads. Finding posters is the weak part: on held-out photos it found 10 of 17, with 2 false alarms.

## Limits

- Only `<img>` with `src` in the HTML and the file on disk. No CSS backgrounds, no images added by JavaScript, no CDN images.
- Faces from behind, in full profile or very small may be missed. Big hair may touch the edge.
- It writes to the `style` attribute, so a strict CSP will ignore it.
- Tested on Linux, not on Windows.

Models in `modelos/`: [YuNet](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet) (MIT) and the [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) text detector (Apache 2.0), converted by [RapidOCR](https://github.com/RapidAI/RapidOCR). Licenses are in the same folder. The rest is ours, [MIT](LICENSE).

Made at [Insight 360](https://insight360.marketing), São Paulo.
