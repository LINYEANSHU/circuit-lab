/* ═════════ examples.js — 10 个内置实验电路 (加载后仍可自由编辑) ═════════ */
(function(){
'use strict';
const CL = window.CL;

function builder(){
  const els=[], wires=[], probes=[], ins=[], outs=[];
  const counters={};
  function el(type,x,y,rot=0,params={}){
    const d=CL.util.TYPES[type];
    counters[d.prefix]=(counters[d.prefix]||0)+1;
    const e={id:CL.util.uid(), type, x,y, rot,
      params:{...CL.util.defaultParams(type), ...params},
      name:d.prefix+counters[d.prefix]};
    els.push(e); return e;
  }
  function w(...pts){ wires.push({id:CL.util.uid(), pts:pts.map(([x,y])=>({x,y}))}); }
  const pin=(e,i)=>({kind:'pin', elemId:e.id, pinIdx:i});
  return { el, w, pin,
    get elements(){return els;}, get wires(){return wires;},
    probes, ins, outs };
}

function transistorAmplifier(type,bias,resistance,amplitude){
  const b=builder();
  const input=b.el('vdc',130,240,3,{dc:bias,ac:amplitude});
  const transistor=b.el(type,340,210);
  const load=b.el('res',420,180,1,{R:resistance});
  const supply=b.el('vdc',535,240,3,{dc:10});
  b.el('gnd',220,329);
  b.w([130,210],[310,210]);
  b.w([360,180],[390,180],[390,210],[420,210]);
  b.w([420,150],[535,150],[535,210]);
  b.w([130,270],[130,315],[535,315],[535,270]);
  b.w([360,240],[360,315]);
  b.ins.push(b.pin(input,0));
  b.outs.push(b.pin(transistor,1));
  b.probes.push(...b.ins,...b.outs);
  return b;
}

function finiteFeedbackAmplifier(){
  const b=builder();
  const input=b.el('vdc',130,230,3,{dc:0.1,ac:0.01});
  const opamp=b.el('opampFinite',350,210);
  b.el('res',260,285,0,{R:1000});
  b.el('res',400,285,0,{R:9000});
  b.el('res',525,270,1,{R:10000});
  b.el('gnd',180,339);
  b.w([130,200],[320,200]);
  b.w([320,220],[320,285]);
  b.w([290,285],[370,285]);
  b.w([380,210],[525,210],[525,240]);
  b.w([430,285],[470,285],[470,210]);
  b.w([130,260],[130,325],[525,325],[525,300]);
  b.w([230,285],[230,325]);
  b.ins.push(b.pin(input,0));
  b.outs.push(b.pin(opamp,2));
  b.probes.push(...b.ins,...b.outs);
  return b;
}

const EXAMPLES = [
/* ───────────────────────── 1. 基本二极管电路 ───────────────────────── */
{
  id:'basic', name:'1 · 基本二极管电路 Basic Diode Circuit',
  desc:'最简单的二极管电路: DC 电源 → 限流电阻 → 二极管。观察二极管的导通与截止、正向压降 V_D ≈ 0.6~0.7V, 以及电阻分担的电压。试着把电源电压调到 0.5V 以下, 看二极管是否还能导通。',
  build(){
    const b=builder();
    const V=b.el('vdc',150,250,3,{dc:5});
    const R=b.el('res',270,220,0,{R:1000});
    const D=b.el('diode',390,220,0);
    b.w([150,220],[240,220]);
    b.w([300,220],[360,220]);
    b.w([420,220],[470,220],[470,310],[150,310]);
    b.w([150,280],[150,310]);
    b.el('gnd',260,324,0);
    b.probes.push(b.pin(V,0), b.pin(D,1));
    b.outs.push(b.pin(D,1));
    b.ins.push(b.pin(V,0));
    return b;
  },
  en:{
    name:'1 · Basic Diode Circuit',
    desc:'The simplest diode circuit: DC source, series resistor, diode. Watch the diode conduct and cut off, the forward drop V_D ≈ 0.6–0.7 V, and the share of voltage the resistor takes. Try pulling the source below 0.5 V — does the diode still conduct?',
    tasks:[
      {id:'t1', text:'Change R1 to 2.2 kΩ or larger; the circuit still conducts forward (I_D > 0.5 mA)', hint:'Check the current on the DC Point page; think: R grew 10×, why did the current only halve?'},
      {id:'t2', text:'Watch cutoff: drop the source below 0.36 V so I_D < 2 µA', hint:'The exponential characteristic means extremely small currents at low voltage — the "dead zone".'},
    ],
  },
  tasks: [
    {id:'t1', text:'把 R1 改为 2.2 kΩ 或更大, 电路中仍有正向导通 (I_D > 0.5 mA)', hint:'在「工作点」页核对电流; 思考: R 增大十倍, 电流为何几乎只减半?'},
    {id:'t2', text:'观察截止: 把电源降到 0.36V 以下, 使 I_D < 2 µA', hint:'指数特性在低压下电流极小 — 这就是"死区"。'},
  ],
},
/* ───────────────────────── 2. 二极管直流偏置 ───────────────────────── */
{
  id:'bias', name:'2 · 二极管 DC 偏置与 Q 点 Diode DC Biasing',
  desc:'直流偏置决定静态工作点 Q (V_DQ, I_DQ)。电源自带 10mV AC 扰动 — 在「I–V 特性」页观察 Q 点沿曲线移动, 在「小信号」页看动态电阻 r_d = nV_T/I_DQ 随偏置电流增大而减小。调整 R1 或电源电压, 观察 Q 点与 r_d 的联动变化。',
  build(){
    const b=builder();
    const V=b.el('vdc',150,250,3,{dc:5, ac:0.01, freq:1000});
    const R=b.el('res',270,220,0,{R:4700});
    const D=b.el('diode',390,220,0);
    b.w([150,220],[240,220]);
    b.w([300,220],[360,220]);
    b.w([420,220],[470,220],[470,310],[150,310]);
    b.w([150,280],[150,310]);
    b.el('gnd',260,324,0);
    b.probes.push(b.pin(V,0), b.pin(D,0), b.pin(D,1));
    b.outs.push(b.pin(D,0));
    b.ins.push(b.pin(V,0));
    return b;
  },
  en:{
    name:'2 · Diode DC Biasing & Q-Point',
    desc:'DC biasing sets the static operating point Q (V_DQ, I_DQ). The source carries a 10 mV AC perturbation — watch Q move along the I–V curve on the I–V page, and on the Small-Signal page see the dynamic resistance r_d = nV_T/I_DQ fall as the bias current rises. Adjust R1 or the source voltage and watch Q and r_d move together.',
    tasks:[
      {id:'t1', text:'Push the bias current above 2 mA', hint:'Decrease R1 or raise the source; watch r_d = nV_T/I_D shrink accordingly.'},
      {id:'t2', text:'Raise the temperature above 60 °C and watch r_d and the I–V curve shift', hint:'Temperature affects V_T and I_S(T); tick the temperature family on the I–V page.'},
    ],
  },
  tasks: [
    {id:'t1', text:'把偏置电流提高到 2 mA 以上', hint:'减小 R1 或提高电源; 看 r_d = nV_T/I_D 同步变小。'},
    {id:'t2', text:'把温度升到 60°C 以上, 观察 r_d 与 I–V 曲线的移动', hint:'温度影响 V_T 与 I_S(T), 在「I–V 特性」页勾选温度族。'},
  ],
},
/* ───────────────────────── 3. 半波整流 ───────────────────────── */
{
  id:'hwr', name:'3 · 半波整流 Half-Wave Rectifier',
  desc:'交流输入经二极管后只剩正半周。在「瞬态」页观察输入/输出波形与二极管电流; 注意输出峰值 ≈ V_p − V_D(on)。提高频率或幅度, 观察导通死区 (crossover distortion) 的相对变化。',
  build(){
    const b=builder();
    const V=b.el('vac',140,260,3,{ac:5, freq:50});
    const D=b.el('diode',260,230,0);
    const R=b.el('res',440,270,1,{R:1000});
    b.w([140,230],[230,230]);
    b.w([290,230],[440,230],[440,240]);
    b.w([440,300],[440,330],[140,330]);
    b.w([140,290],[140,330]);
    b.el('gnd',240,344,0);
    b.probes.push(b.pin(V,0), b.pin(D,1));
    b.outs.push(b.pin(D,1));
    b.ins.push(b.pin(V,0));
    return b;
  },
  en:{
    name:'3 · Half-Wave Rectifier',
    desc:'After the diode, only the positive half of the AC input survives. Watch the input/output waveforms and the diode current on the Transient page; the output peak ≈ V_p − V_D(on). Raise the frequency or amplitude and watch the relative size of the conduction dead zone (crossover distortion).',
    tasks:[
      {id:'t1', text:'Raise the input amplitude to 7 V; the output peak stays > 6.2 V', hint:'Peak ≈ V_p − V_D(on); use the oscilloscope or the Transient page.'},
      {id:'t2', text:'Change the load R to 200 Ω; the output peak stays > 4.3 V', hint:'A heavier load draws more current, so the diode drops more voltage.'},
    ],
  },
  tasks: [
    {id:'t1', text:'把输入幅度提高到 7 V, 输出峰值仍 > 6.2 V', hint:'峰值 ≈ V_p − V_D(on); 用示波器或瞬态页观察。'},
    {id:'t2', text:'把负载 R 改为 200 Ω, 输出峰值仍 > 4.3 V', hint:'重载下电流更大, 二极管压降也更大。'},
  ],
},
/* ───────────────────────── 4. 桥式整流 ───────────────────────── */
{
  id:'bridge', name:'4 · 桥式整流 Bridge Rectifier',
  desc:'四只二极管组成电桥: 正半周 D1、D4 导通, 负半周 D2、D3 导通, 两个半周都以同一方向流过负载 — 输出频率是输入的两倍。在「瞬态」页对比 D1 电流与输出电压; 两个二极管的导通压降 (≈1.2V) 使输出峰值低于半波整流。',
  build(){
    const b=builder();
    const V=b.el('vac',130,280,3,{ac:6, freq:50});
    /* 节点: A(360,250)=源+  B(360,350)=源−  P(600,250)=out+  Q(600,350)=out− */
    const D1=b.el('diode',480,180,0);   /* A→P 顶部 */
    const D2=b.el('diode',480,290,0);   /* B→P */
    const D3=b.el('diode',510,140,2);   /* Q→A 顶部回流 (方向朝左) */
    const D4=b.el('diode',400,390,2);   /* Q→B 底部回流 (方向朝左) */
    const R=b.el('res',700,300,1,{R:1000});
    /* 源 → 桥 */
    b.w([130,250],[360,250]);
    b.w([130,310],[240,310],[240,350],[360,350]);
    /* D1 环路: A → 上 → D1(A@450,180 K@510,180) → P */
    b.w([360,250],[360,180],[450,180]);
    b.w([510,180],[600,180],[600,250]);
    /* D2 环路: B → 中 → D2(A@450,290 K@510,290) → P */
    b.w([360,350],[360,290],[450,290]);
    b.w([510,290],[600,290],[600,250]);
    /* D3 环路: Q → 右 → 顶 → D3(A@540,140 K@480,140) → 回 A */
    b.w([600,350],[600,420],[660,420],[660,140],[540,140]);
    b.w([480,140],[360,140],[360,180]);
    /* D4 环路: Q → 底 → D4(A@430,390 K@370,390) → 回 B */
    b.w([600,350],[560,350],[560,390],[430,390]);
    b.w([370,390],[240,390],[240,350]);
    /* 负载 (输出负端 Q 接地 — 桥式输出以负载负端为参考) */
    b.w([600,250],[700,250],[700,270]);
    b.w([700,330],[700,350],[600,350]);
    b.el('gnd',660,364,0);
    b.probes.push(b.pin(V,0), b.pin(D1,1), b.pin(R,1));
    b.outs.push(b.pin(D1,1));
    b.ins.push(b.pin(V,0));
    return b;
  },
  en:{
    name:'4 · Bridge Rectifier',
    desc:'Four diodes form a bridge: on the positive half-cycle D1/D4 conduct, on the negative half D2/D3 — both halves flow through the load in the same direction, so the output frequency is twice the input. Compare the D1 current with the output voltage on the Transient page. Two conducting drops (≈ 1.2 V) put the bridge peak below the half-wave rectifier.',
    tasks:[
      {id:'t1', text:'Set the input amplitude to 4 V; all four diodes still conduct', hint:'Positive half: D1/D4; negative half: D2/D3. Watch i(D1)–i(D4) on the oscilloscope.'},
      {id:'t2', text:'Set the frequency to 120 Hz; the output ripple is still twice the input frequency', hint:'Count how many output valleys there are per 20 ms.'},
    ],
  },
  tasks: [
    {id:'t1', text:'把输入幅度改为 4 V, 四只二极管仍全部导通', hint:'正半周 D1/D4, 负半周 D2/D3; 用示波器看 i(D1)~i(D4)。'},
    {id:'t2', text:'把频率改为 120 Hz, 输出脉动频率仍是输入的两倍', hint:'数一数每 20 ms 内输出有几个波谷。'},
  ],
},
/* ───────────────────────── 5. 二极管限幅器 ───────────────────────── */
{
  id:'clipper', name:'5 · 二极管限幅器 Diode Clipper',
  desc:'当输出试图超过 V_bias + V_D(on) ≈ 2.6V 时, 二极管导通把波形"削平"。在「瞬态」页观察限幅效果; 在「DC 扫描」(工作点页) 看转移特性 V_out vs V_in 的拐点。调整 V2 偏置电压改变限幅电平。',
  build(){
    const b=builder();
    const V=b.el('vac',130,250,3,{ac:4, freq:1000});
    const R=b.el('res',250,220,0,{R:1000});
    const D=b.el('diode',340,130,3);
    const V2=b.el('vdc',450,60,2,{dc:2});
    b.w([130,220],[220,220]);
    b.w([280,220],[420,220]);
    b.w([130,280],[130,300],[420,300],[540,300]);
    b.w([340,220],[340,160]);
    b.w([340,100],[340,60],[420,60]);
    b.w([480,60],[540,60]);
    b.w([540,60],[540,300]);
    b.el('gnd',240,314,0);
    b.probes.push(b.pin(V,0), b.pin(R,1));
    b.outs.push(b.pin(R,1));
    b.ins.push(b.pin(V,0));
    return b;
  },
  en:{
    name:'5 · Diode Clipper',
    desc:'When the output tries to exceed V_bias + V_D(on) ≈ 2.6 V, the diode conducts and "flattens" the waveform. Watch the clipping on the Transient page; on the DC Sweep (DC Point page) inspect the V_out vs V_in transfer kink. Adjust V2 to move the clipping level.',
    tasks:[
      {id:'t1', text:'Set the bias source V2 to 3 V', hint:'Select V2 and edit its DC voltage.'},
      {id:'t2', text:'Needs transient: the output is clipped between 3.4 and 3.8 V', hint:'The top of the waveform is flattened near V2 + V_D(on).'},
    ],
  },
  tasks: [
    {id:'t1', text:'把偏置源 V2 设为 3 V', hint:'选中 V2 修改直流电压。'},
    {id:'t2', text:'需瞬态: 输出被限幅在 3.4 ~ 3.8 V 之间', hint:'上峰被削平在 V2 + V_D(on) 附近。'},
  ],
},
/* ───────────────────────── 6. 二极管钳位器 ───────────────────────── */
{
  id:'clamper', name:'6 · 二极管钳位器 Diode Clamper',
  desc:'电容在二极管导通的半周充电并"记住"峰值, 之后像附加电池一样把整个波形向上抬 — 输出最小值被钳到 ≈ −V_D(on)。在「瞬态」页能看到 t=0 后电容逐渐充电的建立过程; 改变 C1 或 R1 (时间常数) 观察钳位的保持效果。',
  build(){
    const b=builder();
    const V=b.el('vac',130,250,3,{ac:5, freq:1000});
    const C=b.el('cap',230,220,0,{C:1e-6});
    const D=b.el('diode',340,260,3);
    const R=b.el('res',420,250,1,{R:10000});
    b.w([130,220],[200,220]);
    b.w([260,220],[420,220]);
    b.w([130,280],[130,320],[420,320]);
    b.w([340,230],[340,220]);
    b.w([340,290],[340,320]);
    b.w([420,280],[420,320]);
    b.el('gnd',240,334,0);
    b.probes.push(b.pin(V,0), b.pin(C,1));
    b.outs.push(b.pin(C,1));
    b.ins.push(b.pin(V,0));
    return b;
  },
  en:{
    name:'6 · Diode Clamper',
    desc:'The capacitor charges on the conducting half-cycle and "remembers" the peak, then lifts the whole waveform like an extra battery — the output minimum is clamped to ≈ −V_D(on). The Transient page shows the settling right after t=0 as C1 charges; change C1 or R1 (the time constant) to see how well the clamp holds.',
    tasks:[
      {id:'t1', text:'Change the frequency to 200 Hz (180–230); the output minimum stays clamped at −0.8 to −0.3 V', hint:'The time constant is unchanged but the period is shorter — does the clamp still hold?'},
      {id:'t2', text:'Set the input amplitude to 3 V; the output maximum stays > 5.2 V', hint:'The clamper lifts the whole waveform by V_p − V_D.'},
    ],
  },
  tasks: [
    {id:'t1', text:'把频率改为 200 Hz (180~230), 输出最小值仍钳在 -0.8 ~ -0.3 V', hint:'时间常数不变, 周期变短 — 钳位还稳吗?'},
    {id:'t2', text:'把输入幅度改为 3 V, 输出最大值仍 > 5.2 V', hint:'钳位器把波形整体抬升 V_p − V_D。'},
  ],
},
/* ───────────────────────── 7. 齐纳稳压 ───────────────────────── */
{
  id:'zener', name:'7 · 齐纳稳压电路 Zener Voltage Regulator',
  desc:'齐纳二极管工作在反向击穿区: 反向电流大幅变化时端电压几乎不变 (V_Z ≈ 5.1V)。在「工作点」页用 DC 扫描把输入从 0 拉到 15V, 观察 V_out 先随输入上升、进入击穿后被"稳住"。调整 R1 (串联) 或 R2 (负载) 看稳压能力的变化。',
  build(){
    const b=builder();
    const V=b.el('vdc',130,250,3,{dc:12});
    const R1=b.el('res',230,220,0,{R:470});
    const D=b.el('zener',400,270,3,{BV:5.1, Zz:10});
    const R2=b.el('res',600,260,1,{R:1000});
    b.w([130,220],[200,220]);
    b.w([260,220],[560,220],[600,220],[600,230]);
    b.w([600,290],[600,320],[130,320]);
    b.w([130,280],[130,320]);
    b.w([400,240],[400,220]);
    b.w([400,300],[400,320]);
    b.el('gnd',240,334,0);
    b.probes.push(b.pin(V,0), b.pin(D,1), b.pin(D,0));
    b.outs.push(b.pin(D,1));
    b.ins.push(b.pin(V,0));
    return b;
  },
  en:{
    name:'7 · Zener Voltage Regulator',
    desc:'The Zener diode works in reverse breakdown: its terminal voltage barely changes while the reverse current varies widely (V_Z ≈ 5.1 V). On the DC Point page, sweep the input from 0 to 15 V — V_out first rises with the input, then "holds" once breakdown starts. Adjust R1 (series) or R2 (load) to see how the regulation strength changes.',
    tasks:[
      {id:'t1', text:'Change the load R2 to 500 Ω; the output stays ≥ 5.0 V', hint:'Regulation holds only while the Zener current stays inside the breakdown region.'},
      {id:'t2', text:'Drop the input below 6 V and watch regulation end (V_out < 5 V)', hint:'The input can no longer push D1 into breakdown.'},
    ],
  },
  tasks: [
    {id:'t1', text:'把负载 R2 改为 500 Ω, 输出仍 ≥ 5.0 V', hint:'稳压的前提: 齐纳电流不能掉出击穿区。'},
    {id:'t2', text:'把输入降到 6 V 以下, 观察退出稳压 (V_out < 5 V)', hint:'输入不足以把 D1 压进击穿区。'},
  ],
},
/* ───────────────────────── 8. LED 限流电路 ───────────────────────── */
{
  id:'led', name:'8 · LED 限流电路 LED Current-Limiting',
  desc:'LED 需要串联电阻限制电流: I ≈ (V_S − V_F)/R, 这里 V_F(红) ≈ 2V。在「工作点」页查看 LED 电流、功耗与相对亮度; 换不同颜色预设 (蓝/白 V_F ≈ 3.2V) 观察电流变化; 把 R1 调小到 100Ω 以下要注意功耗 warning。',
  build(){
    const b=builder();
    const V=b.el('vdc',130,250,3,{dc:5});
    const R=b.el('res',240,220,0,{R:330});
    const D=b.el('led',370,220,0);
    b.w([130,220],[210,220]);
    b.w([270,220],[340,220]);
    b.w([400,220],[470,220],[470,310],[130,310]);
    b.w([130,280],[130,310]);
    b.el('gnd',240,324,0);
    b.probes.push(b.pin(V,0), b.pin(D,0));
    b.outs.push(b.pin(D,0));
    b.ins.push(b.pin(V,0));
    return b;
  },
  en:{
    name:'8 · LED Current-Limiting',
    desc:'An LED needs a series resistor to limit current: I ≈ (V_S − V_F)/R, with V_F(red) ≈ 2 V here. On the DC Point page check the LED current, power and relative brightness; try the color presets (blue/white V_F ≈ 3.2 V) and watch the current change; taking R1 below 100 Ω — mind the power warning.',
    tasks:[
      {id:'t1', text:'Set the LED current to 15 ± 2 mA', hint:'I = (V_S − V_F)/R; verify on the DC Point page.'},
      {id:'t2', text:'With a blue LED and R ≤ 160 Ω, reach brightness ≥ 60%', hint:'Blue V_F ≈ 3.2 V needs a bigger voltage budget.'},
    ],
  },
  tasks: [
    {id:'t1', text:'把 LED 电流调到 15 ± 2 mA', hint:'I = (V_S − V_F)/R; 用「工作点」页核对。'},
    {id:'t2', text:'换成蓝色 LED 且 R ≤ 160 Ω 时, 亮度 ≥ 60%', hint:'蓝光 V_F ≈ 3.2V, 需要更大电流预算。'},
  ],
},
/* ───────────────────────── 9. 光电二极管电路 ───────────────────────── */
{
  id:'photo', name:'9 · 光电二极管电路 Photodiode Circuit',
  desc:'光电二极管反偏工作: 光生电流 I_ph 流过负载电阻产生 V_out = I_ph·R。选中 D1 调整「光生电流 Iph」(模拟光照强度), 观察输出电压线性跟随; 增大 R1 提高灵敏度, 但带宽会下降 (与结电容构成低通, 见「频率响应」页)。',
  build(){
    const b=builder();
    const V=b.el('vdc',130,250,3,{dc:5});
    const D=b.el('photo',330,220,2,{Iph:1e-5});
    const R=b.el('res',460,220,0,{R:100000});
    b.w([130,220],[300,220]);
    b.w([360,220],[430,220]);
    b.w([490,220],[560,220],[560,310],[130,310]);
    b.w([130,280],[130,310]);
    b.el('gnd',240,324,0);
    b.probes.push(b.pin(V,0), b.pin(D,0));
    b.outs.push(b.pin(D,0));
    b.ins.push(b.pin(V,0));
    return b;
  },
  en:{
    name:'9 · Photodiode Circuit',
    desc:'The photodiode runs reverse-biased: the photocurrent I_ph through the load resistor gives V_out = I_ph·R. Select D1 and adjust the "photocurrent Iph" parameter (simulating light intensity) — the output follows linearly. A larger R1 raises sensitivity but lowers bandwidth (a low-pass forms with the junction capacitance; see the Frequency page).',
    tasks:[
      {id:'t1', text:'Set the photocurrent to 50 µA so V_out ≈ 5 V (±0.3)', hint:'V_out = I_ph·R with R = 100 kΩ.'},
      {id:'t2', text:'Enable junction capacitance Cj0 ≥ 10 pF on D1; watch the high-frequency roll-off on the Frequency page', hint:'C_j together with R_L forms a low-pass.'},
    ],
  },
  tasks: [
    {id:'t1', text:'把光电流调到 50 µA, 使 V_out ≈ 5 V (±0.3)', hint:'V_out = I_ph·R, R = 100 kΩ。'},
    {id:'t2', text:'给 D1 启用结电容 Cj0 ≥ 10 pF, 在「频率响应」页观察高端衰减', hint:'C_j 与 R_L 构成低通。'},
  ],
},
/* ───────────────────────── 10. 小信号分析: 二极管衰减网络 ───────────────────────── */
{
  id:'ss', name:'10 · 小信号分析: 二极管衰减网络 Small-Signal Analysis',
  desc:'带 DC 偏置 + AC 激励的二极管网络。点击「小信号」页的"生成小信号等效电路": 二极管被替换为工作点处的动态电阻 r_d, DC 源短路 — 得到线性分压器, H = r_d/(R1+r_d) ≈ 强衰减。普通二极管电路是衰减器而非放大器 (无源网络不可能有功率增益)。在「小信号」页底部的"线性近似 vs 真实响应"中增大 AC 幅度, 观察线性近似何时失效。',
  build(){
    const b=builder();
    const V=b.el('vdc',130,250,3,{dc:3, ac:0.01, freq:1000});
    const R=b.el('res',240,220,0,{R:1000});
    const D=b.el('diode',340,260,1);
    b.w([130,220],[210,220]);
    b.w([270,220],[420,220]);
    b.w([130,280],[130,320],[420,320]);
    b.w([340,230],[340,220]);
    b.w([340,290],[340,320]);
    b.el('gnd',240,334,0);
    b.probes.push(b.pin(V,0), b.pin(D,0));
    b.outs.push(b.pin(D,0));
    b.ins.push(b.pin(V,0));
    return b;
  },
  en:{
    name:'10 · Small-Signal Analysis: Diode Attenuator',
    desc:'A diode network with DC bias plus AC excitation. Click "Generate small-signal equivalent" on the Small-Signal page: the diode becomes the dynamic resistance r_d at the Q-point and the DC source shorts out — a linear divider with H = r_d/(R1+r_d) ≈ strong attenuation. A plain diode circuit is an attenuator, not an amplifier (a passive network cannot have power gain). On "Linearization vs true response" at the bottom of the Small-Signal page, raise the AC amplitude and find where the linear approximation fails.',
    tasks:[
      {id:'t1', text:'Raise the AC amplitude above 0.3 V and inspect the error curve on the Small-Signal page', hint:'Click "Plot error vs amplitude" to watch the error grow with amplitude.'},
      {id:'t2', text:'Change R1 to 4.7 kΩ and compare the drop in H(f₀)', hint:'H = r_d/(R1+r_d).'},
    ],
  },
  tasks: [
    {id:'t1', text:'把 AC 幅度加大到 0.3 V 以上, 在「小信号」页查看偏差曲线', hint:'点击「计算误差-幅度曲线」看偏差随幅度增长。'},
    {id:'t2', text:'把 R1 改为 4.7 kΩ, 比较 H(f₀) 的下降', hint:'H = r_d/(R1+r_d)。'},
  ],
},

/* ───────────────────────── 11. 二极管或门 ───────────────────────── */
{
  id:'orgate', name:'11 · 二极管或门 Diode OR Gate',
  desc:'两个电源各经 1kΩ 与二极管汇合: 只有电压最高的支路导通, 其余被反向偏置 "隔离" — 输出始终跟随最高输入减去 V_D(on)。这就是电源 ORing / 二极管逻辑的基础。把 V2 调高, 观察导通权 "交接"。',
  build(){
    const b=builder();
    const V1=b.el('vdc',130,230,3,{dc:5});
    const V2=b.el('vdc',130,390,3,{dc:3});
    const R1=b.el('res',230,200,0,{R:1000});
    const R2=b.el('res',230,360,0,{R:1000});
    const D1=b.el('diode',330,200,0);
    const D2=b.el('diode',330,360,0);
    const R3=b.el('res',470,240,1,{R:10000});
    b.w([130,200],[200,200]);
    b.w([260,200],[300,200]);
    b.w([360,200],[430,200]);
    b.w([130,360],[200,360]);
    b.w([260,360],[300,360]);
    b.w([360,360],[430,360],[430,200]);
    b.w([430,200],[470,200],[470,210]);
    b.w([470,270],[470,460]);
    b.w([130,260],[90,260],[90,460],[470,460]);
    b.w([130,420],[130,460]);
    b.el('gnd',240,474,0);
    b.probes.push(b.pin(V1,0), b.pin(R3,0));
    b.outs.push(b.pin(R3,0));
    b.ins.push(b.pin(V1,0));
    return b;
  },
  en:{
    name:'11 · Diode OR Gate',
    desc:'Two supplies each feed through 1 kΩ and a diode into a common node: only the branch with the highest voltage conducts, the others are reverse-biased and "isolated" — the output always follows the highest input minus V_D(on). This is the basis of power ORing / diode logic. Raise V2 and watch conduction "hand over".',
    tasks:[
      {id:'t1', text:'Change V1 to 9 V; the output > 7.5 V', hint:'Output ≈ (V1 − V_D)·R3/(R1+R3).'},
      {id:'t2', text:'Restore V1 = 5 V, then set V2 to 6 V; the output should land at 4.7–5.1 V', hint:'Conduction hands over to the higher-voltage V2; D1 is now reverse-biased.'},
    ],
  },
  tasks: [
    {id:'t1', text:'把 V1 改为 9 V, 输出 > 7.5 V', hint:'输出 ≈ (V1 − V_D)·R3/(R1+R3)。'},
    {id:'t2', text:'恢复 V1=5V, 再把 V2 改为 6 V, 输出应落在 4.7 ~ 5.1 V', hint:'导通权交给电压更高的 V2; D1 此时反偏。'},
  ],
},
/* ───────────────────────── 12. 倍压整流 ───────────────────────── */
{
  id:'doubler', name:'12 · 倍压整流 Voltage Doubler',
  desc:'C1 与 D1 组成钳位级 (把 B 点底部钳到 -V_D), 使 B 点峰值达到 2V_p; 再经 D2 给 C2 充电 — 输出直流 ≈ 2V_p − 2V_D ≈ 8.9V, 是输入峰值的近两倍。在「瞬态」页可以看到 t=0 后逐个周期建立的过程。这类电路用于高压小电流场合。',
  build(){
    const b=builder();
    const V=b.el('vac',130,250,3,{ac:5, freq:1000});
    const C1=b.el('cap',230,220,0,{C:1e-5});
    const D1=b.el('diode',340,260,3);
    const D2=b.el('diode',410,220,0);
    const C2=b.el('cap',470,250,1,{C:1e-5});
    const R=b.el('res',560,250,1,{R:10000});
    b.w([130,220],[200,220]);
    b.w([260,220],[380,220]);
    b.w([340,230],[340,220]);
    b.w([340,290],[340,320]);
    b.w([440,220],[470,220]);
    b.w([470,220],[560,220]);
    b.w([130,280],[130,320],[560,320]);
    b.w([470,280],[470,320]);
    b.w([560,280],[560,320]);
    b.el('gnd',240,334,0);
    b.probes.push(b.pin(V,0), b.pin(R,0));
    b.outs.push(b.pin(R,0));
    b.ins.push(b.pin(V,0));
    return b;
  },
  en:{
    name:'12 · Voltage Doubler',
    desc:'C1 and D1 form a clamp stage (pinning the bottom of node B to −V_D), so the peak at B reaches 2V_p; D2 then charges C2 — the DC output ≈ 2V_p − 2V_D ≈ 8.9 V, nearly twice the input peak. The Transient page shows the build-up period by period after t=0. Such circuits serve high-voltage, low-current applications.',
    tasks:[
      {id:'t1', text:'Set the input amplitude to 4 V; the output peak stays > 6.5 V (still about twice)', hint:'Wait 2–3 periods for the build-up to finish, then read.'},
      {id:'t2', text:'Change the load R1 to 2.2 kΩ; the output peak stays > 6 V', hint:'Load capability depends on the C–R time constant.'},
    ],
  },
  tasks: [
    {id:'t1', text:'把输入幅度改为 4 V, 输出峰值仍 > 6.5 V (仍约两倍)', hint:'等 2~3 个周期建立完毕后读数。'},
      {id:'t2', text:'把负载 R1 改为 2.2 kΩ, 输出峰值仍 > 6 V', hint:'带载能力取决于 C 与 R 的时间常数。'},
  ],
},
/* ───────────────────────── 13. 开关与仪表 ───────────────────────── */
{
  id:'meters', name:'13 · 开关与仪表 Switch & Meters',
  desc:'单击画布上的开关 S1 直接通断! 电流表 AM1 串在回路读电流, 电压表 VM1 并在 LED 两端读电压。断开: LED 熄灭、电流表归零 (输出节点浮空); 闭合: 电压表读到 LED 正向压降 ≈ 2V, 其余电压落在 R1 上。把 R1 调到 150 Ω 可到 20 mA — 留意功耗与亮度。',
  build(){
    const b=builder();
    const V=b.el('vdc',130,250,3,{dc:5});
    const AM=b.el('ammeter',230,220,0);
    const SW=b.el('sw',330,220,0,{closed:0});
    const R=b.el('res',400,220,0,{R:150});
    const D=b.el('led',520,220,0);
    const VM=b.el('voltmeter',460,270,1);
    b.w([130,220],[200,220]);
    b.w([260,220],[300,220]);
    b.w([360,220],[370,220]);
    b.w([430,220],[490,220]);
    b.w([550,220],[610,220],[610,310],[130,310]);
    b.w([130,280],[130,310]);
    b.w([460,240],[460,220]);
    b.w([460,300],[460,310]);
    b.el('gnd',240,324,0);
    b.probes.push(b.pin(D,0));
    b.outs.push(b.pin(D,0));
    b.ins.push(b.pin(V,0));
    return b;
  },
  en:{
    name:'13 · Switch & Meters',
    desc:'Click switch S1 on the canvas to toggle it directly! Ammeter AM1 sits in series reading the loop current; voltmeter VM1 sits across the LED reading its voltage. Open: the LED is off and the ammeter reads zero (output node floating); closed: the voltmeter reads the LED forward drop ≈ 2 V and the rest falls on R1. R1 at 150 Ω gives ≈ 20 mA — watch power and brightness.',
    tasks:[
      {id:'t1', text:'Close the switch to light the LED (I_D > 2 mA)', hint:'Click the switch on the canvas to toggle it.'},
      {id:'t2', text:'Get the LED current ≥ 15 mA and read it on the ammeter', hint:'R1 = 150 Ω gives ≈ 20 mA; mind power and brightness.'},
    ],
  },
  tasks: [
      {id:'t1', text:'闭合开关点亮 LED (I_D > 2 mA)', hint:'单击画布上的开关即可通断。'},
      {id:'t2', text:'让 LED 电流 ≥ 15 mA, 并从电流表读出它', hint:'R1 = 150 Ω 时约 20 mA; 留意功耗与亮度。'},
  ],
},
/* ───────────────────────── 14. 反相放大器 ───────────────────────── */
{
  id:'invamp', name:'14 · 反相放大器 Inverting Amplifier',
  desc:'理想运放的经典应用: 输入经 R1 进入反相端, Rf 跨接输出与反相端形成负反馈。虚短使反相端电位≈0 ("虚地"), 增益 A = −Rf/R1, 输出与输入反相。当前 Rf=10k, R1=1k → 增益 −10 (0.1V 输入 → 1V 反相输出)。试试改 Rf 或 R1, 在「瞬态」页看波形反相, 在小信号页看 |H| 是否始终等于 Rf/R1。',
  build(){
    const b=builder();
    const V=b.el('vac',150,250,3,{ac:0.1, freq:1000});
    const R1=b.el('res',270,220,0,{R:1000});
    const U=b.el('opamp',420,210,0);
    const Rf=b.el('res',390,120,0,{R:10000});
    b.el('gnd',390,164,0);
    b.el('gnd',260,324,0);
    b.w([150,220],[240,220]);
    b.w([300,220],[390,220]);
    b.w([390,200],[390,150]);
    b.w([360,120],[360,220]);
    b.w([420,120],[450,120],[450,210]);
    b.w([150,280],[150,310],[500,310]);
    b.probes.push(b.pin(V,0), b.pin(U,2));
    b.ins.push(b.pin(V,0));
    b.outs.push(b.pin(U,2));
    return b;
  },
  en:{
    name:'14 · Inverting Amplifier',
    desc:'A classic ideal op-amp application: the input reaches the inverting input through R1, and Rf closes negative feedback from the output back to the inverting input. The virtual short holds the inverting input near 0 V ("virtual ground"); the gain A = −Rf/R1 and the output is inverted. Here Rf = 10k, R1 = 1k → gain −10 (0.1 V in → 1 V inverted out). Try changing Rf or R1; watch the inverted waveform on the Transient page and check that |H| always equals Rf/R1 on the Small-Signal page.',
    tasks:[
      {id:'t1', text:'Change Rf to ≥ 20 kΩ; verify |H| always equals Rf/R1', hint:'The virtual ground makes the gain purely a resistor ratio: |H| = Rf/R1. Read H(f₀) directly on the Small-Signal page.'},
      {id:'t2', text:'Watch the inversion: the output-to-input phase is ≈ 180° (|∠H| > 170°)', hint:'The signal enters the inverting input → the output flips. The minus sign is what "inverting" means.'},
    ],
  },
  tasks: [
    {id:'t1', text:'把 Rf 改为 ≥20 kΩ, 验证 |H| 始终等于 Rf/R1', hint:'虚地使增益只由电阻比决定: |H| = Rf/R1。小信号页 H(f₀) 可直接读出。'},
    {id:'t2', text:'观察反相: 输出与输入相位差 ≈180° (|∠H| > 170°)', hint:'信号从反相端进入 → 输出倒相。负号就是"反相"的含义。'},
  ],
},
/* ───────────────────────── 15. 同相放大器 ───────────────────────── */
{
  id:'noninvamp', name:'15 · 同相放大器 Non-Inverting Amplifier',
  desc:'输入直接进同相端, R1 从反相端接地, Rf 跨反相端与输出。虚短使 R1/Rf 分压器"复制"输入电压, 增益 A = 1 + Rf/R1 (恒为正, 输出与输入同相), 且输入阻抗≈∞ (信号源几乎不带负载)。当前 1+Rf/R1 = 11 (0.1V → 1.1V)。把输入的 DC 偏置设为 0.5V, 看输出 DC 是否等于 (1+Rf/R1)×0.5。',
  build(){
    const b=builder();
    const V=b.el('vac',150,250,3,{ac:0.1, freq:1000});
    const U=b.el('opamp',420,230,0);
    const R1=b.el('res',330,270,1,{R:1000});
    const Rf=b.el('res',420,350,0,{R:10000});
    b.el('gnd',330,314,0);
    b.el('gnd',260,394,0);
    b.w([150,220],[390,220]);
    b.w([390,240],[330,240]);
    b.w([450,230],[450,350]);
    b.w([390,350],[390,240]);
    b.w([150,280],[150,380],[500,380]);
    b.probes.push(b.pin(V,0), b.pin(U,2));
    b.ins.push(b.pin(V,0));
    b.outs.push(b.pin(U,2));
    return b;
  },
  en:{
    name:'15 · Non-Inverting Amplifier',
    desc:'The input drives the non-inverting input directly; R1 grounds the inverting input and Rf bridges it to the output. The virtual short makes the R1/Rf divider "copy" the input voltage, so the gain A = 1 + Rf/R1 (always positive, in phase), and the input impedance ≈ ∞ (the source sees almost no load). Here 1 + Rf/R1 = 11 (0.1 V → 1.1 V). Set the input DC offset to 0.5 V and check whether the output DC equals (1+Rf/R1)×0.5.',
    tasks:[
      {id:'t1', text:'Change Rf to ≥ 20 kΩ; verify |H| = 1 + Rf/R1', hint:'Virtual short: V<sub>−</sub> is lifted to V<sub>+</sub> by the divider → the gain is always positive. Compare with the −Rf/R1 of experiment 14.'},
      {id:'t2', text:'Set the input DC offset to 0.5 V; the output DC = (1+Rf/R1)×0.5 ±0.25 V', hint:'A non-inverting amplifier amplifies DC offsets too — verify on the DC Point page.'},
    ],
  },
  tasks: [
    {id:'t1', text:'把 Rf 改为 ≥20 kΩ, 验证 |H| = 1 + Rf/R1', hint:'虚短: V<sub>−</sub> 被分压器抬到 V<sub>+</sub> → 增益恒正。对比实验 14 的 −Rf/R1。'},
    {id:'t2', text:'把输入 DC 偏置设为 0.5V, 输出 DC = (1+Rf/R1)×0.5 ±0.25V', hint:'同相放大器同样放大直流偏置 — 在「工作点」页核对输出电压。'},
  ],
},
{
  id:'rc-filter', name:'16 · RC 低通滤波器设计',
  desc:'用 R1 和 C1 把电路调成截止频率约 400 Hz 的低通滤波器。打开「任务」查看验收条件，到「频率响应」运行扫频，观察通带、截止点和阻带。',
  build(){
    const b=builder();
    const V=b.el('vac',140,260,3,{ac:1,freq:400});
    const R=b.el('res',260,200,0,{R:1000});
    const C=b.el('cap',370,260,1,{C:100e-9});
    b.w([140,230],[140,200],[230,200]);
    b.w([290,200],[370,200],[370,230]);
    b.w([140,290],[140,320],[370,320],[370,290]);
    b.el('gnd',260,334);
    b.ins.push(b.pin(V,0));
    b.outs.push(b.pin(C,0));
    b.probes.push(b.pin(V,0),b.pin(C,0));
    return b;
  },
  en:{
    name:'16 · RC Low-Pass Filter Design',
    desc:'Tune R1 and C1 for a low-pass filter with a cutoff near 400 Hz. Read the acceptance criteria under Challenges and run a sweep under Frequency Response to inspect the passband, cutoff, and stopband.',
    tasks:[
      {id:'response',text:'Meet all three targets together: |H(40 Hz)| ≥ 0.98, |H(400 Hz)| = 0.68–0.74, and |H(4 kHz)| ≤ 0.12.',
       hint:'The target at 400 Hz is about −3 dB. Use f_c = 1/(2πR₁C₁) to choose a starting value, then check the sweep.'},
    ],
  },
  tasks:[
    {id:'response',text:'同时满足三项指标：|H(40 Hz)| ≥ 0.98、|H(400 Hz)| 在 0.68–0.74 之间、|H(4 kHz)| ≤ 0.12。',
     hint:'400 Hz 处约为 −3 dB。先用 f_c = 1/(2πR₁C₁) 估算起始值，再用扫频核对。'},
  ],
},
{
  id:'bjt-amplifier',name:'17 · BJT 共射极放大器',nameEn:'17 · BJT Common-Emitter Amplifier',
  desc:'观察 NPN 的集电极电流、gₘ 与 rₒ，再扫频查看反相增益。小幅改变基极偏置，比较增益和输出摆幅。',
  descEn:'Read the NPN collector current, gₘ and rₒ at bias. Sweep the inverting gain and see how base bias changes gain and output headroom.',
  build:()=>transistorAmplifier('bjt',0.665,3300,0.001),
  tasks:[
    {id:'t1',
     text:'保持 Q1 处于正向有源区，将中频小信号增益 |H(1 kHz)| 提高到 ≥ 240',
     textEn:'Keep Q1 in forward-active mode and raise midband gain |H(1 kHz)| to ≥ 240',
     hint:'增大集电极负载 R1（如 4.7 kΩ）或微调基极偏置 V1（如 0.675 V），在「小信号」页查看 |H| 与工作区。',
     hintEn:'Increase collector load R1 (e.g. 4.7 kΩ) or nudge base bias V1 (e.g. 0.675 V); verify |H| and region on Small-Signal / DC Point.'},
    {id:'t2',
     text:'提高基极偏置使 Q1 进入饱和区（V_CE < 0.3 V），观察增益骤降至 < 20',
     textEn:'Push Q1 into saturation (V_CE < 0.3 V) by raising base bias and watch gain collapse below 20',
     hint:'将 V1 调至约 0.69 V 以上，观察集电极电压被压低且放大能力丧失。',
     hintEn:'Raise V1 above ~0.69 V to see collector headroom collapse and small-signal gain drop sharply.'},
  ],
},
{
  id:'mos-amplifier',name:'18 · MOSFET 共源极放大器',nameEn:'18 · MOSFET Common-Source Amplifier',
  desc:'比较饱和区和电阻区的小信号参数。提高栅极偏置，在工作点观察漏极电压和跨导。',
  descEn:'Compare small-signal parameters in saturation and in the ohmic region. Raise the gate bias and watch drain voltage and transconductance.',
  build:()=>transistorAmplifier('mosfet',2,3300,0.01),
  tasks:[
    {id:'t1',
     text:'保持 M1 处于饱和区，提高栅极偏置或负载使 |H(1 kHz)| ≥ 8.5',
     textEn:'Keep M1 in saturation and raise gate bias or load so |H(1 kHz)| ≥ 8.5',
     hint:'把 V1 提高到约 2.5 V，过驱动电压增大使 gₘ 上升，同时注意别跌入电阻区。',
     hintEn:'Raise V1 to ~2.5 V: larger overdrive increases gₘ while M1 remains saturated.'},
    {id:'t2',
     text:'继续提高栅极偏置使 M1 进入电阻区，并观察增益跌至 < 2',
     textEn:'Raise gate bias further until M1 enters the ohmic region and gain drops below 2',
     hint:'把 V1 调到约 3.5 V，V_DS 低于过驱动电压 V_GS − V_TH，管子退化为压控电阻。',
     hintEn:'Raise V1 to ~3.5 V so V_DS falls below V_GS − V_TH and the FET acts like a resistor.'},
  ],
},
{
  id:'jfet-amplifier',name:'19 · JFET 共源极放大器',nameEn:'19 · JFET Common-Source Amplifier',
  desc:'从 −1 V 栅源偏置出发，逐渐降低栅极偏置，观察漏极电流和增益趋近于零。',
  descEn:'Start at −1 V gate bias, then make it more negative to observe the drain current and gain approach zero.',
  build:()=>transistorAmplifier('jfet',-1,4700,0.01),
  tasks:[
    {id:'t1',
     text:'降低栅极偏置使 J1 进入夹断截止区（I_D < 1 µA）',
     textEn:'Make gate bias more negative until J1 reaches pinch-off cutoff (I_D < 1 µA)',
     hint:'将 V1 降到夹断电压 V_TO = −2 V 以下（如 −2.2 V），漏极电流归零且漏极回到电源电压。',
     hintEn:'Set V1 below pinch-off V_TO = −2 V (e.g. −2.2 V): drain current drops to zero and V_D rises to V_DD.'},
    {id:'t2',
     text:'把栅极偏置向 0 V 回调，在饱和区实现 I_D > 1.2 mA 且 |H(1 kHz)| ≥ 7',
     textEn:'Move gate bias closer to 0 V to achieve I_D > 1.2 mA and |H(1 kHz)| ≥ 7 in saturation',
     hint:'将 V1 调至约 −0.2 V 附近，沟道更宽，I_D 与跨导 gₘ 同步增大。',
     hintEn:'Set V1 near −0.2 V: a wider channel increases both I_D and transconductance gₘ.'},
  ],
},
{
  id:'opamp-bandwidth',name:'20 · 非理想运放增益带宽',nameEn:'20 · Nonideal Op-Amp Bandwidth',
  desc:'阻值比设定约 10 倍闭环增益。扫频观察约 100 kHz 的带宽，修改增益带宽积或调整反馈电阻进行对照。',
  descEn:'The feedback ratio sets a gain near 10. Sweep the response to see the roughly 100 kHz bandwidth, then vary the GBW or feedback resistor.',
  build:finiteFeedbackAmplifier,
  tasks:[
    {id:'t1',
     text:'将闭环增益提高到 ≥ 18（如 R2 = 19 kΩ），观察 100 kHz 处衰减至低频增益的 60% 以下',
     textEn:'Raise closed-loop gain to ≥ 18 (e.g. R2 = 19 kΩ) and observe gain at 100 kHz fall below 60% of low-frequency gain',
     hint:'受固定 GBW = 1 MHz 限制，闭环增益翻倍会使 −3 dB 带宽减半（约 50 kHz）。在「频率响应」页扫频对照。',
     hintEn:'With fixed GBW = 1 MHz, doubling closed-loop gain halves the −3 dB bandwidth (~50 kHz). Check the Bode plot.'},
    {id:'t2',
     text:'提高运放增益带宽积 GBW，使闭环增益 ≥ 8 且 200 kHz 处仍保持 ≥ 85% 的低频增益',
     textEn:'Raise the op-amp GBW so closed-loop gain stays ≥ 8 and retains ≥ 85% of low-frequency gain at 200 kHz',
     hint:'选中 U1，提高 GBW（如 5 MHz 或点击「较高 GBW」预设），在线性区下带宽随 GBW 成比例扩展。',
     hintEn:'Select U1 and raise GBW (e.g. 5 MHz or the “Higher GBW” preset) to proportionally widen closed-loop bandwidth.'},
  ],
},
];


/* ── 任务判定函数 (check 接收 {st, dc, tran, net}) ── */
const fd  = st => st.circuit.elements.find(e=>CL.util.isDiodeType(e.type)&&e.type!=='varactor');
const iOf = (st,el) => (st.dc&&st.dc.ok&&st.dc.elemRes.get(el.id)||{}).i;
const vOf = (st,el) => (st.dc&&st.dc.ok&&st.dc.elemRes.get(el.id)||{}).v;
const vOut = st => (st.dc&&st.dc.ok&&st.outNode!=null)? st.dc.nv[st.outNode] : undefined;
const byName = (st,nm) => st.circuit.elements.find(e=>e.name===nm);
function qTran(st, periods){
  let fmax=0;
  for (const e of st.circuit.elements)
    if ((CL.util.isVSourceType(e.type)||e.type==='idc') && (e.params.ac||0)>0 && (e.params.freq||0)>fmax)
      fmax=e.params.freq;
  if (!fmax || !window.__app) return null;
  const app=window.__app;
  const traces=[];
  const seen=new Set();
  for (const ref of st.circuit.outs.concat(st.circuit.probes)){
    const ni=app.nodeOfTerm(ref);
    if (ni!=null && !seen.has('n'+ni)){ seen.add('n'+ni); traces.push({key:'n'+ni, type:'node', ref:ni}); }
  }
  for (const d of st.circuit.elements)
    if (CL.util.isDiodeType(d.type)&&d.type!=='varactor')
      traces.push({key:'i_'+d.id, type:'elem', ref:d.id, sub:'i'});
  return CL.solver.runTransient(st.circuit, st.net, st.dc, st.settings.T,
    {tstop: periods/fmax, steps:1200, traces});
}
const nodeTrace = (st,tr) => tr && st.circuit.outs[0] ? tr.traces.get('n'+window.__app.nodeOfTerm(st.circuit.outs[0])) : null;
const CHECKS = {
  basic: {
    t1: c => { const R=byName(c.st,'R1'); return R && R.params.R>=2200 && (iOf(c.st, fd(c.st))||0)>5e-4; },
    t2: c => { const V=byName(c.st,'V1'); const i=iOf(c.st, fd(c.st))||0;
               return V && V.params.dc<=0.36 && i<2e-6; },
  },
  bias: {
    t1: c => (iOf(c.st, fd(c.st))||0) > 2e-3,
    t2: c => c.st.settings.T >= 333 && (iOf(c.st, fd(c.st))||0) > 1e-6,
  },
  hwr: {
    t1: c => { const V=byName(c.st,'V1'); if (!V || V.params.ac<6.9) return false;
               const y=nodeTrace(c.st, qTran(c.st,4)); if(!y||y.length<10) return false;
               return Math.max(...y.slice(Math.floor(y.length/2))) > 6.2; },
    t2: c => { const R=byName(c.st,'R1'); if (!R || Math.abs(R.params.R-200)>=1) return false;
               const y=nodeTrace(c.st, qTran(c.st,4)); if(!y||y.length<10) return false;
               return Math.max(...y.slice(Math.floor(y.length/2))) > 4.3; },
  },
  bridge: {
    t1: c => { const V=byName(c.st,'V1'); if (!V || Math.abs(V.params.ac-4)>0.05) return false;
               const tr=qTran(c.st,4); if(!tr) return false;
               const ds=c.st.circuit.elements.filter(e=>CL.util.isDiodeType(e.type));
               return ds.every(d=>{ const a=tr.traces.get('i_'+d.id)||[]; const w0=Math.floor(a.length/2);
                 return Math.max(0,...a.slice(w0).map(Math.abs)) > 3e-4; }); },
    t2: c => { const V=byName(c.st,'V1'); if (!V || V.params.freq<119) return false;
               const y=nodeTrace(c.st, qTran(c.st,4)); if(!y||y.length<10) return false;
               const w=y.slice(Math.floor(y.length/2));
               let dips=0, inDip=false;
               for (const v of w){ if (v<1){ if(!inDip){dips++; inDip=true;} } else inDip=false; }
               return dips>=4; },
  },
  clipper: {
    t1: c => { const V2=byName(c.st,'V2'); return V2 && Math.abs(V2.params.dc-3)<1e-6; },
    t2: c => { const y=nodeTrace(c.st, qTran(c.st,3)); if(!y||y.length<10) return false;
               const w=y.slice(Math.floor(y.length/2));
               const mx=Math.max(...w); return mx>=3.3 && mx<=3.85; },
  },
  clamper: {
    t1: c => { const V=byName(c.st,'V1'); if (!V || V.params.freq<180 || V.params.freq>230) return false;
               const y=nodeTrace(c.st, qTran(c.st,6)); if(!y||y.length<10) return false;
               const w=y.slice(Math.floor(y.length*0.55));
               const mn=Math.min(...w); return mn>-0.8 && mn<-0.3; },
    t2: c => { const V=byName(c.st,'V1'); if (!V || Math.abs(V.params.ac-3)>0.05) return false;
               const y=nodeTrace(c.st, qTran(c.st,6)); if(!y||y.length<10) return false;
               return Math.max(...y.slice(Math.floor(y.length*0.55))) > 5.2; },
  },
  zener: {
    t1: c => { const R2=byName(c.st,'R2'); return R2 && Math.abs(R2.params.R-500)<1e-6 &&
               (vOut(c.st)??0) >= 5.0; },
    t2: c => { const V=byName(c.st,'V1'); return V && V.params.dc<=6 && (vOut(c.st)??99) < 5; },
  },
  led: {
    t1: c => { const D=c.st.circuit.elements.find(e=>e.type==='led');
               const i=iOf(c.st,D)||0; return Math.abs(i-15e-3)<=2e-3; },
    t2: c => { const D=c.st.circuit.elements.find(e=>e.type==='led');
               const R=byName(c.st,'R1'); if (!D||!R) return false;
               return D.params.Is<1e-24 && R.params.R<=160 && (iOf(c.st,D)||0)>=0.01; },
  },
  photo: {
    t1: c => { const D=c.st.circuit.elements.find(e=>e.type==='photo');
               return D && D.params.Iph>=4.9e-5 && Math.abs((vOut(c.st)??0)-5)<=0.3; },
    t2: c => { const D=c.st.circuit.elements.find(e=>e.type==='photo');
               return D && (D.params.cj0||0) >= 1e-11; },
  },
  ss: {
    t1: c => c.st.linSource && c.st.linSource.params.ac>=0.29,
    t2: c => { const R=byName(c.st,'R1'); return R && Math.abs(R.params.R-4700)<1 && c.st.acH; },
  },
  orgate: {
    t1: c => { const V1=byName(c.st,'V1'); return V1 && Math.abs(V1.params.dc-9)<1e-6 && (vOut(c.st)??0)>7.5; },
    t2: c => { const V1=byName(c.st,'V1'); const V2=byName(c.st,'V2');
               return V1 && V2 && Math.abs(V1.params.dc-5)<1e-6 && Math.abs(V2.params.dc-6)<1e-6 &&
                      (v=>v>=4.7&&v<=5.1)(vOut(c.st)??0); },
  },
  doubler: {
    t1: c => { const V=byName(c.st,'V1'); if (!V || V.params.ac<3.9 || V.params.ac>4.1) return false;
               const y=nodeTrace(c.st, qTran(c.st,6)); if(!y||y.length<10) return false;
               return Math.max(...y) > 6.5; },
    t2: c => { const R=byName(c.st,'R1'); if (!R || Math.abs(R.params.R-2200)>=1) return false;
               const y=nodeTrace(c.st, qTran(c.st,6)); if(!y||y.length<10) return false;
               return Math.max(...y) > 6.0; },
  },
  meters: {
    t1: c => { const SW=c.st.circuit.elements.find(e=>e.type==='sw');
               const D=c.st.circuit.elements.find(e=>e.type==='led');
               return SW && SW.params.closed && (iOf(c.st,D)||0)>2e-3; },
    t2: c => { const D=c.st.circuit.elements.find(e=>e.type==='led');
               return (iOf(c.st,D)||0)>=15e-3; },
  },
  invamp: {
    t1: c => { const Rf=byName(c.st,'R2'); if (!Rf || Rf.params.R<19000) return false;
               return !!c.st.acH && Math.abs(c.st.acH.mag - Rf.params.R/1000) < 1; },
    t2: c => !!c.st.acH && Math.abs(c.st.acH.ph) > 170,
  },
  noninvamp: {
    t1: c => { const Rf=byName(c.st,'R2'); if (!Rf || Rf.params.R<19000) return false;
               return !!c.st.acH && Math.abs(c.st.acH.mag - (1+Rf.params.R/1000)) < 1; },
    t2: c => { const V=byName(c.st,'V1'); if (!V || Math.abs(V.params.dc-0.5)>1e-6) return false;
               const Rf=byName(c.st,'R2'), R1=byName(c.st,'R1');
               if (!Rf||!R1) return false;
               const expect=(1+Rf.params.R/R1.params.R)*0.5;
               const v=vOut(c.st); return v!=null && Math.abs(v-expect)<=0.25; },
  },
  'rc-filter': {
    response: ({st}) => {
      const gain=f=>CL.solver.solveTransfer(st.ss,st.inNode,st.outNode,f)?.mag;
      const pass=gain(40), cutoff=gain(400), stop=gain(4000);
      return pass>=0.98 && cutoff>=0.68 && cutoff<=0.74 && stop<=0.12;
    },
  },
  'bjt-amplifier': {
    t1: ({st}) => {
      const q=st.circuit.elements.find(e=>e.type==='bjt');
      const r=q && st.dc?.ok ? st.dc.elemRes.get(q.id) : null;
      const h=st.ss ? CL.solver.solveTransfer(st.ss,st.inNode,st.outNode,1000) : null;
      return r?.analog?.region==='active' && (h?.mag||0)>=240;
    },
    t2: ({st}) => {
      const q=st.circuit.elements.find(e=>e.type==='bjt');
      const r=q && st.dc?.ok ? st.dc.elemRes.get(q.id) : null;
      const h=st.ss ? CL.solver.solveTransfer(st.ss,st.inNode,st.outNode,1000) : null;
      return r?.analog?.region==='saturated' && Math.abs(r.v)<0.3 && (h?.mag??999)<20;
    },
  },
  'mos-amplifier': {
    t1: ({st}) => {
      const m=st.circuit.elements.find(e=>e.type==='mosfet');
      const r=m && st.dc?.ok ? st.dc.elemRes.get(m.id) : null;
      const h=st.ss ? CL.solver.solveTransfer(st.ss,st.inNode,st.outNode,1000) : null;
      return r?.analog?.region==='saturated' && (h?.mag||0)>=8.5;
    },
    t2: ({st}) => {
      const m=st.circuit.elements.find(e=>e.type==='mosfet');
      const r=m && st.dc?.ok ? st.dc.elemRes.get(m.id) : null;
      const h=st.ss ? CL.solver.solveTransfer(st.ss,st.inNode,st.outNode,1000) : null;
      return r?.analog?.region==='ohmic' && (h?.mag??999)<2;
    },
  },
  'jfet-amplifier': {
    t1: ({st}) => {
      const j=st.circuit.elements.find(e=>e.type==='jfet');
      const r=j && st.dc?.ok ? st.dc.elemRes.get(j.id) : null;
      return r?.analog?.region==='cutoff' && Math.abs(r.i)<1e-6;
    },
    t2: ({st}) => {
      const j=st.circuit.elements.find(e=>e.type==='jfet');
      const r=j && st.dc?.ok ? st.dc.elemRes.get(j.id) : null;
      const h=st.ss ? CL.solver.solveTransfer(st.ss,st.inNode,st.outNode,1000) : null;
      return r?.analog?.region==='saturated' && Math.abs(r.i)>1.2e-3 && (h?.mag||0)>=7;
    },
  },
  'opamp-bandwidth': {
    t1: ({st}) => {
      const u=st.circuit.elements.find(e=>e.type==='opampFinite');
      const r=u && st.dc?.ok ? st.dc.elemRes.get(u.id) : null;
      const low=st.ss ? CL.solver.solveTransfer(st.ss,st.inNode,st.outNode,1000)?.mag : 0;
      const mid=st.ss ? CL.solver.solveTransfer(st.ss,st.inNode,st.outNode,100000)?.mag : 0;
      return r?.analog?.region==='linear' && low>=18 && mid>0 && mid<=0.6*low;
    },
    t2: ({st}) => {
      const u=st.circuit.elements.find(e=>e.type==='opampFinite');
      const r=u && st.dc?.ok ? st.dc.elemRes.get(u.id) : null;
      const low=st.ss ? CL.solver.solveTransfer(st.ss,st.inNode,st.outNode,1000)?.mag : 0;
      const hi=st.ss ? CL.solver.solveTransfer(st.ss,st.inNode,st.outNode,200000)?.mag : 0;
      return r?.analog?.region==='linear' && low>=8 && hi>=0.85*low;
    },
  },
};
for (const ex of EXAMPLES){
  const c=CHECKS[ex.id];
  const enTasks=ex.en && ex.en.tasks;
  if (ex.tasks){
    for (const t of ex.tasks){
      if (c) t.check = c[t.id];
      const et = enTasks && enTasks.find(x=>x.id===t.id);
      if (et){
        if (!t.textEn) t.textEn = et.text;
        if (!t.hintEn && et.hint) t.hintEn = et.hint;
      }
    }
  }
}

CL.examples = { list: EXAMPLES };
})();
