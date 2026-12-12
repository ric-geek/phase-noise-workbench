import './input.css';
import { enableRightDragZoom } from './chartZoom';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { DataZoomComponent, GridComponent, LegendComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsOption } from 'echarts';

echarts.use([LineChart, DataZoomComponent, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer]);

const INITIAL_ROWS = 100;
const palette = ['#22d3ee', '#a78bfa', '#fbbf24', '#4ade80', '#fb7185', '#60a5fa', '#f472b6'];
function defaultTraceColor(index: number): string {
  if (index < palette.length) return palette[index];
  const hue = (index * 137.508 + 20) % 360;
  const saturation = 0.78;
  const lightness = [0.58, 0.66, 0.72][index % 3];
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const segment = hue / 60;
  const secondary = chroma * (1 - Math.abs(segment % 2 - 1));
  const [r, g, b] = segment < 1 ? [chroma, secondary, 0] : segment < 2 ? [secondary, chroma, 0] : segment < 3 ? [0, chroma, secondary] : segment < 4 ? [0, secondary, chroma] : segment < 5 ? [secondary, 0, chroma] : [chroma, 0, secondary];
  const offset = lightness - chroma / 2;
  return '#' + [r, g, b].map(channel => Math.round((channel + offset) * 255).toString(16).padStart(2, '0')).join('');
}
const headers: string[] = ['Offset [Hz]', 'Trace 1 [dBc/Hz]'];
const traceVisibility: boolean[] = [true];
const traceColors: string[] = [defaultTraceColor(0)];
let legendNames: string[] = [];
const cells: string[][] = Array.from({ length: INITIAL_ROWS }, () => ['', '']);

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error('Missing element: ' + id);
  return found as T;
}

const head = element<HTMLTableSectionElement>('table-head');
const body = element<HTMLTableSectionElement>('table-body');
const dimensions = element<HTMLElement>('table-dimensions');
const empty = element<HTMLElement>('empty-chart');
const notation = element<HTMLSelectElement>('notation');
const removeColumnSelect = element<HTMLSelectElement>('remove-column-select');
const removeColumnButton = element<HTMLButtonElement>('remove-column');
const traceColorInput = element<HTMLInputElement>('trace-color');
const integrationRange = element<HTMLSelectElement>('integration-range');
const integrationUnit = element<HTMLSelectElement>('integration-unit');
const rangeStart = element<HTMLInputElement>('range-start');
const rangeEnd = element<HTMLInputElement>('range-end');
const carrierFrequency = element<HTMLInputElement>('carrier-frequency');
const integrationMessage = element<HTMLElement>('integration-message');
const integrationResults = element<HTMLElement>('integration-results');
const chartElement = element<HTMLDivElement>('chart');
const chart = echarts.init(chartElement, undefined, { renderer: 'canvas' });

function updateDimensions(): void {
  dimensions.textContent = cells.length + (cells.length === 1 ? ' row · ' : ' rows · ') + headers.length + (headers.length === 1 ? ' column' : ' columns');
}

function makeInput(row: number, column: number): HTMLInputElement {
  const input = document.createElement('input');
  input.type = 'text';
  input.inputMode = 'decimal';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.value = cells[row][column] ?? '';
  input.dataset.row = String(row);
  input.dataset.column = String(column);
  input.setAttribute('aria-label', 'Row ' + (row + 1) + ', ' + headers[column]);
  return input;
}

function appendRows(from: number): void {
  const fragment = document.createDocumentFragment();
  for (let row = from; row < cells.length; row++) {
    const tr = document.createElement('tr');
    const number = document.createElement('td');
    number.className = 'row-number';
    number.textContent = String(row + 1);
    tr.append(number);
    for (let column = 0; column < headers.length; column++) {
      const td = document.createElement('td');
      td.append(makeInput(row, column));
      tr.append(td);
    }
    fragment.append(tr);
  }
  body.append(fragment);
  updateDimensions();
}

function renderHeaders(): void {
  const tr = document.createElement('tr');
  const corner = document.createElement('th');
  corner.className = 'row-number';
  corner.scope = 'col';
  corner.textContent = '#';
  tr.append(corner);
  headers.forEach((name, column) => {
    const th = document.createElement('th');
    th.scope = 'col';
    const input = document.createElement('input');
    input.type = 'text';
    input.value = name;
    input.dataset.header = String(column);
    input.setAttribute('aria-label', column === 0 ? 'Frequency header' : 'Trace ' + column + ' name');
    th.append(input);
    tr.append(th);
  });
  head.replaceChildren(tr);
  renderRemoveOptions();
}

function renderRemoveOptions(): void {
  const selected = removeColumnSelect.value;
  removeColumnSelect.replaceChildren();
  headers.slice(1).forEach((name, index) => {
    const option = document.createElement('option');
    option.value = String(index + 1);
    option.textContent = name.trim() || 'Trace ' + (index + 1);
    removeColumnSelect.append(option);
  });
  if (headers.slice(1).some((_, index) => String(index + 1) === selected)) removeColumnSelect.value = selected;
  removeColumnSelect.disabled = headers.length === 1;
  removeColumnButton.disabled = headers.length === 1;
  updateColorPicker();
}

function updateColorPicker(): void {
  const column = Number(removeColumnSelect.value);
  traceColorInput.disabled = !Number.isInteger(column) || column < 1 || column >= headers.length;
  traceColorInput.value = traceColors[column - 1] ?? defaultTraceColor(0);
}

function removeColumn(): void {
  const column = Number(removeColumnSelect.value);
  if (!Number.isInteger(column) || column < 1 || column >= headers.length) return;
  headers.splice(column, 1);
  traceVisibility.splice(column - 1, 1);
  traceColors.splice(column - 1, 1);
  cells.forEach(row => row.splice(column, 1));
  body.replaceChildren();
  renderHeaders();
  appendRows(0);
  updateChart();
}

function addColumns(count = 1): void {
  const previous = headers.length;
  for (let index = 0; index < count; index++) {
    headers.push('Trace ' + (previous + index) + ' [dBc/Hz]');
    traceVisibility.push(true);
    traceColors.push(defaultTraceColor(previous + index - 1));
  }
  for (const row of cells) {
    for (let index = 0; index < count; index++) row.push('');
  }
  renderHeaders();
  Array.from(body.rows).forEach((tr, row) => {
    for (let column = previous; column < headers.length; column++) {
      const td = document.createElement('td');
      td.append(makeInput(row, column));
      tr.append(td);
    }
  });
  updateDimensions();
  updateChart();
}

function addRows(count = INITIAL_ROWS): void {
  const from = cells.length;
  for (let index = 0; index < count; index++) cells.push(Array(headers.length).fill(''));
  appendRows(from);
}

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

function curveData(column: number): [number, number][] {
  const data: [number, number][] = [];
  for (const row of cells) {
    const frequency = parseNumber(row[0] ?? '');
    const noise = parseNumber(row[column] ?? '');
    if (frequency !== null && frequency > 0 && noise !== null) data.push([frequency, noise]);
  }
  return data.sort((a, b) => a[0] - b[0]);
}

function integratedPower(data: [number, number][], start: number, end: number): number {
  let sum = 0;
  for (let index = 1; index < data.length; index++) {
    const [f0, l0] = data[index - 1];
    const [f1, l1] = data[index];
    if (f1 <= f0 || f1 <= start || f0 >= end) continue;
    const a = Math.max(f0, start);
    const b = Math.min(f1, end);
    if (b <= a) continue;
    const slope = (l1 - l0) / (10 * Math.log10(f1 / f0));
    const powerAtA = Math.pow(10, l0 / 10) * Math.pow(a / f0, slope);
    const exponent = slope + 1;
    const logRatio = Math.log(b / a);
    sum += powerAtA * a * (Math.abs(exponent) < 1e-9 ? logRatio : Math.expm1(exponent * logRatio) / exponent);
  }
  return sum;
}

function updateIntegration(): void {
  integrationResults.replaceChildren();
  const resultColumns = Math.max(3, Math.ceil((headers.length - 1) / 6) * 3);
  integrationResults.style.gridTemplateColumns = 'repeat(' + resultColumns + ', minmax(260px, 1fr))';
  integrationResults.style.minWidth = resultColumns * 260 + (resultColumns - 1) * 8 + 'px';
  integrationMessage.textContent = '';
  const custom = integrationRange.value === 'custom';
  const start = custom ? parseNumber(rangeStart.value) : null;
  const end = custom ? parseNumber(rangeEnd.value) : null;
  if (custom && (start === null || end === null || start <= 0 || end <= start)) {
    integrationMessage.textContent = 'Enter positive start and end offsets, with the end greater than the start.';
    return;
  }
  const carrier = parseNumber(carrierFrequency.value);
  if (integrationUnit.value === 'seconds' && (carrier === null || carrier <= 0)) {
    integrationMessage.textContent = 'Enter a positive carrier frequency to calculate the result in seconds.';
    return;
  }
  if (headers.length === 1) {
    integrationMessage.textContent = 'Add a dBc/Hz column to calculate integrated phase noise.';
    return;
  }
  headers.slice(1).forEach((name, index) => {
    const data = curveData(index + 1);
    const card = document.createElement('article');
    card.className = 'result-card';
    card.style.gridColumn = String(Math.floor(index / 6) * 3 + index % 3 + 1);
    card.style.gridRow = String(Math.floor((index % 6) / 3) + 1);
    const heading = document.createElement('h3');
    heading.className = 'truncate text-[13px] font-semibold text-slate-300';
    heading.textContent = name.trim() || 'Trace ' + (index + 1);
    const value = document.createElement('p');
    value.className = 'font-mono text-[15px] font-semibold text-cyan-200';
    const detail = document.createElement('p');
    detail.className = 'text-xs leading-5 text-slate-400';
    if (data.length < 2) {
      value.textContent = '—';
      detail.textContent = 'At least two valid points are required.';
    } else {
      const effectiveStart = Math.max(data[0][0], start ?? data[0][0]);
      const effectiveEnd = Math.min(data[data.length - 1][0], end ?? data[data.length - 1][0]);
      const power = effectiveEnd > effectiveStart ? integratedPower(data, effectiveStart, effectiveEnd) : 0;
      if (!(power > 0) || !Number.isFinite(power)) {
        value.textContent = '—';
        detail.textContent = 'No valid segment in the selected range.';
      } else {
        const phaseRadians = Math.sqrt(2 * power);
        if (integrationUnit.value === 'dbc') value.textContent = (10 * Math.log10(power)).toFixed(2) + ' dBc';
        else if (integrationUnit.value === 'seconds') value.textContent = (phaseRadians / (2 * Math.PI * carrier!)).toExponential(3) + ' s RMS';
        else value.textContent = (phaseRadians * 180 / Math.PI).toPrecision(5) + '° RMS';
        detail.textContent = 'Effective offsets: ' + formatNumber(effectiveStart) + ' – ' + formatNumber(effectiveEnd) + ' Hz';
      }
    }
    card.append(heading, value, detail);
    integrationResults.append(card);
  });
}

function updateChart(): void {
  const usedNames = new Set<string>();
  legendNames = headers.slice(1).map((header, index) => {
    const base = header.trim() || 'Trace ' + (index + 1);
    let unique = base;
    let suffix = 2;
    while (usedNames.has(unique)) unique = base + ' (' + suffix++ + ')';
    usedNames.add(unique);
    return unique;
  });
  const series = headers.slice(1).map((_, index) => {
    const data = curveData(index + 1);
    return {
      name: legendNames[index],
      type: 'line' as const,
      data,
      symbol: 'circle',
      symbolSize: 6,
      showSymbol: true,
      connectNulls: false,
      lineStyle: { width: 2.5 },
      itemStyle: { color: traceColors[index] },
      emphasis: { focus: 'series' as const }
    };
  });
  const active = series.filter(item => item.data.length > 0);
  const pointCount = active.reduce((sum, item) => sum + item.data.length, 0);
  empty.hidden = pointCount > 0;

  const option: EChartsOption = {
    animationDuration: 220,
    color: traceColors,
    backgroundColor: 'transparent',
    grid: { left: 46, right: 30, top: 65, bottom: 58, containLabel: true },
    legend: {
      type: 'scroll', top: 4, left: 8, right: 8, selectedMode: true,
      selected: Object.fromEntries(legendNames.map((name, index) => [name, traceVisibility[index]])),
      textStyle: { color: '#cbd5e1', fontSize: 12 },
      pageIconColor: '#67e8f9', pageIconInactiveColor: '#64748b',
      pageTextStyle: { color: '#e2e8f0', fontSize: 13, fontWeight: 600 },
      data: active.map(item => item.name)
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross', lineStyle: { color: '#64748b', type: 'dashed' }, crossStyle: { color: '#94a3b8' }, label: { backgroundColor: '#26384e', formatter: params => formatNumber(Number(params.value)) } },
      backgroundColor: '#17263b',
      borderColor: '#3b526d',
      textStyle: { color: '#e2e8f0' },
      formatter: (raw: unknown) => {
        const items = (Array.isArray(raw) ? raw : [raw]) as { marker: string; seriesName: string; value: [number, number] }[];
        if (!items.length || !Array.isArray(items[0].value)) return '';
        const title = '<strong>' + formatNumber(items[0].value[0]) + ' Hz</strong>';
        return [title, ...items.map(item => item.marker + ' ' + item.seriesName.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + ': <strong>' + formatNumber(item.value[1]) + ' dBc/Hz</strong>')].join('<br/>');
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
      type: 'value', scale: true, name: 'Phase noise (dBc/Hz)', nameLocation: 'middle', nameRotate: 90, nameGap: 52, nameTextStyle: { color: '#94a3b8', fontSize: 12 },
      axisLabel: { color: '#94a3b8', formatter: (value: number) => formatNumber(value) },
      splitLine: { lineStyle: { color: '#25364b', type: 'dashed' } }
    },
    dataZoom: [
      { type: 'inside', xAxisIndex: 0, filterMode: 'none', moveOnMouseMove: false, moveOnMouseWheel: false },
      { type: 'inside', yAxisIndex: 0, filterMode: 'none', zoomOnMouseWheel: false, moveOnMouseMove: false, moveOnMouseWheel: false }
    ],
    series: active
  };
  chart.setOption(option, { notMerge: true });
  updateIntegration();
}

let updateTimer: number | undefined;
function queueChartUpdate(): void {
  window.clearTimeout(updateTimer);
  updateTimer = window.setTimeout(updateChart, 120);
}

body.addEventListener('input', event => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;
  const row = Number(input.dataset.row);
  const column = Number(input.dataset.column);
  cells[row][column] = input.value;
  queueChartUpdate();
});

head.addEventListener('input', event => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;
  const column = Number(input.dataset.header);
  headers[column] = input.value;
  if (column > 0) renderRemoveOptions();
  if (column > 0) queueChartUpdate();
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
  const neededColumns = startColumn + Math.max(...parsed.map(row => row.length));
  if (neededColumns > headers.length) addColumns(neededColumns - headers.length);
  const neededRows = startRow + parsed.length;
  if (neededRows > cells.length) addRows(neededRows - cells.length);
  parsed.forEach((row, rowOffset) => row.forEach((value, columnOffset) => {
    const r = startRow + rowOffset;
    const c = startColumn + columnOffset;
    cells[r][c] = value.trim();
    const input = body.rows[r]?.cells[c + 1]?.querySelector('input');
    if (input) input.value = cells[r][c];
  }));
  updateChart();
});

element<HTMLButtonElement>('add-column').addEventListener('click', () => addColumns());
removeColumnButton.addEventListener('click', removeColumn);
removeColumnSelect.addEventListener('change', updateColorPicker);
traceColorInput.addEventListener('input', () => {
  const column = Number(removeColumnSelect.value);
  if (!Number.isInteger(column) || column < 1 || column >= headers.length) return;
  traceColors[column - 1] = traceColorInput.value;
  updateChart();
});
element<HTMLButtonElement>('add-rows').addEventListener('click', () => addRows());
element<HTMLButtonElement>('clear-data').addEventListener('click', () => {
  for (const row of cells) row.fill('');
  body.querySelectorAll('input').forEach(input => { input.value = ''; });
  updateChart();
});
element<HTMLButtonElement>('reset-zoom').addEventListener('click', updateChart);
notation.addEventListener('change', updateChart);

enableRightDragZoom(chart, chartElement);

chart.on('legendselectchanged', raw => {
  const event = raw as { name: string; selected: Record<string, boolean> };
  const index = legendNames.indexOf(event.name);
  if (index >= 0) traceVisibility[index] = event.selected[event.name] !== false;
});
integrationRange.addEventListener('change', () => {
  element<HTMLElement>('custom-range').hidden = integrationRange.value !== 'custom';
  updateIntegration();
});
integrationUnit.addEventListener('change', () => {
  element<HTMLElement>('carrier-control').hidden = integrationUnit.value !== 'seconds';
  updateIntegration();
});
[rangeStart, rangeEnd, carrierFrequency].forEach(input => input.addEventListener('input', updateIntegration));
new ResizeObserver(() => chart.resize()).observe(element<HTMLDivElement>('chart'));
window.addEventListener('resize', () => chart.resize());
element<HTMLElement>('year').textContent = String(new Date().getFullYear());
renderHeaders();
appendRows(0);
updateChart();
