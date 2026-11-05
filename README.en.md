<div align="center">

[简体中文](README.md) · **English**

<img src="./assets/readme/hero.svg" width="100%" alt="Circuit Lab — an interactive electronics circuit lab in the browser, with an inverting-amplifier schematic">

[![CI](https://github.com/LINYEANSHU/circuit-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/LINYEANSHU/circuit-lab/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-3ddba6.svg)](LICENSE)
![Dependencies](https://img.shields.io/badge/dependencies-0-5ab0ff.svg)

**An interactive electronics circuit lab that runs right in your browser.**
Built around the core of an undergraduate *Electronic Circuits and Systems* course: semiconductor diodes, I–V characteristics, DC biasing and operating points, small-signal analysis, and op-amp application circuits. Every result is computed live by a real numerical solver (MNA + Newton–Raphson + Backward Euler) — nothing is pre-baked.

Zero dependencies · no build step · double-click to run.

</div>

---

## Features

- **Live simulation engine**: Modified Nodal Analysis builds the circuit equations; Newton–Raphson iteration with SPICE junction-voltage limiting (pnjlim), gmin, and source-stepping as fallbacks keeps multi-diode circuits stable; transients integrate implicitly with Backward Euler
- **AC small-signal analysis**: nonlinear devices are linearized at the DC operating point and the small-signal equivalent circuit is generated automatically (topology-preserving); complex MNA yields H(jω) with log-axis Bode magnitude/phase — plus a "linearization vs true response" experiment that shows exactly where the approximation breaks down
- **15 built-in experiments**: rectifiers, clippers, clampers, Zener regulation, LED current-limiting, photodetection, voltage doubling, op-amp amplifiers… each with 2 challenge tasks checked **live** against your circuit
- **Oscilloscope window**: 10×8 graticule with phosphor glow, 4 channels with independent auto V/div, live Vpp / mean / RMS / frequency readouts, **dual cursors** for Δt and 1/Δt, and one-click **CSV export**
- **Interactive workbench**: drag-and-drop placement, pin-to-pin wiring, T-junctions, probe / IN / OUT markers, node-voltage badges, current-flow animation, undo/redo, and localStorage autosave
- **Complete device models**: PN / ideal / Zener (reverse breakdown + Zz) / Schottky / LED (color presets) / photodiode (photocurrent) / varactor (voltage-tuned Cj(V)), with temperature 250–450 K linked across every analysis
- **Bilingual UI (English / 中文)**: follows your browser language by default, switchable from the toolbar button; every explanation — including the per-component physics notes — is hand-polished in both languages

## Quick Start

```bash
# Option 1: open directly (all scripts are classic <script>, runs from file://)
Double-click index.html      # on Windows you can also run start.cmd

# Option 2: serve locally
npx serve .
# or
python -m http.server 8000   # open http://localhost:8000
```

Any modern Chrome / Edge / Firefox works. Nothing to install, nothing to build, nothing to download at runtime.

## Built-in Experiments (15 — all still freely editable after loading)

| # | Experiment | What you will see |
|---|------------|-------------------|
| 1 | Basic Diode Circuit | conduction/cutoff, forward drop |
| 2 | Diode DC Biasing & Q-Point | operating point Q, dynamic resistance r_d |
| 3 | Half-Wave Rectifier | positive half only, conduction dead zone |
| 4 | Bridge Rectifier | four diodes alternating, output at 2×f_in |
| 5 | Diode Clipper | waveform flattening, transfer kink |
| 6 | Diode Clamper | peak memory, whole-waveform lift |
| 7 | Zener Voltage Regulator | reverse breakdown, regulation and its limits |
| 8 | LED Current-Limiting | color presets, brightness vs current |
| 9 | Photodiode Circuit | photocurrent→voltage, Cj low-pass |
| 10 | Small-Signal Analysis: Attenuator | diode→r_d, the small-signal boundary |
| 11 | Diode OR Gate | power ORing, conduction hand-over |
| 12 | Voltage Doubler | 2× build-up period by period |
| 13 | Switch & Meters | click-to-toggle, voltmeter/ammeter |
| 14 | Inverting Amplifier | virtual ground, A = −Rf/R1 |
| 15 | Non-Inverting Amplifier | virtual short, A = 1 + Rf/R1 |

## Solver Architecture

```
Schematic geometry (elements + wires)
   │  union-find: coincident pins/ends, T-junctions, shared ground
   ▼
Electrical nodes (netlist.js) ──▶ floating / shorted checks
   │
   ▼
solver.js
   ├─ DC        : dense MNA LU + Newton–Raphson
   │              (SPICE pnjlim limiting · gmin · source stepping)
   ├─ AC        : linearize at Q (smallsig.js) → complex MNA → H(jω)
   └─ Transient : Backward Euler implicit integration + Newton per step
                 (capacitor G=C/Δt + memory source, junction caps via charge)
```

- Unknowns = non-reference node voltages + voltage-source branch currents + Rs internal nodes
- Op-amps are ideal nullors (output branch current + virtual-short constraint); VCCS stamps directly into the G matrix
- Every model parameter (Is/n/Rs/Cj0/φ0/m/BV/Zz/Iph) is editable live in the properties panel, with all analyses updating in real time

## Verified Numerical Correctness (sampled)

| Circuit | Simulated | By hand |
|---|---|---|
| 5 V – 1 kΩ – Si diode | V_D=574.5 mV, I_D=4.4255 mA | 0.574 V / 4.426 mA ✓ |
| Bias + 10 mV AC transfer | −44.79 dB | r_d/(R1+r_d)=27.2/4727 → −44.8 dB ✓ |
| Half-wave peak (5 V, 1 k) | 4.426 V | 5−0.574 ✓ |
| Bridge peak (6 V, 1 k) | 4.846 V, output at 2×f_in | 6−2×0.577 ✓ |
| Zener (12 V, 470 Ω, BV 5.1) | V_out=5.193 V, I_Z=9.29 mA | 5.1+9.3m×10 ✓ |
| LED (5 V, 330 Ω, red) | 1.97 V / 9.17 mA | (5−2)/330 ✓ |
| Clamper steady state | output clamped at −0.595 V | −V_D(on) ✓ |
| r_d∥Cj low-pass corner (Cj(V_Q)) | 1.72 MHz | 1/(2π·r_d·C_j(V_Q)) ✓ |

## Operation Cheat Sheet

| Action | How |
|---|---|
| Place a component | drag from the left library, or click it then click the canvas |
| Draw a wire | drag from a pin, or press `W` and click point by point; `Esc` cancels |
| Rotate / copy / delete | `R` / `Ctrl+C` `Ctrl+V` / `Del`, or the right-click menu |
| Box-select | drag on empty space; `Shift` adds to the selection |
| Pan / zoom | drag empty space (or middle-button / Alt+drag) / wheel; `F` fits the view |
| Probe / IN / OUT | right-click a pin or wire endpoint |
| Edit parameters | click a component → the Props panel, or double-click it |
| Switch language | toolbar button at the top right (follows browser language, stored in localStorage) |

## Project Layout

```
index.html            layout & script loading (with data-i18n anchors)
css/style.css         dark engineering theme
js/i18n.js            bilingual framework (dictionaries + language switch)
js/util.js            physical constants / SI formatting / device junction models / params
js/netlist.js         schematic geometry → electrical nodes (union-find)
js/solver.js          MNA + Newton–Raphson DC / complex AC / transient (BE)
js/smallsig.js        operating-point linearization → small-signal equivalent
js/symbols.js         standard schematic symbol drawing (incl. small-signal forms)
js/workbench.js       canvas rendering + all editing interactions
js/charts.js          lightweight charts (I–V / waveforms / Bode, log axes, hover)
js/panels.js          9 analysis panels on the right
js/examples.js        15 built-in experiments (bilingual tasks & descriptions)
js/explain.js         teaching knowledge base (What/How/Why/Model, bilingual)
js/scope.js           oscilloscope window (multi-channel + dual cursors + CSV)
js/app.js             state / toolbar / library / undo / save / boot
assets/readme/        README visual assets (hero.svg source)
start.cmd             one-click launcher for index.html on Windows
```

## References & Acknowledgements

- The experiments and explanations follow the teaching arc of an **undergraduate Electronic Circuits and Systems course**: diode physics and the Shockley equation, DC biasing and Q-points, small-signal equivalents, application circuits such as rectifiers/clippers/clampers, and ideal op-amp analysis via the virtual short/virtual open
- The interaction design borrows from **professional EDA simulation software**: schematic-waveform linkage, probe and cursor measurements, Bode plots and DC sweeps, and SPICE-style solver messages (pnjlim, gmin, source stepping)
- The tech stack is **vanilla JavaScript (zero dependencies, no build)**: Canvas for the schematic and charts, SVG for icons and symbols, everything running locally

## License

[MIT](LICENSE) © 2026 LINYEANSHU
