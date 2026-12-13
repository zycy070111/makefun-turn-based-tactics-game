// Record render()'s draw calls for each ?shot= preset state, so
// tools/rasterize-shots.py can turn them into screenshots/*.jpg
// without a browser. The identical states open in a browser at
// game/index.html?shot=battle|forecast|boss|victory.
//
// render.js uses a small slice of canvas 2D (paths, arcs, ellipses,
// rects, text). The stub below flattens every path to polylines —
// arcs and ellipses are sampled — and logs each fill, stroke and
// text run with the style that was current when it was issued.

import { writeFileSync } from 'node:fs';
import { render } from '../game/src/render.js';
import { PRESETS } from '../game/src/presets.js';

function createRecorder() {
  const commands = [];
  let subpaths = [];
  let pen = null;

  const ctx = {
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1,
    font: '16px Verdana, sans-serif', textAlign: 'left',
    textBaseline: 'middle', globalAlpha: 1, lineCap: 'butt',

    beginPath() { subpaths = []; pen = null; },
    moveTo(x, y) { pen = [x, y]; subpaths.push([pen]); },
    lineTo(x, y) {
      if (!pen) return ctx.moveTo(x, y);
      pen = [x, y];
      subpaths[subpaths.length - 1].push(pen);
    },
    quadraticCurveTo(cx, cy, x, y) {
      const [sx, sy] = pen;
      for (let i = 1; i <= 16; i++) {
        const t = i / 16, u = 1 - t;
        ctx.lineTo(u * u * sx + 2 * u * t * cx + t * t * x,
          u * u * sy + 2 * u * t * cy + t * t * y);
      }
    },
    arc(x, y, r, start, end) {
      sample((a) => [x + r * Math.cos(a), y + r * Math.sin(a)], start, end);
    },
    ellipse(x, y, rx, ry, rotation, start, end) {
      const c = Math.cos(rotation), s = Math.sin(rotation);
      sample((a) => [
        x + rx * Math.cos(a) * c - ry * Math.sin(a) * s,
        y + rx * Math.cos(a) * s + ry * Math.sin(a) * c,
      ], start, end);
    },
    closePath() {
      const last = subpaths[subpaths.length - 1];
      if (last?.length) last.push(last[0]);
    },
    fill() { commands.push({ op: 'fill', path: subpaths, color: ctx.fillStyle, alpha: ctx.globalAlpha }); },
    stroke() {
      commands.push({
        op: 'stroke', path: subpaths, color: ctx.strokeStyle,
        width: ctx.lineWidth, alpha: ctx.globalAlpha,
      });
    },
    fillRect(x, y, w, h) {
      commands.push({
        op: 'fill', color: ctx.fillStyle, alpha: ctx.globalAlpha,
        path: [[[x, y], [x + w, y], [x + w, y + h], [x, y + h]]],
      });
    },
    strokeRect(x, y, w, h) {
      commands.push({
        op: 'stroke', color: ctx.strokeStyle, width: ctx.lineWidth, alpha: ctx.globalAlpha,
        path: [[[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]],
      });
    },
    fillText(s, x, y) {
      commands.push({
        op: 'text', s: String(s), x, y, font: ctx.font,
        color: ctx.fillStyle, align: ctx.textAlign, alpha: ctx.globalAlpha,
      });
    },
    measureText(s) {
      const size = parseFloat(ctx.font.match(/([\d.]+)px/)[1]);
      return { width: String(s).length * size * 0.58 };
    },
  };

  function sample(pointAt, start, end) {
    let stop = end;
    while (stop < start) stop += Math.PI * 2;
    if (stop - start > Math.PI * 2) stop = start + Math.PI * 2;
    const steps = Math.max(12, Math.ceil((stop - start) / 0.15));
    for (let i = 0; i <= steps; i++) {
      const [px, py] = pointAt(start + (stop - start) * i / steps);
      if (i === 0 && !pen) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }

  return { ctx, commands };
}

const SHOTS = [
  ['1-battle', 'battle'],
  ['2-forecast', 'forecast'],
  ['3-boss', 'boss'],
  ['4-victory', 'victory'],
];

for (const [file, name] of SHOTS) {
  const { ctx, commands } = createRecorder();
  render(ctx, PRESETS[name](), { time: 0.4 });
  writeFileSync(new URL('./' + file + '.json', import.meta.url), JSON.stringify(commands));
  console.log(file, commands.length, 'draw commands');
}
