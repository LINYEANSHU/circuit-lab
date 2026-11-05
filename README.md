<div align="center">

**简体中文** · [English](README.en.md)

<img src="./assets/readme/hero.svg" width="100%" alt="Circuit Lab — 交互式电子电路实验室：浏览器里的 MNA 电路仿真，附反相放大器原理图">

[![CI](https://github.com/LINYEANSHU/circuit-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/LINYEANSHU/circuit-lab/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-3ddba6.svg)](LICENSE)
![Dependencies](https://img.shields.io/badge/dependencies-0-5ab0ff.svg)

**一个在浏览器里直接运行的交互式电子电路实验室。**
围绕大学本科 *Electronic Circuits and Systems* 课程的核心内容构建：半导体二极管、伏安特性、直流偏置与工作点、小信号分析、运放应用电路。所有结果由真实数值求解引擎（MNA + Newton–Raphson + Backward Euler）实时计算 —— 不是预置答案。

零依赖 · 无需构建 · 双击即用。

</div>

---

## 特性

- **实时仿真引擎**：Modified Nodal Analysis 建立电路方程，Newton–Raphson 迭代 + SPICE 结电压限幅（pnjlim）、gmin、源步进兜底，稳定处理多二极管电路；瞬态分析用 Backward Euler 隐式积分
- **AC 小信号分析**：在 DC 工作点处对非线性器件求导线性化，自动生成小信号等效电路（保拓扑），复数 MNA 解出 H(jω)，Bode 幅频/相频（对数轴）；还有「线性近似 vs 真实响应」实验定量展示小信号的失效边界
- **15 个内置实验**：整流、限幅、钳位、齐纳稳压、LED 限流、光电检测、倍压整流、运放放大器……每个实验配 2 个随电路**实时判定**的挑战任务
- **示波器浮窗**：10×8 标尺格 + 磷光辉光，4 通道独立自动 V/div，实时读出 Vpp / 平均值 / 有效值 / 频率，**双游标**测量 Δt 与 1/Δt，一键**导出 CSV**
- **交互式工作台**：拖放放置、引脚拉线、T 形连接、探针 / IN / OUT 标记、节点电压徽标、电流动画、撤销重做、localStorage 自动保存
- **器件模型完整**：PN / 理想 / 齐纳（反向击穿 + Zz）/ 肖特基 / LED（颜色预设）/ 光电（光生电流）/ 变容（Cj(V) 电调谐），温度 250–450K 全局联动
- **中英双语界面**：默认跟随浏览器语言，可一键切换（右上角按钮），全部说明文本（含元件物理讲解）均为人工润色的双语内容

## 快速开始

```bash
# 方式一：直接打开（所有脚本为经典 <script>，file:// 可运行）
双击 index.html        # Windows 下也可双击 start.cmd

# 方式二：本地服务器
npx serve .
# 或
python -m http.server 8000   # 打开 http://localhost:8000
```

推荐 Chrome / Edge / Firefox 现代浏览器。无安装、无构建、无网络依赖。

## 内置实验（15 个，加载后仍可自由编辑）

| # | 实验 | 你会看到 |
|---|------|----------|
| 1 | 基本二极管电路 | 导通/截止、正向压降 |
| 2 | 二极管 DC 偏置与 Q 点 | 工作点 Q、动态电阻 r_d |
| 3 | 半波整流 | 只剩正半周、导通死区 |
| 4 | 桥式整流 | 四管轮换、输出 2×f_in |
| 5 | 二极管限幅器 | 波形削平、转移特性拐点 |
| 6 | 二极管钳位器 | 峰值记忆、整体抬升 |
| 7 | 齐纳稳压 | 反向击穿、稳压与退出稳压 |
| 8 | LED 限流 | 颜色预设、亮度-电流 |
| 9 | 光电二极管电路 | 光电流→电压、Cj 低通 |
| 10 | 小信号分析：衰减网络 | 二极管→r_d、线性化的边界 |
| 11 | 二极管或门 | 电源 ORing、导通权交接 |
| 12 | 倍压整流 | 两倍压逐周期建立 |
| 13 | 开关与仪表 | 单击通断、电压表/电流表 |
| 14 | 反相放大器 | 虚地、A = −Rf/R1 |
| 15 | 同相放大器 | 虚短、A = 1 + Rf/R1 |

## 求解器架构

```
原理图几何 (元件 + 导线)
   │  并查集: 引脚/线端重合、T 接、GND 共地
   ▼
电气节点 netlist.js ──▶ 悬空/短路检测
   │
   ▼
solver.js
   ├─ DC   : MNA 稠密 LU + Newton–Raphson
   │         (SPICE pnjlim 结电压限幅 · gmin · 源步进)
   ├─ AC   : 工作点线性化 (smallsig.js) → 复数 MNA → H(jω)
   └─ 瞬态 : Backward Euler 隐式积分 + 每步 Newton
             (电容 G=C/Δt + 记忆源, 结电容按电荷方程)
```

- 未知量 = 非参考节点电压 + 电压源支路电流 + Rs 内部结点
- 运放按理想 nullor 处理（输出支路电流 + 虚短约束）；VCCS 直描 G 矩阵
- 全部模型参数（Is/n/Rs/Cj0/φ0/m/BV/Zz/Iph）可在属性面板实时调整，结果联动刷新

## 已验证的数值正确性（抽样）

| 电路 | 仿真结果 | 手算 |
|---|---|---|
| 5V–1kΩ–Si 二极管 | V_D=574.5mV, I_D=4.4255mA | 0.574V / 4.426mA ✓ |
| 偏置+10mV AC 传递函数 | −44.79 dB | r_d/(R1+r_d)=27.2/4727 → −44.8dB ✓ |
| 半波整流峰值 (5V,1k) | 4.426 V | 5−0.574 ✓ |
| 桥式整流峰值 (6V,1k) | 4.846 V，输出 2×f_in | 6−2×0.577 ✓ |
| 齐纳稳压 (12V,470Ω,BV5.1) | V_out=5.193V, I_Z=9.29mA | 5.1+9.3m×10 ✓ |
| LED (5V,330Ω,红) | 1.97V / 9.17mA | (5−2)/330 ✓ |
| 钳位器稳态 | 输出钳位于 −0.595V | −V_D(on) ✓ |
| r_d∥Cj 低通拐点 (Cj(V_Q)) | 1.72 MHz | 1/(2π·r_d·C_j(V_Q)) ✓ |

## 操作速查

| 操作 | 方式 |
|---|---|
| 放置元件 | 左侧拖拽到画布，或点击元件后单击画布 |
| 绘制导线 | 从引脚拖出，或按 `W` 后逐点单击；`Esc` 取消 |
| 旋转 / 复制 / 删除 | `R` / `Ctrl+C` `Ctrl+V` / `Del`，或右键菜单 |
| 框选 | 空白处拖拽；`Shift` 追加选择 |
| 平移 / 缩放 | 拖拽空白（或中键/Alt+拖拽）/ 滚轮；`F` 适应视图 |
| 探针 / IN / OUT | 右键引脚或导线端点 |
| 编辑参数 | 单击元件 → 右侧「属性」页，或双击元件 |
| 切换语言 | 顶栏右上角按钮（跟随浏览器语言，存 localStorage） |

## 项目结构

```
index.html            布局与脚本装载（含 data-i18n 文案锚点）
css/style.css         深色工程风格主题
js/i18n.js            中英双语框架（词典 + 语言切换）
js/util.js            物理常数 / SI 格式化 / 器件结模型 / 参数定义
js/netlist.js         原理图几何 → 电气节点 (并查集)
js/solver.js          MNA + Newton–Raphson DC / 复数 AC / 瞬态 (BE)
js/smallsig.js        工作点线性化 → 小信号等效 (解算与显示共用)
js/symbols.js         标准电路符号绘制 (含小信号形式)
js/workbench.js       画布渲染 + 全部编辑交互
js/charts.js          轻量图表 (I-V/波形/Bode, 对数轴, 悬停读数)
js/panels.js          右侧 9 个分析页
js/examples.js        15 个内置实验（双语任务与说明）
js/explain.js         教学说明知识库（What/How/Why/Model，双语）
js/scope.js           示波器浮窗（多通道 + 双游标 + CSV）
js/app.js             状态 / 工具栏 / 库 / 撤销 / 存取 / 启动
assets/readme/        README 视觉资产（hero.svg 源文件）
start.cmd             Windows 一键打开 index.html
```

## 参考与致谢

- 实验内容与知识讲解参考**大学本科 Electronic Circuits and Systems（电路与电子学）课程**的教学脉络：二极管物理与 Shockley 方程、直流偏置与 Q 点、小信号等效、整流/限幅/钳位等应用电路、理想运放的虚短虚断分析
- 交互设计参考**专业 EDA 仿真软件**的通用思路：原理图编辑与波形联动、探针/游标测量、Bode 图与 DC 扫描、SPICE 风格的求解器消息（pnjlim、gmin、source stepping）
- 技术栈为**原生 JavaScript（零依赖、零构建）**：Canvas 绘制原理图与图表，SVG 绘制图标与符号，全部逻辑本地运行

## License

[MIT](LICENSE) © 2026 LINYEANSHU
