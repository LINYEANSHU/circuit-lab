<p align="center"><a href="README.md">简体中文</a> · English</p>

<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="Circuit Lab: a browser analog-circuit laboratory with an inverting-amplifier schematic and its gain relationship">
</p>

**Build a circuit, change its parameters, and connect operating points to waveforms and small-signal equivalents.**
Circuit Lab solves DC, AC small-signal and transient responses with MNA, alongside 15 editable experiments, an oscilloscope and bilingual teaching notes.

**[Download for Windows (x64)](https://github.com/LINYEANSHU/circuit-lab/releases/download/windows-v1.0.0/circuit-lab-windows-x64.zip)** · [Release notes](https://github.com/LINYEANSHU/circuit-lab/releases/tag/windows-v1.0.0)

Extract the ZIP and double-click `Circuit Lab.exe` inside the app folder. Keep the entire folder together when moving the app.

![Windows app showing the diode DC bias experiment between the component library and analysis panel](assets/readme/windows-desktop.webp)

<details>
<summary>View the desktop and mobile browser interfaces</summary>

<img src="assets/readme/current-desktop.png" alt="Current desktop interface: a basic diode circuit with the component library, analysis panel and converged DC status">

<img src="assets/readme/current-mobile.png" width="390" alt="Mobile diode-circuit canvas with separate circuit, component-library and analysis tabs">

</details>

[![CI](https://github.com/LINYEANSHU/circuit-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/LINYEANSHU/circuit-lab/actions/workflows/ci.yml)
[MIT](LICENSE) · Vanilla JavaScript / Canvas · No browser runtime dependencies · English / 中文

## Run in a browser

Download or clone the repository and open `index.html` directly. On Windows, you can also double-click `start.cmd`. For HTTP access, use Python 3:

```bash
git clone https://github.com/LINYEANSHU/circuit-lab.git
cd circuit-lab
python -m http.server 8000 --bind 127.0.0.1
```

Open **http://127.0.0.1:8000**. Try a modern Chrome, Edge or Firefox. No build step or runtime downloads are needed.

### Your first observations

1. Load **Basic Diode Circuit** and inspect its operating point and diode I–V curve in the analysis panel.
2. Select the resistor or diode, change a parameter in Props, and observe the current and node voltages.
3. Load **Half-Wave Rectifier** and open the oscilloscope to compare input and output; use the two cursors to measure a time difference.
4. Switch to small-signal or comparison mode to compare a linearized circuit with the nonlinear response.

## From schematic to measurements

- **Edit**: place components, wire pins, make T-junctions, add probe and IN / OUT markers, and undo or redo.
- **Analyze**: DC operating points, I–V curves, AC magnitude and phase, Bode plots, transients, small-signal equivalents and comparisons.
- **Measure**: four-channel oscilloscope, Vpp / mean / RMS / frequency, dual cursors and CSV export.
- **Devices**: RLC, voltage and current sources, switches and meters, ideal op-amps, VCCS, and PN, ideal, Zener, Schottky, LED, photodiode and varactor models.
- **Save**: local autosave, named saves, JSON import / export and schematic PNG export. Imports are checked for structure, numeric parameters and valid probe references.
- **Use narrow screens**: switch between the circuit, component library and analysis panel from the top bar; each gets the available width.

## Fifteen experiments

Each loaded experiment remains editable and includes challenges evaluated against the current circuit.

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

This solver targets small teaching circuits. The op-amp model does not include supply-rail saturation, bandwidth or slew rate. AC small-signal results describe the linear response near the operating point. Large or ill-conditioned circuits can fail to converge; parasitic effects depend on the implemented device model.

Browser storage depends on the site and browser environment. Export a JSON file when you need to retain a circuit.

## Source and checks

| File | Responsibility |
| --- | --- |
| [netlist.js](js/netlist.js) / [solver.js](js/solver.js) | Node extraction and numerical solving |
| [smallsig.js](js/smallsig.js) / [util.js](js/util.js) | Small-signal equivalents, device models and parameters |
| [workbench.js](js/workbench.js) / [scope.js](js/scope.js) | Schematic interactions and oscilloscope |
| [document.js](js/document.js) / [app.js](js/app.js) | Import validation, state and storage |
| [examples.js](js/examples.js) / [panels.js](js/panels.js) | Experiments and analysis UI |

CI uses Node.js 22. Run syntax checks and the existing regression tests in PowerShell:

```powershell
Get-ChildItem js -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE) { throw $_.FullName } }
node --test test/document.test.cjs
```

Tests cover document validation and DC solves for every built-in experiment, wire-vertex marker round trips, and rejection of malformed structures and numeric parameters. They do not cover all AC / transient accuracy or browser interactions.

### Build the Windows app

To build the desktop app, run `node desktop/build.cjs` from the repository root on Windows x64 with Node.js 24. The build output is in `desktop/dist/`.

## Contributors

- [LINYEANSHU](https://github.com/LINYEANSHU)

## License

[MIT](LICENSE) © 2026 LINYEANSHU. The browser version has no third-party runtime libraries. Experiments follow undergraduate circuit topics: diodes, biasing, small-signal analysis, rectification and ideal op-amps.
