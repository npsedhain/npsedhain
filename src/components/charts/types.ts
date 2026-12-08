/** Shared props for the SVG chart components in this folder. */

export interface TipRow {
  dt: string;
  dd: string;
}

/** Full-precision tooltip. Values are already formatted strings. */
export interface Tip {
  title: string;
  rows: TipRow[];
}

export interface LegendItem {
  /** Key into the swatch classes in charts.css (`accent`, `blue`, `slate`, `teal`, `plum`, `hollow`). */
  swatch: string;
  label: string;
  /** Diagonal stripe over the swatch, for “not 100%” or “$0” segments. */
  hatch?: boolean;
  /**
   * When set, the legend entry becomes a button that dims every mark whose
   * `series` is not this key. Use the same string as the mark’s `series`.
   */
  key?: string;
}

export interface ToggleSpec {
  id: string;
  label: string;
  /** Hide marks whose `series` equals this while the toggle is on. */
  hide?: string;
  /** Grouped bars: keep only these series ids. Omit to keep every series. */
  series?: string[];
}

export interface ChartTable {
  headers: string[];
  rows: string[][];
  /** Right-align these column indexes (numeric columns). */
  numeric?: number[];
}

export interface BarInput {
  series: string;
  swatch: string;
  tone?: 'solid' | 'hatch';
  value: number;
  /** Short label at the end of the bar, usually passes/trials. */
  endLabel: string;
  tip: Tip;
  aria: string;
}

export interface BarGroupInput {
  label: string;
  bars: BarInput[];
}

export interface ScatterPointInput {
  series: string;
  swatch: string;
  x: number;
  y: number;
  /** Draws the point larger. Router and oracle use this. */
  emphasis?: boolean;
  label?: string;
  /** First direction the label placer tries. */
  labelBias?: 'left' | 'right' | 'up' | 'down';
  tip: Tip;
  aria: string;
}

export interface StackSegmentInput {
  series: string;
  swatch: string;
  tone?: 'solid' | 'hatch';
  /** Segment width is this value (trials, in the cost-router post). */
  value: number;
  insideLabel?: string;
  tip: Tip;
  aria: string;
}

export interface StackRowInput {
  label: string;
  segments: StackSegmentInput[];
}
