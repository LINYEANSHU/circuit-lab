(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const canvas = byId('canvasWrap');
  const bench = document.createElement('div');
  const toolbarBreak = document.createElement('div');
  bench.className = 'desktop-circuit-bench';
  toolbarBreak.className = 'desktop-circuit-toolbar-break';
  toolbarBreak.setAttribute('aria-hidden', 'true');
  byId('modeSeg').after(toolbarBreak);
  canvas.before(bench);
  bench.append(byId('canvasTools'), canvas);
  document.querySelector('.tb-label[data-i18n="示例实验"]').htmlFor = 'exampleSelect';

  const root = document.documentElement;
  const splitters = [
    { id: 'splitLib', panel: 'libPanel', variable: '--lib-w', direction: 1, min: 150,
      labelZh: '调整元件库宽度', labelEn: 'Resize component library',
      max: () => Math.min(330, window.innerWidth * 0.28) },
    { id: 'splitRight', panel: 'analysisPanel', variable: '--an-w', direction: -1, min: 262,
      labelZh: '调整分析面板宽度', labelEn: 'Resize analysis panel',
      max: () => Math.min(640, window.innerWidth - 338 - byId('libPanel').clientWidth) },
  ];

  function labelSplitters() {
    const zh = root.lang.startsWith('zh');
    for (const splitter of splitters) {
      byId(splitter.id).setAttribute('aria-label', zh ? splitter.labelZh : splitter.labelEn);
    }
  }

  function updateWidths() {
    for (const { id, panel, min, max } of splitters) {
      const handle = byId(id);
      handle.setAttribute('aria-valuemax', Math.max(min, Math.floor(max())));
      handle.setAttribute('aria-valuenow', byId(panel).clientWidth);
    }
  }

  for (const { id, panel, variable, direction, min, max } of splitters) {
    const handle = byId(id);
    handle.tabIndex = 0;
    handle.setAttribute('role', 'separator');
    handle.setAttribute('aria-orientation', 'vertical');
    handle.setAttribute('aria-controls', panel);
    handle.setAttribute('aria-valuemin', min);
    handle.addEventListener('pointerdown', () => {
      // The base drag handler reads the custom property rather than the clamped grid width.
      root.style.setProperty(variable, byId(panel).clientWidth + 'px');
    }, { capture: true });
    handle.addEventListener('pointercancel', () => handle.classList.remove('drag'));
    handle.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      const amount = (event.shiftKey ? 32 : 8) * direction;
      const current = byId(panel).clientWidth;
      let target = current;
      switch (event.key) {
        case 'ArrowLeft': target -= amount; break;
        case 'ArrowRight': target += amount; break;
        case 'Home': target = min; break;
        case 'End': target = max(); break;
      }
      const width = Math.max(min, Math.min(max(), target));
      root.style.setProperty(variable, width + 'px');
    });
  }
  const observer = new ResizeObserver(updateWidths);
  observer.observe(byId('libPanel'));
  observer.observe(byId('analysisPanel'));
  new MutationObserver(labelSplitters).observe(root, {
    attributes: true, attributeFilter: ['lang'],
  });
  labelSplitters();
  updateWidths();
})();
