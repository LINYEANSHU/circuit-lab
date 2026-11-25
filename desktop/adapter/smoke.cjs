const assert = require('node:assert/strict');

module.exports = async ({ evaluate, send, wait, waitUntil }) => {
  await wait("window.__app?.state?.dc?.ok && document.querySelector('#schematic')");
  const before = await evaluate('window.__app.state.exampleId');
  await evaluate("(() => { const select = document.querySelector('#exampleSelect'); select.selectedIndex = select.selectedIndex === 0 ? 1 : 0; select.dispatchEvent(new Event('change', { bubbles: true })); })()");
  await wait('window.__app.state.dc.ok && window.__app.state.exampleId !== ' + JSON.stringify(before));

  await evaluate(`(() => {
    const select = document.querySelector('#exampleSelect');
    select.selectedIndex = window.CL.examples.list.findIndex(ex => ex.id === 'rc-filter');
    select.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await wait("window.__app.state.exampleId === 'rc-filter' && document.querySelector('.task-item')");
  assert.equal(await evaluate("document.querySelector('.task-item.done') !== null"), false);

  await evaluate(`(() => {
    const app = window.__app;
    const resistor = app.state.circuit.elements.find(e => e.type === 'res');
    app.openProps(resistor.id);
    const field = document.querySelector('[data-param="R"] [data-num]');
    const unit = document.querySelector('[data-param="R"] [data-unit]');
    field.value = '3.9';
    unit.selectedIndex = [...unit.options].findIndex(option => option.textContent === 'kΩ');
    field.dispatchEvent(new Event('change', { bubbles: true }));
    app.setSelection([]);
    const frequency = document.getElementById('setF0');
    frequency.value = '400';
    frequency.dispatchEvent(new Event('change', { bubbles: true }));
    document.getElementById('tglGrid').click();
    document.getElementById('tglCurAnim').click();
    document.getElementById('btnSave').click();
    document.getElementById('saveName').value = 'RC response';
    document.getElementById('doSave').click();
  })()`);
  assert.equal(await evaluate("window.__app.state.circuit.elements.find(e => e.type === 'res').params.R"), 3900,
    'The resistor editor converts 3.9 kΩ to 3900 Ω');
  assert.equal(await evaluate("window.__app.taskDone['rc-filter'].includes('response')"), true);

  await evaluate(`(() => {
    const app = window.__app;
    app.paramChanged(app.state.circuit.elements.find(e => e.type === 'res'), 'R', 4200);
    app.paramChanged(app.state.circuit.elements.find(e => e.type === 'res'), 'R', 4500);
    document.getElementById('btnUndo').click();
    window.circuitReloadMarker = true;
  })()`);
  await send('Page.reload');
  await waitUntil(
    () => evaluate("!window.circuitReloadMarker && window.__app?.state?.exampleId === 'rc-filter'").catch(() => false),
    'the autosaved RC experiment reloads',
  );
  assert.deepEqual(await evaluate(`(() => {
    const st = window.__app.state;
    return [st.circuit.elements.find(e => e.type === 'res').params.R, st.settings.f0,
      document.getElementById('tglGrid').getAttribute('aria-pressed')];
  })()`), [4200, 400, 'false']);

  await evaluate("document.getElementById('btnSave').click(); document.querySelector('[data-load]').click(); document.querySelector('[data-tab=task]').click()");
  assert.equal(await evaluate("window.__app.state.circuit.elements.find(e => e.type === 'res').params.R"), 3900);
  assert.equal(await evaluate("Boolean(document.querySelector('.task-item.done'))"), true);
  const idleFrames = await evaluate(`(async () => {
    const raf = window.requestAnimationFrame;
    let scheduled = 0;
    window.requestAnimationFrame = cb => { scheduled++; return raf.call(window, cb); };
    await new Promise(resolve => setTimeout(resolve, 250));
    window.requestAnimationFrame = raf;
    return scheduled;
  })()`);
  assert.ok(idleFrames <= 1, 'A static schematic only requests a frame when invalidated');

  try {
    const settle = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))');
    await send('Emulation.setDeviceMetricsOverride', { width: 960, height: 640, deviceScaleFactor: 1, mobile: false });
    await settle();
    await send('Emulation.setDeviceMetricsOverride', { width: 960, height: 640, deviceScaleFactor: 1.5, mobile: false });
    await settle();
    assert.equal(await evaluate(`(() => {
      const canvas = document.getElementById('schematic');
      const rect = canvas.getBoundingClientRect();
      return innerWidth === 960 && devicePixelRatio === 1.5 &&
        canvas.width === Math.round(rect.width * 1.5) && canvas.height === Math.round(rect.height * 1.5);
    })()`), true, 'The static 960px canvas also updates when only the device pixel ratio changes');
    const resized = await evaluate("document.getElementById('schematic').toDataURL()");
    await evaluate(`(() => {
      const canvas = document.getElementById('schematic');
      canvas.width = canvas.width;
      window.__app.wb.invalidate();
    })()`);
    await settle();
    const redrawn = await evaluate("document.getElementById('schematic').toDataURL()");
    assert.ok(resized === redrawn, 'Resizing leaves the same pixels as a fresh schematic canvas');
  } finally {
    await send('Emulation.clearDeviceMetricsOverride');
  }

  const previousLanguage = await evaluate('document.documentElement.lang');
  await evaluate(`(() => {
    document.querySelector('[data-tab=ss]').click();
    const amplitude = document.getElementById('ssAmp');
    amplitude.value = '0.35';
    amplitude.dispatchEvent(new Event('input', { bubbles: true }));
    const example = document.getElementById('exampleSelect');
    example.selectedIndex = 0;
    example.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await wait("window.__app.state.exampleId === 'basic'");
  await evaluate("new Promise(resolve => setTimeout(resolve, 650))");
  const draft = await evaluate(`(() => {
    const saved = JSON.parse(localStorage.getItem('circuitLab.autosave.v1'));
    return [saved.exampleId, saved.circuit.elements.find(el => el.type === 'vac').params.ac];
  })()`);
  assert.deepEqual(draft, ['rc-filter', 0.35], 'Browsing an example preserves the pending edited experiment');
  await evaluate("document.getElementById('btnLang').click()");
  await waitUntil(
    () => evaluate(`document.documentElement.lang !== ${JSON.stringify(previousLanguage)} &&
      window.__app?.state?.exampleId === 'rc-filter'`).catch(() => false),
    'the edited draft survives a language change',
  );
  assert.equal(await evaluate("window.__app.state.linSource.params.ac"), 0.35);
  return { saveRestored: true, challengeComplete: true, idleFrames, resizeDprChecked: true, draftPreserved: true };
};
