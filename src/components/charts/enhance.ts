/**
 * Progressive enhancement for charts rendered as static SVG.
 * Hover (mouse), tap (coarse pointers), and keyboard focus open a tooltip.
 * Toggles switch a pre-rendered variant or hide a series. With JS off, the
 * default variant is already the right picture and these controls stay hidden.
 */

interface Tip {
  title: string;
  rows: { dt: string; dd: string }[];
}

let pinnedMark: Element | null = null;
let pinnedChart: HTMLElement | null = null;

function esc(value: string) {
  return value.replace(/[&<>"']/g, (ch) => {
    const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return map[ch] ?? ch;
  });
}

function renderTip(tip: Tip) {
  const rows = tip.rows
    .map((row) => `<div><dt>${esc(row.dt)}</dt><dd>${esc(row.dd)}</dd></div>`)
    .join('');
  return `<p class="chart-tip-title">${esc(tip.title)}</p><dl>${rows}</dl>`;
}

function hideTip(chart: HTMLElement) {
  const tip = chart.querySelector<HTMLElement>('[data-chart-tooltip]');
  if (!tip) return;
  tip.hidden = true;
  tip.innerHTML = '';
}

function showTip(chart: HTMLElement, mark: Element) {
  const tip = chart.querySelector<HTMLElement>('[data-chart-tooltip]');
  const canvas = chart.querySelector<HTMLElement>('[data-chart-canvas]');
  if (!tip || !canvas) return;

  document.querySelectorAll<HTMLElement>('[data-chart]').forEach((other) => {
    if (other !== chart) hideTip(other);
  });

  let data: Tip | null = null;
  try {
    data = JSON.parse(mark.getAttribute('data-tip') || 'null') as Tip | null;
  } catch {
    return;
  }
  if (!data?.title) return;

  tip.innerHTML = renderTip(data);
  tip.hidden = false;

  const anchorEl = (mark.querySelector('.hit') as Element | null) ?? mark;
  const anchor = anchorEl.getBoundingClientRect();
  const root = canvas.getBoundingClientRect();
  const margin = 8;
  let left = anchor.left + anchor.width / 2 - root.left - tip.offsetWidth / 2;
  let top = anchor.top - root.top - tip.offsetHeight - 10;
  if (top < margin) top = anchor.bottom - root.top + 10;
  const maxLeft = Math.max(margin, root.width - tip.offsetWidth - margin);
  left = Math.min(Math.max(left, margin), maxLeft);
  const maxTop = root.height - tip.offsetHeight - margin;
  if (top > maxTop) top = Math.max(margin, maxTop);
  tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
}

function coarsePointer() {
  return window.matchMedia('(hover: none), (pointer: coarse)').matches;
}

function visibleMarks(chart: HTMLElement) {
  return [...chart.querySelectorAll<HTMLElement>('[data-mark]')].filter((mark) => {
    if (mark.style.display === 'none') return false;
    const hit = mark.querySelector('.hit') ?? mark;
    return hit.getClientRects().length > 0;
  });
}

function applyHide(chart: HTMLElement) {
  const hide = chart.dataset.hide ?? '';
  chart.querySelectorAll<HTMLElement>('[data-mark]').forEach((mark) => {
    const off = hide !== '' && mark.dataset.series === hide;
    mark.style.display = off ? 'none' : '';
  });
}

function applyOnly(chart: HTMLElement) {
  const only = chart.dataset.only ?? '';
  chart.querySelectorAll<HTMLElement>('[data-mark]').forEach((mark) => {
    mark.style.opacity = !only || mark.dataset.series === only ? '' : '0.22';
  });
}

function applyVariant(chart: HTMLElement) {
  const variants = [...chart.querySelectorAll<HTMLElement>('[data-variant]')];
  const ids = new Set(variants.map((el) => el.dataset.variant));
  if (ids.size < 2) {
    variants.forEach((el) => {
      el.style.display = '';
    });
    return;
  }
  const view = chart.dataset.view;
  variants.forEach((el) => {
    el.style.display = el.dataset.variant === view ? 'block' : 'none';
  });
}

function setup(chart: HTMLElement) {
  if (chart.dataset.chartReady === 'yes') return;
  chart.dataset.chartReady = 'yes';

  chart.querySelector<HTMLElement>('[data-chart-controls]')?.removeAttribute('hidden');

  chart.querySelectorAll<HTMLButtonElement>('[data-chart-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      chart.dataset.view = button.dataset.chartToggle ?? '';
      if (button.dataset.hide) chart.dataset.hide = button.dataset.hide;
      else delete chart.dataset.hide;
      chart.querySelectorAll<HTMLButtonElement>('[data-chart-toggle]').forEach((other) => {
        other.setAttribute('aria-pressed', String(other === button));
      });
      applyVariant(chart);
      applyHide(chart);
      pinnedMark = null;
      pinnedChart = null;
      hideTip(chart);
    });
  });

  chart.querySelectorAll<HTMLElement>('[data-legend]').forEach((item) => {
    item.tabIndex = 0;
    item.setAttribute('role', 'button');
    item.classList.add('is-interactive');
    item.setAttribute('aria-pressed', 'false');
    const activate = () => {
      const key = item.dataset.legend ?? '';
      const on = chart.dataset.only === key;
      chart.querySelectorAll<HTMLElement>('[data-legend]').forEach((other) => other.setAttribute('aria-pressed', 'false'));
      if (on) delete chart.dataset.only;
      else {
        chart.dataset.only = key;
        item.setAttribute('aria-pressed', 'true');
      }
      applyOnly(chart);
    };
    item.addEventListener('click', activate);
    item.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activate();
      }
    });
  });

  chart.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse' || coarsePointer() || pinnedMark) return;
    const mark = (event.target as Element | null)?.closest?.('[data-mark]');
    if (!mark || !chart.contains(mark)) return;
    showTip(chart, mark);
  });

  chart.addEventListener('pointerout', (event) => {
    if (event.pointerType !== 'mouse' || coarsePointer() || pinnedMark) return;
    const mark = (event.target as Element | null)?.closest?.('[data-mark]');
    if (!mark) return;
    const next = event.relatedTarget as Node | null;
    if (next && mark.contains(next)) return;
    hideTip(chart);
  });

  chart.addEventListener('click', (event) => {
    const mark = (event.target as Element | null)?.closest?.('[data-mark]');
    if (!mark || !chart.contains(mark)) return;
    event.stopPropagation();
    if (!coarsePointer()) return;
    if (pinnedMark === mark) {
      pinnedMark = null;
      pinnedChart = null;
      hideTip(chart);
      return;
    }
    pinnedMark = mark;
    pinnedChart = chart;
    showTip(chart, mark);
  });

  chart.addEventListener('focusin', (event) => {
    const mark = (event.target as Element | null)?.closest?.('[data-mark]');
    if (!mark || !chart.contains(mark)) return;
    showTip(chart, mark);
  });

  chart.addEventListener('focusout', (event) => {
    if (pinnedChart === chart && pinnedMark) return;
    const next = event.relatedTarget as Node | null;
    if (next && chart.contains(next)) return;
    hideTip(chart);
  });

  chart.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      pinnedMark = null;
      pinnedChart = null;
      hideTip(chart);
      return;
    }
    const mark = (event.target as Element | null)?.closest?.('[data-mark]');
    if (!mark) return;
    if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.key)) return;
    const marks = visibleMarks(chart);
    const index = marks.indexOf(mark as HTMLElement);
    if (index < 0) return;
    const dir = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
    const next = marks[(index + dir + marks.length) % marks.length];
    event.preventDefault();
    (next.querySelector<HTMLElement>('.hit') ?? next).focus();
  });
}

function boot() {
  document.querySelectorAll<HTMLElement>('[data-chart]').forEach(setup);
}

function onDocumentClick(event: MouseEvent) {
  const target = event.target as Element | null;
  if (target?.closest?.('[data-mark]')) return;
  pinnedMark = null;
  pinnedChart = null;
  document.querySelectorAll<HTMLElement>('[data-chart]').forEach(hideTip);
}

/** Idempotent. Safe to call from every chart on the page and after a view transition. */
export function installCharts() {
  const w = window as Window & { __npsCharts?: boolean };
  if (!w.__npsCharts) {
    w.__npsCharts = true;
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('astro:page-load', boot);
  }
  boot();
}
