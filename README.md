**English** · [简体中文](README.zh-CN.md) · [MIT](LICENSE) · [CI](https://github.com/LINYEANSHU/circuit-lab/actions/workflows/ci.yml)

[![Circuit Lab • A 400 Hz sine wave before and after an RC filter](assets/readme/hero.svg)](https://linyeanshu.github.io/circuit-lab/?lab=rc-filter)

**[Open Circuit Lab](https://linyeanshu.github.io/circuit-lab/)**　 [03 Rectifier](https://linyeanshu.github.io/circuit-lab/?lab=hwr) · [08 LED](https://linyeanshu.github.io/circuit-lab/?lab=led) · [16 RC filter](https://linyeanshu.github.io/circuit-lab/?lab=rc-filter) · [20 Op-amp](https://linyeanshu.github.io/circuit-lab/?lab=opamp-bandwidth)

## Can you cut the amplitude without changing the pitch?

Start with **16 · RC Low-Pass Filter Design**. The source is set to 400 Hz. You get one resistor and one capacitor.

1. Keep C1 at 100 nF. Double-click R1 and increase it from 1 kΩ to 4 kΩ.
2. Run a sweep under **Frequency**. The gain should be about 0.705 at 400 Hz. Check all three targets under **Challenges**.
3. In the oscilloscope, select **Mark cycle**. The cursors span 2.5 ms. The output lags the input, yet they repeat together.

Try doubling the resistance again. Predict what happens to the cutoff before running the next sweep.

![Circuit editor with component library and DC analysis](assets/readme/windows-desktop.webp)

## Start a workbench

The browser edition runs offline. Open `index.html` directly, or use `start.cmd` on Windows. No packages or account required. A direct experiment link has its own autosave, separate from your main workbench. Export a JSON file for a portable copy.

[Windows x64 v1.0.0](https://github.com/LINYEANSHU/circuit-lab/releases/download/windows-v1.0.0/circuit-lab-windows-x64.zip) · Extract the entire ZIP and launch `Circuit Lab.exe`. Use the current source for **Mark cycle** and isolated experiment links.

<details>
<summary>Mobile controls and local server setup</summary>

<img src="assets/readme/current-mobile.png" width="340" alt="Circuit, library and analysis tabs">

```bash
git clone https://github.com/LINYEANSHU/circuit-lab.git
cd circuit-lab
python -m http.server 8000 --bind 127.0.0.1
```

Open **http://127.0.0.1:8000**. Try a modern Chrome, Edge or Firefox. No build step or runtime downloads are needed.

</details>

## From schematic to measurements

- **Edit**: place components, wire pins, make T-junctions, add probe and IN / OUT markers, and undo or redo.
- **Analyze**: DC operating points, I–V curves, AC magnitude and phase, Bode plots, transients, small-signal equivalents and comparisons.
- **Measure**: four-channel oscilloscope, Vpp / mean / RMS / frequency, dual cursors and CSV export.
- **Devices**: RLC, voltage and current sources, switches and meters, ideal and nonideal op-amps, VCCS, diode models, and complementary BJT, MOSFET and JFET models.
- **Save**: local autosave, named saves, JSON import / export and schematic PNG export. Imports are checked for structure, numeric parameters and valid probe references.
- **Use narrow screens**: switch between the circuit, component library and analysis panel from the top bar; each gets the available width.

## Amplifier analysis and SPICE export

1. Load the common-emitter BJT, common-source MOSFET or JFET, or nonideal op-amp bandwidth example. Select the active device to load a built-in model preset and edit its parameters.
2. Open **DC Point** for operating region, terminal voltages and currents, transconductance and output resistance. Op-amp readouts include local open-loop gain, the dominant pole and input and output resistances.
3. In **Frequency**, choose input and output nodes, frequency bounds and points per decade. **Small-Sig** draws the equivalent schematic and lists its linear branches.
4. Export a `.op` deck from **DC Point** or a `.ac` deck from **Frequency**. The `.cir` file includes device cards, models, an analysis command and comments identifying the IN and OUT nodes.

## Twenty experiments

Every experiment remains editable. Experiments with challenges evaluate them against the current circuit.

| Experiment | What to inspect |
| --- | --- |
| Basic diode / DC bias and Q-point | Conduction, voltage drop and dynamic resistance |
| Half-wave / bridge rectifier | Waveform selection, voltage drops and output frequency |
| Clipper / clamper | Clipping and DC level shifts |
| Zener regulator / LED current limiting | Regulation range and device current |
| Photodiode | Photocurrent and junction capacitance |
| Small-signal attenuator | Where linearization applies |
| Diode OR gate / voltage doubler | Supply handover and capacitor charging |
| Switch and meters | Switching and measurement |
| Inverting / non-inverting amplifier | Ideal op-amps and feedback gain |
| RC low-pass filter design | Passband, cutoff and stopband |
| Common-emitter BJT / common-source MOSFET and JFET | Bias, region, inverting gain and parasitic branches |
| Nonideal op-amp bandwidth | Closed-loop gain, finite bandwidth and output clipping |

## Controls

| Action | Control |
| --- | --- |
| Place a component | Drag from the library, or click a component then click the canvas |
| Draw wires | Drag from a pin, or press `W` and connect point by point; `Esc` cancels |
| Rotate / delete | `R` / `Del` |
| Copy / paste / undo / redo | `Ctrl+C` / `Ctrl+V` / `Ctrl+Z` / `Ctrl+Y` |
| Pan / zoom / fit | Middle-button or `Alt` drag / wheel / `F` |
| Probe / input / output | Right-click a pin or wire endpoint |
| Edit properties | Select a component and open Props, or double-click it |
| Oscilloscope / export / language | Top-bar buttons |

## Solver and limits

`Schematic geometry → union-find electrical nodes → MNA equations → DC / AC / transient`

DC uses Newton–Raphson with junction-voltage limiting, gmin and source stepping. AC linearizes at the DC operating point and solves complex MNA. Transients use implicit Backward Euler integration. Temperature feeds the diode models; ideal op-amps use nullor constraints.

The BJT uses a two-junction model with the Early effect. MOSFETs and JFETs use square-law channel models with editable parasitic capacitances. The nonideal op-amp models finite open-loop gain, one dominant pole, input and output resistances and output limits referenced to ground. AC small-signal results describe the linear response near the operating point. Vendor-specific models and additional parasitics can give different results in external SPICE tools.

Browser storage depends on the site and browser environment. Export a JSON file when you need to retain a circuit.

## Source and checks

| File | Responsibility |
| --- | --- |
| [netlist.js](js/netlist.js) / [solver.js](js/solver.js) | Node extraction and numerical solving |
| [analog.js](js/analog.js) / [spice.js](js/spice.js) | Active-device models, linearized branches and SPICE export |
| [smallsig.js](js/smallsig.js) / [util.js](js/util.js) | Small-signal equivalents, device models and parameters |
| [workbench.js](js/workbench.js) / [scope.js](js/scope.js) | Schematic interactions and oscilloscope |
| [document.js](js/document.js) / [app.js](js/app.js) | Import validation, state and storage |
| [examples.js](js/examples.js) / [panels.js](js/panels.js) | Experiments and analysis UI |

CI uses Node.js 22. Run syntax checks and the existing regression tests in PowerShell:

```powershell
Get-ChildItem js -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE) { throw $_.FullName } }
node --test test/*.test.cjs desktop/tests/bundle.test.cjs
```

Tests cover document validation and DC solves for every built-in experiment, wire-vertex marker round trips, and rejection of malformed structures and numeric parameters. They do not cover all AC / transient accuracy or browser interactions.

For linear circuits the transient solver reuses one matrix factorization across fixed time steps. To compare 4,000-step runs against the previous solver, use a clone with revision `352c118` and run `node test/transient-bench.cjs 352c118`. Nonlinear devices retain their iterative solve.

### Build the Windows app

To build the desktop app, run `node desktop/build.cjs` from the repository root on Windows x64 with Node.js 24. The build output is in `desktop/dist/`.

## Contributors

- [LINYEANSHU](https://github.com/LINYEANSHU)

## License

[MIT](LICENSE) © 2026 LINYEANSHU. The browser version has no third-party runtime libraries. Experiments follow undergraduate circuit topics: diodes, biasing, small-signal analysis, rectification and ideal op-amps.
