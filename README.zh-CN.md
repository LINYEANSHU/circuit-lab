<p align="center"><a href="README.md">English</a> · <strong>简体中文</strong></p>

<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="Circuit Lab：浏览器模拟电路实验室，以反相放大器展示原理图与增益的关系">
</p>

<p align="center">
  <a href="https://linyeanshu.github.io/circuit-lab/"><img src="https://img.shields.io/badge/%E2%96%B6%20%E5%9C%A8%E7%BA%BF%E4%BD%93%E9%AA%8C-Live%20Demo-0ea5e9?style=for-the-badge" alt="在线打开 Circuit Lab"></a>
</p>

> **浏览器即点即玩（无需安装）：** [https://linyeanshu.github.io/circuit-lab/](https://linyeanshu.github.io/circuit-lab/)


**搭建电路，改变器件参数，把工作点、波形和小信号等效联系起来。**
Circuit Lab 用 MNA 数值求解直流、交流小信号和瞬态响应，提供 20 个可编辑实验、示波器与双语教学说明。

**[下载 Windows 版（x64）](https://github.com/LINYEANSHU/circuit-lab/releases/download/windows-v1.0.0/circuit-lab-windows-x64.zip)** · [发行说明](https://github.com/LINYEANSHU/circuit-lab/releases/tag/windows-v1.0.0)

解压 ZIP 后，双击应用文件夹中的 `Circuit Lab.exe`。如需移动应用，请保留整个文件夹。

![Windows 桌面版的二极管直流偏置实验，原理图两侧为元件库和分析面板](assets/readme/windows-desktop.webp)

<details>
<summary>查看浏览器桌面和移动端界面</summary>

<img src="assets/readme/current-desktop.png" alt="当前桌面界面：基本二极管电路、元件库和分析面板；状态栏显示直流收敛结果">

<img src="assets/readme/current-mobile.png" width="390" alt="移动端界面：二极管电路画布，顶部可切换电路、元件库和分析面板">

</details>

[![CI](https://github.com/LINYEANSHU/circuit-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/LINYEANSHU/circuit-lab/actions/workflows/ci.yml)
[MIT](LICENSE) · 原生 JavaScript / Canvas · 浏览器版无运行时依赖 · 中文 / English

## 在浏览器运行

下载或克隆仓库，直接打开 `index.html`；Windows 也可双击 `start.cmd`。如需 HTTP 访问，使用 Python 3：

```bash
git clone https://github.com/LINYEANSHU/circuit-lab.git
cd circuit-lab
python -m http.server 8000 --bind 127.0.0.1
```

打开 **http://127.0.0.1:8000**。现代 Chrome、Edge 或 Firefox 均可尝试，无需构建或下载运行时资源。

### 第一次观察

1. 加载「基本二极管电路」，在分析面板查看工作点和二极管 I–V 曲线。
2. 点击电阻或二极管，在属性页调整参数，观察电流和节点电压变化。
3. 加载「半波整流」，打开示波器查看输入与输出，使用双游标测量时间差。
4. 切换小信号或对比模式，比较线性化电路与真实非线性响应。

## 从原理图到可测量结果

- **编辑**：放置元件、引脚拉线、T 形连接、探针与 IN / OUT 标记、撤销重做。
- **分析**：DC 工作点、I–V、AC 幅相与 Bode 图、瞬态、小信号等效和对比。
- **测量**：四通道示波器、Vpp / 平均值 / RMS / 频率、双游标和 CSV 导出。
- **器件**：RLC、电压 / 电流源、开关和仪表、理想与非理想运放、VCCS、二极管，以及支持两种极性的 BJT、MOSFET 与 JFET。
- **保存**：本地自动保存、命名存档、JSON 导入导出和原理图 PNG 导出。导入前检查结构、数值参数及探针引用。
- **窄屏操作**：顶栏在电路、元件库和分析面板之间切换，分别使用完整可用宽度。

## 放大器分析与 SPICE 导出

1. 加载 BJT 共射极、MOSFET 共源极、JFET 共源极或非理想运放带宽示例。选中器件后可套用内置预设，也可逐个编辑模型参数。
2. 打开「工作点」查看器件工作区、各引脚电压和电流、跨导和输出电阻。运放显示局部开环增益、主极点、输入电阻与输出电阻。
3. 打开「频率响应」，选择输入和输出，设置扫频起止频率和每十倍频程点数。「小信号」可绘制等效原理图、展开线性支路，并从原电路对照。
4. 从「工作点」导出 `.op` 网表，或从「频率响应」导出 `.ac` 网表。导出的 `.cir` 文件包含器件卡、模型、分析命令和 IN / OUT 节点注释。

## 二十个实验

所有实验均可编辑。带挑战任务的实验会根据当前电路判定是否达标。

| 实验 | 观察重点 |
| --- | --- |
| 基本二极管电路 / DC 偏置与 Q 点 | 导通、压降与动态电阻 |
| 半波 / 桥式整流 | 波形截取、压降与输出频率 |
| 限幅 / 钳位 | 削顶与直流电平移动 |
| 齐纳稳压 / LED 限流 | 稳压范围与器件电流 |
| 光电二极管 | 光电流与结电容 |
| 小信号衰减网络 | 线性化的适用范围 |
| 二极管或门 / 倍压整流 | 电源导通切换与电容充电 |
| 开关与仪表 | 通断与测量 |
| 反相 / 同相放大器 | 理想运放与反馈增益 |
| RC 低通滤波器设计 | 通带、截止频率与阻带 |
| BJT 共射极 / MOSFET 与 JFET 共源极 | 偏置、器件工作区、反相增益与寄生支路 |
| 非理想运放增益带宽 | 闭环增益、有限带宽与输出限幅 |

## 操作速查

| 操作 | 方式 |
| --- | --- |
| 放置元件 | 从元件库拖入，或点击元件后点击画布 |
| 绘制导线 | 从引脚拖出，或按 `W` 逐点连接；`Esc` 取消 |
| 旋转 / 删除 | `R` / `Del` |
| 复制 / 粘贴 / 撤销 / 重做 | `Ctrl+C` / `Ctrl+V` / `Ctrl+Z` / `Ctrl+Y` |
| 平移 / 缩放 / 适应视图 | 中键或 `Alt` 拖动 / 滚轮 / `F` |
| 探针 / 输入 / 输出 | 右键引脚或导线端点 |
| 编辑属性 | 选择元件后打开属性页，或双击元件 |
| 示波器 / 导出 / 语言 | 顶栏按钮 |

## 求解方式与边界

`原理图几何 → 并查集合并电气节点 → MNA 方程 → DC / AC / 瞬态`

DC 使用 Newton–Raphson 迭代，结合结电压限幅、gmin 与源步进；AC 在 DC 工作点处线性化，再解复数 MNA；瞬态采用 Backward Euler 隐式积分。温度参与二极管模型，理想运放用 nullor 约束表示。

BJT 采用带厄利效应的双结模型。MOSFET 与 JFET 使用平方律沟道模型，寄生电容可编辑。非理想运放使用有限开环增益、一个主极点、输入输出电阻和相对参考地的输出限幅。AC 小信号描述工作点附近的线性响应。具体器件的厂商模型及额外寄生效应会改变外部 SPICE 的结果。

浏览器本地存储受站点和浏览器环境限制；需要保留电路时请导出 JSON 文件。

## 源码与检查

| 文件 | 职责 |
| --- | --- |
| [netlist.js](js/netlist.js) / [solver.js](js/solver.js) | 节点提取与数值求解 |
| [analog.js](js/analog.js) / [spice.js](js/spice.js) | 有源器件模型、线性化支路与 SPICE 导出 |
| [smallsig.js](js/smallsig.js) / [util.js](js/util.js) | 小信号等效、器件模型与参数 |
| [workbench.js](js/workbench.js) / [scope.js](js/scope.js) | 原理图交互与示波器 |
| [document.js](js/document.js) / [app.js](js/app.js) | 导入校验、状态与保存 |
| [examples.js](js/examples.js) / [panels.js](js/panels.js) | 实验与分析界面 |

CI 使用 Node.js 22。PowerShell 下执行语法检查与现有回归测试：

```powershell
Get-ChildItem js -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE) { throw $_.FullName } }
node --test test/*.test.cjs desktop/tests/bundle.test.cjs
```

测试覆盖全部内置实验的文档验证与 DC 求解、导线顶点标记往返、无效结构和数值拒绝；未覆盖所有 AC / 瞬态精度或浏览器交互。

### 构建 Windows 桌面版

在 Windows x64 上安装 Node.js 24 后，从仓库根目录运行 `node desktop/build.cjs` 构建桌面版。输出位于 `desktop/dist/`。

## 贡献者

- [LINYEANSHU](https://github.com/LINYEANSHU)

## 许可证

[MIT](LICENSE) © 2026 LINYEANSHU。浏览器版无第三方运行时库。实验围绕本科电路与电子学中的二极管、偏置、小信号、整流与理想运放主题设计。
