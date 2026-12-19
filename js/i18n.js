/* ═════════ i18n.js — 中英双语框架 (最先加载) ═════════
   设计: zh 为源语言 — t('中文key') 在中文界面原样返回,
   英文界面查 EN 词典 (缺条目时回退到 key 本身, 不会崩)。
   占位符: t('已复制 {n} 个元件', {n:3}) → 两种语言均插值。
   切换语言 = 写 localStorage 后 location.reload() (电路有自动存档, 无损)。 */
(function(){
'use strict';
const CL = window.CL = window.CL || {};
const LS_KEY = 'circuitLab.lang.v1';

/* 个别 key 在中文界面需要不同于 key 的显示文本 */
const ZH = {
  '关闭通道': '关闭',
  '导线 (数量)': '导线',
};

/* ─────────────── 英文词典 ─────────────── */
const EN = {
  /* index.html */
  'Interactive Electronics Circuit Lab · 交互式电子电路实验室': 'Interactive Electronics Circuit Lab',
  'Circuit Lab <span>交互式电子电路实验室</span>': 'Circuit Lab <span>Interactive Electronics Circuit Lab</span>',
  '示例实验': 'Examples',
  '加载内置实验电路（加载后仍可自由编辑）': 'Load a built-in experiment (still freely editable afterwards)',
  '查看模式': 'View mode',
  '电路模式': 'Circuit',
  '电路模式 (1)': 'Circuit mode (1)',
  '小信号模式': 'Small-Signal',
  '小信号模式 (2)': 'Small-Signal mode (2)',
  '对比模式': 'Compare',
  '对比模式 (3)': 'Compare mode (3)',
  '撤销 (Ctrl+Z)': 'Undo (Ctrl+Z)',
  '重做 (Ctrl+Y)': 'Redo (Ctrl+Y)',
  '保存 ▾': 'Save ▾',
  '分享': 'Share',
  '复制电路分享链接': 'Copy shareable circuit link',
  '导出电路到文件 (.json)': 'Export circuit to file (.json)',
  '导出': 'Export',
  '从文件导入电路 (.json)': 'Import circuit from file (.json)',
  '导入': 'Import',
  '示波器 (基于瞬态求解的多通道波形)': 'Oscilloscope (multi-channel waveforms from the transient solver)',
  '示波器 (O) — 基于瞬态求解的多通道波形': 'Oscilloscope (O) — multi-channel waveforms from transient solver',
  '导出原理图 PNG': 'Export schematic as PNG',
  '网格 (G)': 'Grid (G)',
  '显示节点电压': 'Show node voltages',
  '显示节点电压 (N)': 'Show node voltages (N)',
  '电流动画': 'Current animation',
  '快捷键帮助 (?)': 'Keyboard shortcuts (?)',
  'Component Library <span>元件库</span>': 'Component Library',
  '拖拽到画布，或点击后单击画布放置': 'Drag onto the canvas, or click an item then click the canvas to place it',
  '选择 / 移动 (V)': 'Select / move (V)',
  '选择': 'Select',
  '绘制导线 (W)': 'Draw wire (W)',
  '导线': 'Wire',
  '旋转 (R)': 'Rotate (R)',
  '复制 (Ctrl+C)': 'Copy (Ctrl+C)',
  '删除 (Del)': 'Delete (Del)',
  '放大': 'Zoom in',
  '缩小': 'Zoom out',
  '适应视图 (F)': 'Fit view (F)',
  'Analysis <span>分析面板</span>': 'Analysis',
  '任务': 'Tasks',
  '属性': 'Props',
  '工作点': 'DC Point',
  'I–V 特性': 'I–V Curve',
  '小信号': 'Small-Sig',
  '瞬态': 'Transient',
  '频率响应': 'Frequency',
  '物理关系': 'Relations',
  '说明': 'Explain',
  '拖入元件开始搭建电路': 'Drag components in to start building',

  '元件库': 'Components',
  '分析面板': 'Analysis',
  /* app.js — 元件库 */
  'Basic 基础元件': 'Basic Components',
  'Active 有源器件': 'Active Devices',
  'Semiconductor 二极管': 'Semiconductor Diodes',
  '导线 Wire': 'Wire',
  '导线工具 / 拖动引脚': 'Wire tool / drag from a pin',
  '已放置 {name}': 'Placed {name}',
  '已选择 {name} — 单击画布放置 (Esc 取消)': 'Selected {name} — click the canvas to place it (Esc to cancel)',

  /* app.js — 撤销/重做/任务 */
  '已撤销': 'Undone',
  '已重做': 'Redone',
  '任务达成: {text}': 'Task complete: {text}',
  '<b>实验完成</b> — 「{name}」全部任务达成': '<b>Experiment complete</b> — all tasks of “{name}” done',

  /* app.js — 右键菜单 */
  '编辑参数': 'Edit parameters',
  '旋转 R': 'Rotate (R)',
  '复制 ⧉': 'Copy ⧉',
  '粘贴 ⧉': 'Paste ⧉',
  '删除': 'Delete',
  '添加探针 @ {name}': 'Add probe @ {name}',
  '设为输入 @ {name}': 'Set as input @ {name}',
  '设为输出 @ {name}': 'Set as output @ {name}',
  '删除导线': 'Delete wire',
  '添加探针 @ 线端{vi}': 'Add probe @ wire end {vi}',
  '在此节点添加探针': 'Add probe at this node',
  '设为输入节点': 'Set as input node',
  '设为输出节点': 'Set as output node',
  '适应视图 F': 'Fit view (F)',
  '清空电路': 'Clear circuit',
  '清空当前电路? (可用 Ctrl+Z 撤销)': 'Clear the current circuit? (Undo with Ctrl+Z)',
  '已添加电压探针': 'Voltage probe added',
  '已设置输入节点 (IN)': 'Input node (IN) set',
  '已设置输出节点 (OUT)': 'Output node (OUT) set',

  /* app.js — 保存/载入/示例 */
  '保存当前电路': 'Save current circuit',
  '电路名称…': 'Circuit name…',
  '保存到浏览器': 'Save to browser',
  '已保存 ({n})': 'Saved ({n})',
  '打开': 'Open',
  '删除 {name}': 'Delete {name}',
  '恢复当前示例': 'Restore current example',
  '电路 {n}': 'Circuit {n}',
  '已保存: {name}': 'Saved: {name}',
  '格式错误': 'Invalid format',
  '电路已载入': 'Circuit loaded',
  '载入失败: {msg}': 'Load failed: {msg}',
  '保存失败。请导出电路文件备份。': 'Save failed. Export the circuit file to keep a backup.',
  '自动保存失败。请导出电路文件备份。': 'Autosave failed. Export the circuit file to keep a backup.',
  '无法删除存档。': 'Could not delete the saved circuit.',
  '无法读取电路文件。': 'Could not read the circuit file.',
  '已导出电路文件': 'Circuit file exported',
  '<b>{name}</b> 已加载 — 可自由编辑': '<b>{name}</b> loaded — edit freely',
  '已恢复上次编辑的电路 — 可从示例下拉重新加载内置实验': 'Restored your last circuit — reload a built-in experiment from the dropdown',
  '分享链接已复制到剪贴板': 'Shareable link copied to clipboard',
  '地址栏分享链接已更新，请复制网址': 'Shareable link updated in address bar — copy the URL',
  '生成分享链接失败': 'Could not create shareable link',
  '已从分享链接载入电路': 'Loaded circuit from shared link',
  '分享链接无效，已改用本地电路': 'Invalid shared link — loaded local circuit instead',
  '本实验全部任务已达成': 'All tasks for this experiment complete',

  /* app.js — 快捷键帮助浮层 */
  'Keyboard Shortcuts <span>快捷键一览</span>': 'Keyboard Shortcuts',
  '编辑与布线': 'Editing & Wiring',
  '选择 / 移动工具': 'Select / Move tool',
  '绘制导线工具': 'Draw wire tool',
  '旋转选中元件': 'Rotate selected element',
  '复制 / 粘贴': 'Copy / Paste',
  '删除选中对象': 'Delete selection',
  '撤销 / 重做': 'Undo / Redo',
  '取消布线 / 关闭浮窗': 'Cancel wire / close overlay',
  '视图与模式': 'View & Modes',
  '电路 / 小信号 / 对比模式': 'Circuit / Small-Signal / Compare',
  '适应视图': 'Fit view',
  '放大 / 缩小': 'Zoom in / out',
  '平移画布': 'Pan canvas',
  '仪表与显示': 'Instruments & Overlays',
  '打开 / 关闭示波器': 'Toggle oscilloscope',
  '显示 / 隐藏节点电压': 'Toggle node voltages',
  '显示 / 隐藏网格': 'Toggle grid',
  '打开 / 关闭快捷键帮助': 'Toggle shortcuts help',

  /* app.js — 小信号显示 & 状态栏 */
  '短路': 'Short',
  '开路': 'Open',
  'r_d≈∞ 开路': 'r_d≈∞ open',
  '原电路 → 小信号等效 (f₀={f0})': 'Original circuit → small-signal equivalent (f₀={f0})',
  'DC: 求解失败 — {err}': 'DC: solve failed — {err}',
  'DC 收敛 · {n} 节点 · {nd} 二极管 · NR {it} 迭代': 'DC converged · {n} nodes · {nd} diodes · NR {it} iterations',

  /* util.js — 状态 & 摘要 */
  '正向导通': 'Forward (ON)',
  '反向击穿 (稳压)': 'Reverse breakdown (regulating)',
  '反向': 'Reverse-biased',
  '截止': 'Cut off',
  '光电流 (反偏)': 'Photocurrent (reverse-biased)',
  '闭合': 'closed',
  '断开': 'open',

  /* netlist.js */
  '电路中没有 Ground 元件，已自动选择节点 “{node}” 作为参考节点 (0 V)。绝对电位以它为基准。': 'No Ground element in the circuit — node “{node}” was picked automatically as the reference (0 V). All potentials are measured against it.',
  '{name} 两端接在同一节点上 — 电压源短路': '{name} has both terminals on the same node — voltage source shorted',
  '{name} 两个输入端接在同一节点上 — 运放虚短约束退化 (矩阵奇异)': '{name} has both inputs on the same node — the op-amp virtual-short constraint degenerates (singular matrix)',
  '{name} 未连接任何导线或引脚': '{name} is not connected to any wire or pin',
  '节点 {name} 只连接了电容/开路元件 — DC 下为悬空节点，电位不定': 'Node {name} connects only capacitors/open elements — floating at DC, its potential is undefined',
  '悬空线': 'dangling wire',
  '等{n}个连接': '+{n} more',

  /* solver.js */
  '矩阵奇异：可能存在悬空节点、电压源并联冲突或未接地回路': 'Singular matrix: check for floating nodes, conflicting parallel voltage sources, or a missing path to ground',
  'DC 工作点未收敛。检查直流偏置、悬空节点与电源连接后重试。': 'The DC operating point did not converge. Check bias, floating nodes and supply connections, then retry.',
  '直流开路': 'DC open',
  '直流短路': 'DC short',
  '理想运放 · 线性区': 'Ideal op-amp · linear',
  '受控电流源': 'Controlled source',
  '奇异矩阵': 'singular matrix',
  't={t} 处瞬态未收敛，波形截断于此。可尝试减小步长。': 'Transient did not converge at t={t}; the waveform is truncated there. Try fewer simulation steps.',

  /* smallsig.js — 转换规则 */
  '电阻保留': 'Resistor — kept as is',
  '电容保留 (小信号下不可视为开路)': 'Capacitor — kept (must NOT be treated as an open circuit at AC)',
  '电感保留': 'Inductor — kept as is',
  '保留 AC 激励 (DC 偏置置零)': 'AC excitation kept (DC bias zeroed)',
  'DC 电压源 → 短路 (无 AC 分量)': 'DC voltage source → short (no AC component)',
  '保留 AC 激励': 'AC excitation kept',
  'DC 电流源 → 开路 (无 AC 分量)': 'DC current source → open (no AC component)',
  '闭合开关 → 短路': 'Closed switch → short',
  '断开开关 → 开路': 'Open switch → open',
  '电流表 → 短接 (内阻≈0)': 'Ammeter → short (≈0 impedance)',
  '电压表 → 开路 (内阻 1GΩ)': 'Voltmeter → open (1 GΩ impedance)',
  '运放保留 (理想线性器件)': 'Op-amp kept (ideal linear device)',
  '受控源保留 (线性器件)': 'Controlled source kept (linear device)',
  '变容二极管 → 结电容 Cj(V_Q)': 'Varactor → junction capacitance Cj(V_Q)',
  '二极管 → 动态电阻 r_d': 'Diode → dynamic resistance r_d',
  '二极管 → Rs + (r_d∥Cj)': 'Diode → Rs + (r_d∥Cj)',
  '虚短虚断': 'virtual short · virtual open',
  'r_d≈∞ (近似开路)': 'r_d≈∞ (nearly open)',
  '光电二极管: 恒定光电流 Iph 在小信号中为开路 (不随交流变化), 仅保留 r_d': 'Photodiode: the constant photocurrent I<sub>ph</sub> is an open circuit in small-signal (it does not vary with the signal) — only r<sub>d</sub> remains.',
  '变容二极管: DC 开路, 小信号仅剩结电容 Cj(V_Q) = Cj0/(1−V_Q/φ0)^m': 'Varactor: open at DC; the small-signal model is just the junction capacitance C<sub>j</sub>(V<sub>Q</sub>) = C<sub>j0</sub>/(1−V<sub>Q</sub>/φ<sub>0</sub>)<sup>m</sup>',

  /* workbench.js */
  '原电路 · DC 工作点': 'Original circuit · DC operating point',
  '小信号等效模型': 'Small-signal equivalent',
  '小信号等效模型 · 自动生成 (只读, 分析频率 {f})': 'Small-signal equivalent · auto-generated (read-only, analysis frequency {f})',
  '拖入元件开始搭建电路 · 拖动引脚可拉出导线': 'Drag components in to start building · drag from a pin to draw a wire',
  '该模式为只读视图 — 切回「电路模式」编辑电路 (平移: 拖动/Alt+拖动, 缩放: 滚轮)': 'This mode is a read-only view — switch back to Circuit mode to edit (pan: drag / Alt+drag, zoom: wheel)',
  '导线工具: 从引脚单击开始, 依次单击转折点, 点击另一引脚结束': 'Wire tool: click a pin to start, click to add bends, click another pin to finish',
  '布线': 'Wiring',
  '→ 吸附 {desc}': '→ snap {desc}',
  '单击添加点 / 点击引脚结束 · Esc 取消': 'click to add a point / click a pin to finish · Esc to cancel',
  '布线中… 单击添加转折点, 点击目标引脚或双击结束': 'Wiring… click to add bends, click the target pin or double-click to finish',
  '导线端点': 'wire end',
  '导线 (T 接)': 'wire (T-junction)',
  '已复制 {n} 个元件': 'Copied {n} components',
  '{name} 已闭合': '{name} closed',
  '{name} 已断开': '{name} opened',
  '电路为空, 无法导出': 'Circuit is empty — nothing to export',
  '原理图已导出为 PNG': 'Schematic exported as PNG',

  /* scope.js */
  'Oscilloscope <span>示波器</span>': 'Oscilloscope',
  '周期数': 'Periods',
  '⏸ 冻结': '⏸ Hold',
  '▶ 继续': '▶ Run',
  '冻结当前波形，便于游标精确测量': 'Freeze waveforms for precise cursor measurement',
  'HOLD · 已冻结': 'HOLD',
  '关闭': 'Close',
  '关闭通道': 'Off',
  '游标 A': 'Cursor A',
  '游标 B': 'Cursor B',
  '清除': 'Clear',
  '导出 CSV': 'Export CSV',
  '标出周期': 'Mark cycle',
  '需要至少两次上穿平均值的波形': 'A trace must cross its mean twice on rising edges',
  '将游标 A 和 B 放在最后两次上穿平均值的位置': 'Place cursors A and B at the last two rising mean crossings',
  '每通道独立量程 (V/div 或 A/div)。时基按最高信号源频率设置，修改电路后自动刷新。': 'Each channel auto-ranges in V/div or A/div. The fastest source sets the time scale. Editing the circuit refreshes the traces.',
  '信号源 {f}': 'Source {f}',
  '无 AC 信号源': 'No AC source',
  '加载电路并求解 DC 后显示波形': 'Build a circuit and solve DC to see waveforms',
  '加载电路并求解后可用游标测量': 'Solve a circuit first, then measure with cursors',
  '点「游标 A/B」→ 在波形上单击放置; 拖动虚线可微调。': 'Click “Cursor A/B”, then click on the waveform to place it; drag the dashed line to fine-tune.',
  '未放置': 'not placed',
  '平均值': 'Mean',
  '有效值': 'RMS',
  '频率': 'Freq',

  /* panels.js — 属性页 */
  'Component Parameters <span class="h-en">元件参数</span>': 'Component Parameters',
  '名称 Name': 'Name',
  '状态 State': 'State',
  '已闭合, 点击断开': 'Closed — click to open',
  '已断开, 点击闭合': 'Open — click to close',
  '▸ 高级参数 (Advanced)': '▸ Advanced parameters',
  '▾ 高级参数 (Advanced)': '▾ Advanced parameters',
  'DC Operating Point <span class="h-en">本元件工作点</span>': 'DC Operating Point',
  'Circuit Settings <span class="h-en">电路设置</span>': 'Circuit Settings',
  '温度 Temperature': 'Temperature',
  '分析频率 f₀': 'Analysis frequency f₀',
  '小信号显示用': 'used for small-signal display',
  '温度影响 V<sub>T</sub>=kT/q 与 I<sub>S</sub>(T) — 所有分析实时联动。选中元件可编辑其参数。': 'Temperature affects V<sub>T</sub>=kT/q and I<sub>S</sub>(T) — every analysis updates in real time. Select a component to edit its parameters.',
  '统计 <span class="h-en">Statistics</span>': 'Statistics',
  '元件': 'Elements',
  '导线 (数量)': 'Wires',
  '二极管': 'Diodes',
  '节点': 'Nodes',
  'DC 分析失败': 'DC analysis failed',
  '电压 V': 'Voltage V',
  '电流 I': 'Current I',
  '功耗 P': 'Power P',
  '状态': 'State',
  '结电压 V<sub>j</sub>': 'Junction voltage V<sub>j</sub>',
  '相对亮度': 'Relative brightness',
  '参考节点 (0 V)': 'Reference node (0 V)',

  /* panels.js — DC 页 */
  'Node Voltages <span class="h-en">节点电压</span>': 'Node Voltages',
  'Elements · V / I / P <span class="h-en">元件结果 (点击行选中)</span>': 'Elements · V / I / P',
  'DC Sweep <span class="h-en">直流扫描 · 转移特性</span>': 'DC Sweep',
  '扫描源': 'Sweep source',
  '观察量': 'Observe',
  '范围 (V)': 'Range (V)',
  '运行扫描': 'Run sweep',
  '无结果': 'No result',
  'DC 求解失败': 'DC solve failed',
  '收敛 · Newton–Raphson {n} 次迭代': 'Converged · Newton–Raphson, {n} iterations',
  '{n} 节点': '{n} nodes',
  '自动参考节点': 'auto reference node',
  'GND (参考)': 'GND (ref)',
  '合计耗散': 'Total dissipation',
  '请输入扫描终点': 'Enter the sweep end value',
  '扫描值 (V)': 'Swept value (V)',

  /* panels.js — I–V 页 */
  '选择二极管': 'Select diode',
  '温度族 T±25K': 'Temperature family T±25K',
  '器件 I–V 特性 (端口电压, 含 Rs 压降)。金色点 = 工作点 Q, 虚线 = Q 点切线 (斜率 g_d)。': 'Device I–V characteristic (terminal voltage, includes the Rs drop). Gold dot = operating point Q, dashed = tangent at Q (slope g<sub>d</sub>).',
  '工作点读数 <span class="h-en">Q-point Readout</span>': 'Q-point Readout',
  '电路中没有二极管。从左侧元件库拖入一个 PN Junction Diode 开始实验。': 'No diode in the circuit. Drag a PN Junction Diode from the library on the left to start experimenting.',
  '切线': 'tangent',
  '负载线': 'Load line',
  'i = ({e} − v)/{r}': 'i = ({e} − v)/{r}',
  'DC 分析失败, 无法标注 Q 点': 'DC analysis failed — cannot mark the Q point',

  /* panels.js — 小信号页 */
  'Small-Signal Parameters <span class="h-en">小信号参数 (由 DC 工作点求导)</span>': 'Small-Signal Parameters',
  '生成小信号等效电路': 'Generate small-signal equivalent',
  '⬓ 与原电路对比': '⬓ Compare with original',
  '等效电路保留原拓扑: 元件在原位置被替换。切到「小信号模式」/「对比模式」查看, 左下角有对应关系图例。': 'The equivalent circuit keeps the original topology: components are replaced in place. Switch to Small-Signal / Compare mode to view it — a mapping legend appears at the lower left.',
  '转换对应表 <span class="h-en">Original → Small-Signal</span>': 'Original → Small-Signal Mapping',
  '传递特性 @ f₀ <span class="h-en">Transfer (需设置输入/输出节点)</span>': 'Transfer @ f₀',
  '线性近似 vs 真实响应 <span class="h-en">Linearization Quality</span>': 'Linearization Quality',
  '需要: 电路中有一个带 AC 分量的电压源。下面滑块直接修改它的 AC 幅度。': 'Requires a voltage source with an AC component. The slider below directly changes its AC amplitude.',
  'AC 幅度': 'AC amplitude',
  '橙色 = 瞬态算出的真实 i_D (非线性), 金色虚线 = 小信号线性近似 I_Q + g_d·(v_D−V_Q)。两线重合 → 小信号近似有效。': 'Orange = true i<sub>D</sub> from the transient solve (nonlinear), gold dashed = small-signal linear approximation I<sub>Q</sub> + g<sub>d</sub>·(v<sub>D</sub>−V<sub>Q</sub>). Overlapping curves → the small-signal approximation holds.',
  '计算「误差 vs 幅度」曲线': 'Plot error vs amplitude',
  '需要先成功求解 DC 工作点': 'Requires a successfully solved DC operating point first',
  'Q 点 I<sub>DQ</sub>': 'Q-point I<sub>DQ</sub>',
  'Q 点 V<sub>DQ</sub>': 'Q-point V<sub>DQ</sub>',
  '未启用 (Cj0=0)': 'not enabled (Cj0=0)',
  'V<sub>T</sub>={vt} (T={tK}), n={n}, I<sub>S</sub>={is}。近似 r<sub>d</sub>≈nV<sub>T</sub>/I<sub>DQ</sub> 的成立条件: I<sub>DQ</sub> ≫ I<sub>S</sub> (正向导通)。': 'V<sub>T</sub>={vt} (T={tK}), n={n}, I<sub>S</sub>={is}. The approximation r<sub>d</sub>≈nV<sub>T</sub>/I<sub>DQ</sub> holds when I<sub>DQ</sub> ≫ I<sub>S</sub> (forward conduction).',
  '电路中没有二极管': 'No diodes in the circuit',
  '→ 小信号等效': '→ small-signal equivalent',
  '值': 'Value',
  '增益': 'Gain',
  '相位': 'Phase',
  'H = V<sub>out</sub>/V<sub>in</sub>, 在 f₀={f0} 处由小信号电路求解。输入/输出节点: 右键引脚设置 (绿色 IN / 紫色 OUT 标记)。': 'H = V<sub>out</sub>/V<sub>in</sub>, solved from the small-signal circuit at f₀={f0}. Set input/output nodes by right-clicking a pin (green IN / purple OUT markers).',
  '未设置输入/输出节点 — 右键点击元件引脚 → 「设为输入/输出节点」。': 'No input/output node set — right-click an element pin → “Set as input/output node”.',
  '电路中没有电压源的 AC 分量 — 给电源设置 AC 扰动幅度 (选中电源 → AC 扰动幅度), 即可观察线性化效果。': 'No voltage source in the circuit has an AC component — set an AC amplitude on a source (select it → AC perturbation amplitude) to watch linearization in action.',
  '实际': 'actual',
  '线性近似': 'linear approx',
  '最大偏差 |Δi|/max|i|': 'Max error |Δi|/max|i|',
  '小信号近似成立 (偏差 < 5%), 线性模型可信': 'Small-signal approximation holds (error < 5%) — the linear model is trustworthy.',
  '偏差开始显现: 幅度已不算“小”, 二次非线性项产生可观测的谐波失真': 'Error becoming visible: the amplitude is no longer “small” — the quadratic nonlinearity produces observable harmonic distortion.',
  '明显失真: 线性近似不再成立, 器件在整个摆动范围内经历了不同的 g_d': 'Severe distortion: the linear approximation no longer holds — the device sweeps through very different g<sub>d</sub> values across the swing.',
  '需要带 AC 分量的电压源': 'Requires a voltage source with an AC component',
  '最大线性化偏差 (%) 随 AC 输入幅度的增长 — 幅度增大后偏差呈平方律增长 (二次项主导), 这就是“小信号”的边界。': 'Growth of the max linearization error (%) with AC input amplitude — beyond small amplitudes the error grows quadratically (second-order term dominates): this is the boundary of “small-signal”.',
  'AC 幅度 (V)': 'AC amplitude (V)',
  '偏差 (%)': 'Error (%)',

  /* panels.js — 瞬态页 */
  'Transient Setup <span class="h-en">瞬态设置</span>': 'Transient Setup',
  '仿真时长': 'Duration',
  '步数': 'Steps',
  '归一化显示 (每条曲线按自身幅度缩放, 便于同时观察电压与电流)': 'Normalize (each trace scaled to its own amplitude, so voltage and current are visible together)',
  '▶ 运行瞬态分析': '▶ Run transient analysis',
  '归一化幅度': 'Normalized amplitude',
  '完成': 'Done',
  '部分完成': 'Partial',
  '{n} 采样点': '{n} samples',

  /* panels.js — 频率响应页 */
  'AC Analysis Setup <span class="h-en">基于工作点线性化</span>': 'AC Analysis Setup',
  '输入节点 IN': 'Input node IN',
  '输出节点 OUT': 'Output node OUT',
  '▶ 运行频率扫描': '▶ Run frequency sweep',
  'Bode 幅频 |H| (dB), 对数频率轴': 'Bode magnitude |H| (dB), log frequency axis',
  '相频 ∠H (°)': 'Phase ∠H (°)',
  '电路中没有 AC 激励源 — 小信号电路里所有独立源都被置零, H(jω)≡0。请选中一个电压源, 设置「AC 扰动幅度」> 0 后再运行。': 'No AC excitation source in the circuit — every independent source is zeroed in the small-signal circuit, so H(jω)≡0. Select a voltage source, set its AC amplitude > 0, then run again.',
  '-3dB 频率': '-3dB frequency',
  '所有 AC 分析在 DC 工作点处线性化: r<sub>d</sub>、C<sub>j</sub> 由 Q 点决定。含结电容的二极管在高端频率会表现出低通特性。': 'All AC analysis is linearized at the DC operating point: r<sub>d</sub> and C<sub>j</sub> follow from Q. Diodes with a junction capacitance show low-pass behavior at high frequencies.',

  /* panels.js — 物理关系页 */
  '拖动滑块, 观察物理量之间的实时联动。所有曲线基于当前选中二极管 (或电路中第一个二极管) 的模型参数。': 'Drag the sliders to watch physical quantities interact in real time. All curves use the model parameters of the selected diode (or the first diode in the circuit).',
  '温度 → 热电压 V<sub>T</sub>': 'Temperature → thermal voltage V<sub>T</sub>',
  '温度 T': 'Temperature T',
  '温度 → 二极管电流 (恒定 V<sub>D</sub>)': 'Temperature → diode current (constant V<sub>D</sub>)',
  '恒压下 I<sub>D</sub>(T) ∝ I<sub>S</sub>(T)·e<sup>V/nV<sub>T</sub></sup> — 温度升高, I<sub>S</sub> 指数增长占主导 → 电流大幅上升 (这就是二极管负温度系数 ≈ −2mV/°C 的来源)。': 'At constant voltage I<sub>D</sub>(T) ∝ I<sub>S</sub>(T)·e<sup>V/nV<sub>T</sub></sup> — as T rises, the exponential growth of I<sub>S</sub> dominates → the current rises sharply (the origin of the diode’s ≈ −2mV/°C temperature coefficient).',
  'DC 电流 → 动态电阻 r<sub>d</sub>': 'DC current → dynamic resistance r<sub>d</sub>',
  '偏置电流 I<sub>DQ</sub>': 'Bias current I<sub>DQ</sub>',
  'r<sub>d</sub> = nV<sub>T</sub>/I<sub>DQ</sub> — 双曲反比: 电流每增大 10×, r<sub>d</sub> 缩小 10×。金线 = 当前工作点。': 'r<sub>d</sub> = nV<sub>T</sub>/I<sub>DQ</sub> — inverse hyperbolic: 10× more current → 10× less r<sub>d</sub>. Gold line = current operating point.',
  '饱和电流 I<sub>S</sub> → I–V 曲线': 'Saturation current I<sub>S</sub> → I–V curve',
  'I<sub>S</sub> 倍率': 'I<sub>S</sub> multiplier',
  'I<sub>S</sub> 增大 (等效于更高温度 / 锗材料 / Schottky) → 同样电压下电流更大, 曲线左移。': 'A larger I<sub>S</sub> (equivalent to higher temperature / germanium / Schottky) → more current at the same voltage; the curve shifts left.',
  '频率 → 结电容阻抗': 'Frequency → junction-capacitance impedance',
  '频率 f': 'Frequency f',
  'r<sub>d</sub> ∥ C<sub>j</sub> 的阻抗 |Z|(f): 低频呈阻性 (r<sub>d</sub>), 超过拐点 f ≈ 1/(2πr<sub>d</sub>C<sub>j</sub>) 后呈容性下降。金线 = 当前 f₀。需在二极管参数中启用 C<sub>j0</sub>。': 'Impedance |Z|(f) of r<sub>d</sub> ∥ C<sub>j</sub>: resistive at low frequency (r<sub>d</sub>), capacitive rolloff beyond the corner f ≈ 1/(2πr<sub>d</sub>C<sub>j</sub>). Gold line = current f₀. Enable C<sub>j0</sub> in the diode parameters first.',
  '反向偏置 → Zener 击穿': 'Reverse bias → Zener breakdown',
  '击穿电压 BV': 'Breakdown voltage BV',
  '反向击穿区: v < −BV 后电流按 1/Z<sub>Z</sub> 的斜率急剧上升 — 陡峭的击穿特性是"稳压"的物理本质。': 'Reverse breakdown region: for v < −BV the current rises steeply with slope 1/Z<sub>Z</sub> — this sharp breakdown characteristic is the physical essence of voltage regulation.',
  'LED 电流 → 相对亮度': 'LED current → relative brightness',
  '相对亮度 ≈ I<sub>F</sub> (线性近似, 以 20mA 为 100%)。真实器件在大电流下因结温升高出现效率下跌 (efficiency droop) — 此处为教学简化。': 'Relative brightness ≈ I<sub>F</sub> (linear approximation, 100% at 20 mA). Real devices suffer efficiency droop at high current as the junction heats up — simplified here for teaching.',
  '当前 T': 'current T',
  '亮度 (%)': 'Brightness (%)',

  /* panels.js — 任务页 & 说明页 */
  'Challenges <span class="h-en">实验任务</span>': 'Challenges',
  '实验任务': 'Tasks',
  '从顶栏「示例实验」加载一个实验, 这里会出现该实验的挑战任务, 并随你的电路实时判定完成状态。': 'Load an experiment from the “Examples” dropdown in the toolbar — its challenge tasks will appear here, with completion judged live against your circuit.',
  '达成': 'Done',
  '该实验暂无任务。': 'This experiment has no tasks.',
  '判定实时进行; 标注「需瞬态」的任务请先在「瞬态」页运行一次分析 (每次改电路后需重跑)。': 'Checks run in real time; tasks marked “needs transient” require running a transient analysis first (re-run it after each circuit change).',
  '当前实验 <span class="h-en">Experiment</span>': 'Current Experiment',
  '已选中 {n} 个对象 — 选中单个元件查看其物理说明。': '{n} objects selected — select a single element to read its physics explanation.',
  '当前电路的小信号概览': 'Small-signal overview of this circuit',
  '导线点': 'wire point',

  /* explain.js — 章节标题 */
  'What is it? 这是什么': 'What is it?',
  'How does it work? 如何工作': 'How does it work?',
  'Why this behavior? 为什么': 'Why this behavior?',
  'Mathematical Model 数学模型 — Shockley 方程': 'Mathematical Model — the Shockley equation',
  'Relationships 参数关系': 'Relationships',
  '当前工作点 Q': 'Current operating point Q',
  'Small-Signal Interpretation 小信号解释': 'Small-Signal Interpretation',
  'How & Why': 'How & Why',
  'Model': 'Model',
  'Small-Signal': 'Small-Signal',
  'How does it work?': 'How does it work?',
  'Why this behavior?': 'Why this behavior?',
  'How & Why: 虚短与虚断': 'How & Why: virtual short, virtual open',
  '当前状态': 'Current state',
  '当前读数': 'Current reading',
  '当前工作点': 'Current operating point',
  'Why?': 'Why?',
  'How to use?': 'How to use?',
  '关于本实验室': 'About this lab',
  '推荐学习路径': 'Suggested learning path',
  '统一约定': 'Conventions used throughout',
  'DC 工作点是怎么算的?': 'How is the DC operating point computed?',
  '为什么需要迭代?': 'Why is iteration needed?',
  'I–V 特性页怎么用?': 'How to use the I–V page?',
  '小信号等效为什么成立?': 'Why is the small-signal equivalent valid?',
  '本实验室的转换规则': 'Conversion rules used in this lab',
  '适用条件 (何时失效?)': 'Validity conditions (when does it fail?)',
  '瞬态分析怎么算?': 'How is the transient analysis computed?',
  '初值说明': 'Initial conditions',
  '频率响应怎么算?': 'How is the frequency response computed?',
  '任务系统': 'Task system',
  '物理关系页': 'Physics relations page',

  /* 参数标签 (@param: 前缀) */
  '@param:电阻 Resistance': 'Resistance',
  '@param:电容 Capacitance': 'Capacitance',
  '@param:电感 Inductance': 'Inductance',
  '@param:直流电压 DC': 'DC voltage',
  '@param:AC 扰动幅度': 'AC perturbation amplitude',
  '@param:AC 频率': 'AC frequency',
  '@param:AC 相位': 'AC phase',
  '@param:幅度 Amplitude': 'Amplitude',
  '@param:频率 Frequency': 'Frequency',
  '@param:相位 Phase': 'Phase',
  '@param:直流偏置 DC offset': 'DC offset',
  '@param:直流电流 DC': 'DC current',
  '@param:内阻 Impedance': 'Impedance',
  '@param:跨导 gm Transconductance': 'Transconductance gm',
  '@param:饱和电流 Is': 'Saturation current I<sub>S</sub>',
  '@param:暗电流 Is': 'Dark current I<sub>S</sub>',
  '@param:发射系数 n (ideality)': 'Ideality factor n',
  '@param:发射系数 n': 'Ideality factor n',
  '@param:串联电阻 Rs': 'Series resistance R<sub>s</sub>',
  '@param:结电容 Cj0': 'Junction capacitance C<sub>j0</sub>',
  '@param:零偏结电容 Cj0': 'Zero-bias junction capacitance C<sub>j0</sub>',
  '@param:内建电势 φ0': 'Built-in potential φ<sub>0</sub>',
  '@param:梯度系数 m': 'Grading coefficient m',
  '@param:击穿电压 BV': 'Breakdown voltage BV',
  '@param:击穿动态电阻 Zz': 'Breakdown dynamic resistance Z<sub>Z</sub>',
  '@param:光生电流 Iph': 'Photocurrent I<sub>ph</sub>',
};

/* ─────────────── 核心 API ─────────────── */
function detect(){
  try{
    const s = localStorage.getItem(LS_KEY);
    if (s==='zh' || s==='en') return s;
  }catch(e){}
  const nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'zh-CN';
  return /^zh\b/i.test(nav) ? 'zh' : 'en';
}
let lang = detect();

function interpolate(s, vars){
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars) ? String(vars[k]) : m);
}
function t(key, vars){
  if (key==null) return '';
  let s = key;
  if (lang==='en') s = EN[key] || key;
  else s = ZH[key] || key;
  return interpolate(s, vars);
}
/* 双语内容选择: pick(zh文本, en文本) */
function pick(zh, en){ return lang==='en' ? en : zh; }
/* 元件类型名 (单语言) */
function typeName(type){
  const d = CL.util && CL.util.TYPES && CL.util.TYPES[type];
  if (!d) return String(type);
  return lang==='en' ? d.name : d.zh;
}
/* 参数行标签: {main, sub} */
function paramLabel(d){
  if (lang==='en'){
    const en = EN['@param:'+d.label];
    return en ? {main: en, sub: d.k} : {main: d.label, sub: d.k};
  }
  const parts = String(d.label).split(' ');
  return {main: parts[0], sub: parts.slice(1).join(' ') || d.k};
}
/* 预设名 */
function presetName(p){ return (lang==='en' && p.en) ? p.en : p.name; }

function setLang(l){
  if (l!==lang){
    try{ localStorage.setItem(LS_KEY, l); }catch(e){}
    location.reload();
  }
}
function toggleLang(){ setLang(lang==='zh' ? 'en' : 'zh'); }

function applyDOM(){
  document.documentElement.lang = lang==='zh' ? 'zh-CN' : 'en';
  document.title = t('Interactive Electronics Circuit Lab · 交互式电子电路实验室');
  document.querySelectorAll('[data-i18n]').forEach(el=>{ el.innerHTML = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-title]').forEach(el=>{ el.title = t(el.dataset.i18nTitle); if(el.tagName==='BUTTON') el.setAttribute('aria-label',el.title); });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el=>{ el.placeholder = t(el.dataset.i18nPlaceholder); });
  const btn = document.getElementById('btnLang');
  if (btn){
    btn.textContent = lang==='zh' ? 'EN' : '中文';
    btn.title = '切换语言 / Switch language';
  }
}
document.addEventListener('DOMContentLoaded', applyDOM);

CL.I18N = { t, pick, lang: ()=>lang, setLang, toggleLang, applyDOM, typeName, paramLabel, presetName };
})();
