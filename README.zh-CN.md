<div align="center">

# Circuit Lab · 交互式模拟电路与 SPICE 实验室

**原理图编辑器、MNA / SPICE 数值求解器、四通道示波器与 20 个实战实验 — 零构建，纯浏览器 & Windows 便携版**

[![在线试玩](https://img.shields.io/badge/在线试玩-打开电路实验室-2563eb?style=for-the-badge&logo=googlechrome&logoColor=white)](https://linyeanshu.github.io/circuit-lab/)
[![Windows v1.1.0](https://img.shields.io/badge/Windows_x64-v1.1.0_便携版-0078d4?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/LINYEANSHU/circuit-lab/releases/tag/windows-v1.1.0)
[![CI](https://img.shields.io/github/actions/workflow/status/LINYEANSHU/circuit-lab/ci.yml?branch=main&style=for-the-badge&label=CI)](https://github.com/LINYEANSHU/circuit-lab/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge)](LICENSE)

[English](README.md) · **简体中文** · [版本发布](https://github.com/LINYEANSHU/circuit-lab/releases) · [下载 Windows x64 v1.1.0](https://github.com/LINYEANSHU/circuit-lab/releases/download/windows-v1.1.0/circuit-lab-windows-x64.zip)

<br />

<a href="https://linyeanshu.github.io/circuit-lab/?lab=rc-filter">
  <img src="assets/readme/hero.svg" alt="电路实验室：400 Hz 正弦波通过 RC 低通滤波器前后的波形对比" width="100%" />
</a>

<br />

**[▶ 打开工作台](https://linyeanshu.github.io/circuit-lab/)** &nbsp;·&nbsp; **[▶ 03 半波整流](https://linyeanshu.github.io/circuit-lab/?lab=hwr)** &nbsp;·&nbsp; **[▶ 08 LED 限流](https://linyeanshu.github.io/circuit-lab/?lab=led)** &nbsp;·&nbsp; **[▶ 16 RC 低通](https://linyeanshu.github.io/circuit-lab/?lab=rc-filter)** &nbsp;·&nbsp; **[▶ 20 运放带宽](https://linyeanshu.github.io/circuit-lab/?lab=opamp-bandwidth)**

</div>

---

> [!TIP]
> **`v1.1.0` 更新亮点：** 线性电路瞬态求解复用矩阵分解大幅提速、示波器新增「标出周期」游标锁定、独立实验直达链接互不覆盖存档、实时参数滑块与分享链接、完整 BJT/MOSFET/JFET 与非理想运放小信号等效及 `.cir` SPICE 网表导出，以及同步更新的 **Windows x64 `v1.1.0` 便携桌面版**。

## ✨ 核心亮点

| 特性 | 实际体验 |
| --- | --- |
| **完整模拟电路求解器** | Newton–Raphson 直流工作点（结电压限幅 + gmin + 源步进）、工作点线性化复数 AC Bode/相位扫频、Backward Euler 隐式瞬态求解（线性电路自动复用矩阵分解）。 |
| **有源器件与 SPICE 导出** | 内置 RLC、受控源、开关仪表、理想/非理想运放、二极管以及互补型 BJT / MOSFET / JFET，支持自动绘制小信号等效电路并导出标准 `.op` / `.ac` `.cir` 网表。 |
| **四通道虚拟示波器** | 实时读出 Vpp / 平均值 / RMS / 频率，支持双游标测量、一键「标出周期」、波形保持与 CSV 导出。 |
| **20 个交互式实战实验** | 从二极管偏置、整流限幅到 RC 滤波设计、放大器工作区与运放带宽限制，全部支持自由修改并实时校验挑战目标。 |
| **零依赖离线可用** | 纯原生 JavaScript 实现，无第三方运行时库；支持 URL 分享、严格校验的 JSON 存档与 **Windows x64 `v1.1.0`** 便携应用。 |

---

## 🧪 60 秒实战：调小音量而不改变音高

1. 打开 **[16 · RC 低通滤波器设计](https://linyeanshu.github.io/circuit-lab/?lab=rc-filter)**（400 Hz 信号源 + 一只电阻 + 一只电容）。
2. 保持 `C1 = 100 nF`，双击 `R1` 将阻值从 `1 kΩ` 调到 `4 kΩ`。
3. 在「频率响应」中扫频（400 Hz 处增益约 `0.705`），并在「任务」面板核对三个频点目标全部达标。
4. 打开示波器点击「标出周期」，双游标自动锁定 `2.5 ms` 周期，直观看到相位滞后与频率保持一致。

---

## 📦 快速开始

### 方式一：下载 Windows x64 便携版（`v1.1.0`）

1. 下载 **[circuit-lab-windows-x64.zip（`windows-v1.1.0`）](https://github.com/LINYEANSHU/circuit-lab/releases/download/windows-v1.1.0/circuit-lab-windows-x64.zip)**。
2. 完整解压后双击 **`Circuit Lab.exe`** 即可运行。

### 方式二：浏览器本地运行

克隆仓库后直接打开 `index.html`（Windows 也可运行 `start.cmd`），或启动本地静态服务器：

```bash
git clone https://github.com/LINYEANSHU/circuit-lab.git
cd circuit-lab
python -m http.server 8000 --bind 127.0.0.1
```

访问 **http://127.0.0.1:8000**。每个 `?lab=` 直达链接都有独立自动存档，不会覆盖你的主页工作台。

---

## 🔬 二十个内置实验

| 实验 | 观察重点 |
| --- | --- |
| 基本二极管 / DC 偏置与 Q 点 | 导通压降与动态电阻 |
| [半波整流](https://linyeanshu.github.io/circuit-lab/?lab=hwr) / 桥式整流 | 波形截取、压降与纹波频率 |
| 限幅 / 钳位 | 削顶效应与直流电平平移 |
| 齐纳稳压 / [LED 限流](https://linyeanshu.github.io/circuit-lab/?lab=led) | 稳压范围与安全工作电流 |
| 光电二极管 | 光电流与结电容响应 |
| 小信号衰减网络 | 工作点线性化适用边界 |
| 二极管或门 / 倍压整流 | 电源导通切换与电容泵升 |
| 开关与仪表 | 实时通断与多节点测量 |
| 反相 / 同相放大器 | 理想运放与负反馈增益 |
| [RC 低通滤波器设计](https://linyeanshu.github.io/circuit-lab/?lab=rc-filter) | 通带、`-3 dB` 截止频率与阻带任务 |
| BJT 共射极 / MOSFET 与 JFET 共源极 | 偏置工作区、`gm`、`ro`、反相增益与寄生支路 |
| [非理想运放增益带宽](https://linyeanshu.github.io/circuit-lab/?lab=opamp-bandwidth) | 有限开环增益、主极点与轨到轨限幅 |

---

## 🎛️ 快捷操作与求解架构

| 操作 | 方式 |
| --- | --- |
| 放置元件 | 从元件库拖入，或点击元件再点击画布 |
| 绘制导线 | 从引脚拖出，或按 `W` 逐点连线（`Esc` 取消） |
| 旋转 / 删除 | `R` / `Del` |
| 复制 / 粘贴 / 撤销 / 重做 | `Ctrl+C` / `Ctrl+V` / `Ctrl+Z` / `Ctrl+Y` |
| 平移 / 缩放 / 居中适配 | 中键或 `Alt` 拖动 / 滚轮 / `F` |
| 添加探针 / `IN` / `OUT` | 右键点击引脚或导线端点 |
| 编辑器件参数 | 双击元件或打开属性面板 |

```text
原理图几何 ──▶ 并查集电气节点合并 ──▶ MNA 节点方程 ──▶ DC / AC / 瞬态求解 + SPICE (.cir)
```

| 源码文件 | 职责 |
| --- | --- |
| [js/netlist.js](js/netlist.js) / [js/solver.js](js/solver.js) | 节点提取与 MNA 数值求解 |
| [js/analog.js](js/analog.js) / [js/spice.js](js/spice.js) | 有源器件模型与 `.cir` SPICE 网表导出 |
| [js/smallsig.js](js/smallsig.js) / [js/util.js](js/util.js) | 小信号等效电路、模型预设与格式化 |
| [js/workbench.js](js/workbench.js) / [js/scope.js](js/scope.js) | 原理图交互与四通道示波器 |
| [js/document.js](js/document.js) / [js/app.js](js/app.js) | JSON 导入校验、URL 分享与独立存档 |
| [js/examples.js](js/examples.js) / [js/panels.js](js/panels.js) | 20 个实验定义与分析面板 |

---

## 🧪 回归测试与桌面版构建

运行全部 23 项回归测试（覆盖全部 20 个实验、小信号与线性瞬态递推验证，需 Node.js 22+）：

```bash
node --test test/*.test.cjs desktop/tests/bundle.test.cjs
```

构建 Windows x64 便携桌面版（需 Node.js 24+，产物输出至 `desktop/dist/`）：

```bash
node desktop/build.cjs
```

---

## 🖼️ 界面预览

<details>
<summary>展开查看桌面工作台与移动端视图</summary>

<br />

**桌面工作台（原理图、元件库与直流分析）**

![电路实验室桌面工作台](assets/readme/windows-desktop.webp)

**浏览器桌面端**

![电路实验室浏览器界面](assets/readme/current-desktop.png)

**移动端分页视图**

<img src="assets/readme/current-mobile.png" width="340" alt="移动端分页视图" />

</details>

---

## 贡献者

- [LINYEANSHU](https://github.com/LINYEANSHU)

## 许可证

[MIT](LICENSE) © 2026 LINYEANSHU。浏览器版仅使用原生 API，无第三方运行时库。
