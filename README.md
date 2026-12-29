<div align="center">

# Circuit Lab · Analog & SPICE Circuit Simulator

**Interactive Schematic Workbench, MNA/SPICE Solver, 4-Channel Oscilloscope & 20 Guided Labs — Zero Build, Browser & Windows Desktop**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Open_Circuit_Lab-2563eb?style=for-the-badge&logo=googlechrome&logoColor=white)](https://linyeanshu.github.io/circuit-lab/)
[![Windows v1.1.0](https://img.shields.io/badge/Windows_x64-v1.1.0_Portable-0078d4?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/LINYEANSHU/circuit-lab/releases/tag/windows-v1.1.0)
[![CI](https://img.shields.io/github/actions/workflow/status/LINYEANSHU/circuit-lab/ci.yml?branch=main&style=for-the-badge&label=CI)](https://github.com/LINYEANSHU/circuit-lab/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge)](LICENSE)

**English** · [简体中文](README.zh-CN.md) · [Releases](https://github.com/LINYEANSHU/circuit-lab/releases) · [Windows Desktop v1.1.0](https://github.com/LINYEANSHU/circuit-lab/releases/download/windows-v1.1.0/circuit-lab-windows-x64.zip)

<br />

<a href="https://linyeanshu.github.io/circuit-lab/?lab=rc-filter">
  <img src="assets/readme/hero.svg" alt="Circuit Lab — 400 Hz sine wave before and after an RC low-pass filter" width="100%" />
</a>

<br />

**[▶ Launch Workbench](https://linyeanshu.github.io/circuit-lab/)** &nbsp;·&nbsp; **[▶ 03 Rectifier](https://linyeanshu.github.io/circuit-lab/?lab=hwr)** &nbsp;·&nbsp; **[▶ 08 LED Limiter](https://linyeanshu.github.io/circuit-lab/?lab=led)** &nbsp;·&nbsp; **[▶ 16 RC Filter](https://linyeanshu.github.io/circuit-lab/?lab=rc-filter)** &nbsp;·&nbsp; **[▶ 20 Op-Amp Bandwidth](https://linyeanshu.github.io/circuit-lab/?lab=opamp-bandwidth)**

</div>

---

> [!TIP]
> **What's New in `v1.1.0`:** Matrix-factorization reuse for fast linear transient solves, oscilloscope **Mark cycle** cursor snapping, isolated autosaves per lab deep-link, live parameter sliders & shareable circuit URLs, complementary BJT/MOSFET/JFET & nonideal op-amp small-signal analysis with `.cir` SPICE export, and an updated portable Windows x64 desktop build.

## ✨ Highlights

| Capability | What You Get |
| --- | --- |
| **Full Analog Simulation Engine** | Newton–Raphson DC operating point (with junction limiting, gmin & source stepping), linearized complex AC Bode/phase sweep, and implicit Backward Euler transient analysis with cached linear factorization. |
| **Active Devices & SPICE Export** | RLC, sources, switches, meters, ideal & nonideal op-amps, VCCS, diode models, and complementary BJT/MOSFET/JFET models with live small-signal equivalents and `.op` / `.ac` `.cir` SPICE netlist export. |
| **4-Channel Oscilloscope** | Live Vpp / mean / RMS / frequency readouts, dual cursors, one-click **Mark cycle**, hold mode, and CSV waveform export. |
| **20 Guided Interactive Labs** | From diode bias and rectifiers to RC filter design, BJT/MOSFET/JFET amplifiers, and op-amp gain-bandwidth — every lab is editable with automated challenge grading. |
| **Zero-Install & Offline Ready** | Pure native JavaScript with zero third-party runtime libraries — open `index.html`, share circuits via URL or validated JSON, or launch the portable **Windows x64 `v1.1.0`** desktop app. |

---

## 🧪 60-Second Lab: Cut the Amplitude Without Changing the Pitch

1. Open **[16 · RC Low-Pass Filter Design](https://linyeanshu.github.io/circuit-lab/?lab=rc-filter)** (400 Hz source, one resistor, one capacitor).
2. Keep `C1 = 100 nF`, double-click `R1` and raise it from `1 kΩ` to `4 kΩ`.
3. Run a **Frequency** sweep (~`0.705` gain at 400 Hz) and check all three goals under **Challenges**.
4. Open the oscilloscope and click **Mark cycle** — the cursors lock across `2.5 ms`, clearly showing phase lag at identical period.

---

## 📦 Quick Start

### Option 1 — Portable Windows x64 Desktop (`v1.1.0`)

1. Download **[circuit-lab-windows-x64.zip (`windows-v1.1.0`)](https://github.com/LINYEANSHU/circuit-lab/releases/download/windows-v1.1.0/circuit-lab-windows-x64.zip)**.
2. Extract the entire archive and launch **`Circuit Lab.exe`**.

### Option 2 — Run Locally in Any Browser

Double-click `index.html` (or `start.cmd` on Windows), or run a local server:

```bash
git clone https://github.com/LINYEANSHU/circuit-lab.git
cd circuit-lab
python -m http.server 8000 --bind 127.0.0.1
```

Open **http://127.0.0.1:8000**. Each direct `?lab=` link maintains its own isolated autosave without overwriting your main workbench.

---

## 🔬 Twenty Built-In Experiments

| Experiment | Focus |
| --- | --- |
| Basic diode / DC bias & Q-point | Conduction threshold, drop & dynamic resistance |
| [Half-wave](https://linyeanshu.github.io/circuit-lab/?lab=hwr) / bridge rectifier | Waveform clipping, diode drops & ripple frequency |
| Clipper / clamper | Peak limiting & DC level shifting |
| Zener regulator / [LED current limiting](https://linyeanshu.github.io/circuit-lab/?lab=led) | Regulation range & safe operating current |
| Photodiode | Photocurrent & junction capacitance |
| Small-signal attenuator | Linearization range around operating point |
| Diode OR gate / voltage doubler | Supply handover & charge pumping |
| Switch & meters | Interactive switching & multi-point probing |
| Inverting / non-inverting amplifier | Ideal op-amp feedback gain |
| [RC low-pass filter design](https://linyeanshu.github.io/circuit-lab/?lab=rc-filter) | Passband, `-3 dB` cutoff & stopband challenges |
| Common-emitter BJT / common-source MOSFET & JFET | Operating region, `gm`, `ro`, inverting gain & parasitics |
| [Nonideal op-amp bandwidth](https://linyeanshu.github.io/circuit-lab/?lab=opamp-bandwidth) | Finite open-loop gain, dominant pole & rail clipping |

---

## 🎛️ Controls & Solver Architecture

| Action | Control |
| --- | --- |
| Place component | Drag from library, or click library item then canvas |
| Wire pins | Drag from pin, or press `W` to route point-by-point (`Esc` cancels) |
| Rotate / delete | `R` / `Del` |
| Copy / paste / undo / redo | `Ctrl+C` / `Ctrl+V` / `Ctrl+Z` / `Ctrl+Y` |
| Pan / zoom / fit view | Middle or `Alt` drag / wheel / `F` |
| Add probe / `IN` / `OUT` | Right-click any pin or wire endpoint |
| Edit component properties | Double-click component or open **Props** |

```text
Schematic Geometry ──▶ Union-Find Electrical Nodes ──▶ MNA Formulation ──▶ DC / AC / Transient + SPICE (.cir)
```

| File | Responsibility |
| --- | --- |
| [js/netlist.js](js/netlist.js) / [js/solver.js](js/solver.js) | Node extraction & MNA DC/AC/transient solvers |
| [js/analog.js](js/analog.js) / [js/spice.js](js/spice.js) | BJT/MOSFET/JFET/op-amp models & `.cir` SPICE export |
| [js/smallsig.js](js/smallsig.js) / [js/util.js](js/util.js) | Small-signal equivalents, device presets & formatting |
| [js/workbench.js](js/workbench.js) / [js/scope.js](js/scope.js) | Schematic canvas interactions & 4-channel oscilloscope |
| [js/document.js](js/document.js) / [js/app.js](js/app.js) | Strict JSON validation, URL sharing & isolated autosaves |
| [js/examples.js](js/examples.js) / [js/panels.js](js/panels.js) | 20 interactive labs & analysis views |

---

## 🧪 Tests & Desktop Build

Run regression tests covering all 20 labs, analog small-signal verification, transient recurrence, and document validation (Node.js 22+):

```bash
node --test test/*.test.cjs desktop/tests/bundle.test.cjs
```

Build the portable Windows x64 Electron package (Node.js 24+, output in `desktop/dist/`):

```bash
node desktop/build.cjs
```

---

## 🖼️ Interface Gallery

<details>
<summary>Expand desktop workbench and mobile views</summary>

<br />

**Desktop Workbench (Schematic, Component Library & DC Analysis)**

![Circuit Lab desktop workbench](assets/readme/windows-desktop.webp)

**Browser Desktop View**

![Circuit Lab browser view](assets/readme/current-desktop.png)

**Mobile Tabs**

<img src="assets/readme/current-mobile.png" width="340" alt="Mobile tabs view" />

</details>

---

## Contributors

- [LINYEANSHU](https://github.com/LINYEANSHU)

## License

[MIT](LICENSE) © 2026 LINYEANSHU. Built with native browser APIs and zero third-party runtime libraries.
