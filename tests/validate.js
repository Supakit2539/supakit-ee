// สร้าง VALIDATION.md: เทียบผลจำลองของ circuit-lab.html กับค่าอ้างอิงที่คำนวณแยกต่างหาก (สูตร / ngspice / ค่าจากแหล่งอ้างอิง)
// ใช้: NODE_PATH=$(npm root -g) node tests/validate.js   (ngspice ไม่บังคับ — ถ้าไม่มีจะข้ามแถวที่ต้องใช้)
// ค่าอ้างอิงเขียนค่าพิกัดของวงจรตัวอย่างไว้ในไฟล์นี้เอง ไม่อ่านจากโปรแกรมที่ถูกตรวจ
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PI = Math.PI, R2 = Math.SQRT2, R3 = Math.sqrt(3);

// รัน netlist ด้วย ngspice แบบ batch แล้วอ่านค่า "ชื่อ = ตัวเลข"
function ngspice(netlist, control){
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clab-'));
  const file = path.join(dir, 'c.cir');
  fs.writeFileSync(file, netlist.replace(/^\.(op|tran|end)\b.*$/gmi, '') + '\n.control\n' + control.join('\n') + '\n.endc\n.end\n');
  const r = spawnSync('ngspice', ['-b', file], { encoding: 'utf8', timeout: 60000 });
  fs.rmSync(dir, { recursive: true, force: true });
  if (r.error) return null;
  const out = {};
  if (/Transient op/i.test((r.stdout || '') + (r.stderr || ''))) return { noDC: true };   // หาจุดทำงาน DC ไม่ได้ (ผลจาก transient op ไม่ใช่จุดทำงาน)
  for (const m of (r.stdout || '').matchAll(/^\s*([\w@\[\]().,]+)\s*=\s*([-+\d.eE]+)/gm)) out[m[1].toLowerCase()] = +m[2];
  return out;
}
const ngVer = (() => { const r = spawnSync('ngspice', ['-v'], { encoding: 'utf8' }); const m = r.error ? null : /ngspice-(\d+(\.\d+)*)/.exec(r.stdout || ''); return m ? m[1] : null; })();

async function measure(){
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto('file://' + path.join(ROOT, 'circuit-lab.html'));
  const app = await page.evaluate(() => {
    const s = window.__sim, o = {};
    const R = n => s.RES.comp[s.find(n).id];
    s.load('series'); o.series = R('B1').Ir;
    s.load('parallel'); o.parallel = R('B1').Ir;
    s.load('mixed'); o.mixed = R('B1').Ir; o.mixedV = R('V1').Vr;

    // RLC อนุกรม (โหมดตามเวลา)
    s.load(build((C, W) => {
      C('acs', 2, 5, {r:1, n:'G1', V:230, f:50}); C('res', 5, 2, {n:'R1', R:100, Pr:1000}); C('ind', 9, 2, {n:'L1', Lh:0.5, R:0}); C('cap', 13, 2, {n:'C1', C:50, Vr:450});
      W([2,4],[2,2],[4,2]); W([6,2],[8,2]); W([10,2],[12,2]); W([14,2],[15,2],[15,8],[2,8],[2,6]);
    }));
    s.run(1); o.rlc = [R('R1').Ir, R('L1').Vr, R('C1').Vr];

    s.load('pfc'); s.run(3); o.pfc = [R('M1').Ir, R('PM1').I];
    s.find('S1').on = true; s.solveNow(); s.run(1); { const m = R('PM1'); o.pfc.push(m.I, m.P / (m.V * m.I)); }

    s.load(build((C, W) => { C('src3', 2, 1, {n:'G1'}); C('capbank', 2, 6, {n:'CB1', kvar:10, V:400}); W([1,2],[1,5]); W([2,2],[2,5]); W([3,2],[3,5]); }));
    s.run(0.2); { const i = R('CB1').iL[0]; o.capbank = Math.hypot(i.r, i.i); }
    s.load(build((C, W) => { C('src3', 2, 1, {n:'G1'}); C('motor3', 2, 6, {n:'M1', P:1.1, pf:0.82, eff:0.76}); W([1,2],[1,5]); W([2,2],[2,5]); W([3,2],[3,5]); }));
    s.run(5); o.motor3 = R('M1').ph[0];

    o.isc = [160, 500].map(kva => srcZ({t:'src3', V:400, f:50, kva, zpct:4, xr:4}).isc);
    s.load(build((C, W) => {
      C('src3', 2, 1, {n:'G1', kva:5, zpct:4, xr:4});
      [1,2,3].forEach(x => { C('res', x, 4, {r:1, n:'R' + x, R:0.0001, Pr:1e9}); W([x,2],[x,3]); });
      W([1,5],[1,6],[3,6],[3,5]); W([2,5],[2,6]);
    }));
    o.short = [1,2,3].map(x => R('R' + x).Ir);

    s.load('tr3'); s.run(3); { const t = R('TR1'); o.tr3 = [Math.hypot(t.vw[0].r, t.vw[0].i), t.sh]; }

    s.load('harmonic'); s.run(1); s.find('S1').on = true; s.find('S2').on = true; s.solveNow(); s.run(0.5); o.hres = harmRes().h;

    s.load('pfc'); s.run(2); INR.fix = 90; s.find('S1').on = true; s.solveNow(); s.run(0.05); o.inrush = s.find('C1')._inr ? s.find('C1')._inr.pk : 0; INR.fix = null;

    s.load('rccharge'); s.find('S1').pos = 'A'; s.solveNow(); s.run(4.7); o.rc = R('C1').v.d;

    s.load('rectifier'); s.run(1); o.rect = {v: R('V1').v.d, vac: R('V2').Vr, net: s.spNetlist()};

    s.load('ceamp'); s.run(0.5);
    const op = s.spRun({kind:'op'}), q = op.net.comp.get(s.find('Q1'));
    const ac = s.spRun({kind:'ac', src:'FG1', from:1000, to:10000, ppd:5, probes:['V(RL)']});
    o.ce = {live: Math.abs(R('RC').i.d), op: q.ic, gain: Math.abs(ac.mag[0][0]), net: s.spNetlist()};

    s.load('opamp'); s.run(0.2);
    const a = s.spRun({kind:'ac', src:'Vs', from:100, to:1e7, ppd:100, probes:['V(RL)']}), db = a.mag[0].map(v => 20 * Math.log10(v));
    o.op = {vrms: R('RL').Vr, f3: a.xs[db.findIndex(v => v < db[0] - 3.0103)], net: s.spNetlist()};

    s.load('dimmer'); s.find('RV1').pos = 30; s.solveNow(); s.run(0.5); o.dim = {a: s.find('Q1')._fa, v: R('H1').Vr};

    s.load('timer555');
    { const edges = []; let was = false;
      for (let t = 0; t < 12; t += 0.005){ s.step(0.005); const on = Math.abs(R('D1').Ir) > 0.001; if (on && !was) edges.push(t); was = on; }
      o.t555 = (edges.length - 2) / (edges[edges.length - 1] - edges[1]); }

    s.load('opamposc');
    { const led = s.S.comps.find(c => c.t === 'led').n, edges = []; let was = false;
      for (let t = 0; t < 10; t += 0.005){ s.step(0.005); const on = Math.abs(R(led).Ir) > 0.001; if (on && !was) edges.push(t); was = on; }
      o.osc = (edges[edges.length - 1] - edges[1]) / (edges.length - 2); }

    o.crc = mbFrame([1, 3, 0, 0, 0, 1]).split('').slice(-2).map(c => c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')).join(' ');
    const tf = bmpTf(519888); o.bmp = [tf / 5120, bmpPa(415148, tf)];
    const P = pvP(Object.assign({}, T.pv.d)), m = pvMpp(P); o.pv = [m.p, P.voc];

    // การป้องกัน: เวลาตัดจากสภาพเย็น (s) — null = ไม่ตัด
    s.load(build((C, W) => { C('mcb', 2, 2, {n:'Q1', In:16, curve:'C'}); C('ol', 6, 4, {n:'F1', Ir:10, cls:10}); }));
    const tt = (n, x) => { const c = s.find(n), t = s.tcc.time(n, x * protIn(c)); return Number.isFinite(t) ? t : null; };
    o.mcb = [1.13, 1.45, 2.55, 10].map(x => tt('Q1', x));
    o.ol = [1.05, 1.2, 1.5, 7.2].map(x => tt('F1', x));

    const cab = (A, ph) => cableAmp({A, ph, mat:'Cu', meth:'B', amb:30, grp:1});
    o.cab = [cab(2.5, '1'), cab(2.5, '3'), cab(4, '1'), cab(4, '3')];
    o.cabR = cableRd({A:2.5, len:30, mat:'Cu'});
    s.load('cablecalc'); s.solveNow(); s.run(0.5); o.vd = cableCheck(s.find('W1')).vd;
    o.tou = [T.pmeter.d.ton, T.pmeter.d.toff];
    o.ver = APP_VER;

    // ตัวอย่างที่ส่งออก netlist ได้ครบทุกอุปกรณ์: เก็บ netlist + แรงดันจุดทำงาน DC ของหน้าต่างวิเคราะห์
    o.nets = []; o.partial = 0;
    for (const k of Object.keys(EX)){
      if (k === 'blank') continue;
      s.load(k); s.solveNow();
      const net = spBuild(), text = s.spNetlist();
      if (net.unsup.length || text.includes('ไม่รองรับการส่งออก')){ o.partial++; continue; }
      const r = s.spRun({kind:'op'}), v = {};
      for (const m of text.matchAll(/(?<=^[A-Za-z]\S*(?: N\S+| 0)*? )N(\d+)(?= )/gm)) v[m[1]] = r.x[+m[1] - 1];
      o.nets.push({k, nm:EX[k].nm.split(':')[0], text, v, ok:r.op.ok});
    }
    return o;
  });
  await browser.close();
  if (errors.length) throw new Error('หน้าเว็บมีข้อผิดพลาด: ' + errors.join(' | '));
  return app;
}

/* ---------- ตาราง ---------- */
const num = v => v == null ? 'ไม่ตัด' : Math.abs(v) >= 100 ? v.toFixed(1) : Math.abs(v) >= 10 ? v.toFixed(2) : v === 0 ? '0' : v.toPrecision(4);
const sections = [];
let sec;
const section = (title, note) => { sec = { title, note, rows: [] }; sections.push(sec); };
// เทียบค่า: ผ่านเมื่อคลาดเคลื่อนไม่เกิน tol (%)
function row(what, app, ref, unit, tol, src){
  if (app == null || ref == null || !Number.isFinite(app) || !Number.isFinite(ref)){ sec.rows.push({ what, app: '—', ref: ref == null ? 'ข้าม (ไม่มี ngspice)' : num(ref) + ' ' + unit, diff: '—', src, ok: null }); return; }
  const d = (app - ref) / Math.abs(ref) * 100;
  sec.rows.push({ what, app: num(app) + ' ' + unit, ref: num(ref) + ' ' + unit, diff: (d >= 0 ? '+' : '') + d.toFixed(2) + '%', src, ok: Math.abs(d) <= tol });
}
// ตรวจเกณฑ์ (ไม่ใช่ค่าเดียว)
function need(what, app, ref, ok, src){ sec.rows.push({ what, app, ref, diff: '—', src, ok }); }

(async () => {
  const a = await measure();

  section('ไฟ DC และ AC พื้นฐาน');
  row('อนุกรม: กระแส (12 V, หลอด 24 Ω × 2)', a.series, 12 / 48.01, 'A', 0.1, 'กฎของโอห์ม รวม R ภายในแบตเตอรี่ 0.01 Ω');
  row('ขนาน: กระแสรวม (หลอด 24 Ω × 3)', a.parallel, 12 / (8 + 0.01), 'A', 0.2, 'กฎของโอห์ม');
  row('ผสม: กระแสรวม (100 + 200∥300 Ω)', a.mixed, 12 / 220.01, 'A', 0.1, 'กฎของโอห์ม');
  row('ผสม: แรงดันคร่อมส่วนขนาน', a.mixedV, 12 / 220.01 * 120, 'V', 0.1, 'กฎของโอห์ม');
  { const XL = 2 * PI * 50 * 0.5, XC = 1 / (2 * PI * 50 * 50e-6), I = 230 / Math.hypot(100, XL - XC);
    row('RLC อนุกรม 230 V 50 Hz: กระแส RMS', a.rlc[0], I, 'A', 0.5, '|Z| = √(R² + (X_L − X_C)²)');
    row('RLC อนุกรม: แรงดันคร่อม L', a.rlc[1], I * XL, 'V', 0.5, 'I·X_L');
    row('RLC อนุกรม: แรงดันคร่อม C', a.rlc[2], I * XC, 'V', 0.5, 'I·X_C'); }

  section('ตัวประกอบกำลังและ 3 เฟส');
  { const Pin = 750 / 0.7, Q = Pin * Math.tan(Math.acos(0.65)), Qc = 230 * 230 * 2 * PI * 50 * 60e-6;
    row('มอเตอร์ 0.75 kW: กระแส', a.pfc[0], Pin / (230 * 0.65), 'A', 0.5, 'I = P/(η·V·PF)');
    row('สายจ่ายก่อนสับ C', a.pfc[1], Pin / (230 * 0.65), 'A', 0.5, 'เท่ากระแสมอเตอร์');
    row('สายจ่ายหลังสับ C 60 µF', a.pfc[2], Math.hypot(Pin, Q - Qc) / 230, 'A', 0.5, '√(P² + (Q − Q_C)²)/V');
    row('PF หลังแก้', a.pfc[3], Pin / Math.hypot(Pin, Q - Qc), '', 0.5, 'P/S'); }
  row('คาปาซิเตอร์แบงก์ 10 kvar 400 V: กระแสสาย', a.capbank, 10000 / (R3 * 400), 'A', 0.5, 'I = Q/(√3·V)');
  row('มอเตอร์ 3 เฟส 1.1 kW: กระแสพิกัด', a.motor3, 1100 / (R3 * 400 * 0.82 * 0.76), 'A', 0.5, 'I = P/(√3·V·PF·η)');

  section('หม้อแปลง ลัดวงจร ฮาร์มอนิก กระแสกระชาก');
  row('Isc หม้อแปลง 160 kVA 4%', a.isc[0], 160000 / (R3 * 400 * 0.04), 'A', 0.1, 'Isc = S/(√3·V·Uk)');
  row('Isc หม้อแปลง 500 kVA 4%', a.isc[1], 500000 / (R3 * 400 * 0.04), 'A', 0.1, 'Isc = S/(√3·V·Uk)');
  row('ลัดวงจร 3 เฟสที่ 5 kVA (แก้ทั้งวงจร)', a.short[1], 5000 / (R3 * 400 * 0.04), 'A', 1, 'สูตรเดียวกัน (โปรแกรมมีความต้านทานสาย 1 mΩ เพิ่ม)');
  row('หม้อแปลง Dyn11: แรงดันเฟสด้าน LV (มีโหลด)', a.tr3[0], 416 / R3, 'V', 1, 'ค่าไร้โหลด 416/√3');
  row('หม้อแปลง Dyn11: มุมเลื่อนเฟส', a.tr3[1], 30, '°', 2, 'นิยามกลุ่มเวกเตอร์ Dyn11');
  row('เรโซแนนซ์ 160 kVA 4% + 160 kvar: ลำดับ h', a.hres, Math.sqrt((160 / 0.04) / 160), '', 2, 'h = √(S_sc/Q_c)');
  { const V = 230 * R2, L = 20e-6, Rr = 0.1, C = 60e-6, al = Rr / (2 * L), wd = Math.sqrt(1 / (L * C) - al * al), tp = Math.atan(wd / al) / wd;
    row('กระแสกระชากสับ C 60 µF ที่ยอดแรงดัน', a.inrush, V / (wd * L) * Math.exp(-al * tp) * Math.sin(wd * tp), 'A', 3, 'RLC อนุกรมหน่วง · L = 20 µH, R = 0.1 Ω เป็นค่าที่โปรแกรมสมมติ'); }

  section('การตอบสนองตามเวลาและอิเล็กทรอนิกส์');
  { const Rth = 1 / (1 / 10000 + 1 / 1e6 + 1 / 1e7), Vth = 9 * Rth / 10000, tau = Rth * 470e-6;
    row('ชาร์จ RC 10 kΩ × 470 µF ที่ 4.7 s', a.rc, Vth * (1 - Math.exp(-4.7 / tau)), 'V', 1, 'v = Vth(1 − e^(−t/τ)) รวมโหลดของสโคป 1 MΩ และโวลต์มิเตอร์ 10 MΩ'); }
  { let ng = null;
    if (ngVer){ const m = /^RRL (\S+) (\S+) /m.exec(a.rect.net); if (m) ng = ngspice(a.rect.net, ['tran 20u 200m', `let vo = v(${m[1].toLowerCase()})-v(${m[2].toLowerCase()})`, 'meas tran vavg avg vo from=160m to=200m']); }
    row('เรียงกระแสเต็มคลื่น + C 1000 µF: แรงดันเฉลี่ย (จำลองสด)', a.rect.v, ng ? ng.vavg : null, 'V', 3, 'ngspice (ไดโอด Shockley) · netlist ที่โปรแกรมส่งออก'); }
  { const Vth = 12 * 10 / 57, Rth = 47000 * 10000 / 57000, Ic = 100 * (Vth - 0.7) / (Rth + 101 * 470);
    row('CE amp: Ic (จำลองสด)', a.ce.live, Ic, 'A', 3, 'คำนวณมือ β = 100, V_BE = 0.7 V');
    let ng = null;
    if (ngVer) ng = ngspice(a.ce.net, ['op', 'print @qq1[ic]']);
    row('CE amp: Ic (หน้าต่างวิเคราะห์)', a.ce.op, ng ? ng['@qq1[ic]'] : null, 'A', 2, 'ngspice · netlist ที่โปรแกรมส่งออก');
    let g = null;
    if (ngVer){ const m = /^RRL (\S+) (\S+) /m.exec(a.ce.net); if (m) g = ngspice(a.ce.net, ['ac dec 5 1k 10k', `let vo = vm(${m[1].toLowerCase()},${m[2].toLowerCase()})`, 'meas ac gain find vo at=1k']); }
    row('CE amp: อัตราขยายที่ 1 kHz (หน้าต่างวิเคราะห์)', a.ce.gain, g ? g.gain : null, 'เท่า', 3, 'ngspice · netlist ที่โปรแกรมส่งออก');
    const gm = Ic / 0.02585, rin = 1 / (1 / 47000 + 1 / 10000 + gm / 100);
    row('CE amp: อัตราขยาย เทียบสูตร', a.ce.gain, gm / (1 / 2200 + 1 / 10000 + Ic / 74) * rin / (rin + 50), 'เท่า', 3, 'g_m·(R_C∥R_L∥r_o) × R_in/(R_in + 50 Ω) · V_A = 74 V'); }
  row('ออปแอมป์ ×−10: แรงดันขาออก RMS', a.op.vrms, 0.5 * 10, 'V', 0.5, 'R_f/R_1 × 0.5 V');
  row('ออปแอมป์: ความถี่ −3 dB', a.op.f3, 1e6 / 11, 'Hz', 3, 'GBW/(1 + R_f/R_1)');
  { const al = a.dim.a * PI / 180;
    row(`หรี่ไฟ TRIAC: แรงดันหลอด RMS ที่ α = ${a.dim.a.toFixed(1)}°`, a.dim.v, 230 * Math.sqrt(1 - al / PI + Math.sin(2 * al) / (2 * PI)), 'V', 3, '√(1 − α/π + sin2α/2π) · ใช้ α ที่โปรแกรมหาได้ (ไม่ได้ตรวจตัว α)'); }
  row('NE555 อะสเตเบิล: ความถี่', a.t555, 1.44 / ((10000 + 2 * 68000) * 10e-6), 'Hz', 2, 'f = 1.44/((R1 + 2R2)·C)');

  row('ออปแอมป์ออสซิลเลเตอร์: คาบ', a.osc, 2 * 100000 * 4.7e-6 * Math.log(3), 's', 3, 'T = 2RC·ln((1+β)/(1−β)), β = 0.5 (ออปแอมป์อุดมคติ)');

  section('จุดทำงาน DC ทุกจุดของวงจรตัวอย่าง เทียบ ngspice', `ตัวอย่างที่ส่งออก netlist ได้ครบ ${a.nets.length} วงจร (อีก ${a.partial} วงจรมีอุปกรณ์ที่ส่งออกไม่ได้ เช่น PLC, ไมโครคอนโทรลเลอร์, มอเตอร์ 3 เฟส จึงไม่ได้เทียบ) · วงจร AC ล้วนมีจุดทำงาน DC เป็น 0 จึงยืนยันได้เพียงว่า netlist รันได้`);
  { let dc = 0; const acOnly = [];
    for (const n of a.nets){
      const ids = Object.keys(n.v).filter(k => Number.isFinite(n.v[k])), vmax = Math.max(0, ...ids.map(k => Math.abs(n.v[k])));
      const ng = ngVer ? ngspice(n.text, ['op', ...ids.map(k => `print v(n${k})`)]) : null;
      if (!ng){ need(n.nm, '—', 'ข้าม (ไม่มี ngspice)', null, 'ngspice'); continue; }
      if (ng.noDC){ need(n.nm, 'จุดสมดุล (ไม่เสถียร)', 'ngspice หาจุดทำงาน DC ไม่ได้ · เป็นวงจรออสซิลเลเตอร์ ตรวจคาบแทนด้านบน', null, 'ngspice'); continue; }
      const got = ids.filter(k => ng[`v(n${k})`] != null);
      if (!got.length || got.length < ids.length){ need(n.nm, `${ids.length} จุด`, `ngspice ให้ผล ${got.length} จุด`, false, 'ngspice'); continue; }
      if (vmax < 0.01){ acOnly.push(n.nm); continue; }
      const d = Math.max(...got.map(k => Math.abs(n.v[k] - ng[`v(n${k})`]))); dc++;
      need(n.nm, `${got.length} จุด, สูงสุด ${num(vmax)} V`, `ต่างสูงสุด ${(d * 1000).toFixed(2)} mV`, d <= Math.max(0.02, 0.01 * vmax), 'ngspice · netlist ที่โปรแกรมส่งออก');
    }
    if (acOnly.length) need(`วงจร AC ล้วน ${acOnly.length} วงจร`, acOnly.join(', '), 'netlist รันใน ngspice ได้', true, 'ngspice'); }

  section('สื่อสาร เซนเซอร์ โซลาร์');
  need('Modbus CRC ของ 01 03 00 00 00 01', a.crc, '84 0A', a.crc === '84 0A', 'ตัวอย่างมาตรฐานที่ใช้ทั่วไป');
  row('BMP280 สูตรชดเชย: อุณหภูมิ', a.bmp[0], 25.08, '°C', 0.1, 'ตัวอย่างใน datasheet ของ Bosch (ไม่ได้เปิดเอกสารยืนยันรอบนี้)');
  row('BMP280 สูตรชดเชย: ความดัน', a.bmp[1], 100653, 'Pa', 0.01, 'ตัวอย่างเดียวกัน');
  row('PV ที่ STC: กำลังสูงสุด', a.pv[0], 41.7 * 13.2, 'W', 1, 'V_mp × I_mp ตามสเปกแผง (ตรวจว่าเส้นโค้งผ่านจุดสเปก)');
  row('PV ที่ STC: V_oc', a.pv[1], 49.6, 'V', 0.5, 'สเปกแผง');

  section('การป้องกันกระแสเกิน', 'เกณฑ์ 1.13/1.45 × In มาจากเอกสารผู้ผลิตที่อ้าง IEC 60898-1 ส่วนเกณฑ์ 2.55 × In และเกณฑ์ของโอเวอร์โหลดมาจากความรู้ทั่วไป ยังไม่ได้เทียบกับตัวมาตรฐาน');
  const s = v => v == null ? 'ไม่ตัด' : num(v) + ' s';
  need('MCB ที่ 1.13 × In', s(a.mcb[0]), 'ไม่ตัดใน 1 ชั่วโมง', a.mcb[0] == null || a.mcb[0] > 3600, 'IEC 60898-1');
  need('MCB ที่ 1.45 × In', s(a.mcb[1]), 'ตัดภายใน 1 ชั่วโมง', a.mcb[1] != null && a.mcb[1] <= 3600, 'IEC 60898-1');
  need('MCB ที่ 2.55 × In (≤ 32 A)', s(a.mcb[2]), '1–60 s', a.mcb[2] >= 1 && a.mcb[2] <= 60, 'IEC 60898-1');
  need('MCB C ที่ 10 × In', s(a.mcb[3]), 'ตัดทันที (≤ 0.1 s)', a.mcb[3] != null && a.mcb[3] <= 0.1, 'ย่านแม่เหล็ก C = 5–10 × In');
  need('โอเวอร์โหลด Class 10 ที่ 1.05 × Ir', s(a.ol[0]), 'ไม่ตัดใน 2 ชั่วโมง', a.ol[0] == null || a.ol[0] > 7200, 'IEC 60947-4-1');
  need('โอเวอร์โหลด Class 10 ที่ 1.2 × Ir', s(a.ol[1]), 'ตัดภายใน 2 ชั่วโมง', a.ol[1] != null && a.ol[1] <= 7200, 'IEC 60947-4-1');
  need('โอเวอร์โหลด Class 10 ที่ 1.5 × Ir', s(a.ol[2]), '≤ 240 s (เริ่มจากสภาพอุ่น)', a.ol[2] != null && a.ol[2] <= 240, 'IEC 60947-4-1');
  need('โอเวอร์โหลด Class 10 ที่ 7.2 × Ir', s(a.ol[3]), '4–10 s (เริ่มจากสภาพเย็น)', a.ol[3] >= 4 && a.ol[3] <= 10, 'IEC 60947-4-1');

  section('ขนาดสายและค่าไฟ');
  row('พิกัดสาย 2.5 mm² 1 เฟส (30 °C ร้อยท่อ)', a.cab[0], 24, 'A', 2, 'BS 7671 ตาราง 4D1A [1]');
  row('พิกัดสาย 2.5 mm² 3 เฟส', a.cab[1], 21, 'A', 2, 'BS 7671 ตาราง 4D1A [1]');
  row('พิกัดสาย 4 mm² 1 เฟส', a.cab[2], 32, 'A', 2, 'BS 7671 ตาราง 4D1A [1]');
  row('พิกัดสาย 4 mm² 3 เฟส', a.cab[3], 28, 'A', 2, 'BS 7671 ตาราง 4D1A [1]');
  row('ความต้านทานสายที่ใช้คิดแรงดันตก (2.5 mm², 30 m)', a.cabR, 0.01724 * (1 + 0.00393 * 50) * 30 / 2.5, 'Ω', 3, 'ทองแดงที่อุณหภูมิใช้งาน 70 °C');
  { const r20 = 0.01724 * 20 / 2.5, I = 230 / (17.63 + 2 * r20);
    row('แรงดันตกวงจร 1 เฟส (2.5 mm², 20 m, โหลด 17.63 Ω)', a.vd, 2 * I * r20 * (1 + 0.00393 * 50) / 230 * 100, '%', 3, '2·I·R₇₀/230 โดย R₇₀ = R₂₀(1 + 0.00393 × 50)'); }
  row('ค่าไฟ TOU บ้านอยู่อาศัย: On-Peak', a.tou[0], 5.7982, '฿/kWh', 0.01, 'การไฟฟ้านครหลวง แรงดันต่ำกว่า 12 kV [3]');
  row('ค่าไฟ TOU บ้านอยู่อาศัย: Off-Peak', a.tou[1], 2.6369, '฿/kWh', 0.01, 'การไฟฟ้านครหลวง แรงดันต่ำกว่า 12 kV [3]');

  /* ---------- เขียนเอกสาร ---------- */
  const all = sections.flatMap(x => x.rows), pass = all.filter(r => r.ok === true).length, fail = all.filter(r => r.ok === false), skip = all.filter(r => r.ok === null).length;
  const mark = ok => ok === true ? '✅' : ok === false ? '⚠️' : '—';
  const cell = t => String(t).replace(/\|/g, '\\|');
  const md = [
    '# การตรวจความถูกต้องของผลจำลอง — Circuit Lab', '',
    `ตรวจกับแอปรุ่น ${a.ver} · สร้างอัตโนมัติด้วย \`tests/validate.js\`${ngVer ? ` · ngspice ${ngVer}` : ' · ไม่มี ngspice (ข้ามบางแถว)'}`, '',
    `**ผล: ${pass} จาก ${all.length} รายการอยู่ในเกณฑ์, ${fail.length} รายการต่าง${skip ? `, ${skip} รายการข้าม` : ''}**`, '',
    fail.length ? '## รายการที่ต่างจากค่าอ้างอิง\n\n' + fail.map(r => `- **${r.what}:** โปรแกรม ${r.app} · อ้างอิง ${r.ref}`).join('\n') : '', '',
    '## ข้อผิดพลาดที่พบจากการตรวจ (แก้แล้ว)', '',
    '| ปัญหา | ผลกระทบ |', '|---|---|',
    '| พิกัดกระแสสายวงจร 3 เฟสใช้ค่าของวงจร 1 เฟส | พิกัดสูงเกินประมาณ 14% (ไปทางไม่ปลอดภัย) |',
    '| แรงดันตกในการออกแบบคิดที่ความต้านทานสายเย็น | ต่ำกว่าที่อุณหภูมิใช้งานประมาณ 15% (ไปทางไม่ปลอดภัย) |',
    '| จำลองสด: ทรานซิสเตอร์มีความต้านทานรั่ว B–E 100 kΩ | ดึงกระแสเบส จุดไบแอสเพี้ยน (I_C ของวงจร CE ต่ำไปประมาณ 4%) |',
    '| netlist ส่งออก: ชื่ออุปกรณ์ซ้ำ (ชื่อภาษาไทย, โพรบสโคป 2 ช่องคร่อมจุดเดียวกัน) | ngspice ไม่ยอมรัน |',
    '| netlist ส่งออก: ตัวเหนี่ยวนำใช้ `Rser=` ซึ่งมีเฉพาะ LTspice | วงจรที่มีขดลวดรันใน ngspice ไม่ได้ |',
    '| netlist ส่งออก: LM317/78xx ดึงกระแสโหลดจากขา ADJ/GND แทนขาเข้า และ LM317 ไม่มีกระแสขา ADJ | แรงดันขาออก LM317 ผิดเกือบ 5 V |', '',
    '## ใช้ผลได้แค่ไหน', '',
    '- **ใช้สอนหลักการได้:** กฎของโอห์ม, เฟส, PF, 3 เฟส, หม้อแปลง, เรโซแนนซ์, วงจรอิเล็กทรอนิกส์พื้นฐาน ตรงกับทฤษฎีในกรณีที่ตรวจ',
    '- **ใช้เป็นค่าประมาณเบื้องต้นได้:** กระแสลัดวงจร กระแสกระชาก ฮาร์มอนิก ความร้อน',
    '- **ห้ามใช้แทนการออกแบบจริง:** การเลือกสาย เบรกเกอร์ และการประสานการป้องกัน ต้องใช้มาตรฐานฉบับจริงและเส้นโค้งของผู้ผลิต', '',
    '## ผลเปรียบเทียบ', '',
    ...sections.flatMap(x => [`### ${x.title}`, '', ...(x.note ? [x.note, ''] : []), '| | รายการ | โปรแกรม | อ้างอิง | ต่าง | ที่มาของค่าอ้างอิง |', '|---|---|---|---|---|---|',
      ...x.rows.map(r => `| ${mark(r.ok)} | ${cell(r.what)} | ${cell(r.app)} | ${cell(r.ref)} | ${r.diff} | ${cell(r.src)} |`), '']),
    '## ส่วนที่เป็นแบบจำลองประมาณ (ไม่มีค่าอ้างอิงให้เทียบ หรือยังไม่ได้เทียบ)', '',
    '| ส่วน | สิ่งที่โปรแกรมสมมติ |', '|---|---|',
    '| สายไฟบนแผง | 1 mΩ ต่อเส้น ไม่ขึ้นกับความยาว (ยกเว้นอุปกรณ์ "สายไฟ") มีผลต่อกระแสลัดวงจรของหม้อแปลงใหญ่ |',
    '| แรงดันตก | การออกแบบคิดที่ความต้านทานสาย 70 °C ไม่รวมรีแอกแตนซ์ (IEC 60364 ภาคผนวก G ใช้ค่าความต้านทานสูงกว่านี้อีกราว 9% ตามแหล่งรอง ยังไม่ได้ยืนยัน) · การจำลองสดใช้ความต้านทานสายเย็น |',
    '| พิกัดสาย | ตารางทองแดง PVC ร้อยท่อ · สายอะลูมิเนียมคูณ 0.78 · 3 เฟสคูณ 0.875 (เทียบแล้วเฉพาะ 2.5 และ 4 mm²) · ยังไม่ได้เทียบกับเล่ม วสท. ฉบับจริง |',
    '| เส้นโค้งป้องกัน | สูตรประมาณ ไม่ใช่ของยี่ห้อใด · MCB ความร้อนตัดเร็วกว่าอุปกรณ์จริงทั่วไปที่กระแสเกินน้อย · โอเวอร์โหลดไม่จำสภาพอุ่น |',
    '| มอเตอร์ | PF ตามภาระแบ่งกำลังรีแอกทีฟ 57/43% · ความสูญเสียคงที่/ทองแดง 40/60% · เร่ง 1.5 s ที่ภาระพิกัด ไม่คิดความเฉื่อยจริง |',
    '| ฮาร์มอนิก | สเปกตรัมของไดรฟ์/SMPS เป็นค่าทั่วไปคงที่ ไม่ได้คำนวณจากวงจรภายใน |',
    '| กระแสกระชาก | ความเหนี่ยวนำระบบ 20 µH, R 0.1 Ω (เมื่อไม่ตั้งค่าหม้อแปลง) |',
    '| ความร้อนมอเตอร์/สาย | อันดับหนึ่ง ค่าคงตัวเวลาจากสูตรประมาณ |',
    '| แบตเตอรี่ LFP | เส้นโค้ง OCV–SoC ทั่วไป |',
    '| ค่าไฟ TOU | On-Peak 09:00–22:00 ทุกวัน (ของจริงเสาร์ อาทิตย์ วันหยุดเป็น Off-Peak) ไม่รวม Ft, VAT, ค่าบริการ |',
    '| PLC, ไมโครคอนโทรลเลอร์, สื่อสาร, เซนเซอร์ | จำลองพฤติกรรม ไม่ได้เทียบกับฮาร์ดแวร์จริง · โค้ด Arduino รันเป็น JavaScript ชนิดตัวแปรไม่ตรงบอร์ดจริงทุกกรณี |',
    '| โทรศัพท์ | ทดสอบด้วยการจำลองขนาดจอเท่านั้น |', '',
    '## ข้อควรเข้าใจ', '',
    '- ชุดทดสอบ `tests/circuit-lab.test.js` ตรวจว่าโปรแกรมให้ค่าคงเดิมหลังแก้โค้ด ไม่ได้พิสูจน์ว่าค่านั้นถูกต้อง เอกสารนี้คือส่วนที่เทียบกับค่าอ้างอิงภายนอก',
    '- หน้าต่างจำลองสดกับหน้าต่างวิเคราะห์ (SPICE) ใช้แบบจำลองอุปกรณ์คนละชุด สดใช้แบบจำลองเป็นช่วง (เช่น V_BE คงที่ 0.7 V) ค่าจึงต่างกันได้เล็กน้อย',
    '- แถวที่เทียบ ngspice ด้วย netlist ที่โปรแกรมส่งออก ตรวจตัวแก้สมการและแบบจำลองอุปกรณ์ แต่ค่าพารามิเตอร์ (เช่น β, IS) มาจากโปรแกรมเอง',
    '- ตรวจเฉพาะกรณีในตาราง วงจรอื่นยังไม่ได้ตรวจ', '',
    '## แหล่งอ้างอิง', '',
    '1. [BS 7671 ตาราง 4D1A (เว็บ TiSoft)](https://www.ti-soft.com/en/support/help/electricaldesign/standards/bs7671/current-carrying-capacity/table_4d1a)',
    '2. [Schneider Electric: IEC 60898-1 กระแสไม่ตัด/ตัดตามเกณฑ์ 1.13 และ 1.45 × In](https://www.se.com/th/en/faqs/FA369327/)',
    '3. [การไฟฟ้านครหลวง: อัตราค่าไฟประเภทที่ 1 บ้านอยู่อาศัย](https://www.mea.or.th/our-services/service-rates/other/D5xEaEwgU)', '',
    'ข้อ 1–3 ตรวจจากข้อความในผลค้นเว็บ ไม่ได้เปิดเอกสารต้นฉบับ', '',
    '## รันซ้ำ', '', '```bash', 'NODE_PATH=$(npm root -g) node tests/validate.js', '```', ''
  ].join('\n');
  fs.writeFileSync(path.join(ROOT, 'VALIDATION.md'), md.replace(/\n{3,}/g, '\n\n'));
  console.log(`ผ่านเกณฑ์ ${pass}/${all.length} · ต่าง ${fail.length} · ข้าม ${skip}`);
  for (const x of sections) for (const r of x.rows) console.log(`${mark(r.ok)} ${r.what} | ${r.app} | ${r.ref} | ${r.diff}`);
})().catch(e => { console.error(e); process.exit(1); });
