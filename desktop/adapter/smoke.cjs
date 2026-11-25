module.exports = async ({ evaluate, wait }) => {
  await wait("window.__app?.state?.dc?.ok && document.querySelector('#schematic')");
  const before = await evaluate('window.__app.state.exampleId');
  await evaluate("(() => { const select = document.querySelector('#exampleSelect'); select.selectedIndex = select.selectedIndex === 0 ? 1 : 0; select.dispatchEvent(new Event('change', { bubbles: true })); })()");
  await wait('window.__app.state.dc.ok && window.__app.state.exampleId !== ' + JSON.stringify(before));
};
