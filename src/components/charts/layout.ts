import type { BarGroupInput, ScatterPointInput, StackRowInput, Tip } from './types';

export interface MarkGeom {
  series: string;
  swatch: string;
  tone: 'solid' | 'hatch';
  x: number;
  y: number;
  w: number;
  h: number;
  tip: Tip;
  aria: string;
}

export interface GroupedBarMark extends MarkGeom {
  endLabel: string;
  endX: number;
  endY: number;
  hitX: number;
  hitY: number;
  hitW: number;
  hitH: number;
}

export interface GroupedBarLayout {
  width: number;
  height: number;
  font: number;
  groups: {
    label: string;
    labelX: number;
    labelY: number;
    anchor: 'start' | 'end';
    bars: GroupedBarMark[];
  }[];
  ticks: { x: number; y: number; label: string }[];
  grids: { x: number; y1: number; y2: number }[];
  axis: { x1: number; x2: number; y: number };
  xLabel: { x: number; y: number; text: string };
}

export interface ScatterMark {
  series: string;
  swatch: string;
  cx: number;
  cy: number;
  r: number;
  hitR: number;
  tip: Tip;
  aria: string;
  label?: {
    x: number;
    y: number;
    text: string;
    anchor: 'start' | 'end' | 'middle';
    leader: boolean;
  };
}

export interface ScatterLayout {
  width: number;
  height: number;
  font: number;
  marks: ScatterMark[];
  xTicks: { x: number; y: number; label: string }[];
  yTicks: { x: number; y: number; label: string }[];
  xGrids: { x: number; y1: number; y2: number }[];
  yGrids: { y: number; x1: number; x2: number }[];
  xAxis: { x1: number; x2: number; y: number };
  yAxis: { x: number; y1: number; y2: number };
  xLabel: { x: number; y: number; text: string };
  yLabel: { x: number; y: number; text: string };
}

export interface StackMark extends MarkGeom {
  inside?: { x: number; y: number; w: number; h: number; text: string };
  hitX: number;
  hitY: number;
  hitW: number;
  hitH: number;
}

export interface StackedLayout {
  width: number;
  height: number;
  font: number;
  rows: {
    label: string;
    labelX: number;
    labelY: number;
    anchor: 'start' | 'end';
    segments: StackMark[];
  }[];
  ticks: { x: number; y: number; label: string }[];
  grids: { x: number; y1: number; y2: number }[];
  axis: { x1: number; x2: number; y: number };
  xLabel: { x: number; y: number; text: string };
}

export type ChartSize = 'wide' | 'narrow';

interface Tick {
  value: number;
  label: string;
}

function scale(value: number, max: number, width: number) {
  if (max <= 0) return 0;
  return (value / max) * width;
}

function textWidth(text: string, font: number) {
  return text.length * font * 0.62;
}

export function layoutGroupedBars(opts: {
  groups: BarGroupInput[];
  size: ChartSize;
  xMax: number;
  xTicks: Tick[];
  xLabel: string;
  /** Keep bars whose series is in this list. Omit to keep them all. */
  series?: string[];
}): GroupedBarLayout {
  const { size, xMax, xTicks, xLabel } = opts;
  const narrow = size === 'narrow';
  const font = narrow ? 14 : 12;
  const groups = opts.groups
    .map((group) => ({
      ...group,
      bars: opts.series ? group.bars.filter((bar) => opts.series!.includes(bar.series)) : group.bars,
    }))
    .filter((group) => group.bars.length > 0);

  const width = narrow ? 340 : 680;
  const pad = narrow
    ? { top: 4, right: 56, bottom: 40, left: 4 }
    : { top: 8, right: 64, bottom: 44, left: 158 };
  const barH = narrow ? 18 : 15;
  const barGap = 6;
  const groupGap = narrow ? 16 : 20;
  const nameH = narrow ? font + 8 : 0;

  const plotX = pad.left;
  const plotW = width - pad.left - pad.right;
  let cursor = pad.top;
  const laidGroups: GroupedBarLayout['groups'] = [];

  for (const group of groups) {
    const labelY = narrow ? cursor + font : 0;
    if (narrow) cursor += nameH;
    const barsTop = cursor;
    const bars: GroupedBarMark[] = group.bars.map((bar, i) => {
      const y = barsTop + i * (barH + barGap);
      const w = bar.value <= 0 ? 2 : Math.max(2, scale(bar.value, xMax, plotW));
      const endX = plotX + w + 6;
      const endY = y + barH / 2 + font * 0.32;
      return {
        series: bar.series,
        swatch: bar.swatch,
        tone: bar.tone ?? 'solid',
        x: plotX,
        y,
        w,
        h: barH,
        endLabel: bar.endLabel,
        endX,
        endY,
        hitX: plotX,
        hitY: y - 2,
        hitW: Math.max(w + textWidth(bar.endLabel, font) + 10, 44),
        hitH: barH + 4,
        tip: bar.tip,
        aria: bar.aria,
      };
    });
    const barsBottom = barsTop + group.bars.length * barH + (group.bars.length - 1) * barGap;
    laidGroups.push({
      label: group.label,
      labelX: narrow ? plotX : plotX - 10,
      labelY: narrow ? labelY : (barsTop + barsBottom) / 2 + font * 0.32,
      anchor: narrow ? 'start' : 'end',
      bars,
    });
    cursor = barsBottom + groupGap;
  }

  const plotBottom = cursor - groupGap;
  const axisY = plotBottom;
  const height = axisY + pad.bottom;
  const ticks = xTicks.map((tick) => ({
    x: plotX + scale(tick.value, xMax, plotW),
    y: axisY + 16,
    label: tick.label,
  }));

  return {
    width,
    height,
    font,
    groups: laidGroups,
    ticks,
    grids: ticks.map((tick) => ({ x: tick.x, y1: pad.top, y2: axisY })),
    axis: { x1: plotX, x2: plotX + plotW, y: axisY },
    xLabel: { x: plotX + plotW / 2, y: height - 8, text: xLabel },
  };
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function overlaps(a: Box, b: Box, pad = 0) {
  return a.x - pad < b.x + b.w && a.x + a.w + pad > b.x && a.y - pad < b.y + b.h && a.y + a.h + pad > b.y;
}

function inside(box: Box, bounds: Box) {
  return box.x >= bounds.x && box.x + box.w <= bounds.x + bounds.w && box.y >= bounds.y && box.y + box.h <= bounds.y + bounds.h;
}

type Anchor = 'start' | 'end' | 'middle';

function placeLabels(
  items: { x: number; y: number; text: string; bias?: ScatterPointInput['labelBias']; r: number }[],
  bounds: Box,
  font: number,
) {
  const gap = 8;
  const placed: Box[] = [];
  const order = items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => crowd(b.item, items) - crowd(a.item, items));
  const out: ({ x: number; y: number; anchor: Anchor; leader: boolean } | undefined)[] = [];

  for (const { item, index } of order) {
    if (!item.text) {
      out[index] = undefined;
      continue;
    }
    const w = textWidth(item.text, font);
    const h = font + 2;
    const shifts = [0, h + 2, -(h + 2), 2 * (h + 2), -2 * (h + 2), 3 * (h + 2), -3 * (h + 2)];
    const options: { x: number; y: number; anchor: Anchor; name: string }[] = [];
    for (const dy of shifts) {
      options.push({ name: 'right', x: item.x + item.r + gap, y: item.y + font * 0.32 + dy, anchor: 'start' });
      options.push({ name: 'left', x: item.x - item.r - gap, y: item.y + font * 0.32 + dy, anchor: 'end' });
    }
    options.push({ name: 'up', x: item.x, y: item.y - item.r - gap, anchor: 'middle' });
    options.push({ name: 'down', x: item.x, y: item.y + item.r + gap + font, anchor: 'middle' });
    if (item.bias) {
      options.sort((a, b) => Number(b.name === item.bias) - Number(a.name === item.bias) || a.y - b.y);
    }

    const toBox = (o: { x: number; y: number; anchor: Anchor }): Box => {
      const left = o.anchor === 'end' ? o.x - w : o.anchor === 'middle' ? o.x - w / 2 : o.x;
      return { x: left, y: o.y - font, w, h };
    };
    const pointBox = (other: { x: number; y: number; r: number }): Box => ({
      x: other.x - other.r - 2,
      y: other.y - other.r - 2,
      w: (other.r + 2) * 2,
      h: (other.r + 2) * 2,
    });

    let chosen = options[0];
    let best = Number.POSITIVE_INFINITY;
    for (const option of options) {
      const next = toBox(option);
      let score = inside(next, bounds) ? 0 : 80;
      if (items.some((other) => overlaps(next, pointBox(other)))) score += 60;
      if (placed.some((prev) => overlaps(next, prev, 3))) score += 40;
      score += Math.hypot(next.x + next.w / 2 - item.x, next.y + next.h / 2 - item.y) * 0.02;
      if (item.bias && option.name !== item.bias) score += 4;
      if (score < best) {
        best = score;
        chosen = option;
        if (score < 1) break;
      }
    }
    const box = toBox(chosen);
    placed.push(box);
    // A leader only when the label is not sitting on the point's midline.
    // Adjacent left/right labels are close enough to read without a line.
    const centered = Math.abs(chosen.y - (item.y + font * 0.32)) < 1;
    out[index] = { x: chosen.x, y: chosen.y, anchor: chosen.anchor, leader: !centered };
  }

  return out;
}

function crowd(item: { x: number; y: number }, all: { x: number; y: number }[]) {
  return all.reduce((sum, other) => {
    if (other === item) return sum;
    const d = Math.hypot(item.x - other.x, item.y - other.y);
    return sum + (d < 90 ? 90 - d : 0);
  }, 0);
}

export function layoutScatter(opts: {
  points: ScatterPointInput[];
  size: ChartSize;
  xDomain: [number, number];
  yDomain: [number, number];
  xTicks: Tick[];
  yTicks: Tick[];
  xLabel: string;
  yLabel: string;
}): ScatterLayout {
  const narrow = opts.size === 'narrow';
  const font = narrow ? 13 : 12;
  const width = narrow ? 340 : 680;
  const height = narrow ? 500 : 440;
  const pad = narrow
    ? { top: 22, right: 36, bottom: 44, left: 54 }
    : { top: 22, right: 28, bottom: 48, left: 64 };
  const plot = {
    x: pad.left,
    y: pad.top,
    w: width - pad.left - pad.right,
    h: height - pad.top - pad.bottom,
  };
  const [x0, x1] = opts.xDomain;
  const [y0, y1] = opts.yDomain;
  const sx = (v: number) => plot.x + ((v - x0) / (x1 - x0 || 1)) * plot.w;
  const sy = (v: number) => plot.y + plot.h - ((v - y0) / (y1 - y0 || 1)) * plot.h;

  const prelim = opts.points.map((point) => {
    const r = narrow ? (point.emphasis ? 8 : 6.5) : point.emphasis ? 7 : 5.5;
    return {
      point,
      cx: sx(point.x),
      cy: sy(point.y),
      r,
      hitR: narrow ? 18 : 14,
    };
  });

  const labels = placeLabels(
    prelim.map((p) => ({
      x: p.cx,
      y: p.cy,
      text: p.point.label ?? '',
      bias: p.point.labelBias,
      r: p.r,
    })),
    { x: plot.x + 2, y: 4, w: width - plot.x - 6, h: plot.y + plot.h - 6 },
    font,
  );

  const axisY = plot.y + plot.h;
  return {
    width,
    height,
    font,
    marks: prelim.map((p, i) => ({
      series: p.point.series,
      swatch: p.point.swatch,
      cx: p.cx,
      cy: p.cy,
      r: p.r,
      hitR: p.hitR,
      tip: p.point.tip,
      aria: p.point.aria,
      label: p.point.label && labels[i] ? { ...labels[i], text: p.point.label } : undefined,
    })),
    xTicks: opts.xTicks.map((tick) => ({ x: sx(tick.value), y: axisY + 16, label: tick.label })),
    yTicks: opts.yTicks.map((tick) => ({ x: plot.x - 8, y: sy(tick.value) + font * 0.32, label: tick.label })),
    xGrids: opts.xTicks.map((tick) => ({ x: sx(tick.value), y1: plot.y, y2: axisY })),
    yGrids: opts.yTicks.map((tick) => ({ y: sy(tick.value), x1: plot.x, x2: plot.x + plot.w })),
    xAxis: { x1: plot.x, x2: plot.x + plot.w, y: axisY },
    yAxis: { x: plot.x, y1: plot.y, y2: axisY },
    xLabel: { x: plot.x + plot.w / 2, y: height - 8, text: opts.xLabel },
    yLabel: { x: narrow ? 13 : 16, y: plot.y + plot.h / 2, text: opts.yLabel },
  };
}

export function layoutStacked(opts: {
  rows: StackRowInput[];
  size: ChartSize;
  xMax: number;
  xTicks: Tick[];
  xLabel: string;
}): StackedLayout {
  const narrow = opts.size === 'narrow';
  const font = narrow ? 13 : 12;
  const width = narrow ? 340 : 680;
  const pad = narrow
    ? { top: 4, right: 8, bottom: 40, left: 4 }
    : { top: 8, right: 16, bottom: 44, left: 172 };
  const barH = narrow ? 30 : 32;
  const groupGap = narrow ? 14 : 18;
  const nameH = narrow ? font + 8 : 0;
  const plotX = pad.left;
  const plotW = width - pad.left - pad.right;

  let cursor = pad.top;
  const rows: StackedLayout['rows'] = [];

  for (const row of opts.rows) {
    const labelY = narrow ? cursor + font : 0;
    if (narrow) cursor += nameH;
    const y = cursor;
    let x = plotX;
    const segments: StackMark[] = row.segments.map((seg) => {
      const w = seg.value <= 0 ? 2 : Math.max(2, scale(seg.value, opts.xMax, plotW));
      const mark: StackMark = {
        series: seg.series,
        swatch: seg.swatch,
        tone: seg.tone ?? 'solid',
        x,
        y,
        w,
        h: barH,
        tip: seg.tip,
        aria: seg.aria,
        hitX: x,
        hitY: y,
        hitW: Math.max(w, 28),
        hitH: barH,
      };
      if (seg.insideLabel) {
        const pillW = textWidth(seg.insideLabel, font - 1) + 12;
        if (pillW + 8 <= w) {
          mark.inside = {
            x: x + w / 2,
            y: y + barH / 2,
            w: pillW,
            h: font + 4,
            text: seg.insideLabel,
          };
        }
      }
      x += w;
      return mark;
    });
    rows.push({
      label: row.label,
      labelX: narrow ? plotX : plotX - 10,
      labelY: narrow ? labelY : y + barH / 2 + font * 0.32,
      anchor: narrow ? 'start' : 'end',
      segments,
    });
    cursor = y + barH + groupGap;
  }

  const axisY = cursor - groupGap;
  const height = axisY + pad.bottom;
  const ticks = opts.xTicks.map((tick) => ({
    x: plotX + scale(tick.value, opts.xMax, plotW),
    y: axisY + 16,
    label: tick.label,
  }));

  return {
    width,
    height,
    font,
    rows,
    ticks,
    grids: ticks.map((tick) => ({ x: tick.x, y1: pad.top, y2: axisY })),
    axis: { x1: plotX, x2: plotX + plotW, y: axisY },
    xLabel: { x: plotX + plotW / 2, y: height - 8, text: opts.xLabel },
  };
}
