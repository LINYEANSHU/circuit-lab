/* ═════════ explain.js — 交互式说明 (中英双语, 术语保留) ═════════ */
(function(){
'use strict';
const CL = window.CL;
const T = CL.I18N.t;
const L = CL.I18N.pick;
const { fmt, esc } = CL.util;

function sec(q, a){ return `<div class="exp-sec"><div class="q">▸ ${q}</div><div class="a">${a}</div></div>`; }
function f(html){ return `<div class="formula">${html}</div>`; }
const fr = (num,den)=>`<span class="frac"><span>${num}</span><span>${den}</span></span>`;

/* ── 元件说明 ── */
function forElement(el, ctx){
  const p = el.params;
  const vt = ctx.vt;
  const dc = ctx.dc;   // 该元件的 DC 结果 (可空)
  const Tk = ctx.T;
  switch(el.type){

    case 'diode': {
      const isT = ctx.isT;
      return L(
      sec(T('What is it? 这是什么'),
        `PN 结二极管 (PN Junction Diode): P 型与 N 型半导体接触形成的结, 电流只能沿一个方向 (阳极 Anode → 阴极 Cathode) 流动。它是最基本的非线性元件。`)
      + sec(T('How does it work? 如何工作'),
        `正向偏置 (Forward Bias) 时, 空间电荷区 (depletion region) 变窄, 载流子跨越结 exponentially 增加; 反向偏置时耗尽区变宽, 只剩下极小的饱和反向电流 I<sub>S</sub>。导通门槛源于克服内建电势 (built-in potential) φ<sub>0</sub> ≈ 0.6–0.7V。`)
      + sec(T('Why this behavior? 为什么'),
        `载流子浓度服从 Boltzmann 分布 e<sup>−qV/kT</sup>: 结上的正向电压每增加 V<sub>T</sub> = kT/q ≈ ${fmt(vt,'V',2)}, 电流增大 e ≈ 2.718 倍 — 这就是 I–V 曲线呈指数形的物理根源。`)
      + sec(T('Mathematical Model 数学模型 — Shockley 方程'),
        f(`i<sub>D</sub> = I<sub>S</sub>(e<sup>v<sub>D</sub>/${fr('n·kT','q')}</sup> − 1),&nbsp; 其中 T = ${Tk.toFixed(1)} K, V<sub>T</sub> = ${fmt(vt,'V',3)}, I<sub>S</sub>(T) = ${fmt(isT,'A')}`)
        + `<div class="note">本模型含温度修正: I<sub>S</sub>(T) = I<sub>S</sub>(T₀)·(T/T₀)<sup>XTI</sup>·e<sup>−E<sub>g</sub>/k·(1/T−1/T₀)</sup> (SPICE 惯例, Si: E<sub>g</sub>=1.11eV, XTI=3)。参数为本教学模型的设定值, 实际器件以 datasheet 为准。</div>`)
      + sec(T('Relationships 参数关系'),
        `<ul><li>电压 ↑ 60mV (恒 T) → 电流 ×10</li><li>温度 ↑ (~+10°C, 恒定 i<sub>D</sub>) → 所需 v<sub>D</sub> 下降 ≈ 2mV/°C</li><li>电流 ↑ 10× → 动态电阻 r<sub>d</sub> ↓ 10×</li></ul>`)
      + (dc? sec(T('当前工作点 Q'), `V<sub>D</sub> = ${fmt(dc.v,'V')}, I<sub>D</sub> = ${fmt(dc.i,'A')}, r<sub>d</sub> = ${fmt(dc.gd>0?1/dc.gd:Infinity,'Ω')}, 状态: ${dc.state.tag}`) : '')
      + sec(T('Small-Signal Interpretation 小信号解释'),
        `在 Q 点把指数曲线局部看作直线: g<sub>d</sub> = di/dv|<sub>Q</sub>, 等效为动态电阻 r<sub>d</sub> = ${fr('nV<sub>T</sub>','I<sub>DQ</sub>+I<sub>S</sub>')}。Q 点越高 (电流越大), 曲线越陡, r<sub>d</sub> 越小 — "偏置决定小信号模型"。`),

      sec(T('What is it? 这是什么'),
        `A PN junction diode: the junction formed where P-type and N-type semiconductors meet. Current flows in one direction only (anode → cathode). It is the most fundamental nonlinear component.`)
      + sec(T('How does it work? 如何工作'),
        `Under forward bias the depletion region narrows and carrier flow across the junction grows exponentially; under reverse bias the depletion region widens, leaving only the tiny saturation current I<sub>S</sub>. The turn-on threshold comes from overcoming the built-in potential φ<sub>0</sub> ≈ 0.6–0.7 V.`)
      + sec(T('Why this behavior? 为什么'),
        `Carrier concentrations follow the Boltzmann distribution e<sup>−qV/kT</sup>: every V<sub>T</sub> = kT/q ≈ ${fmt(vt,'V',2)} of extra forward voltage multiplies the current by e ≈ 2.718 — the physical origin of the exponential I–V curve.`)
      + sec(T('Mathematical Model 数学模型 — Shockley 方程'),
        f(`i<sub>D</sub> = I<sub>S</sub>(e<sup>v<sub>D</sub>/${fr('n·kT','q')}</sup> − 1),&nbsp; with T = ${Tk.toFixed(1)} K, V<sub>T</sub> = ${fmt(vt,'V',3)}, I<sub>S</sub>(T) = ${fmt(isT,'A')}`)
        + `<div class="note">The model includes the temperature correction I<sub>S</sub>(T) = I<sub>S</sub>(T₀)·(T/T₀)<sup>XTI</sup>·e<sup>−E<sub>g</sub>/k·(1/T−1/T₀)</sup> (SPICE convention; for Si: E<sub>g</sub> = 1.11 eV, XTI = 3). Parameters are set for this teaching model — real devices follow their datasheet.</div>`)
      + sec(T('Relationships 参数关系'),
        `<ul><li>Voltage ↑ 60 mV (constant T) → current ×10</li><li>Temperature ↑ (≈ +10 °C, constant i<sub>D</sub>) → required v<sub>D</sub> falls ≈ 2 mV/°C</li><li>Current ↑ 10× → dynamic resistance r<sub>d</sub> ↓ 10×</li></ul>`)
      + (dc? sec(T('当前工作点 Q'), `V<sub>D</sub> = ${fmt(dc.v,'V')}, I<sub>D</sub> = ${fmt(dc.i,'A')}, r<sub>d</sub> = ${fmt(dc.gd>0?1/dc.gd:Infinity,'Ω')}, state: ${dc.state.tag}`) : '')
      + sec(T('Small-Signal Interpretation 小信号解释'),
        `Near Q the exponential curve is approximated by its tangent: g<sub>d</sub> = di/dv|<sub>Q</sub>, giving the dynamic resistance r<sub>d</sub> = ${fr('nV<sub>T</sub>','I<sub>DQ</sub>+I<sub>S</sub>')}. The higher the Q-point (more current), the steeper the curve and the smaller r<sub>d</sub> — "the bias point defines the small-signal model".`)
      );
    }

    case 'ideal': return L(
      sec(T('What is it? 这是什么'), `理想二极管 (Ideal Diode): 导通时压降为 0、内阻 ≈ 0, 截止时电流为 0 的抽象开关模型。`)
      + sec(T('How & Why'), `忽略一切非理想性, 只保留"单向导电"这一本质特征, 用于快速判断电路拓扑中电流路径。`)
      + sec(T('Model'), f(`v<sub>D</sub> > 0 → 导通 (v<sub>D</sub> = 0, i 任意);&nbsp; v<sub>D</sub> < 0 → 截止 (i = 0)`))
      + sec(T('Small-Signal'), `导通时 r<sub>d</sub> ≈ 0 (相当于短路), 截止时 ≈ ∞ (开路) — 小信号模型就是理想开关。数值上用平滑折线近似以便求解。`),

      sec(T('What is it? 这是什么'), `An ideal diode: an abstract switch model with zero voltage drop and ≈ 0 resistance when conducting, and zero current when blocking.`)
      + sec(T('How & Why'), `All non-idealities are ignored, keeping only the essential property of one-way conduction — useful for quickly tracing current paths in a circuit topology.`)
      + sec(T('Model'), f(`v<sub>D</sub> > 0 → ON (v<sub>D</sub> = 0, i arbitrary);&nbsp; v<sub>D</sub> < 0 → OFF (i = 0)`))
      + sec(T('Small-Signal'), `When conducting, r<sub>d</sub> ≈ 0 (a short); when blocking, ≈ ∞ (an open) — the small-signal model is an ideal switch. Numerically a smoothed piecewise line keeps the solver stable.`));

    case 'zener': {
      return L(
      sec(T('What is it? 这是什么'), `齐纳二极管 (Zener Diode): 专门设计在反向击穿区 (breakdown region) 工作的稳压二极管, 击穿电压 V<sub>Z</sub> = ${fmt(p.BV,'V')}。`)
      + sec(T('How does it work?'), `反向电压达到 V<sub>Z</sub> 时发生击穿 (低压为隧道击穿 Zener breakdown, 高压为雪崩击穿 Avalanche breakdown), 反向电流急剧增大而端电压几乎保持 V<sub>Z</sub> 不变 — 前提是串联电阻限制电流不超过额定功耗。`)
      + sec(T('Why this behavior?'), `强电场直接撕裂共价键 (隧道效应) 或载流子碰撞倍增 (雪崩), 载流子数量暴增; 击穿曲线在 V<sub>Z</sub> 附近非常陡 → 动态电阻 Z<sub>Z</sub> = ${fmt(p.Zz,'Ω')} 很小 → 稳压。`)
      + sec(T('Model'), f(`i<sub>D</sub> = I<sub>S</sub>(e<sup>v/nV<sub>T</sub></sup> − 1) − ${fr('max(−v−V<sub>Z</sub>, 0)','Z<sub>Z</sub>')}`)
        + `<div class="note">用平滑的 softplus 函数实现击穿拐点, 保证数值求解收敛。正向部分与普通二极管相同。</div>`)
      + sec(T('Relationships'), `<ul><li>击穿区斜率 = 1/Z<sub>Z</sub>: Z<sub>Z</sub> 越小稳压越好</li><li>输入电压变化 ΔV<sub>in</sub> 大部分被串联电阻吸收, 输出只变化 ΔV<sub>out</sub> ≈ ΔV<sub>in</sub>·Z<sub>Z</sub>/(R<sub>s</sub>+Z<sub>Z</sub>)</li></ul>`)
      + (dc? sec(T('当前工作点 Q'), `V<sub>D</sub> = ${fmt(dc.v,'V')}, I<sub>D</sub> = ${fmt(dc.i,'A')} (${dc.state.tag}), 击穿区动态电阻 ≈ ${fmt(dc.gd>0?1/dc.gd:Infinity,'Ω')}`) : '')
      + sec(T('Small-Signal Interpretation'), `工作在击穿区时, 齐纳管等效为一个 r<sub>d</sub> ≈ Z<sub>Z</sub> 的电阻 — 稳压电路的小信号模型就是 R<sub>s</sub> 与 (Z<sub>Z</sub> ∥ R<sub>L</sub>) 的分压器。`),

      sec(T('What is it? 这是什么'), `A Zener diode: a regulator diode designed to operate in the reverse breakdown region, with breakdown voltage V<sub>Z</sub> = ${fmt(p.BV,'V')}.`)
      + sec(T('How does it work?'), `When the reverse voltage reaches V<sub>Z</sub>, breakdown occurs (Zener/tunnel breakdown at low voltages, avalanche at high voltages): the reverse current grows sharply while the terminal voltage stays almost fixed at V<sub>Z</sub> — provided a series resistor limits the current within the power rating.`)
      + sec(T('Why this behavior?'), `The strong field tears covalent bonds directly (tunneling) or multiplies carriers by impact ionization (avalanche), so carriers multiply massively. The breakdown curve is very steep around V<sub>Z</sub> → small dynamic resistance Z<sub>Z</sub> = ${fmt(p.Zz,'Ω')} → regulation.`)
      + sec(T('Model'), f(`i<sub>D</sub> = I<sub>S</sub>(e<sup>v/nV<sub>T</sub></sup> − 1) − ${fr('max(−v−V<sub>Z</sub>, 0)','Z<sub>Z</sub>')}`)
        + `<div class="note">The breakdown knee is implemented with a smooth softplus function so the numerical solve converges. The forward part is identical to an ordinary diode.</div>`)
      + sec(T('Relationships'), `<ul><li>Breakdown-region slope = 1/Z<sub>Z</sub>: the smaller Z<sub>Z</sub>, the better the regulation</li><li>Most of an input change ΔV<sub>in</sub> drops across the series resistor; the output only moves ΔV<sub>out</sub> ≈ ΔV<sub>in</sub>·Z<sub>Z</sub>/(R<sub>s</sub>+Z<sub>Z</sub>)</li></ul>`)
      + (dc? sec(T('当前工作点 Q'), `V<sub>D</sub> = ${fmt(dc.v,'V')}, I<sub>D</sub> = ${fmt(dc.i,'A')} (${dc.state.tag}), breakdown dynamic resistance ≈ ${fmt(dc.gd>0?1/dc.gd:Infinity,'Ω')}`) : '')
      + sec(T('Small-Signal Interpretation'), `Operating in breakdown, the Zener behaves like a resistor r<sub>d</sub> ≈ Z<sub>Z</sub> — the regulator's small-signal model is just a divider of R<sub>s</sub> and (Z<sub>Z</sub> ∥ R<sub>L</sub>).`));
    }

    case 'schottky': return L(
      sec(T('What is it? 这是什么'), `肖特基二极管 (Schottky Diode): 金属-半导体结, 导通压降更低 (≈ 0.2–0.4V)、开关速度极快。`)
      + sec(T('How & Why'), `电流由多数载流子 (电子) 越过金属-半导体势垒输送, 没有少数载流子存储效应 → 无反向恢复时间; 势垒高度较低 → 正向压降小, 但反向漏电流较大 (I<sub>S</sub> 大)。`)
      + sec(T('Model'), f(`i<sub>D</sub> = I<sub>S</sub>(e<sup>v/nV<sub>T</sub></sup> − 1),&nbsp; I<sub>S</sub> ≈ ${fmt(ctx.isT??p.Is,'A')} (比 Si PN 结大几个数量级 → 同等电流下 v<sub>D</sub> 更低)`)
        + `<div class="note">温度模型采用 Schottky 势垒惯例 (E<sub>g</sub>=0.69eV, XTI=2)。</div>`)
      + (dc? sec(T('当前工作点 Q'), `V<sub>D</sub> = ${fmt(dc.v,'V')}, I<sub>D</sub> = ${fmt(dc.i,'A')}, r<sub>d</sub> = ${fmt(dc.gd>0?1/dc.gd:Infinity,'Ω')}`) : '')
      + sec(T('Small-Signal'), `与 PN 结同样在 Q 点线性化为 r<sub>d</sub> = nV<sub>T</sub>/I<sub>D</sub>; 但结电容较小且无扩散电容 → 高频应用优势。`),

      sec(T('What is it? 这是什么'), `A Schottky diode: a metal–semiconductor junction with a lower forward drop (≈ 0.2–0.4 V) and extremely fast switching.`)
      + sec(T('How & Why'), `Current is carried by majority carriers (electrons) crossing the metal–semiconductor barrier, so there is no minority-carrier storage and no reverse-recovery time. The lower barrier means a smaller forward drop but a larger reverse leakage (bigger I<sub>S</sub>).`)
      + sec(T('Model'), f(`i<sub>D</sub> = I<sub>S</sub>(e<sup>v/nV<sub>T</sub></sup> − 1),&nbsp; I<sub>S</sub> ≈ ${fmt(ctx.isT??p.Is,'A')} (several orders of magnitude above a Si PN junction → lower v<sub>D</sub> for the same current)`)
        + `<div class="note">The temperature model uses the Schottky-barrier convention (E<sub>g</sub> = 0.69 eV, XTI = 2).</div>`)
      + (dc? sec(T('当前工作点 Q'), `V<sub>D</sub> = ${fmt(dc.v,'V')}, I<sub>D</sub> = ${fmt(dc.i,'A')}, r<sub>d</sub> = ${fmt(dc.gd>0?1/dc.gd:Infinity,'Ω')}`) : '')
      + sec(T('Small-Signal'), `Linearized at Q exactly like a PN junction: r<sub>d</sub> = nV<sub>T</sub>/I<sub>D</sub>. The smaller junction capacitance and absent diffusion capacitance make it a favorite at high frequency.`));

    case 'led': return L(
      sec(T('What is it? 这是什么'), `发光二极管 (Light-Emitting Diode): 正向导通时通过电致发光 (electroluminescence) 发光, 正向压降与颜色相关 (红 ≈ 2.0V, 蓝/白 ≈ 3.2V)。`)
      + sec(T('How does it work?'), `正向注入的电子与空穴在结区复合 (recombination), 能量以光子形式释放: 光子能量 ≈ 带隙 E<sub>g</sub> → 颜色由材料决定。E<sub>g</sub> 大 → V<sub>F</sub> 高 (hν = qV<sub>F</sub> 量级)。`)
      + sec(T('Why this behavior?'), `发光强度近似与正向电流成正比 (低电流区), 因此 LED 是电流驱动器件 — 必须串联限流电阻: I = (V<sub>S</sub> − V<sub>F</sub>)/R。`)
      + sec(T('Model'), f(`i<sub>D</sub> = I<sub>S</sub>(e<sup>v/nV<sub>T</sub></sup> − 1),&nbsp; n ≈ 2, I<sub>S</sub> ≈ ${fmt(p.Is,'A')}`)
        + `<div class="note">亮度近似: 相对亮度 ∝ I<sub>D</sub> (线性近似; 实际高效区间内略有饱和, 大电流下发热会降低效率 — 教学用简化)。</div>`)
      + (dc? sec(T('当前工作点 Q'), `I<sub>D</sub> = ${fmt(dc.i,'A')}, 功耗 = ${fmt(Math.abs(dc.p),'W')}, 相对亮度 ${(clampPct(Math.abs(dc.i)/0.02)*100).toFixed(0)}% (以 20mA 为 100%)`) : '')
      + sec(T('Small-Signal'), `与普通二极管相同: r<sub>d</sub> = nV<sub>T</sub>/I<sub>D</sub>, n≈2 使 r<sub>d</sub> 约为同电流 Si 管的 2 倍。`),

      sec(T('What is it? 这是什么'), `A light-emitting diode: it emits light by electroluminescence when forward-biased. The forward drop depends on color (red ≈ 2.0 V, blue/white ≈ 3.2 V).`)
      + sec(T('How does it work?'), `Injected electrons and holes recombine in the junction, releasing the energy as photons with energy ≈ the bandgap E<sub>g</sub> — the material sets the color. Larger E<sub>g</sub> → higher V<sub>F</sub> (on the order of hν = qV<sub>F</sub>).`)
      + sec(T('Why this behavior?'), `Light output is roughly proportional to forward current (at low current), so an LED is a current-driven device — always add a series current-limiting resistor: I = (V<sub>S</sub> − V<sub>F</sub>)/R.`)
      + sec(T('Model'), f(`i<sub>D</sub> = I<sub>S</sub>(e<sup>v/nV<sub>T</sub></sup> − 1),&nbsp; n ≈ 2, I<sub>S</sub> ≈ ${fmt(p.Is,'A')}`)
        + `<div class="note">Brightness model: relative brightness ∝ I<sub>D</sub> (a linear approximation; real devices saturate slightly and lose efficiency when hot at high current — a teaching simplification).</div>`)
      + (dc? sec(T('当前工作点 Q'), `I<sub>D</sub> = ${fmt(dc.i,'A')}, power = ${fmt(Math.abs(dc.p),'W')}, relative brightness ${(clampPct(Math.abs(dc.i)/0.02)*100).toFixed(0)}% (100% at 20 mA)`) : '')
      + sec(T('Small-Signal'), `Same as an ordinary diode: r<sub>d</sub> = nV<sub>T</sub>/I<sub>D</sub>. With n ≈ 2, r<sub>d</sub> is about twice that of a Si diode carrying the same current.`));

    case 'photo': return L(
      sec(T('What is it? 这是什么'), `光电二极管 (Photodiode): 将光信号转换为电流的器件, 通常工作在反向偏置 (photoconductive mode)。`)
      + sec(T('How does it work?'), `能量大于带隙的光子在耗尽区激发电子-空穴对, 内建电场把它们扫向两端形成光生电流 I<sub>ph</sub>。反偏使耗尽区更宽 → 收集效率高、响应快、结电容小。`)
      + sec(T('Why this behavior?'), `光生电流与光照成正比且与反偏电压几乎无关 (恒流源特性), 因此接负载电阻 R 即得 V<sub>out</sub> = I<sub>ph</sub>·R — 光照直接线性转成电压。`)
      + sec(T('Model'), f(`i<sub>D</sub> = I<sub>S</sub>(e<sup>v/nV<sub>T</sub></sup> − 1) − I<sub>ph</sub>,&nbsp; I<sub>ph</sub> = ${fmt(p.Iph,'A')}`)
        + `<div class="note">I<sub>ph</sub> 是本模型的设定值 (实际与光照度、波长、器件面积相关)。恒定的 I<sub>ph</sub> 在小信号等效中为开路 (不随交流变化)。</div>`)
      + (dc? sec(T('当前工作点 Q'), `V<sub>D</sub> = ${fmt(dc.v,'V')} (反偏), I<sub>D</sub> = ${fmt(dc.i,'A')}, V<sub>out</sub> ≈ ${fmt(Math.abs(dc.i)* (ctx.loadR||1e5),'V')}`) : '')
      + sec(T('Small-Signal Interpretation'), `小信号下光电流恒定 → 开路; 只剩动态电阻 r<sub>d</sub> (反偏时极大, 近似开路) 与结电容 C<sub>j</sub> → 频率响应由 C<sub>j</sub> 与 R<sub>L</sub> 的低通决定。`),

      sec(T('What is it? 这是什么'), `A photodiode: converts light into current, normally operated reverse-biased (photoconductive mode).`)
      + sec(T('How does it work?'), `Photons with more than bandgap energy generate electron–hole pairs in the depletion region; the built-in field sweeps them to the terminals, producing the photocurrent I<sub>ph</sub>. Reverse bias widens the depletion region → efficient collection, fast response, small junction capacitance.`)
      + sec(T('Why this behavior?'), `The photocurrent is proportional to illumination and almost independent of the reverse voltage (a current-source behavior). With a load resistor R, V<sub>out</sub> = I<sub>ph</sub>·R — light converts directly and linearly into voltage.`)
      + sec(T('Model'), f(`i<sub>D</sub> = I<sub>S</sub>(e<sup>v/nV<sub>T</sub></sup> − 1) − I<sub>ph</sub>,&nbsp; I<sub>ph</sub> = ${fmt(p.Iph,'A')}`)
        + `<div class="note">I<sub>ph</sub> is a model setting (in reality it depends on illuminance, wavelength and device area). The constant I<sub>ph</sub> is an open circuit in the small-signal equivalent (it does not vary with the signal).</div>`)
      + (dc? sec(T('当前工作点 Q'), `V<sub>D</sub> = ${fmt(dc.v,'V')} (reverse-biased), I<sub>D</sub> = ${fmt(dc.i,'A')}, V<sub>out</sub> ≈ ${fmt(Math.abs(dc.i)* (ctx.loadR||1e5),'V')}`) : '')
      + sec(T('Small-Signal Interpretation'), `In small-signal the photocurrent is constant → open circuit; only the dynamic resistance r<sub>d</sub> (huge under reverse bias, ≈ open) and junction capacitance C<sub>j</sub> remain → the frequency response is the low-pass of C<sub>j</sub> with R<sub>L</sub>.`));

    case 'varactor': return L(
      sec(T('What is it? 这是什么'), `变容二极管 (Varactor / Variable Capacitor): 反偏使用的 PN 结, 用电压控制结电容的电抗元件, 用于压控振荡器 (VCO)、调谐电路。`)
      + sec(T('How does it work?'), `反偏电压增大 → 耗尽区变宽 → "平行板"间距 d 增大 → 电容减小。`)
      + sec(T('Model'), f(`C<sub>j</sub>(v) = ${fr('C<sub>j0</sub>','(1 − v/φ<sub>0</sub>)<sup>m</sup>')},&nbsp; C<sub>j0</sub> = ${fmt(p.cj0,'F')}, m = ${p.m}`)
        + `<div class="note">DC 下开路; 小信号电容在工作点电压处取值。C<sub>j0</sub>/φ<sub>0</sub>/m 为器件参数设定值。</div>`)
      + (dc? sec(T('当前工作点'), `V<sub>D</sub> = ${fmt(dc.v,'V')}, C<sub>j</sub>(V<sub>Q</sub>) = ${fmt(dc.cj||p.cj0,'F')}`) : '')
      + sec(T('Small-Signal'), `小信号模型就是电容 C<sub>j</sub>(V<sub>Q</sub>) — 改变 DC 偏置即改变交流阻抗, 这就是"电调谐"。`),

      sec(T('What is it? 这是什么'), `A varactor (variable-capacitance diode): a PN junction used in reverse bias as a voltage-controlled capacitance, found in VCOs and tuning circuits.`)
      + sec(T('How does it work?'), `More reverse bias → wider depletion region → larger "parallel-plate" spacing d → smaller capacitance.`)
      + sec(T('Model'), f(`C<sub>j</sub>(v) = ${fr('C<sub>j0</sub>','(1 − v/φ<sub>0</sub>)<sup>m</sup>')},&nbsp; C<sub>j0</sub> = ${fmt(p.cj0,'F')}, m = ${p.m}`)
        + `<div class="note">Open at DC; the small-signal capacitance is evaluated at the operating-point voltage. C<sub>j0</sub>/φ<sub>0</sub>/m are device-parameter settings.</div>`)
      + (dc? sec(T('当前工作点'), `V<sub>D</sub> = ${fmt(dc.v,'V')}, C<sub>j</sub>(V<sub>Q</sub>) = ${fmt(dc.cj||p.cj0,'F')}`) : '')
      + sec(T('Small-Signal'), `The small-signal model is simply the capacitance C<sub>j</sub>(V<sub>Q</sub>) — changing the DC bias changes the AC impedance: that is "voltage tuning".`));

    case 'opamp': return L(
      sec(T('What is it? 这是什么'), `理想运算放大器 (Ideal Op-Amp): 增益 A→∞、输入电流为 0、无输出摆幅限制的抽象差分电压放大器。引脚: 同相输入 (+)、反相输入 (−)、输出 OUT。`)
      + sec(T('How & Why: 虚短与虚断'), `A→∞ 意味着为了让输出有限, 两输入端电位必须相等 (<b>虚短</b>: V<sub>+</sub> = V<sub>−</sub>); 输入阻抗无穷意味着输入端不吸取电流 (<b>虚断</b>)。这两条是手工分析一切运放电路的出发点。`)
      + sec(T('Model'), f(`V<sub>+</sub> − V<sub>−</sub> = 0,&nbsp; i<sub>+</sub> = i<sub>−</sub> = 0,&nbsp; V<sub>OUT</sub> 由外部反馈网络决定`))
      + (dc? sec(T('当前工作点 Q'), `V<sub>OUT</sub> = ${fmt(dc.v,'V')}, 输出电流 = ${fmt(dc.i,'A')} (流出 OUT 为正)`) : '')
      + sec(T('Small-Signal'), `运放是线性器件, 小信号模型就是它自己 — 增益完全由反馈网络决定: 反相放大器 A = −R<sub>f</sub>/R<sub>1</sub>, 同相放大器 A = 1 + R<sub>f</sub>/R<sub>1</sub>。注意: 理想模型没有供电轨饱和, 输出可任意大 — 实际电路需自行核对摆幅。`),

      sec(T('What is it? 这是什么'), `An ideal op-amp: an abstract differential voltage amplifier with gain A → ∞, zero input current, and no output-swing limit. Pins: non-inverting input (+), inverting input (−), output OUT.`)
      + sec(T('How & Why: 虚短与虚断'), `A → ∞ means the two inputs must sit at the same potential for the output to stay finite (<b>virtual short</b>: V<sub>+</sub> = V<sub>−</sub>); infinite input impedance means the inputs draw no current (<b>virtual open</b>). These two rules are the starting point for analyzing any op-amp circuit by hand.`)
      + sec(T('Model'), f(`V<sub>+</sub> − V<sub>−</sub> = 0,&nbsp; i<sub>+</sub> = i<sub>−</sub> = 0,&nbsp; V<sub>OUT</sub> set by the external feedback network`))
      + (dc? sec(T('当前工作点 Q'), `V<sub>OUT</sub> = ${fmt(dc.v,'V')}, output current = ${fmt(dc.i,'A')} (positive flowing out of OUT)`) : '')
      + sec(T('Small-Signal'), `An op-amp is linear, so its small-signal model is itself — the gain is set entirely by the feedback network: inverting amplifier A = −R<sub>f</sub>/R<sub>1</sub>, non-inverting A = 1 + R<sub>f</sub>/R<sub>1</sub>. Note: the ideal model has no supply-rail saturation and can output anything — check the swing yourself in real circuits.`));

    case 'vccs': return L(
      sec(T('What is it? 这是什么'), `压控电流源 (Voltage-Controlled Current Source, VCCS): 输出电流正比于输入电压差的受控源, 比例系数为跨导 g<sub>m</sub> (单位 S)。`)
      + sec(T('How & Why'), `输入端只测电压 (不吸电流), 输出端按 g<sub>m</sub>·(V<sub>IN+</sub> − V<sub>IN−</sub>) 送出电流: 电流从 OUT+ 流出、经外部电路流回 OUT−。菱形符号是受控源的通用惯例。它是 OTA 跨导放大器、晶体管小信号模型 (g<sub>m</sub>) 与有源滤波器的基石。`)
      + sec(T('Model'), f(`i<sub>OUT</sub> = g<sub>m</sub>·(V<sub>IN+</sub> − V<sub>IN−</sub>),&nbsp; g<sub>m</sub> = ${fmt(p.g,'S')}`))
      + (dc? sec(T('当前工作点 Q'), `I<sub>OUT</sub> = ${fmt(dc.i,'A')}, V<sub>OUT</sub> = ${fmt(dc.v,'V')}`) : '')
      + sec(T('Small-Signal'), `线性受控源 → 小信号模型就是它自己。接负载 R 时电压增益 A = g<sub>m</sub>·R — 这正是"跨导放大级"的增益公式。`),

      sec(T('What is it? 这是什么'), `A voltage-controlled current source (VCCS): a controlled source whose output current is proportional to an input voltage difference, with transconductance g<sub>m</sub> (in S) as the proportionality constant.`)
      + sec(T('How & Why'), `The input only senses voltage (drawing no current); the output delivers g<sub>m</sub>·(V<sub>IN+</sub> − V<sub>IN−</sub>): current flows out of OUT+, through the external circuit, back into OUT−. The diamond symbol is the standard convention for controlled sources. It underpins OTA transconductance amplifiers, transistor small-signal models (g<sub>m</sub>) and active filters.`)
      + sec(T('Model'), f(`i<sub>OUT</sub> = g<sub>m</sub>·(V<sub>IN+</sub> − V<sub>IN−</sub>),&nbsp; g<sub>m</sub> = ${fmt(p.g,'S')}`))
      + (dc? sec(T('当前工作点 Q'), `I<sub>OUT</sub> = ${fmt(dc.i,'A')}, V<sub>OUT</sub> = ${fmt(dc.v,'V')}`) : '')
      + sec(T('Small-Signal'), `A linear controlled source → its small-signal model is itself. With a load R, the voltage gain is A = g<sub>m</sub>·R — exactly the "transconductance stage" gain formula.`));

    case 'res': return L(
      sec(T('What is it? 这是什么'), `电阻器 (Resistor): 线性元件, 电压与电流成正比。`)
      + sec(T('How & Why'), `自由电子在导体中漂移时与晶格碰撞形成阻力 (欧姆定律)。线性 → 叠加原理适用 → 小信号分析与 DC 分析结果一致。`)
      + sec(T('Model'), f(`v = i·R = ${fmt(p.R,'Ω')},&nbsp; p = i²R = v²/R`))
      + (dc? sec(T('当前状态'), `V = ${fmt(dc?.v,'V')}, I = ${fmt(dc?.i,'A')}, P = ${fmt(dc?.p,'W')}`) : '')
      + sec(T('Small-Signal'), `电阻没有工作点概念, 小信号模型就是它自己 — 这是"小信号 ≡ 大信号"的唯一无源情形 (恒阻)。`),

      sec(T('What is it? 这是什么'), `A resistor: a linear component where voltage is proportional to current.`)
      + sec(T('How & Why'), `Drifting free electrons collide with the lattice, producing resistance (Ohm's law). Linearity → superposition applies → small-signal and DC analysis agree.`)
      + sec(T('Model'), f(`v = i·R = ${fmt(p.R,'Ω')},&nbsp; p = i²R = v²/R`))
      + (dc? sec(T('当前状态'), `V = ${fmt(dc?.v,'V')}, I = ${fmt(dc?.i,'A')}, P = ${fmt(dc?.p,'W')}`) : '')
      + sec(T('Small-Signal'), `A resistor has no operating point; its small-signal model is itself — the only passive case where "small-signal ≡ large-signal" (constant resistance).`));

    case 'cap': return L(
      sec(T('What is it? 这是什么'), `电容器 (Capacitor): 储存电荷/电场能的元件, 隔直流、通交流。`)
      + sec(T('How & Why'), `两极板积累电荷产生电压; 电流是电荷的变化率 → 直流稳态下电流为零 (开路), 交流下呈阻抗 1/jωC。`)
      + sec(T('Model'), f(`i = C·${fr('dv','dt')},&nbsp; Z<sub>C</sub> = ${fr('1','jωC')},&nbsp; q = C·v`))
      + (dc? sec(T('当前状态'), `DC 开路, 稳态电压 V = ${fmt(dc?.v,'V')} (记住: 电容两端电压不能突变)`) : '')
      + sec(T('Small-Signal Interpretation'), `小信号下电容必须保留为 C (除非 ω→0)。"直流开路"只对纯 DC 分析成立 — 这是初学者最常见误区, 也是本实验室强调的规则。`),

      sec(T('What is it? 这是什么'), `A capacitor: stores charge and electric-field energy; blocks DC, passes AC.`)
      + sec(T('How & Why'), `Accumulated charge on the plates creates a voltage; current is the rate of change of charge → zero current in DC steady state (open), impedance 1/jωC under AC.`)
      + sec(T('Model'), f(`i = C·${fr('dv','dt')},&nbsp; Z<sub>C</sub> = ${fr('1','jωC')},&nbsp; q = C·v`))
      + (dc? sec(T('当前状态'), `Open at DC, steady-state voltage V = ${fmt(dc?.v,'V')} (remember: capacitor voltage cannot change instantaneously)`) : '')
      + sec(T('Small-Signal Interpretation'), `In small-signal the capacitor must be kept as C (unless ω → 0). "Open at DC" only holds for pure DC analysis — the most common beginner mistake, and a rule this lab keeps emphasizing.`));

    case 'ind': return L(
      sec(T('What is it? 这是什么'), `电感器 (Inductor): 储存磁场能的元件, 通直流、阻交流。`)
      + sec(T('How & Why'), `电流产生磁通, 变化的电流感应反向电动势阻碍变化 (Lenz 定律) → DC 稳态下相当于短路 (导线), 交流下呈阻抗 jωL。`)
      + sec(T('Model'), f(`v = L·${fr('di','dt')},&nbsp; Z<sub>L</sub> = jωL`))
      + (dc? sec(T('当前状态'), `DC 短路 (V ≈ 0), 电流 I = ${fmt(dc?.i,'A')}`) : '')
      + sec(T('Small-Signal'), `小信号下保留为 L。与电容对偶: 电容记忆电压、电感记忆电流。`),

      sec(T('What is it? 这是什么'), `An inductor: stores magnetic-field energy; passes DC, blocks AC.`)
      + sec(T('How & Why'), `Current creates magnetic flux; a changing current induces a back-EMF opposing the change (Lenz's law) → a short in DC steady state (just a wire), impedance jωL under AC.`)
      + sec(T('Model'), f(`v = L·${fr('di','dt')},&nbsp; Z<sub>L</sub> = jωL`))
      + (dc? sec(T('当前状态'), `Short at DC (V ≈ 0), current I = ${fmt(dc?.i,'A')}`) : '')
      + sec(T('Small-Signal'), `Kept as L in small-signal. Dual to the capacitor: a capacitor remembers voltage, an inductor remembers current.`));

    case 'vdc': return L(
      sec(T('What is it? 这是什么'), `直流电压源 (DC Voltage Source): 提供恒定端电压的理想电源, 可叠加 AC 扰动幅度 (用于小信号实验)。`)
      + sec(T('How & Why'), `理想电压源端电压与电流无关 (内阻为 0)。它"锚定"了节点电位, 是 DC 工作点的来源。`)
      + sec(T('Model'), f(`v(t) = V<sub>DC</sub> + V<sub>AC</sub>·sin(2πft + φ)`))
      + sec(T('Small-Signal Interpretation'), `<b>只有 AC 分量进入小信号电路</b>: 无 AC 分量时 DC 电压源短路 (置零); 有 AC 分量时保留其相量作为激励。DC 偏置的作用体现在工作点 Q 上 (如决定 r<sub>d</sub>), 而不是出现在小信号电路里。`),

      sec(T('What is it? 这是什么'), `A DC voltage source: an ideal source of constant terminal voltage, with an optional superimposed AC perturbation (for small-signal experiments).`)
      + sec(T('How & Why'), `An ideal voltage source holds its terminal voltage regardless of current (zero internal resistance). It "anchors" node potentials and is what sets the DC operating point.`)
      + sec(T('Model'), f(`v(t) = V<sub>DC</sub> + V<sub>AC</sub>·sin(2πft + φ)`))
      + sec(T('Small-Signal Interpretation'), `<b>Only the AC component enters the small-signal circuit</b>: with no AC component the DC source is shorted (zeroed); with one, its phasor is kept as the excitation. The DC bias acts through the operating point Q (e.g. it sets r<sub>d</sub>) — it does not appear in the small-signal circuit itself.`));

    case 'vac': return L(
      sec(T('What is it? 这是什么'), `交流电压源 (AC Voltage Source): 正弦激励源, 参数: 幅度 / 频率 / 相位, 可另加 DC 偏置做"偏置+信号"实验。`)
      + sec(T('How & Why'), `v(t) = V<sub>AC</sub>·sin(2πft+φ)。瞬态分析中按时间函数逐点求解; 频率响应 (AC 分析) 中只取其相量 V<sub>AC</sub>∠φ。`)
      + sec(T('Small-Signal Interpretation'), `AC 源在小信号电路中保留为幅度 V<sub>AC</sub>∠φ 的激励源 (DC 偏置置零)。注意: 小信号分析假设 V<sub>AC</sub> 足够小, 非线性器件可线性化 — 幅度太大时会失真 (见「小信号」页的对比实验)。`),

      sec(T('What is it? 这是什么'), `An AC voltage source: a sinusoidal excitation with amplitude / frequency / phase, plus an optional DC offset for "bias + signal" experiments.`)
      + sec(T('How & Why'), `v(t) = V<sub>AC</sub>·sin(2πft+φ). The transient analysis evaluates it point by point as a function of time; the frequency response (AC analysis) uses only its phasor V<sub>AC</sub>∠φ.`)
      + sec(T('Small-Signal Interpretation'), `In the small-signal circuit the AC source stays as an excitation of amplitude V<sub>AC</sub>∠φ (DC offset zeroed). Note: small-signal analysis assumes V<sub>AC</sub> is small enough that nonlinear devices can be linearized — too large an amplitude distorts (see the comparison experiment on the Small-Signal page).`));

    case 'idc': return L(
      sec(T('What is it? 这是什么'), `直流电流源 (DC Current Source): 提供恒定电流的理想电源, 箭头方向为电流流向。`)
      + sec(T('How & Why'), `理想电流源输出电流与端电压无关。DC 稳态下它与电阻配合可建立偏置; 小信号下无 AC 分量时开路。`)
      + sec(T('Model'), f(`i(t) = I<sub>DC</sub> (+ 可选 AC 分量)`))
      + sec(T('Small-Signal Interpretation'), `无 AC 分量 → 小信号开路 (电流恒定不扰动); 有 AC 分量 → 保留相量激励。`),

      sec(T('What is it? 这是什么'), `A DC current source: an ideal source of constant current; the arrow marks the current direction.`)
      + sec(T('How & Why'), `An ideal current source delivers its current regardless of terminal voltage. In DC steady state it can set up a bias together with resistors; in small-signal it is an open circuit when it has no AC component.`)
      + sec(T('Model'), f(`i(t) = I<sub>DC</sub> (+ optional AC component)`))
      + sec(T('Small-Signal Interpretation'), `No AC component → open in small-signal (the constant current carries no signal); with an AC component → keep the phasor excitation.`));

    case 'sw': return L(
      sec(T('What is it? 这是什么'), `开关 (Switch): 机械触点, 闭合 = 短路导线, 断开 = 开路。直接<b>单击画布上的开关</b>即可通断。`)
      + sec(T('Why?'), `开关是"换路"事件的来源: 电路结构突变瞬间, 电容电压/电感电流不能突变 → 产生暂态 (transient)。本实验室的瞬态分析从 t=0 电容未充电开始, 正是模拟"合闸"时刻。`)
      + (dc? sec(T('当前状态'), dc.state? dc.state.tag : (el.params.closed?T('闭合'):T('断开'))) : '')
      + sec(T('Small-Signal'), `小信号等效: 闭合 → 短路; 断开 → 开路。`),

      sec(T('What is it? 这是什么'), `A switch: a mechanical contact — closed = a short wire, open = an open circuit. <b>Click the switch on the canvas</b> to toggle it.`)
      + sec(T('Why?'), `Switches are the source of "switching" events: at the instant the circuit structure changes, capacitor voltages / inductor currents cannot jump → a transient begins. This lab's transient analysis starts at t=0 with uncharged capacitors, exactly simulating the moment of closing.`)
      + (dc? sec(T('当前状态'), dc.state? dc.state.tag : (el.params.closed?T('闭合'):T('断开'))) : '')
      + sec(T('Small-Signal'), `Small-signal equivalent: closed → short; open → open circuit.`));

    case 'voltmeter': return L(
      sec(T('What is it? 这是什么'), `电压表 (Voltmeter): 并联在被测两点, 读出电压差。理想电压表内阻无穷大 — 本模型用 1 GΩ 模拟, 对电路的影响 ≈ 0。`)
      + sec(T('How to use?'), `把它并联到元件两端 (拖入后用导线连接两个节点)。内阻可在高级参数中调整 — 故意调低可以观察"负载效应": 电压表自己会分走电流。`)
      + (dc? sec(T('当前读数'), `V = ${fmt(dc.v,'V')}`) : ''),

      sec(T('What is it? 这是什么'), `A voltmeter: connected in parallel across two points to read their voltage difference. An ideal voltmeter has infinite impedance — modeled here with 1 GΩ, so its effect on the circuit is ≈ 0.`)
      + sec(T('How to use?'), `Connect it in parallel across an element (drag it in, then wire both terminals to the two nodes). Its impedance is adjustable under Advanced parameters — deliberately lowering it demonstrates the "loading effect": the meter itself draws current.`)
      + (dc? sec(T('当前读数'), `V = ${fmt(dc.v,'V')}`) : ''));

    case 'ammeter': return L(
      sec(T('What is it? 这是什么'), `电流表 (Ammeter): 串联在支路中读电流。理想电流表内阻为 0 — 本模型内部是一段 0V 理想导线, 所以电流真实流过它。`)
      + sec(T('How to use?'), `断开一条支路把它串进去。内阻为 0 → 读数就是该支路真实电流。`)
      + (dc? sec(T('当前读数'), `I = ${fmt(dc.i,'A')} (方向: + → −)`) : ''),

      sec(T('What is it? 这是什么'), `An ammeter: connected in series with a branch to read its current. An ideal ammeter has zero impedance — modeled internally as a 0 V ideal wire, so the true branch current flows through it.`)
      + sec(T('How to use?'), `Break a branch and insert it in series. With zero internal impedance, the reading is the true branch current.`)
      + (dc? sec(T('当前读数'), `I = ${fmt(dc.i,'A')} (direction: + → −)`) : ''));

    case 'gnd': return L(
      sec(T('What is it? 这是什么'), `接地 (Ground): 参考节点, 定义为 0V。所有节点电压都以它为基准。`)
      + sec(T('Why?'), `求解电路需要指定参考点; 多个 Ground 符号在电气上是同一节点。没有 Ground 时本实验室会自动选参考节点 (并提示)。`),

      sec(T('What is it? 这是什么'), `Ground: the reference node, defined as 0 V. All node voltages are measured against it.`)
      + sec(T('Why?'), `Solving a circuit requires a reference point; multiple ground symbols are electrically the same node. Without a Ground, this lab picks a reference node automatically (and tells you).`));

    case 'wire': return L(
      sec(T('What is it? 这是什么'), `导线 (Wire): 理想连接线, 所连点为同一电气节点 (等电位)。落在导线上的 T 形连接自动成立 (交叉不相连, 需交点)。`),

      sec(T('What is it? 这是什么'), `A wire: an ideal connection — everything it touches is one electrical node (same potential). A T-junction landing on a wire connects automatically (crossings do not connect unless marked by a junction point).`));
  }
  return '';
}
function clampPct(x){ return Math.max(0, Math.min(1, x)); }

/* ── 电路级 / 分析说明 ── */
function forCircuit(){
  return L(
  sec(T('关于本实验室'),
    `所有结果由真实数值求解引擎计算: <em>Modified Nodal Analysis (MNA)</em> 建立电路方程, 二极管用 <em>Newton–Raphson</em> 迭代 + SPICE 结电压限幅求解; 小信号分析在 DC 工作点处对非线性器件求导线性化; 瞬态分析用 Backward Euler 逐步积分。`)
  + sec(T('推荐学习路径'),
    `<ol style="margin-left:18px"><li>加载实验 1/2, 观察 I–V 曲线上 Q 点与切线 (r<sub>d</sub> 的几何意义)</li><li>点「生成小信号等效电路」, 对照原电路理解"为什么可以等效"</li><li>实验 3/4/5/6 看波形 (瞬态)</li><li>实验 10 增大 AC 幅度, 理解小信号近似的适用边界</li></ol>`)
  + sec(T('统一约定'),
    `<ul><li>二极管电流参考方向: Anode → Cathode 为正</li><li>电压源电流: 从 + 端流入源为正 (输出电流为负值)</li><li>颜色: <span style="color:#6db3f2">电压=蓝</span>, <span style="color:#ffab5e">电流=橙</span>, <span style="color:#ffd166">Q 点/小信号=金</span>, <span style="color:#5fd38a">输入=绿</span>, <span style="color:#c792ea">输出=紫</span></li></ul>`),

  sec(T('关于本实验室'),
    `Every result here comes from a real numerical solver: <em>Modified Nodal Analysis (MNA)</em> builds the circuit equations; diodes are solved with <em>Newton–Raphson</em> iteration plus SPICE junction-voltage limiting; small-signal analysis differentiates the nonlinear devices at the DC operating point; transient analysis integrates step by step with Backward Euler.`)
  + sec(T('推荐学习路径'),
    `<ol style="margin-left:18px"><li>Load experiments 1/2 — watch the Q-point and tangent on the I–V curve (the geometric meaning of r<sub>d</sub>)</li><li>Click “Generate small-signal equivalent” and compare it with the original circuit to see <i>why</i> the equivalent works</li><li>Experiments 3/4/5/6 — look at waveforms (transient)</li><li>Experiment 10 — increase the AC amplitude to find where the small-signal approximation breaks down</li></ol>`)
  + sec(T('统一约定'),
    `<ul><li>Diode current reference direction: positive from anode → cathode</li><li>Voltage-source current: positive flowing into the + terminal (delivered current is negative)</li><li>Colors: <span style="color:#6db3f2">voltage = blue</span>, <span style="color:#ffab5e">current = orange</span>, <span style="color:#ffd166">Q-point / small-signal = gold</span>, <span style="color:#5fd38a">input = green</span>, <span style="color:#c792ea">output = purple</span></li></ul>`));
}

/* ── 各分析页的方法论说明 ── */
const ANALYSIS = {
  dc: L(
    sec(T('DC 工作点是怎么算的?'),
      `<ol style="margin-left:18px"><li>按 <em>MNA</em> 列写电路方程 (节点电压 + 电压源支路电流为未知量)</li><li>二极管用当前迭代点的切线代替 (companion model: g<sub>d</sub> 与 I<sub>eq</sub>)</li><li><em>Newton–Raphson</em> 迭代至收敛; SPICE 结电压限幅防止指数发散</li><li>难收敛时自动启用源步进 (source stepping)</li></ol>`)
    + sec(T('为什么需要迭代?'),
      `二极管方程是指数非线性的, 没有解析解 (与电阻网络联立后是超越方程)。Newton–Raphson 用"切线代替曲线"逐步逼近真实交点 — I–V 页的切线就是每一步迭代的几何解释。`),

    sec(T('DC 工作点是怎么算的?'),
      `<ol style="margin-left:18px"><li>Set up the circuit equations with <em>MNA</em> (unknowns: node voltages + voltage-source branch currents)</li><li>Replace each diode with its tangent at the current iterate (companion model: g<sub>d</sub> and I<sub>eq</sub>)</li><li>Iterate with <em>Newton–Raphson</em> to convergence; SPICE junction-voltage limiting keeps the exponential from blowing up</li><li>If convergence is hard, source stepping kicks in automatically</li></ol>`)
    + sec(T('为什么需要迭代?'),
      `The diode equation is exponentially nonlinear and has no closed-form solution (combined with a resistor network it becomes a transcendental equation). Newton–Raphson replaces the curve with its tangent and homes in on the true intersection — the tangent drawn on the I–V page is the geometric picture of each iteration.`)),
  iv: L(
    sec(T('I–V 特性页怎么用?'),
      `曲线是所选二极管的器件特性 (端口电压含 R<sub>s</sub> 压降); 金色点 = 当前电路解出的 Q 点; 虚线 = Q 点切线, 斜率 = g<sub>d</sub> (动态电导)。若电路是简单的 V–R–D 回路, 还会画出负载线 (load line) — 负载线与特性曲线的交点就是工作点, 这正是 Newton–Raphson 收敛到的解。`),

    sec(T('I–V 特性页怎么用?'),
      `The curve is the device characteristic of the selected diode (terminal voltage includes the R<sub>s</sub> drop); the gold dot is the Q-point your circuit actually solves to; the dashed line is the tangent at Q with slope g<sub>d</sub> (dynamic conductance). For a simple V–R–D loop the load line is drawn too — its intersection with the characteristic curve is the operating point, exactly the solution Newton–Raphson converges to.`)),
  ss: L(
    sec(T('小信号等效为什么成立?'),
      `任何非线性函数在一点附近都可以泰勒展开: i(v) ≈ I<sub>Q</sub> + g<sub>d</sub>·(v − V<sub>Q</sub>) + (高阶项)。当信号幅度足够小、高阶项可忽略时, 非线性器件"看起来"就是一条直线 — 即动态电阻 r<sub>d</sub>。电源的 DC 部分只负责确定 Q (体现在 r<sub>d</sub> 的数值里), 本身不再出现在小信号电路中。`)
    + sec(T('本实验室的转换规则'),
      `<ul><li>电阻 → 保留</li><li>电容/电感 → 保留 (阻抗 1/jωC、jωL)</li><li>DC 电压源 (无 AC) → 短路; DC 电流源 (无 AC) → 开路</li><li>带 AC 分量的源 → 保留交流激励相量</li><li>二极管 → r<sub>d</sub> = 1/g<sub>d</sub>|<sub>Q</sub> (+ 结电容 C<sub>j</sub>(V<sub>Q</sub>) 并联, 若启用)</li><li>恒定光电流 I<sub>ph</sub> → 开路 (不随信号变化)</li></ul>`)
    + sec(T('适用条件 (何时失效?)'),
      `要求 |v<sub>d</sub>| ≪ nV<sub>T</sub> (约 ±10mV 内近似极好) 且由此引起的电流波动不显著改变 g<sub>d</sub>。幅度增大后二次项 (i<sup>2</sup>·d²i/dv²) 产生谐波失真 — 在「小信号」页的对比图中可以定量看到误差随幅度增长。`),

    sec(T('小信号等效为什么成立?'),
      `Any nonlinear function can be Taylor-expanded around a point: i(v) ≈ I<sub>Q</sub> + g<sub>d</sub>·(v − V<sub>Q</sub>) + (higher orders). When the signal amplitude is small enough that the higher orders are negligible, the nonlinear device "looks like" a straight line — the dynamic resistance r<sub>d</sub>. The DC part of the supply only fixes Q (it shows up as the value of r<sub>d</sub>) and no longer appears in the small-signal circuit.`)
    + sec(T('本实验室的转换规则'),
      `<ul><li>Resistors → kept</li><li>Capacitors / inductors → kept (impedances 1/jωC, jωL)</li><li>DC voltage source (no AC) → short; DC current source (no AC) → open</li><li>Sources with an AC component → keep the AC excitation phasor</li><li>Diodes → r<sub>d</sub> = 1/g<sub>d</sub>|<sub>Q</sub> (+ parallel junction capacitance C<sub>j</sub>(V<sub>Q</sub>), if enabled)</li><li>Constant photocurrent I<sub>ph</sub> → open (does not vary with the signal)</li></ul>`)
    + sec(T('适用条件 (何时失效?)'),
      `It requires |v<sub>d</sub>| ≪ nV<sub>T</sub> (excellent within roughly ±10 mV) and that the resulting current swing does not significantly change g<sub>d</sub>. At larger amplitudes the quadratic term (i<sup>2</sup>·d²i/dv²) produces harmonic distortion — the Small-Signal page shows the error growing with amplitude quantitatively.`)),
  tran: L(
    sec(T('瞬态分析怎么算?'),
      `把时间切成小步长 Δt, 每步内用 <em>Backward Euler</em> 隐式积分: 电容 → G=C/Δt + 记忆电流源, 电感 → G=Δt/L + 记忆电流源; 非线性器件每步重新 Newton 迭代。隐式方法无条件稳定, 适合开关/整流这类强非线性电路。`)
    + sec(T('初值说明'),
      `t=0 时电容未充电 (v=0)、电感电流为 0 — 因此钳位/储能电路会显示真实的建立过程 (settling)。`),

    sec(T('瞬态分析怎么算?'),
      `Time is cut into small steps Δt and each step is integrated implicitly with <em>Backward Euler</em>: capacitors → G=C/Δt plus a memory current source, inductors → G=Δt/L plus a memory current source; nonlinear devices re-run Newton iteration every step. Implicit methods are unconditionally stable — a good match for strongly nonlinear circuits like switches and rectifiers.`)
    + sec(T('初值说明'),
      `At t=0 capacitors are uncharged (v=0) and inductor currents are zero — which is why clamp / energy-storage circuits show their true settling behavior.`)),
  ac: L(
    sec(T('频率响应怎么算?'),
      `在 DC 工作点处把电路线性化 → 得到含 r<sub>d</sub>、C<sub>j</sub> 的线性小信号网络 → 对每个频率点解复数 MNA 方程 (相量法) → H(jω) = V<sub>out</sub>/V<sub>in</sub>。Bode 图的幅度/相位即由此而来, 这与教科书"手工画渐近线"完全对应。`),

    sec(T('频率响应怎么算?'),
      `Linearize the circuit at the DC operating point → a linear small-signal network containing r<sub>d</sub> and C<sub>j</sub> → solve the complex MNA equations (phasor method) at each frequency → H(jω) = V<sub>out</sub>/V<sub>in</sub>. From there come the Bode magnitude/phase plots — exactly matching the textbook hand-drawn asymptotes.`)),
  task: L(
    sec(T('任务系统'),
      `每个实验配有两个挑战目标, 判定随你的电路<b>实时</b>进行: DC 类目标改参数即验证; 标注「需瞬态」的目标要在「瞬态」页运行一次分析 (改电路后重跑)。进度保存在浏览器里, 全部达成会有提示。`),

    sec(T('任务系统'),
      `Each experiment has two challenge goals, checked <b>live</b> against your circuit: DC-type goals verify as soon as you change a parameter; goals marked “needs transient” require running a transient analysis first (re-run it after each circuit change). Progress is stored in the browser, with a notice when everything is done.`)),
  rel: L(
    sec(T('物理关系页'),
      `每张小图都可以拖动滑块实时改变参数。这些关系不是孤立的公式, 而是同一条物理链: 温度 → V<sub>T</sub> → 指数曲线 → Q 点 → r<sub>d</sub> → 小信号响应。`),

    sec(T('物理关系页'),
      `Each chart has a slider that changes parameters in real time. These are not isolated formulas but one physical chain: temperature → V<sub>T</sub> → the exponential curve → Q-point → r<sub>d</sub> → the small-signal response.`)),
};

CL.explain = { forElement, forCircuit, ANALYSIS };
})();
