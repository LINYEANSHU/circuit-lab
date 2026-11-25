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
  return { saveRestored: true, challengeComplete: true, idleFrames };
};
