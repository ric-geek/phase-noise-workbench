import type { EChartsType } from 'echarts/core';

/** Use a right-button drag inside the plotting grid to select an x/y zoom range. */
export function enableRightDragZoom(chart: EChartsType, chartElement: HTMLDivElement): void {
  const selection = document.createElement('div');
  selection.className = 'zoom-selection';
  selection.hidden = true;
  chartElement.append(selection);
  let drag: { pointerId: number; start: [number, number]; end: [number, number] } | null = null;

  function position(event: PointerEvent): [number, number] {
    const bounds = chartElement.getBoundingClientRect();
    return [event.clientX - bounds.left, event.clientY - bounds.top];
  }

  function draw(start: [number, number], end: [number, number]): void {
    selection.style.left = Math.min(start[0], end[0]) + 'px';
    selection.style.top = Math.min(start[1], end[1]) + 'px';
    selection.style.width = Math.abs(end[0] - start[0]) + 'px';
    selection.style.height = Math.abs(end[1] - start[1]) + 'px';
  }

  chartElement.addEventListener('contextmenu', event => event.preventDefault());
  chartElement.addEventListener('pointerdown', event => {
    const point = position(event);
    if (event.button !== 2 || !chart.containPixel({ gridIndex: 0 }, point)) return;
    event.preventDefault();
    drag = { pointerId: event.pointerId, start: point, end: point };
    selection.hidden = false;
    draw(point, point);
    chartElement.setPointerCapture(event.pointerId);
  }, true);
  chartElement.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    event.preventDefault();
    const point = position(event);
    if (!chart.containPixel({ gridIndex: 0 }, point)) return;
    drag.end = point;
    draw(drag.start, point);
  }, true);
  chartElement.addEventListener('pointerup', event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    event.preventDefault();
    const { start, end } = drag;
    drag = null;
    selection.hidden = true;
    if (chartElement.hasPointerCapture(event.pointerId)) chartElement.releasePointerCapture(event.pointerId);
    if (Math.abs(end[0] - start[0]) < 8) return;
    const frequencies = [start[0], end[0]].map(pixel => chart.convertFromPixel({ xAxisIndex: 0 }, pixel) as number);
    if (frequencies.some(value => !Number.isFinite(value) || value <= 0)) return;
    const vertical = Math.abs(end[1] - start[1]) >= 8;
    const noise = vertical ? [start[1], end[1]].map(pixel => chart.convertFromPixel({ yAxisIndex: 0 }, pixel) as number) : [];
    if (vertical && noise.some(value => !Number.isFinite(value))) return;
    chart.dispatchAction({ type: 'dataZoom', dataZoomIndex: 0, startValue: Math.min(...frequencies), endValue: Math.max(...frequencies) });
    if (vertical) chart.dispatchAction({ type: 'dataZoom', dataZoomIndex: 1, startValue: Math.min(...noise), endValue: Math.max(...noise) });
  }, true);
  chartElement.addEventListener('pointercancel', event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag = null;
    selection.hidden = true;
  }, true);
}
