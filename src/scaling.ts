import './input.css';
import { enableRightDragZoom } from './chartZoom';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { DataZoomComponent, GridComponent, LegendComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsOption } from 'echarts';

echarts.use([LineChart, DataZoomComponent, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer]);

const INITIAL_ROWS = 100;
const rows: [string, string][] = Array.from({ length: INITIAL_ROWS }, () => ['', '']);
const visible = { Original: true, Scaled: true };

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error('Missing element: ' + id);
  return found as T;
}

const body = element<HTMLTableSectionElement>('scaling-body');
const dimensions = element<HTMLElement>('scaling-dimensions');
const sourceInput = element<HTMLInputElement>('source-carrier');
const targetInput = element<HTMLInputElement>('target-carrier');
const sourceUnit = element<HTMLSelectElement>('source-unit');
const targetUnit = element<HTMLSelectElement>('target-unit');
const notation = element<HTMLSelectElement>('scaling-notation');
const shiftValue = element<HTMLElement>('shift-value');
const ratioValue = element<HTMLElement>('ratio-value');
const error = element<HTMLElement>('frequency-error');
const copyStatus = element<HTMLElement>('copy-status');
const copyButton = element<HTMLButtonElement>('copy-scaled');
const empty = element<HTMLElement>('scaling-empty');
const chartElement = element<HTMLDivElement>('scaling-chart');
const chart = echarts.init(chartElement, undefined, { renderer: 'canvas' });

function parseNumber(value: string): number | null {
  const normalized = value.trim().replace(/\s/g, '').replace(',', '.');
  if (!normalized || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized)) return null;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

function formatNumber(value: number): string {
  if (notation.value === 'scientific') return value.toExponential(2);
  return new Intl.NumberFormat('en-US', { maximumSignificantDigits: 7 }).format(value);
}

function carrier(input: HTMLInputElement, unit: HTMLSelectElement): number | null {
  const value = parseNumber(input.value);
  const result = value === null ? null : value * Number(unit.value);
  return result !== null && Number.isFinite(result) && result > 0 ? result : null;
}

function shift(): number | null {
  const source = carrier(sourceInput, sourceUnit);
  const target = carrier(targetInput, targetUnit);
  if (source === null || target === null) {
    error.textContent = 'Enter positive source and target carrier frequencies.';
    shiftValue.textContent = '—';
    ratioValue.textContent = 'Valid frequencies required';
    return null;
  }
  error.textContent = '';
  const ratio = target / source;
  const value = 20 * Math.log10(ratio);
  shiftValue.textContent = (value >= 0 ? '+' : '') + value.toFixed(2) + ' dB';
  ratioValue.textContent = '×' + Number(ratio.toPrecision(5)) + ' carrier ratio';
  return value;
}

function appendRows(from: number): void {
  const fragment = document.createDocumentFragment();
  for (let row = from; row < rows.length; row++) {
    const tr = document.createElement('tr');
    const number = document.createElement('td');
    number.className = 'row-number';
    number.textContent = String(row + 1);
    tr.append(number);
    for (let column = 0; column < 2; column++) {
      const td = document.createElement('td');
      const input = document.createElement('input');
      input.type = 'text';
      input.inputMode = 'decimal';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.value = rows[row][column];
      input.dataset.row = String(row);
      input.dataset.column = String(column);
      input.setAttribute('aria-label', 'Row ' + (row + 1) + ', ' + (column === 0 ? 'offset in Hz' : 'original phase noise in dBc/Hz'));
      td.append(input);
      tr.append(td);
    }
    const resultCell = document.createElement('td');
    const result = document.createElement('output');
    result.className = 'scaled-value';
    resultCell.append(result);
    tr.append(resultCell);
    fragment.append(tr);
  }
  body.append(fragment);
  dimensions.textContent = rows.length + ' rows';
}

function validPoints(): [number, number][] {
  const data: [number, number][] = [];
  for (const row of rows) {
    const offset = parseNumber(row[0]);
    const noise = parseNumber(row[1]);
    if (offset !== null && offset > 0 && noise !== null) data.push([offset, noise]);
  }
  return data.sort((a, b) => a[0] - b[0]);
}

function render(): void {
  const delta = shift();
  Array.from(body.rows).forEach((tr, index) => {
    const offset = parseNumber(rows[index][0]);
    const noise = parseNumber(rows[index][1]);
    const output = tr.querySelector('output');
    if (output) output.textContent = delta !== null && offset !== null && offset > 0 && noise !== null ? (noise + delta).toFixed(3) : '';
  });
  const data = delta === null ? [] : validPoints();
  const scaled: [number, number][] = data.map(([offset, noise]) => [offset, noise + delta!]);
  empty.hidden = data.length > 0;
  copyButton.disabled = data.length === 0;

  const option: EChartsOption = {
    animationDuration: 220,
    color: ['#22d3ee', '#a78bfa'],
    backgroundColor: 'transparent',
    grid: { left: 46, right: 30, top: 65, bottom: 58, containLabel: true },
    legend: { top: 4, left: 8, selectedMode: true, selected: visible, textStyle: { color: '#cbd5e1', fontSize: 13 }, data: data.length ? ['Original', 'Scaled'] : [] },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross', lineStyle: { color: '#64748b', type: 'dashed' }, label: { backgroundColor: '#26384e', formatter: params => formatNumber(Number(params.value)) } },
      backgroundColor: '#17263b', borderColor: '#3b526d', textStyle: { color: '#e2e8f0' },
      formatter: (raw: unknown) => {
        const items = (Array.isArray(raw) ? raw : [raw]) as { marker: string; seriesName: string; value: [number, number] }[];
        if (!items.length || !Array.isArray(items[0].value)) return '';
        return ['<strong>' + formatNumber(items[0].value[0]) + ' Hz</strong>', ...items.map(item => item.marker + ' ' + item.seriesName + ': <strong>' + formatNumber(item.value[1]) + ' dBc/Hz</strong>')].join('<br/>');
      }
    },
    xAxis: {
      type: 'log', logBase: 10, name: 'Offset frequency (Hz)', nameLocation: 'middle', nameGap: 35,
      nameTextStyle: { color: '#94a3b8', fontSize: 12 }, axisLine: { lineStyle: { color: '#476079' } },
      axisLabel: { color: '#94a3b8', formatter: (value: number) => formatNumber(value) },
      splitLine: { lineStyle: { color: '#25364b', type: 'dashed' } },
      minorTick: { show: true }, minorSplitLine: { show: true, lineStyle: { color: '#1c2a3c' } }
    },
    yAxis: {
      type: 'value', scale: true, name: 'Phase noise (dBc/Hz)', nameLocation: 'middle', nameRotate: 90, nameGap: 52,
      nameTextStyle: { color: '#94a3b8', fontSize: 12 },
      axisLabel: { color: '#94a3b8', formatter: (value: number) => formatNumber(value) },
      splitLine: { lineStyle: { color: '#25364b', type: 'dashed' } }
    },
    dataZoom: [
      { type: 'inside', xAxisIndex: 0, filterMode: 'none', moveOnMouseMove: false, moveOnMouseWheel: false },
      { type: 'inside', yAxisIndex: 0, filterMode: 'none', zoomOnMouseWheel: false, moveOnMouseMove: false, moveOnMouseWheel: false }
    ],
    series: [
      { name: 'Original', type: 'line', data, symbol: 'circle', symbolSize: 6, showSymbol: true, lineStyle: { width: 2.5 }, itemStyle: { color: '#22d3ee' } },
      { name: 'Scaled', type: 'line', data: scaled, symbol: 'circle', symbolSize: 6, showSymbol: true, lineStyle: { width: 2.5 }, itemStyle: { color: '#a78bfa' } }
    ]
  };
  chart.setOption(option, { notMerge: true });
}

let updateTimer: number | undefined;
function queueRender(): void {
  window.clearTimeout(updateTimer);
  updateTimer = window.setTimeout(render, 100);
}

body.addEventListener('input', event => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;
  const row = Number(input.dataset.row);
  const column = Number(input.dataset.column);
  if (!Number.isInteger(row) || !Number.isInteger(column) || !rows[row] || column < 0 || column > 1) return;
  rows[row][column] = input.value;
  copyStatus.textContent = '';
  queueRender();
});

body.addEventListener('paste', event => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return;
  const text = event.clipboardData?.getData('text/plain');
  if (!text) return;
  const lines = text.replace(/\r/g, '').replace(/\n$/, '').split('\n');
  if (lines.length === 1 && !/[\t;\s]+/.test(lines[0].trim())) return;
  event.preventDefault();
  const parsed = lines.map(line => line.includes('\t') ? line.split('\t') : line.includes(';') ? line.split(';') : line.trim().split(/\s+/));
  const startRow = Number(target.dataset.row);
  const startColumn = Number(target.dataset.column);
  const needed = startRow + parsed.length;
  if (needed > rows.length) {
    const from = rows.length;
    while (rows.length < needed) rows.push(['', '']);
    appendRows(from);
  }
  parsed.forEach((values, rowOffset) => values.forEach((value, columnOffset) => {
    const column = startColumn + columnOffset;
    if (column > 1) return;
    const row = startRow + rowOffset;
    rows[row][column] = value.trim();
    const input = body.rows[row]?.cells[column + 1]?.querySelector('input');
    if (input) input.value = rows[row][column];
  }));
  copyStatus.textContent = '';
  render();
});

element<HTMLButtonElement>('scaling-add-rows').addEventListener('click', () => {
  const from = rows.length;
  for (let index = 0; index < INITIAL_ROWS; index++) rows.push(['', '']);
  appendRows(from);
});
element<HTMLButtonElement>('scaling-clear').addEventListener('click', () => {
  rows.forEach(row => { row[0] = ''; row[1] = ''; });
  body.querySelectorAll('input').forEach(input => { input.value = ''; });
  copyStatus.textContent = '';
  render();
});

copyButton.addEventListener('click', async () => {
  const delta = shift();
  if (delta === null) return;
  const text = validPoints().map(([offset, noise]) => offset + '\t' + Number((noise + delta).toPrecision(12))).join('\n');
  if (!text) return;
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
    else {
      const temporary = document.createElement('textarea');
      temporary.value = text;
      temporary.style.position = 'fixed';
      temporary.style.opacity = '0';
      document.body.append(temporary);
      temporary.select();
      const copied = document.execCommand('copy');
      temporary.remove();
      if (!copied) throw new Error('Copy failed');
    }
    copyStatus.textContent = 'Scaled offset and dBc/Hz values copied.';
  } catch {
    copyStatus.textContent = 'Copy failed. Select and copy the values from the table.';
  }
});

[sourceInput, targetInput].forEach(input => input.addEventListener('input', render));
[sourceUnit, targetUnit, notation].forEach(select => select.addEventListener('change', render));
element<HTMLButtonElement>('scaling-reset-zoom').addEventListener('click', render);
chart.on('legendselectchanged', raw => {
  const event = raw as { name: 'Original' | 'Scaled'; selected: Record<string, boolean> };
  visible[event.name] = event.selected[event.name] !== false;
});
enableRightDragZoom(chart, chartElement);
new ResizeObserver(() => chart.resize()).observe(chartElement);
window.addEventListener('resize', () => chart.resize());
element<HTMLElement>('year').textContent = String(new Date().getFullYear());
appendRows(0);
render();
