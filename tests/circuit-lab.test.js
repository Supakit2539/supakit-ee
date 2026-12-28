// ทดสอบ circuit-lab.html ด้วย Playwright (Node)
// ใช้: node tests/circuit-lab.test.js   (ต้องติดตั้ง playwright; ถ้าติดตั้งแบบ global ให้ตั้ง NODE_PATH=$(npm root -g))
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto('file://' + path.resolve(__dirname, '..', 'circuit-lab.html'));

  const r = await page.evaluate(() => {
    const s = window.__sim, o = {};
    const I = n => s.RES.comp[s.find(n).id].Ir;
    s.load('series');   o.series = I('B1');
    s.load('parallel'); o.parallel = I('B1');
    s.load('mixed');    o.mixed = I('B1');
    s.load('led');      o.led = I('D1');

    s.load('dol');
    const start = s.find('START'), m = s.find('M1');
    start._pr = true; s.poke(); start._pr = false; s.poke();
    o.dolCoil = s.find('K1')._on;
    o.dolInrush = s.RES.comp[m.id].ph[0];
    s.run(6);
    o.dolI = s.RES.comp[m.id].ph;
    s.find('F2').on = false; s.poke();
    o.dolHum = m._hum;

    for (const mode of ['lad', 'txt']){
      s.load('plcpump');
      const plc = s.find('PLC1'), tk = s.find('TK1');
      plc.prog.mode = mode; delete plc._cp;
      s.run(0.2);
      const b = s.find('START'); b._pr = true; s.poke(); s.run(0.2); b._pr = false; s.poke();
      const ev = []; let q = plc._img.Q[0];
      for (let t = 0; t < 60; t += 0.05){ s.step(0.05); if (plc._img.Q[0] !== q){ q = plc._img.Q[0]; ev.push([q, tk.lvl]); } }
      o['pump_' + mode] = ev;
      o['hmi_' + mode] = !!s.find('HMI1')._link;
    }
    s.load('arduino'); s.run(1.2);
    o.ardA0 = +/A0 = (\d+)/.exec(s.find('U1')._vm.serial)[1];
    o.ardLed = I('D1');
    s.find('RV1').pos = 10; s.poke(); s.run(0.6);
    o.ardLedDim = I('D1');

    s.load('esp32'); s.run(0.5);
    const btn = s.find('S1'); btn._pr = true; s.poke(); s.run(0.2); btn._pr = false; s.poke(); s.run(0.2);
    o.espLed = !!s.find('D1')._on; o.espSerial = s.find('U1')._vm.serial;

    s.load('pico'); s.run(0.5);
    o.picoRed = !!s.find('D1')._on; o.picoRedI = I('D1');
    s.run(3.2); o.picoGreen = !!s.find('D3')._on && !s.find('D1')._on;
    s.load('ardsense'); s.run(1.1);
    o.senseLine = s.find('U1')._vm.serial.split('\n')[0];
    s.find('US1').dist = 10; s.find('PIR1')._t = 3; s.poke(); s.run(1.0);
    o.senseBz = !!s.find('BZ1')._snd; o.sensePir = /PIR=1/.test(s.find('U1')._vm.serial);

    s.load('espgarden'); s.run(1.5); o.servoDry = s.find('SV1')._ang;
    s.find('SM1').moist = 70; s.poke(); s.run(1.5); o.servoWet = s.find('SV1')._ang;

    s.load('plcsense'); s.run(0.3);
    const pl = s.find('PLC1');
    o.ai0 = pl._img.AI[0]; o.q0off = pl._img.Q[0];
    s.find('PX1').det = true; s.poke(); s.run(0.1); o.q0on = pl._img.Q[0];
    s.find('SQ1').act = true; s.poke(); s.run(0.1); o.q0lim = pl._img.Q[0];
    s.find('TT1').pct = 90; s.poke(); s.run(0.1); o.q2 = pl._img.Q[2];

    const RC = n => s.RES.comp[s.find(n).id];
    s.load('semi'); s.run(0.1);
    o.reg = RC('U1').vout; o.vz = RC('V1').Vr; o.ledOff = RC('D1').Ir;
    s.find('S1').on = true; s.poke(); s.run(0.1);
    o.ledOn = RC('D1').Ir; o.qState = s.find('Q1')._bj;

    s.load('timer555'); s.run(0.2);
    let tr = 0, lq = s.find('U1')._q;
    for (let t = 0; t < 4; t += 0.05){ s.step(0.05); if (s.find('U1')._q !== lq){ tr++; lq = s.find('U1')._q; } }
    o.t555 = tr;

    s.load('counter'); s.run(1.5);
    o.seg = 'abcdefg'.split('').filter((_, k) => s.find('DS1')._js[k]).join('');

    s.load('motor'); s.run(0.3); o.motorOff = RC('M1').Ir;
    const mb = s.find('S1'); mb._pr = true; s.poke(); s.run(0.2); mb._pr = false; s.poke(); s.run(0.5);
    o.motorOn = RC('M1').Ir; s.run(4); o.motorRun = RC('M1').Ir;

    const src = () => s.RES.src[s.S.comps.find(c => c.t === 'src3' || c.t === 'src1').id];
    s.load('stardelta'); s.run(0.5);
    const sb = s.find('START'); sb._pr = true; s.poke(); s.run(0.3); sb._pr = false; s.poke();
    o.sdInrush = src().I; s.run(2.5);
    const m6 = s.find('M1'); o.sdStar = [m6._cn, s.find('K2')._on, +src().I.toFixed(2)];
    s.run(4); o.sdDelta = [m6._cn, !!s.find('K3')._on, !!s.find('K2')._on, +src().I.toFixed(2)];
    s.find('F2').on = false; s.poke(); o.sdHum = m6._hum; s.run(15);
    o.sdProt = !!s.find('F4')._trip || !s.find('F1').on || !s.find('F3').on;
    s.load('stardelta'); s.run(0.3); const sb2 = s.find('START'); sb2._pr = true; s.poke(); s.run(0.3); sb2._pr = false; s.poke(); s.run(1);
    s.find('S0').act = true; s.poke(); s.run(0.2); o.estop = !!s.find('K1')._on;

    s.load('rcdtest'); s.run(0.3); o.rcd0 = s.find('RCD1').on;
    s.find('แตะสายไฟ').on = true; s.poke(); s.run(0.1); o.rcd1 = [s.find('RCD1').on, s.find('RCD1')._trip, RC('คน').Ir];

    // ระบบสายดิน: ฉนวนเสีย (L ลัดโครง) ทีละเครื่อง
    const eq = (n, f) => { s.load('earthing'); s.run(0.2); s.find(n).flt = 'L'; s.poke(); s.run(0.3); const x = RC(n); return [x.Vt, x.Ib, f()]; };
    o.earth = {tn:eq('EQ1 TN-S', () => s.find('F1').on), tt:eq('EQ2 TT', () => s.find('F2').on), rcd:eq('EQ3 TT+RCD', () => s.find('RCD3')._trip)};
    s.load('earthing'); s.run(0.2); o.earth.ok = ['EQ1 TN-S','EQ2 TT','EQ3 TT+RCD'].map(n => RC(n).Vt < 1);
    o.earth.live = s.probe({x:14, y:12}, {x:16, y:12}, 'ohm').rms;
    s.find('F2').on = false; s.find('EQ2 TT').P = 0; s.poke(); o.earth.ins = s.probe({x:14, y:12}, {x:16, y:12}, 'ins').ohm;
    o.earth.ohmPE = s.probe({x:16, y:12}, {x:17, y:16}, 'ohm').ohm; s.find('EQ2 TT').flt = 'L'; s.poke(); o.earth.insF = s.probe({x:14, y:12}, {x:16, y:12}, 'ins').ohm;
    s.load('series'); s.run(0.1); o.ohmSer = s.probe({x:4, y:2}, {x:4, y:2}, 'ohm').ohm;

    // เครื่องกำเนิด + ATS, ซอฟต์สตาร์ทเตอร์
    { s.load('genats'); s.run(1); const A = s.find('ATS1'), Gn = s.find('GEN1'), ga = {}; ga.t0 = [A._pos, Gn._eng, RC('H1').Vr];
      s.find('การไฟฟ้า').out = true; s.poke(); s.run(2.5); ga.wait = [A._pos, Gn._eng, RC('H1').Vr]; s.run(8); ga.emer = [A._pos, A._ph, Gn._eng, RC('H1').Vr, Math.max(...RC('M1').ph)];
      s.find('การไฟฟ้า').out = false; s.poke(); s.run(9); ga.hold = A._pos; s.run(2); ga.back = [A._pos, A._ph, Gn._eng]; s.run(6); ga.stop = [A._ph, Gn._eng, RC('H1').Vr];
      s.load('softstart'); s.run(0.3); const ss = s.find('SS1'); ss.on = true; s.poke(); s.run(0.5); const R0 = RC('SS1'); ga.ss0 = [ss._a, R0.ratio, R0.I];
      let mx = 0, lim = false; for (let t = 0; t < 14; t += 0.5){ s.run(0.5); mx = Math.max(mx, RC('SS1').I); lim = lim || !!ss._lim; } ga.ss1 = [ss._ss, mx, lim, RC('SS1').I, s.find('M1')._sp]; o.gen = ga; }
    // โซลาร์ออนกริด
    { s.load('solar'); s.run(10.2); const inv = s.find('INV1'), RI = () => RC('INV1'), so = {};
      so.clip = [inv._st, inv._pac, RI().pdc, RC('มิเตอร์').P];
      s.find('PV1').G = 600; s.poke(); s.run(6); so.g600 = [inv._pac, RC('PV1').P, RC('มิเตอร์').P, RI().V];
      s.find('CB หลัก').on = false; s.poke(); so.isl = [inv._st, RC('เครื่องทำน้ำอุ่น').Vr];
      s.find('CB หลัก').on = true; s.poke(); s.run(3); so.wait = inv._st; s.run(3); so.back = [inv._st, inv._pac];
      s.find('PV1').G = 0; s.poke(); s.run(5); so.night = [inv._st, RC('มิเตอร์').P]; o.solar = so; }

    s.load('pfc'); s.run(3);
    const pf = () => { const x = RC('PM1'); return [Math.abs(x.P)/Math.hypot(x.P, x.Q), x.I]; };
    o.pf0 = pf(); s.find('S1').on = true; s.poke(); s.run(0.2); o.pf1 = pf();

    s.load('stair'); s.run(0.1); const lit = () => RC('H1').Ir > 0.1; o.stair = [lit()];
    s.find('S1').pos = 'B'; s.poke(); o.stair.push(lit()); s.find('S2').pos = 'X'; s.poke(); o.stair.push(lit()); s.find('S3').pos = 'B'; s.poke(); o.stair.push(lit());

    s.load('factory'); s.run(0.5);
    o.facIdle = s.find('M1')._sp || 0;
    const fs = s.find('START'); fs._pr = true; s.poke(); s.run(0.3); fs._pr = false; s.poke(); s.run(60);
    o.facCnt = Object.assign({}, s.FXS.cnt); o.facConv = s.find('M1')._sp;
    const fp = s.find('STOP'); fp._pr = true; s.poke(); s.run(0.3); fp._pr = false; s.poke(); s.run(8);
    o.facStop = s.find('M1')._sp; o.facGl = !!document.querySelector('#fx').getContext('webgl');

    const press = (n, t) => { const c = s.find(n); c._pr = true; s.poke(); s.run(t || 0.3); c._pr = false; s.poke(); };
    s.load('seqconv'); s.run(0.5); press('START'); s.run(1); o.seq1 = [!!s.find('M2')._run, !!s.find('M1')._run];
    s.run(4); o.seq2 = [!!s.find('M2')._run, !!s.find('M1')._run]; s.run(40); o.seqCnt = Object.assign({}, s.FXS.cnt);
    press('STOP'); s.run(1); o.seq3 = [!!s.find('K2')._on, !!s.find('K1')._on]; s.run(5); o.seq4 = [!!s.find('K2')._on, !!s.find('K1')._on];

    s.load('gate'); s.run(0.5); const gp = () => s.FXS.rt[1].p;
    o.gate0 = [gp(), s.find('SQ2').act]; press('OPEN'); s.run(9); o.gate1 = [gp(), !!s.find('K1')._on, s.find('SQ1').act];
    press('CLOSE'); s.run(2); press('STOP'); s.run(1); const mid = gp(); s.run(2); o.gate2 = [mid, gp(), !!s.find('K2')._on];
    press('CLOSE'); s.run(9); o.gate3 = [gp(), !!s.find('K2')._on, s.find('SQ2').act];

    s.load('plcpump'); o.tankScene = s.S.fac.items.map(i => i.k).join();
    // จัดวางเอง: ฉากว่าง + สายพาน + ตัวปล่อย + ถัง ผูกกับมอเตอร์ M1 ของตัวอย่าง factory
    s.load('factory'); s.S.fac = {btn:['START','STOP'], items:[
      {id:1, k:'conv', x:1.5, z:0, r:0, len:3, spd:0.5, m:'M1'}, {id:2, k:'emit', x:0.3, z:0, r:0, every:2, metal:0}, {id:3, k:'bin', x:3.55, z:0, r:0, want:'any'}]};
    s.FXS.boxes.length = 0; s.run(0.3); press('START'); s.run(30); o.custom = Object.assign({}, s.FXS.cnt); o.customSaved = JSON.parse(JSON.stringify(s.S.fac.items.length));

    s.load('pickplace'); s.run(0.5); press('START'); s.run(60); o.pick = Object.assign({}, s.FXS.cnt);
    // ตัวกั้นชิ้นงาน: คอยล์ Y1 ไม่มีไฟ → กั้น, มีไฟ → เปิดทาง
    s.load('factory'); s.S.fac = {btn:['START','STOP'], items:[
      {id:1, k:'conv', x:2, z:0, r:0, len:4, spd:0.5, m:'M1'}, {id:2, k:'emit', x:0.3, z:0, r:0, every:2, metal:0}, {id:3, k:'stop', x:3, z:0, r:0, y:'K1'}, {id:4, k:'bin', x:4.55, z:0, r:0, want:'any'}]};
    s.S.fac.items[2].y = 'Y1'; s.run(0.3); press('START'); s.run(20); o.stopHeld = [s.FXS.cnt.other, s.FXS.boxes.length];
    s.S.fac.items[2].y = 'K1'; s.run(15); o.stopOpen = s.FXS.cnt.other;
    s.load('dol'); o.dolScene = s.S.fac.items.map(i => i.k).join(); press('START'); s.run(4); o.fanTurns = s.FXS.rt[1].ang > 10;
    s.load('pico'); s.run(1); o.traffic = [s.flit('D1'), s.flit('D3')]; s.run(3.2); o.traffic2 = [s.flit('D1'), s.flit('D3')];

    s.load('lift'); s.run(0.5); o.liftSq = [s.find('SQ1').act, s.find('SQ2').act]; press('START');
    let liftTop = 0, liftMaxY = 0;
    for (let t = 0; t < 120; t += 0.05){ s.step(0.05); if (s.FXS.rt[3].p >= 0.995) liftTop++; for (const bx of s.FXS.boxes) liftMaxY = Math.max(liftMaxY, bx.y); }
    o.lift = Object.assign({}, s.FXS.cnt); o.liftTop = liftTop; o.liftMaxY = liftMaxY;
    // หลายระดับ: กล่องตกจากสายพานสูง 1.6 m ลงสายพานลาดเอียงด้านล่าง (0.6 → 1.2 m) แล้วลงถัง
    s.load('factory'); s.S.fac = {btn:['START','STOP'], items:[
      {id:1, k:'conv', x:1.5, z:0, r:0, len:3, spd:0.5, m:'M1', h:1.6, h2:1.6}, {id:2, k:'emit', x:0.3, z:0, r:0, every:2, metal:0, h:1.6},
      {id:3, k:'conv', x:4.4, z:0, r:0, len:3, spd:0.5, m:'M1', h:0.6, h2:1.2}, {id:4, k:'bin', x:6.45, z:0, r:0, want:'any'}]};
    s.run(0.3); press('START'); s.run(40); o.cascade = Object.assign({}, s.FXS.cnt);

    // ออสซิลโลสโคป
    s.load('osc'); s.run(0.5);
    let cap = s.scope('OSC1'); const sch = k => cap.ch[k];
    o.osc = [sch(0).max - sch(0).min, sch(0).rms, sch(0).f, sch(1).max, sch(1).min, sch(1).f, sch(1).duty, cap.trig];
    const sc = s.find('OSC1'); sc.cpl2 = 'AC'; cap = s.scope('OSC1'); o.oscAC = Math.abs(cap.ch[1].avg); sc.cpl2 = 'DC';
    s.scopeAutoset('OSC1'); o.oscAuto = [sc.vdiv1, sc.vdiv2, sc.tdiv, sc.trig];
    s.find('U1').C = 100; s.poke(); sc.tdiv = 0.5; sc._hist = []; s.run(6); cap = s.scope('OSC1');
    o.oscRoll = [cap.roll, cap.ch[1].f, cap.ch[0].max - cap.ch[0].min];
    // FFT: CH1 ไซน์ 50 Hz, CH2 คลื่นสี่เหลี่ยม NE555 (ฮาร์มอนิกตามอนุกรมฟูเรียร์)
    s.load('osc'); s.run(0.5); const fsc = s.find('OSC1'); fsc.disp = 'fft'; fsc.fftch = '1';
    let F = s.scope('OSC1').fft; o.fft1 = [F.fund.f, F.fund.v, F.peaks.length, F.thd];
    fsc.fftch = '2'; F = s.scope('OSC1').fft; const hv = h => (F.peaks.find(p => p.h === h) || {v:0}).v;
    o.fft2 = [F.fund.f, F.fund.v, hv(3), hv(5), F.dc, F.span];
    // XY: วงจร RC → ผลต่างเฟส −atan(ωRC) ≈ −46°
    s.load('oscxy'); s.run(0.3); const xc = s.scope('OSC1'); o.xy = [xc.phase, xc.xy ? xc.xy[0].length : 0];
    // Math CH1−CH2 = แรงดันคร่อม R ≈ 8.64 Vrms (Vpp ≈ 24.4 V) ทั้งโหมดเร็ว/FFT/เลื่อน
    { const c = s.S.comps.find(x => x.n === 'OSC1'); c.disp = 'yt'; c.math = 'sub'; const m = s.scope('OSC1').ch[2];
      c.disp = 'fft'; c.fftch = 'M'; const fp = s.scope('OSC1').fft.peaks[0]; c.disp = 'yt'; c.tdiv = 0.5; c._hist = []; s.run(1.5); const rm = s.scope('OSC1').ch[2];
      o.math = [m.max - m.min, m.rms, m.f, fp.f, fp.v, rm.max - rm.min]; }
    // เคอร์เซอร์: เวลา 2→6 div ที่ 5 ms/div = 20 ms (50 Hz); แรงดัน CH2 (5 V/div, ตำแหน่ง −3) A=2, B=−2 div → 25 V, 5 V
    { s.load('osc'); s.run(0.3); const c = s.S.comps.find(x => x.t === 'scope'); c.cur = 'time'; c.ta = 2; c.tb = 6; s.scope(c.n); const t = s.scopeCursor(c.n);
      c.cur = 'volt'; c.cch = '2'; c.va = 2; c.vb = -2; const v = s.scopeCursor(c.n); o.cur = [t.dt, t.inv, v.vA, v.vB, v.dv]; }
    // ลิฟต์โดยสาร 3 ชั้น (แลดเดอร์และข้อความ): เรียกชั้น 3 แล้วเรียกชั้น 2 ระหว่างทาง → จอดชั้น 2 (ประตูเปิด) → ไปชั้น 3; เรียกชั้น 1 → ลงจอดชั้น 1
    for (const md of ['lad', 'txt']){ s.load('elevator'); const plc = s.find('PLC1'); plc.prog.mode = md; delete plc._cp;
      const it = s.S.fac.items.find(i => i.k === 'elev'), P = () => s.FXS.rt[it.id].p, press = n => { const c = s.find(n); c._pr = true; s.poke(); s.run(0.2); c._pr = false; s.poke(); };
      const H1 = () => s.RES.comp[s.find('H1').id].Ir > 0.01;
      s.run(0.5); const e = [s.find('SQ1').act]; press('F3'); s.run(2.5); press('F2'); s.run(1.5);
      e.push(P(), s.find('SQ2').act, H1(), !s.find('KU')._on); s.run(8); e.push(P(), s.find('SQ3').act);
      press('F1'); s.run(12); e.push(P(), s.find('SQ1').act, !s.find('KD')._on);
      o['elev_' + md] = e; }
    // เซนเซอร์อุตสาหกรรม (indsense) ทั้งแลดเดอร์และข้อความ: หลอด H1–H4 = ปั๊ม, เตือน, ฮีตเตอร์, พร้อมป้อน
    for (const md of ['lad', 'txt']){ s.load('indsense'); const plc = s.find('PLC1'); plc.prog.mode = md; delete plc._cp; s.run(0.5);
      const L = () => ['H1','H2','H3','H4'].map(n => s.RES.comp[s.find(n).id].Ir > 0.02 ? 1 : 0).join(''), set = (n, k, v) => { s.find(n)[k] = v; s.solveNow(); s.run(0.3); return L(); };
      const e = [L()];
      e.push(set('BF1', 'pv', 0)); s.run(3.5); e.push(L()); set('BF1', 'pv', 3);                     // ไม่มีน้ำไหล → เตือนหลัง 3 s
      e.push(set('BP1', 'pv', 3), set('BP1', 'pv', 2), set('BP1', 'pv', 1.3));                        // ตัด 2.8 bar, ค้าง (ดิฟ), ต่อ 1.4 bar
      e.push(set('LC1', 'det', true)); set('LC1', 'det', false);                                        // บังม่านแสง → หยุดทุกอย่าง + เตือน
      e.push(set('GD1', 'lel', 30)); set('GD1', 'lel', 0);
      e.push(set('UB1', 'dist', 50)); set('UB1', 'dist', 150);
      e.push(set('BT1', 'pv', 70), set('CX1', 'det', true));
      o['ind_' + md] = e; }
    // สื่อสาร RS-485 / LoRa / RS-232
    { s.load('rs485'); s.run(3); const u2 = s.find('U2'), D = () => s.RES.comp[s.find('D1').id].Ir;
      const e = [u2._vm.err, /รับ P=60\n$/.test(u2._vm.serial), D()];
      s.find('RV1').pos = 20; s.solveNow(); s.run(2); e.push(/รับ P=20\n$/.test(u2._vm.serial), D());
      u2.code = u2.code.replace('rs485.begin(9600)', 'rs485.begin(4800)'); mcuBoot(u2); s.run(2); e.push(/รับ/.test(u2._vm.serial));          // บอดไม่ตรง → อ่านไม่ออก
      o.c485 = e; }
    { s.load('lora'); s.run(5); const u2 = s.find('U2'), rf = s.find('RF2');
      const e = [/ได้รับ: TEMP=\d+;N=3\n$/.test(u2._vm.serial), rf._link.ok, Math.round(rf._link.rssi)];
      rf.loc = 9000; const n0 = u2._vm.serial.length; s.run(4); e.push(u2._vm.serial.length === n0, rf._link.ok);
      s.find('RF1').sf = 12; rf.sf = 12; s.run(4); e.push(u2._vm.serial.length > n0, rf._link.ok);
      o.clora = e; }
    { s.load('rs232'); s.run(2.5); const pc = s.find('PC1'), u1 = s.find('U1'), L = () => u1._vm.pins[13] ? u1._vm.pins[13].v : 0;
      const e = [/Arduino พร้อม/.test(pc._log)]; termSend(pc, 'on'); s.run(0.5); e.push(L(), /LED ติด\n$/.test(pc._log));
      termSend(pc, 'OFF'); s.run(0.5); e.push(L()); pc.baud = 2400; termSend(pc, 'ON'); s.run(0.5); e.push(L());
      o.c232 = e; }
    // Modbus RTU: PLC มาสเตอร์ ↔ Arduino สเลฟ (แลดเดอร์และข้อความ)
    for (const md of ['lad', 'txt']){ s.load('modbus'); const plc = s.find('PLC1'); plc.prog.mode = md; delete plc._cp; s.run(2);
      const u = s.find('U1'), L = n => s.RES.comp[s.find(n).id].Ir, im = plc._img;
      const e = [im.D[0], im.D[8], L('H1') > 0.04, L('D37') > 0.005, L('D34')];
      s.find('RV1').pos = 30; s.solveNow(); s.run(1.5); e.push(im.D[0], L('H1') < 0.001, L('D37') < 0.001, L('D34') < e[4]);
      const S1 = s.find('S1'); S1._pr = true; s.poke(); s.run(1); e.push(L('D40') > 0.005); S1._pr = false; s.poke();
      u.code = u.code.replace('modbus.begin(1, 9600)', 'modbus.begin(1, 4800)'); mcuBoot(u); s.run(0.5); const ok0 = plc._mb.ok; s.run(1.5);
      e.push(plc._mb.ok === ok0, u._vm.mb.err > 0, /timeout/.test(plc._mb.lastErr));
      o['mb_' + md] = e.map(v => typeof v === 'number' ? +v.toFixed(4) : v); }
    { const im = newImage(); const c = compile('D3 := (AI0 + 10) * 2 - D1 / 4\nQ0 := D3 >= 60'); im.AI[0] = 25; im.D[1] = 40; runText(c.code, im, 0.1); o.mbexpr = [c.err.length, im.D[3], im.Q[0]]; }
    { const f = mbFrame([1, 3, 0, 0, 0, 1]); o.crc = mbHex(f); }
    // HMI ↔ PLC ผ่าน Modbus RTU (PLC = สเลฟ): ปุ่ม START/STOP บน HMI, ไฟอ่านกลับ, ค่า D บนจอ, ID ผิด → timeout
    for (const md of ['lad', 'txt']){ s.load('hmimodbus'); const plc = s.find('PLC1'), h = s.find('HMI1'); plc.prog.mode = md; delete plc._cp;
      h.l4 = 'D5 ค่า'; plc._img = plc._img || newImage(); s.run(1); plc._img.D[5] = 1234; s.run(1);
      const e = [h._mb.ok > 3, h._mbv.I2, h._mbv.D5];
      h._press = 0; s.run(0.4); h._press = null; s.run(0.6); e.push(plc._img.M[2], h._mbv.M2);
      h._press = 1; s.run(0.4); h._press = null; s.run(0.6); e.push(plc._img.M[2], h._mbv.M2);
      h.sid = 2; s.run(1.5); e.push(/timeout/.test(h._mb.lastErr), warnList().some(w => /Modbus ไม่ได้รับคำตอบ/.test(w[1])));
      o['hmb_' + md] = e; }
    { const p = {_img:newImage()}; const R = mbServe([1, 1, 0, 40, 0, 1], plcMbTables(p)), R2 = mbServe([1, 6, 0, 3, 0x01, 0xF4], plcMbTables(p)); o.mbex = [R.ex, R.r[1], R2.ex, p._img.D[3]]; }
    // PLC 2 พอร์ต: #1 มาสเตอร์ → Arduino, #2 สเลฟ ← HMI (ID 2, 19200) พร้อมกัน
    for (const md of ['lad', 'txt']){ s.load('plc2port'); const plc = s.find('PLC1'), h = s.find('HMI1'); plc.prog.mode = md; delete plc._cp; s.run(2);
      const L = n => s.RES.comp[s.find(n).id].Ir;
      const e = [plc._img.D[0], plc._mb.ok > 5, plc._p2._mbs.rx > 5, h._mbv.D0, h._mbv.Q0];
      h._press = 0; s.run(1); e.push(plc._img.M[17], L('D40') > 0.005); h._press = null; s.run(1); e.push(L('D40') < 0.001);
      s.find('RV1').pos = 30; s.solveNow(); s.run(1.5); e.push(h._mbv.D0, h._mbv.Q0);
      plc.mb2Baud = 9600; s.run(1.5); e.push(/timeout/.test(h._mb.lastErr), plc._mb.lastErr === '');
      o['p2_' + md] = e; }
    // Modbus TCP ผ่าน Ethernet: PLC1 ไคลเอนต์ ↔ PLC2 เซิร์ฟเวอร์, HMI → PLC1, ซับเน็ตผิด, IP ซ้ำ, ถอดสวิตช์
    for (const md of ['lad', 'txt']){ s.load('modbustcp'); const p1 = s.find('PLC1'), p2 = s.find('PLC2'), h = s.find('HMI1'), S1 = s.find('S1');
      p1.prog.mode = md; delete p1._cp; const L = n => s.RES.comp[s.find(n).id].Ir > 0.02 ? 1 : 0;
      S1.on = false; s.solveNow(); s.run(2); const e = [L('H1'), p1._img.D[0] > 10 && Math.abs(p1._img.D[0] - p2._img.D[0]) < 20, h._mbv.D0 > 10];
      S1.on = true; s.solveNow(); s.run(1); e.push(L('H1'), h._mbv.M0);
      h._press = 0; s.run(1); e.push(p2._img.M[5], L('H2')); h._press = null; s.run(1); e.push(L('H2'));
      h.ip = '192.168.2.50'; s.run(1.5); e.push(/ซับเน็ต/.test(h._mb.lastErr)); h.ip = '192.168.1.50';
      p2.ip = '192.168.1.10'; s.solveNow(); e.push(warnList().some(w => /IP conflict/.test(w[1]))); p2.ip = '192.168.1.20';
      s.S.comps = s.S.comps.filter(c => c.t !== 'ethsw'); s.solveNow(); s.run(1.5); e.push(/ไม่มีลิงก์/.test(p1._p3._mb.lastErr));
      o['tcp_' + md] = e; }
    { const a = tcpAdu(7, mbBytes(mbFrame([1, 3, 0, 0, 0, 4]))); o.mbap = hexB(a); }
    // แรงดันบัส RS-485: ว่าง (ไบแอส 680 Ω) ≈ 0.21 V, ขณะส่ง ≈ 2.8 V, แต่ละเส้นเทียบ GND ≈ 2.5 V
    { s.load('rs485'); s.run(1); const m = s.find('MD2'), V = () => { const p = s.RES.comp[m.id].pv; return [p[6].d - p[5].d, p[6].d - p[7].d]; }; let idle = null, tx = null;
      for (let i = 0; i < 30; i++){ s.step(0.05); const v = V(); if (s.find('MD1')._drv) tx = v; else idle = v; }
      o.busV = [idle, tx].map(v => v && v.map(x => +x.toFixed(2))); }
    // ESP32 Wi-Fi + Modbus TCP: ต่อ AP ได้ IP, pot → D10, ปุ่ม → M5, อ่าน Q0 → LED, ออกนอกระยะ → หลุด แล้วต่อใหม่เอง, รหัสผิด
    for (const md of ['txt', 'lad']){ s.load('esp32wifi'); const u = s.find('U1'), plc = s.find('PLC1'), L = n => s.RES.comp[s.find(n).id].Ir > 0.02 ? 1 : 0;
      plc.prog.mode = md; delete plc._cp; s.run(4);
      const e = [u._vm.err, /ได้ IP 192\.168\.1\.\d+  RSSI -55/.test(u._vm.serial), Math.abs(plc._img.D[10] - 1228) < 5, L('H1')];
      s.find('RV1').pos = 90; s.solveNow(); s.run(1.5); e.push(plc._img.D[10] > 3000, L('H1'), u._vm.pins[2].v);
      s.find('RV1').pos = 30; s.solveNow(); const S1 = s.find('S1'); S1._pr = true; s.poke(); s.run(1.2); e.push(plc._img.M[5], L('H1')); S1._pr = false; s.poke(); s.run(1.2); e.push(L('H1'));
      u.wdist = 500; s.run(2); e.push(u._vm.wifi.st, /ยังไม่ได้ต่อ Wi-Fi/.test(u._vm.serial.slice(-80))); u.wdist = 15; s.run(6); e.push(u._vm.wifi.st, u._vm.mbtcp.on);
      if (md === 'txt'){ s.find('AP1').pass = 'wrong'; mcuBoot(u); s.run(3); e.push(u._vm.wifi.st, u._vm.wifi.why); }
      o['wifi_' + md] = e; }
    // สโคปจับเฟรม UART บนบัส RS-485: ต่อโพรบ A/B → ถอดรหัส "P=60⏎", A และ B กลับขั้วกัน, Auto Set → 1 ms/div
    { const ob = EX.rs485.f(); ob.raw = true;
      ob.comps.push(Object.assign(mkComp('scope', 30, 18, {n:'OSCB', tdiv:0.001, vdiv1:2, vdiv2:2, pos1:0, pos2:-3, tmode:'norm'}), {id:ob.nid++}));
      ob.wires.push({x1:29, y1:20, x2:29, y2:12}, {x1:30, y1:20, x2:30, y2:14}, {x1:32, y1:20, x2:32, y2:22}, {x1:32, y1:22, x2:55, y2:22}, {x1:55, y1:22, x2:55, y2:9}, {x1:55, y1:9, x2:52, y2:9});
      s.load(ob); s.run(1.2); let cap = null; for (let i = 0; i < 12 && !(cap && cap.uart); i++){ s.step(0.05); cap = s.scope('OSCB'); }
      const sc = s.find('OSCB'); const e = cap && cap.uart ? [cap.uart.text, cap.uart.hex, +(1/cap.uart.baud*1e6).toFixed(0), cap.ch[0].max > 3.5 && cap.ch[0].min < 1.5, cap.ch[1].max > 3.5 && cap.ch[1].min < 1.5] : [null];
      // A กับ B ตรงข้ามกันทุกคอลัมน์
      if (cap && cap.uart){ let opp = 0; for (let i = 0; i < SC_COLS; i++) if ((cap.ch[0].vc[i] > 2.5) !== (cap.ch[1].vc[i] > 2.5)) opp++; e.push(opp > SC_COLS*0.95); }
      sc.tdiv = 0.01; scopeAutoset(sc); e.push(sc.tdiv); o.sbus = e; }
    // สัญญาณจริงของอุปกรณ์ที่สโคปวัดได้: เซอร์โว, DHT22, HC-SR04, RS-232 (±V), LoRa TXD
    { const attach = (pins, opt) => { const sc = Object.assign(mkComp('scope', 120, -42, Object.assign({n:'OSCT'}, opt)), {id:s.S.nid++}); s.S.comps.push(sc);
        const sp = pinsOf(sc); pins.forEach((q, k) => { if (!q) return; const y = -40 - 2*(k + 1), t = sp[k]; s.S.wires.push({x1:q[0], y1:q[1], x2:q[0], y2:y}, {x1:q[0], y1:y, x2:t[0], y2:y}, {x1:t[0], y1:y, x2:t[0], y2:t[1]}); });
        s.solveNow(); return sc; };
      const pinOf = (n, lab) => pinsOf(s.find(n)).find(q => q[2] === lab);
      const grab = sec => { let cap = null; for (let i = 0; i < sec/0.05 && !(cap && cap.uart); i++){ s.step(0.05); cap = s.scope('OSCT'); } return cap; };
      const e = {};
      s.load('espgarden'); s.run(1); { const sv = s.S.comps.find(c => c.t === 'servo'); attach([pinsOf(sv).find(q => q[2] === 'SIG'), null, pinsOf(sv).find(q => q[2] === 'GND')], {tdiv:0.005, vdiv1:1}); }
      s.run(0.3); let cap = s.scope('OSCT'); e.servo = [cap.ch[0].f, cap.ch[0].duty, +cap.ch[0].max.toFixed(1)];
      s.load('ardsense'); s.run(0.5); { const dht = s.S.comps.find(c => c.t === 'dht'), sr = s.S.comps.find(c => c.t === 'sr04');
        attach([pinsOf(dht)[1], null, pinsOf(dht)[2]], {tdiv:0.001, vdiv1:2, tmode:'norm'}); cap = grab(3); e.dht = cap && cap.uart ? [cap.uart.hex, +cap.ch[0].max.toFixed(1), +cap.ch[0].min.toFixed(1)] : null;
        s.load('ardsense'); s.run(0.5); const sr2 = s.S.comps.find(c => c.t === 'sr04'); attach([pinsOf(sr2)[2], null, pinsOf(sr2)[3]], {tdiv:0.002, vdiv1:2, tmode:'norm'}); cap = grab(3);
        let hi = 0; if (cap && cap.uart) for (let i = 0; i < SC_COLS; i++) if (cap.ch[0].vc[i] > 2.5) hi++; e.echo = cap && cap.uart ? [cap.uart.proto, Math.round(hi/SC_COLS*cap.T*1e6/100)*100] : null; }
      s.load('rs232'); s.run(0.5); attach([pinOf('MD1', 'T1OUT'), null, pinOf('MD1', '⏚')], {tdiv:0.005, vdiv1:5}); cap = grab(3); e.r232 = cap && cap.uart ? [+cap.ch[0].max.toFixed(1), +cap.ch[0].min.toFixed(1)] : null;
      s.load('lora'); s.run(1); attach([pinOf('RF2', 'TXD'), null, pinOf('RF2', 'GND')], {tdiv:0.01, vdiv1:2, tmode:'norm'}); cap = grab(4); e.lora = cap && cap.uart ? [cap.uart.from, +cap.ch[0].max.toFixed(1), +cap.ch[0].min.toFixed(1)] : null;
      o.sigs = e; }
    // โพรบ ×1/×10: ตัวแบ่ง 1 MΩ/1 MΩ จาก 10 V → ×1 (1 MΩ ขนาน) 3.33 V, ×10 (10 MΩ ขนาน) 4.76 V
    // Single: รอทริก (จอว่าง) → กด S1 → จับขั้นบันไดที่ 1 ช่องแล้ว STOP; Normal ในโหมดเลื่อนค้างพัลส์ไว้
    { s.load('oscprobe'); s.run(0.2); const c = s.find('OSC1'), S1 = s.find('S1'); let cp = s.scope('OSC1'); const w0 = [cp.blank, c.run];
      S1._pr = true; s.poke(); s.run(0.2); cp = s.scope('OSC1');
      o.probe = [w0[0], w0[1], cp.trig, c.run, cp.ch[0].vc[200], cp.ch[1].vc[30], cp.ch[1].vc[200]];
      S1._pr = false; s.poke(); c.tmode = 'norm'; c.tdiv = 0.2; c._hist = []; s.scopeArm('OSC1'); s.run(1);
      S1._pr = true; s.poke(); s.run(0.5); S1._pr = false; s.poke(); s.run(2.5); cp = s.scope('OSC1');
      o.norm = [cp.trig, cp.ch[1].mx[30], cp.ch[1].mx[90], cp.ch[1].mx[400]];
      s.load('osc'); s.find('T1').V2 = 230; s.find('T1').S = 2000; s.solveNow(); const wa = warnList().some(x => x[1].includes('เกินพิกัดโพรบ ×1'));
      s.find('OSC1').px1 = 10; s.solveNow(); o.prwarn = [wa, warnList().some(x => x[1].includes('เกินพิกัดโพรบ'))]; }
    // โพรบกระแส: osc CH1 ⊂ RL = กระแส RL (เฟเซอร์), rectifier (ตามเวลา) RL ≈ 144 mA DC, C1 เฉลี่ย ≈ 0 มีพีคชาร์จ, Math CH1×CH2 (V×A) = W
    { s.load('osc'); s.run(1); let c = s.find('OSC1'); c.cp1 = 'RL'; c.vdiv1 = 0.1; s.solveNow(); let cp = s.scope('OSC1');
      o.ip = [+cp.ch[0].rms.toFixed(4), +s.RES.comp[s.find('RL').id].Ir.toFixed(4), scU(c, 0), scopeFloat(c)[0], warnList().some(x => x[1].includes('เกินพิกัดโพรบ'))];
      s.load('rectifier'); s.run(1); c = s.find('OSC1'); c.cp1 = 'RL'; c.cp2 = 'C1'; c.tdiv = 0.005; cp = s.scope('OSC1');
      o.ip.push(s.RES.trans, +cp.ch[0].avg.toFixed(3), +cp.ch[1].avg.toFixed(3), +cp.ch[1].max.toFixed(2), +cp.ch[1].min.toFixed(2)); c.cp2 = ''; c.math = 'mul'; o.ip.push(scU(c, 2)); }
    // ภาระทางกลของมอเตอร์: pfc M1 0/50/100/150% → กระแส/PF/รอบ; dol 220% → มอเตอร์ติด เบรกเกอร์ตัด
    { o.mload = [0, 50, 100, 150].map(L => { s.load('pfc'); const m = s.find('M1'); m.load = L; s.run(5); const R = s.RES.comp[m.id]; return [+R.Ir.toFixed(2), +(R.P/(R.Vr*R.Ir)).toFixed(2), Math.round(motRpm(m))]; });
      s.load('dol'); const m = s.find('M1'); m.load = 220; const st = s.find('START'); st._pr = true; s.poke(); s.run(0.3); st._pr = false; s.poke(); s.run(6);
      o.mload.push([m._sp, s.S.comps.filter(c => c.t === 'mcb').some(c => !c.on)]); }
    // กระแสกระชากตอนสับ C1 (pfc): สับที่ยอดแรงดัน (90°) → ยอดหลายร้อย A ≈ Vpk/√(L/C), ที่ศูนย์ (0°) เล็ก, รีแอกเตอร์ 200 µH ลดลง · อุปกรณ์ในเส้นทาง = C1 S1 PM1 แหล่งจ่าย
    { const sw = (deg, lr) => { s.load('pfc'); s.run(2); const C1 = s.find('C1'); C1.lr = lr; INR.fix = deg; s.find('S1').on = true; s.solveNow(); s.run(0.05); return C1._inr ? Math.round(C1._inr.pk) : 0; };
      o.inr = [sw(90, 0), sw(0, 0), sw(90, 200)];
      // คาปาซิเตอร์แบงก์ 10 kvar 400 V สับด้วย MCB 3 ตัวพร้อมกัน → กระแสสายกระชาก ≈ 1 kA สั่น ≈ 3 kHz, รีแอกเตอร์ 100 µH/เฟส ลดลง
      const cbSw = lr => { s.load(build((C, W) => { const sc = C('src3', 4, 1, {n:'การไฟฟ้า'}), p = pinsOf(sc), cb = C('capbank', 4, 9, {n:'CB1', kvar:10, lr}), q = pinsOf(cb);
          [0, 1, 2].forEach(k => { const x = p[k][0]; C('mcb', x, 5, {r:1, n:'Q' + (k + 1), In:63, on:false}); W([x, p[k][1]], [x, 4]); W([x, 6], [x, q[k][1]]); }); }));
        s.run(1); INR.fix = 90; ['Q1', 'Q2', 'Q3'].forEach(n => s.find(n).on = true); s.solveNow(); s.run(0.05); const cb = s.find('CB1');
        sel = {k:'c', c:s.find('การไฟฟ้า')}; LG.on = true; LG.lock = null; LG.win = '2c'; lgDraw(); return [Math.round(cb._inr.pk), Math.round(cb._inr.f0), !!LG.evlab]; };
 o.inr.push([...INR.ev.comps.keys()].map(id => s.S.comps.find(x => x.id === id).n).sort().join(','), Math.round(INR.ev.f0)); o.cbinr = [cbSw(0), cbSw(100)]; INR.fix = null; }
    // สโคปแบบไหล: osc 5 ms/div ไม่ทริก ภาพเลื่อนตามเวลา, CH1 ไซน์ ±16.9 V, CH2 พัลส์ NE555 0–8.85 V
    { s.load('osc'); s.run(1); const c = s.find('OSC1'); c.flow = '1'; c.tdiv = 0.005; let cp = s.scope('OSC1'); const a = Array.from(cp.ch[0].vc.slice(0, 50));
      s.run(0.01); cp = s.scope('OSC1'); const moved = Array.from(cp.ch[0].vc.slice(0, 50)).some((v, i) => Math.abs(v - a[i]) > 2);
      o.sflow = [cp.flow, cp.trig, +cp.ch[0].max.toFixed(1), +cp.ch[1].max.toFixed(2), moved, /FLOW/.test(scopeHeadline(c))]; }
    // หม้อแปลงจ่ายไฟ: 160 kVA 4% → Isc ≈ 5.8 kA, 500 kVA → MCB 6 kA เตือน Icu, ไฟบ้าน Isc 1.8 kA → กระแสกระชาก C1 เล็กลง/สั่นช้าลง, หม้อแปลง 5 kVA แรงดันตกตอนสตาร์ท
    { const isc = kva => { s.load('dol'); const g = s.find('การไฟฟ้า'); Object.assign(g, {kva, zpct:4, xr:3}); s.solveNow(); return [Math.round(srcZ(g).isc), warnList().some(x => /Icu/.test(x[1]))]; };
      o.tz = [isc(160), isc(500)];
      s.load('dol'); const g = s.find('การไฟฟ้า'); Object.assign(g, {kva:5, zpct:4, xr:3}); const st = s.find('START'); st._pr = true; s.poke(); s.run(0.1);
      const vt = () => Math.min(...[0, 1, 2].map(k => rms(sub(s.RES.comp[g.id].pv[k], s.RES.comp[g.id].pv[3])))); const v0 = vt(); st._pr = false; s.poke(); s.run(5); o.tz.push([+v0.toFixed(1), +vt().toFixed(1)]);
      s.load('pfc'); const h = s.find('การไฟฟ้า'); applyModel(h, 'thhome'); s.run(1); INR.fix = 90; s.find('S1').on = true; s.solveNow(); s.run(0.05); INR.fix = null; o.tz.push([Math.round(s.find('C1')._inr.pk), Math.round(s.find('C1')._inr.f0)]); }
    // ตู้ PFC อัตโนมัติ: PF 0.82 → ≥ 0.95 ภายใน 8 s, สตาร์ท M3 (S1) → กลับมา ≥ 0.95, ไม่นำหน้า, มีกระแสกระชากตอนสับสเต็ป, ไม่มีคำเตือน
    { s.load('pfcauto'); s.run(2.2); const p = s.find('PFC1'), pf0 = p._pf; s.run(7); const pf1 = p._pf, st1 = p._st.map(x => x ? 1 : 0).join('');
      s.find('S1').on = true; s.solveNow(); s.run(12); o.pfa = [+pf0.toFixed(3), +pf1.toFixed(3), st1, +p._pf.toFixed(3), p._q > 0, s.S.comps.some(c => c.t === 'capbank' && c._inr && c._inr.pk > 100), warnList().length]; }
    // ฮาร์มอนิก: ไดรฟ์ 6 พัลส์ THDi ≈ 74%, THDv ≈ 6% · สับคาปาซิเตอร์ 160 kvar → เรโซแนนซ์ h = 5 THDv > 20% + เตือน · ดีจูน 7% → THDv < 5% · SMPS 1 เฟส THDi ≈ 110% · สโคปเห็นแรงดันผิดรูป
    { s.load('harmonic'); s.run(2); const g = s.find('การไฟฟ้า'), th = c => { const pr = lgPairs(c); return [+thdOf(pr[0][0], pr[0][0].hh).toFixed(1), +thdOf(pr[0][1], pr[0][1].hh).toFixed(1)]; };
      o.hm = [th(s.find('VFD1'))[1], th(g)[0]]; s.find('S1').on = true; s.find('S2').on = true; s.solveNow(); s.run(1);
      o.hm.push(th(g)[0], +harmRes().h.toFixed(2), warnList().some(x => /THDv/.test(x[1])) && warnList().some(x => /เรโซแนนซ์/.test(x[1])));
      s.find('CB1').det = '7'; s.find('CB2').det = '7'; s.solveNow(); s.run(0.5); o.hm.push(th(g)[0]);
      s.load(build((C, W) => { C('src1', 2, 1, {n:'G1'}); C('nl1', 2, 5, {r:1, n:'PC1', P:300, kind:'smps'}); W([2,2],[2,4]); W([3,2],[3,6],[2,6]); }));
      o.hm.push(th(s.find('PC1'))[1]); }
    s.load('arduino'); s.run(1.2); o.pwmSw = scopeSwitchers().map(x => [x.f, Math.round(x.duty*100)/100]);

    o.mcuErr = ['arduino','esp32','pico','ardsense','espgarden','counter','motor'].map(k => (s.load(k), s.run(0.3), s.find('U1')._vm.err)).filter(Boolean);
    return o;
  });

  const checks = [];
  const near = (name, v, want, tol) => checks.push([name, Math.abs(v - want) <= tol, v]);
  near('series 0.25 A', r.series, 0.25, 0.002);
  near('parallel 1.5 A', r.parallel, 1.5, 0.01);
  near('mixed 54.5 mA', r.mixed, 0.0545, 0.0005);
  near('led 21 mA', r.led, 0.021, 0.0005);
  checks.push(['สโคปโพรบกระแส: osc ⊂ RL = กระแส RL (A), ไม่เตือนลอย/พิกัด · rectifier ตามเวลา RL ≈ 144 mA, C1 เฉลี่ย 0 พีคชาร์จ > 1 A คายประจุ ≈ −0.16 A · Math V×A = W',
    r.ip[0] === r.ip[1] && r.ip[0] > 0.1 && r.ip[2] === 'A' && !r.ip[3] && !r.ip[4] && r.ip[5] && Math.abs(r.ip[6] - 0.144) < 0.003 && Math.abs(r.ip[7]) < 0.01 && r.ip[8] > 1 && r.ip[9] < -0.1 && r.ip[9] > -0.25 && r.ip[10] === 'W', JSON.stringify(r.ip)]);
  checks.push(['ภาระทางกลมอเตอร์: pfc 0% → 3.15 A PF 0.18, 50% → PF 0.55, 100% → 7.16 A PF 0.65 1440 rpm, 150% → 11.1 A PF ไม่เกิน 0.67 (อิ่มตัว) รอบตก · dol 220% มอเตอร์ติด เบรกเกอร์ตัด',
    r.mload[0][0] === 3.15 && r.mload[0][1] === 0.18 && r.mload[1][1] === 0.55 && r.mload[2][0] === 7.16 && r.mload[2][1] === 0.65 && r.mload[2][2] === 1440 && r.mload[3][0] === 11.11 && r.mload[3][1] <= 0.67 && r.mload[3][2] < 1440 && r.mload[4][0] === 0 && r.mload[4][1], JSON.stringify(r.mload)]);
  checks.push(['กระแสกระชากคาปาซิเตอร์แบงก์ 3 เฟส 10 kvar: ยอดกระแสสาย 0.7–1.4 kA สั่น 2.5–3.5 kHz แหล่งจ่ายเห็นภาพตอนสับ · รีแอกเตอร์ 100 µH/เฟส ลด < 1/2',
    r.cbinr[0][0] > 700 && r.cbinr[0][0] < 1400 && r.cbinr[0][1] > 2500 && r.cbinr[0][1] < 3500 && r.cbinr[0][2] && r.cbinr[1][0] < r.cbinr[0][0]/2, JSON.stringify(r.cbinr)]);
  checks.push(['กระแสกระชากสับตัวเก็บประจุ: ที่ยอดแรงดัน ≈ 300–600 A, ที่ศูนย์ < 40 A, รีแอกเตอร์ 200 µH ลดเหลือ < 1/2 · เส้นทาง C1/S1/PM1/แหล่งจ่าย',
    r.inr[0] > 300 && r.inr[0] < 600 && r.inr[1] < 40 && r.inr[2] < r.inr[0]/2 && r.inr[3] === ['C1', 'PM1', 'S1', 'การไฟฟ้า'].sort().join(','), JSON.stringify(r.inr)]);
  checks.push(['สโคปแบบไหล: ไม่ทริก ภาพเลื่อนตามเวลาจำลอง, CH1 ยอด 16.9 V, CH2 พัลส์ NE555 สูงสุด ≈ 8.85 V, ป้าย FLOW', r.sflow[0] && !r.sflow[1] && r.sflow[2] === 16.9 && Math.abs(r.sflow[3] - 8.85) < 0.1 && r.sflow[4] && r.sflow[5], JSON.stringify(r.sflow)]);
  checks.push(['หม้อแปลงจ่ายไฟ: 160 kVA Isc ≈ 5.8 kA ไม่เตือน, 500 kVA → MCB Icu 6 kA ไม่พอ, 5 kVA แรงดันตกตอนสตาร์ทมากกว่าตอนเดิน, ไฟบ้าน Isc 1.8 kA กระชาก C1 ≈ 100–200 A สั่น ≈ 1 kHz',
    Math.abs(r.tz[0][0] - 5774) < 30 && !r.tz[0][1] && r.tz[1][1] && r.tz[2][0] < r.tz[2][1] - 2 && r.tz[3][0] > 80 && r.tz[3][0] < 250 && r.tz[3][1] > 700 && r.tz[3][1] < 1500, JSON.stringify(r.tz)]);
  checks.push(['ตู้ PFC อัตโนมัติ (pfcauto): PF 0.82 → ≥ 0.95, สตาร์ท M3 แล้วปรับสเต็ปจน ≥ 0.95 ไม่นำหน้า, มีกระแสกระชาก > 100 A ตอนสับ, ไม่มีคำเตือน',
    Math.abs(r.pfa[0] - 0.823) < 0.01 && r.pfa[1] >= 0.95 && r.pfa[3] >= 0.95 && r.pfa[4] && r.pfa[5] && r.pfa[6] === 0, JSON.stringify(r.pfa)]);
  checks.push(['ฮาร์มอนิก: ไดรฟ์ 6 พัลส์ THDi ≈ 74%, THDv ≈ 6% → สับคาปาซิเตอร์ 160 kvar เรโซแนนซ์ h = 5 THDv > 20% + เตือน → ดีจูน 7% THDv < 5% · SMPS THDi ≈ 110%',
    Math.abs(r.hm[0] - 74.3) < 1 && r.hm[1] > 4 && r.hm[1] < 8 && r.hm[2] > 20 && r.hm[3] === 5 && r.hm[4] && r.hm[5] < 5 && Math.abs(r.hm[6] - 110) < 3, JSON.stringify(r.hm)]);
  checks.push(['dol: K1 ดูด', r.dolCoil === true, r.dolCoil]);
  near('dol: กระแสสตาร์ท ≈ 6 × In (15.3 A)', r.dolInrush, 15.3, 0.2);
  for (let k = 0; k < 3; k++) near('dol: กระแสเฟส ' + (k + 1) + ' หลังเร่งเครื่อง 2.55 A', r.dolI[k], 2.55, 0.02);
  checks.push(['dol: ขาดเฟส → _hum', r.dolHum === true, r.dolHum]);
  for (const mode of ['lad', 'txt']){
    const ev = r['pump_' + mode];
    checks.push([`plcpump (${mode}): ปั๊มเริ่มต่ำกว่า 30% และหยุดที่ 90%`,
      ev.length >= 2 && ev[0][0] === 1 && ev[0][1] < 30 && ev[0][1] > 28 && ev[1][0] === 0 && ev[1][1] >= 90 && ev[1][1] < 91, JSON.stringify(ev)]);
    checks.push([`plcpump (${mode}): HMI เชื่อมต่อ PLC`, r['hmi_' + mode], r['hmi_' + mode]]);
  }
  near('arduino: pot 70% → A0 ≈ 716', r.ardA0, 716, 2);
  checks.push(['arduino: LED หรี่ลงเมื่อหมุน pot ลง', r.ardLed > 0.008 && r.ardLedDim > 0 && r.ardLedDim < r.ardLed, r.ardLed.toFixed(4) + ' → ' + r.ardLedDim.toFixed(4)]);
  checks.push(['esp32: กดปุ่ม 1 ครั้ง → LED ติด, นับ 1 ครั้ง', r.espLed && (r.espSerial.match(/กดครั้งที่/g) || []).length === 1, JSON.stringify(r.espSerial)]);
  checks.push(['pico: ไฟแดงติดก่อน (≈3.5 mA) แล้วเปลี่ยนเป็นเขียว', r.picoRed && Math.abs(r.picoRedI - 0.0035) < 0.0003 && r.picoGreen, r.picoRedI]);
  checks.push(['โค้ดตัวอย่างไมโครคอนโทรลเลอร์ทั้งหมดคอมไพล์และรันได้', r.mcuErr.length === 0, r.mcuErr.join(' | ')]);
  checks.push(['ardsense: อ่าน DHT22 / LDR / อัลตราโซนิก', r.senseLine === 'T=25C H=60% แสง=936 ระยะ=100cm PIR=0', r.senseLine]);
  checks.push(['ardsense: วัตถุใกล้ → บัซเซอร์ดัง, PIR ตรวจพบ', r.senseBz && r.sensePir, r.senseBz + ' ' + r.sensePir]);
  checks.push(['espgarden: ดินแห้ง → เซอร์โว 90°, ดินชื้น → 0°', Math.abs(r.servoDry - 90) < 1 && Math.abs(r.servoWet) < 1, r.servoDry + ' → ' + r.servoWet]);
  near('plcsense: ทรานสมิตเตอร์ 40% → AI0 ≈ 40', r.ai0, 40, 0.5);
  checks.push(['plcsense: พร็อกซิมิตี้ → Q0, ลิมิตสวิตช์ตัด, AI0 > 75 → Q2', r.q0off === 0 && r.q0on === 1 && r.q0lim === 0 && r.q2 === 1, [r.q0off, r.q0on, r.q0lim, r.q2].join(',')]);
  near('semi: 7805 จ่าย 5.00 V', r.reg, 5, 0.01);
  near('semi: ซีเนอร์คุม ≈ 5.11 V', r.vz, 5.11, 0.02);
  checks.push(['semi: S1 เปิด → NPN อิ่มตัว, LED ≈ 8.5 mA; S1 ปิด → LED ดับ', r.ledOff < 1e-6 && Math.abs(r.ledOn - 0.00846) < 0.0002 && r.qState === 'sat', r.ledOff + ' / ' + r.ledOn + ' / ' + r.qState]);
  checks.push(['timer555: สลับสถานะ ≈ 1 Hz (8 ครั้งใน 4 s)', r.t555 >= 7 && r.t555 <= 9, r.t555]);
  checks.push(['counter: ผ่านไป 1.5 s แสดงเลข 1 (ส่วน b, c)', r.seg === 'bc', r.seg]);
  checks.push(['motor: กดปุ่ม → MOSFET นำ, กระแสสตาร์ทสูงแล้วลดลงเมื่อหมุน (แรงเคลื่อนย้อนกลับ)', r.motorOff < 1e-6 && r.motorOn > 2*r.motorRun && r.motorRun < 0.15, r.motorOff + ' → ' + r.motorOn.toFixed(3) + ' → ' + r.motorRun.toFixed(3)]);
  near('stardelta: กระแสสตาร์ทแบบสตาร์ ≈ 1/3 ของ DOL (≈ 34 A)', r.sdInrush, 34.4, 1);
  checks.push(['stardelta: ช่วงแรกต่อสตาร์ (K2) กระแส ≈ 4.8 A', r.sdStar[0] === 'Y' && r.sdStar[1] && Math.abs(r.sdStar[2] - 4.81) < 0.1, JSON.stringify(r.sdStar)]);
  checks.push(['stardelta: ครบ 5 s เปลี่ยนเป็นเดลต้า (K3) กระแส ≈ In 14.3 A', r.sdDelta[0] === 'Δ' && r.sdDelta[1] && !r.sdDelta[2] && Math.abs(r.sdDelta[3] - 14.3) < 0.2, JSON.stringify(r.sdDelta)]);
  checks.push(['stardelta: เฟสขาด → คราง แล้วอุปกรณ์ป้องกันตัด', r.sdHum && r.sdProt, r.sdHum + ' ' + r.sdProt]);
  checks.push(['stardelta: กด E-Stop → K1 หลุด', r.estop === false, r.estop]);
  checks.push(['rcdtest: คนแตะสายไฟ → RCD ตัด (ไฟรั่ว) กระแสผ่านตัว ≈ 0', r.rcd0 && r.rcd1[0] === false && r.rcd1[1] === 'rcd' && r.rcd1[2] < 1e-3, JSON.stringify(r.rcd1)]);
  { const e = r.earth; checks.push(['สายดิน: TN-S ไฟรั่วลงโครง → F1 ตัด · TT ไม่มี RCD โครง ≈ 204 V คนถูกดูด 0.2 A เบรกเกอร์ไม่ตัด · TT + RCD → RCD ตัด · ปกติโครง < 1 V',
    e.tn[2] === false && e.tt[2] === true && Math.abs(e.tt[0] - 204) < 3 && Math.abs(e.tt[1] - 0.204) < 0.01 && e.rcd[2] === 'rcd' && e.rcd[0] < 1 && e.ok.every(Boolean), JSON.stringify(e).slice(0, 300)]);
    checks.push(['มิเตอร์ Ω/ฉนวน: มีไฟ → เตือน, ตัดไฟ + ปลดโหลด L–PE > 100 MΩ, สาย PE ≈ 0 Ω, ฉนวนเสีย ≈ 1 Ω', e.live > 200 && e.ins > 1e8 && e.ohmPE < 0.01 && e.insF < 1.5 && r.ohmSer === 0,
      [e.live, e.ins, e.ohmPE, e.insF, r.ohmSer].map(x => +(+x).toPrecision(3)).join(' ')]); }
  { const g = r.gen; checks.push(['ไฟสำรอง: ไฟดับ → ATS ยืนยัน 3 s สั่งเครื่องกำเนิด → สลับไป B (หลอด > 190 V มอเตอร์กลับมาหมุน) · ไฟกลับ → รอ 10 s คืน A → ระบายความร้อน 5 s แล้วเครื่องดับ',
      g.t0[0] === 'A' && g.t0[1] === 'stop' && g.wait[0] === 'A' && g.wait[2] < 1 && g.emer[0] === 'B' && g.emer[2] === 'run' && g.emer[3] > 190 && g.emer[4] > 3
      && g.hold === 'B' && g.back[0] === 'A' && g.back[1] === 'cool' && g.back[2] === 'run' && g.stop[0] === 'norm' && g.stop[1] === 'stop' && g.stop[2] > 225, JSON.stringify(g).slice(0, 300)]);
    checks.push(['ซอฟต์สตาร์ท: แรงดันมอเตอร์ = α (35% → 0.38), กระแสเริ่ม < 40% ของสตาร์ทตรง, จำกัด ≤ 3.6 × In, บายพาสแล้วกระแส ≈ 15 A ความเร็วเต็ม',
      Math.abs(g.ss0[1] - g.ss0[0]) < 0.01 && g.ss0[2] < 0.4*7*27.7 && g.ss1[0] === 'byp' && g.ss1[1] < 3.6*28 && g.ss1[2] && Math.abs(g.ss1[3] - 15) < 2 && g.ss1[4] > 0.97, JSON.stringify(g.ss0) + ' ' + JSON.stringify(g.ss1)]); }
  { const v = r.solar; checks.push(['โซลาร์: แดด 1000 W/m² → จำกัดกำลัง 5 kW ขายไฟคืน, 600 W/m² MPPT ≈ 3.2 kW, ตัดไฟการไฟฟ้า → หยุดจ่ายทันที (กันไฟย้อน) แล้วรอ 5 s เชื่อมใหม่, กลางคืน → ซื้อไฟ ≈ 2.98 kW',
    v.clip[0] === 'run' && Math.abs(v.clip[1] - 5000) < 30 && v.clip[2] < 5250 && v.clip[3] < -1500 && v.g600[1] > 3150 && v.g600[1] < 3300 && Math.abs(v.g600[0] - 0.975*v.g600[1]) < 40
      && v.g600[2] < 0 && Math.abs(v.g600[3] - 230) < 3 && v.isl[0] === 'isl' && v.isl[1] < 1 && v.wait === 'wait' && v.back[0] === 'run' && v.back[1] > 3000 && v.night[0] === 'wait' && Math.abs(v.night[1] - 2980) < 60,
    JSON.stringify(v).slice(0, 300)]); }
  checks.push(['pfc: ต่อคาปาซิเตอร์ PF 0.65 → > 0.95 กระแสลดลง', Math.abs(r.pf0[0] - 0.65) < 0.01 && r.pf1[0] > 0.95 && r.pf1[1] < r.pf0[1], r.pf0.map(x => x.toFixed(3)) + ' → ' + r.pf1.map(x => x.toFixed(3))]);
  checks.push(['stair: สลับสวิตช์ตัวใดก็ได้ → ไฟสลับติด/ดับ', JSON.stringify(r.stair) === '[true,false,true,false]', JSON.stringify(r.stair)]);
  checks.push(['factory: ก่อนกด START สายพานหยุด, กดแล้ววิ่ง, กด STOP แล้วหยุด', r.facIdle === 0 && r.facConv === 1 && r.facStop < 0.05, [r.facIdle, r.facConv, r.facStop].join(' → ')]);
  checks.push(['factory: PLC คัดกล่องโลหะด้วยกระบอกลมครบ ไม่มีคัดผิด/หลุด (60 s)', r.facCnt.metal >= 5 && r.facCnt.other >= 5 && r.facCnt.miss === 0 && r.facCnt.wrong === 0, JSON.stringify(r.facCnt)]);
  checks.push(['seqconv: สายพานปลายทางเริ่มก่อน ต้นทางตามหลัง 3 s', JSON.stringify([r.seq1, r.seq2]) === '[[true,false],[true,true]]', JSON.stringify([r.seq1, r.seq2])]);
  checks.push(['seqconv: กด STOP ต้นทางหยุดทันที ปลายทางหยุดหลัง 4 s', JSON.stringify([r.seq3, r.seq4]) === '[[true,false],[false,false]]', JSON.stringify([r.seq3, r.seq4])]);
  checks.push(['seqconv: กล่องข้ามสายพานลงถังครบ ไม่ตกพื้น', r.seqCnt.metal + r.seqCnt.other >= 8 && r.seqCnt.floor === 0, JSON.stringify(r.seqCnt)]);
  checks.push(['gate: กด OPEN → เปิดสุด ลิมิต SQ1 ตัด K1', r.gate0[0] === 0 && r.gate0[1] === true && r.gate1[0] >= 0.995 && !r.gate1[1] && r.gate1[2] === true, JSON.stringify(r.gate1)]);
  checks.push(['gate: กด STOP กลางทาง → ประตูหยุดนิ่ง', r.gate2[0] > 0.1 && r.gate2[0] < 0.9 && Math.abs(r.gate2[0] - r.gate2[1]) < 0.01 && !r.gate2[2], JSON.stringify(r.gate2)]);
  checks.push(['gate: กด CLOSE → ปิดสนิท ลิมิต SQ2 ตัด K2', r.gate3[0] <= 0.005 && !r.gate3[1] && r.gate3[2] === true, JSON.stringify(r.gate3)]);
  checks.push(['plcpump: มีฉากสถานีสูบน้ำ 3D', r.tankScene === 'tank,pump,cab,station', r.tankScene]);
  checks.push(['จัดวางฉากเอง (สายพาน + ตัวปล่อย + ถัง) ทำงานกับมอเตอร์บนแผง', r.custom.other >= 8 && r.custom.floor === 0, JSON.stringify(r.custom)]);
  checks.push(['pickplace: แขนหยิบวางย้ายกล่องลงถังครบ ไม่ตกพื้น (60 s)', r.pick.metal + r.pick.other >= 10 && r.pick.floor === 0, JSON.stringify(r.pick)]);
  checks.push(['ตัวกั้นชิ้นงาน: ไม่มีไฟ → กล่องต่อคิวรอ, มีไฟ → กล่องไหลลงถัง', r.stopHeld[0] === 0 && r.stopHeld[1] >= 4 && r.stopOpen >= 5, JSON.stringify([r.stopHeld, r.stopOpen])]);
  checks.push(['dol: ฉากพัดลมหมุนตามมอเตอร์บนแผง', r.dolScene === 'fan,cab,station,beacon' && r.fanTurns, r.dolScene]);
  checks.push(['pico: ไฟจราจร 3D ตาม LED บนแผง (แดง → เขียว)', JSON.stringify([r.traffic, r.traffic2]) === '[[true,false],[false,true]]', JSON.stringify([r.traffic, r.traffic2])]);
  checks.push(['lift: เริ่มที่ชั้นล่าง (SQ1) แล้วยกกล่องขึ้นถึงชั้นบน 2 m', r.liftSq[0] === true && r.liftSq[1] === false && r.liftTop > 50 && Math.abs(r.liftMaxY - 2.15) < 0.02, [r.liftTop, r.liftMaxY].join(' / ')]);
  checks.push(['lift: กล่องผ่านลิฟต์ → สายพานชั้นบน → ทางลาด → ถัง ครบ ไม่ตกพื้น (120 s)', r.lift.metal + r.lift.other >= 6 && r.lift.floor === 0, JSON.stringify(r.lift)]);
  checks.push(['หลายระดับ: กล่องตกจากสายพานสูงลงสายพานลาดเอียงด้านล่างแล้วลงถัง', r.cascade.other >= 10 && r.cascade.floor === 0, JSON.stringify(r.cascade)]);
  checks.push(['osc: CH1 ไซน์ 12 Vrms (Vpp ≈ 33.8 V) 50 Hz ทริกได้', Math.abs(r.osc[0] - 33.8) < 0.3 && Math.abs(r.osc[1] - 11.97) < 0.1 && r.osc[2] === 50 && r.osc[7], r.osc.slice(0, 3).map(x => +x.toFixed(2)).join(' / ')]);
  checks.push(['osc: CH2 พัลส์ NE555 0–8.85 V ≈ 687 Hz ดิวตี้ ≈ 52%', Math.abs(r.osc[3] - 8.85) < 0.05 && Math.abs(r.osc[4]) < 0.01 && Math.abs(r.osc[5] - 687) < 1 && Math.abs(r.osc[6] - 0.524) < 0.005, r.osc.slice(3, 7).map(x => +x.toFixed(3)).join(' / ')]);
  checks.push(['osc: AC coupling ตัด DC ออก (ค่าเฉลี่ย ≈ 0)', r.oscAC < 0.05, r.oscAC]);
  checks.push(['osc: Auto Set เลือก 10 V/div, 5 V/div, 5 ms/div ทริก CH1', JSON.stringify(r.oscAuto) === '[10,5,0.005,"1"]', JSON.stringify(r.oscAuto)]);
  checks.push(['osc: โหมดเลื่อน (roll) วัดพัลส์ช้า ≈ 0.69 Hz และแถบไซน์ 33.8 Vpp', r.oscRoll[0] && Math.abs(r.oscRoll[1] - 0.69) < 0.03 && Math.abs(r.oscRoll[2] - 33.8) < 0.3, JSON.stringify(r.oscRoll)]);
  checks.push(['osc: ตรวจพบ PWM ของ Arduino 490 Hz', r.pwmSw.length === 1 && r.pwmSw[0][0] === 490, JSON.stringify(r.pwmSw)]);
  checks.push(['FFT: ไซน์ 50 Hz → ยอดเดียว 50 Hz ≈ 11.97 Vrms, THD ≈ 0', Math.abs(r.fft1[0] - 50) < 0.2 && Math.abs(r.fft1[1] - 11.97) < 0.1 && r.fft1[2] === 1 && r.fft1[3] < 0.01, JSON.stringify(r.fft1)]);
  // คลื่นสี่เหลี่ยม 0–8.85 V ดิวตี้ 0.524: Vn(rms) = 2A/(nπ)·|sin(nπd)|/√2 → H1 3.97, H3 1.29, H5 0.74; DC = A·d = 4.64
  checks.push(['FFT: พัลส์ NE555 → หลัก 687 Hz 3.97 V, H3 1.29 V, H5 0.74 V, DC 4.64 V', Math.abs(r.fft2[0] - 687) < 1 && Math.abs(r.fft2[1] - 3.97) < 0.04 && Math.abs(r.fft2[2] - 1.29) < 0.03 && Math.abs(r.fft2[3] - 0.74) < 0.03 && Math.abs(r.fft2[4] - 4.64) < 0.05 && r.fft2[5] === 10000, JSON.stringify(r.fft2.map(x => +x.toFixed(3)))]);
  checks.push(['XY: วงจร RC ผลต่างเฟส ≈ −46°', Math.abs(r.xy[0] + 46.0) < 0.3 && r.xy[1] > 1000, JSON.stringify(r.xy)]);
  checks.push(['Math CH1−CH2: แรงดันคร่อม R Vpp ≈ 24.4 V, 8.64 Vrms 50 Hz (FFT และโหมดเลื่อนตรงกัน)', Math.abs(r.math[0] - 24.42) < 0.2 && Math.abs(r.math[1] - 8.63) < 0.08 && r.math[2] === 50 && Math.abs(r.math[3] - 50) < 0.2 && Math.abs(r.math[4] - 8.63) < 0.08 && Math.abs(r.math[5] - 24.42) < 0.2, JSON.stringify(r.math.map(x => +x.toFixed(3)))]);
  checks.push(['เคอร์เซอร์: Δt = 20 ms (1/Δt = 50 Hz), แรงดัน A 25 V B 5 V ΔV −20 V', Math.abs(r.cur[0] - 0.02) < 1e-9 && Math.abs(r.cur[1] - 50) < 1e-6 && r.cur[2] === 25 && r.cur[3] === 5 && r.cur[4] === -20, JSON.stringify(r.cur)]);
  checks.push(['โพรบ: ×1 อ่าน 3.33 V (โหลด 1 MΩ), ×10 อ่าน 4.76 V; Single รอทริกแล้วจับขั้นบันได + STOP', r.probe[0] === true && r.probe[1] === true && r.probe[2] && r.probe[3] === false && Math.abs(r.probe[4] - 3.33) < 0.02 && Math.abs(r.probe[5]) < 0.05 && Math.abs(r.probe[6] - 4.75) < 0.03, JSON.stringify(r.probe)]);
  checks.push(['ทริก Normal (โหมดเลื่อน): ค้างพัลส์ 0.5 s ที่ 1 ช่องจากซ้าย', r.norm[0] && r.norm[1] < 0.05 && Math.abs(r.norm[2] - 4.75) < 0.03 && r.norm[3] < 0.05, JSON.stringify(r.norm)]);
  checks.push(['โพรบ: วัด 322 Vpk ด้วย ×1 เตือนเกินพิกัด, ×10 ไม่เตือน', r.prwarn[0] && !r.prwarn[1], JSON.stringify(r.prwarn)]);
  // ลาก/หมุนอุปกรณ์ด้วยเมาส์จริง: สายไฟตามไป วงจรยังต่ออยู่ · Alt+ลาก = ถอดสาย · ขั้วชนกันตรง ๆ ได้สายเชื่อมอัตโนมัติ
  await page.setViewportSize({width:1400, height:900});
  await page.evaluate(() => window.__sim.load('series')); await page.waitForTimeout(200);
  const g2c = (gx, gy) => page.evaluate(([gx, gy]) => { const cv = document.querySelector('canvas'), q = cv.getBoundingClientRect();
    const a = s2g({clientX:q.left, clientY:q.top}), b = s2g({clientX:q.left + 100, clientY:q.top + 100});
    return [q.left + (gx - a[0])*100/(b[0] - a[0]), q.top + (gy - a[1])*100/(b[1] - a[1])]; }, [gx, gy]);
  const IA = () => page.evaluate(() => { window.__sim.solveNow(); return window.__sim.RES.comp[window.__sim.find('A1').id].Ir; });
  const dragTo = async (a, b, alt) => { const [x, y] = await g2c(...a), [x2, y2] = await g2c(...b); if (alt) await page.keyboard.down('Alt');
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x2, y2, {steps:5}); await page.mouse.up(); if (alt) await page.keyboard.up('Alt'); };
  const mv = [];
  await dragTo([5, 2], [5, 4]); mv.push(await IA());
  { const [x, y] = await g2c(9, 2); await page.mouse.click(x, y); await page.keyboard.press('r'); } mv.push(await IA());
  await dragTo([9, 2], [9, 8], true); mv.push(await IA());
  await page.keyboard.press('Control+z'); mv.push(await IA());
  mv.push(await page.evaluate(() => { const s = window.__sim;
    s.load({comps:[{id:1, t:'bat', x:2, y:3, r:1, V:10, n:'B1'}, {id:2, t:'res', x:3, y:2, R:10, n:'R1'}, {id:3, t:'res', x:3, y:4, R:10, n:'R2'}], wires:[{x1:4, y1:2, x2:4, y2:4}], nid:4});
    const c = s.find('R1'), F = followInit(c); c.x = 5; c.y = 0; followApply(c, F); s.solveNow(); return s.RES.comp[2].Ir; }));
  mv.push(await page.evaluate(() => { view.z = 0.4; setPinTol({pointerType:'mouse'}); const h = hitPin(2.35, 2); view.z = 1; return !!h && h.x === 2; }));
  checks.push(['ย้าย/หมุนอุปกรณ์ สายไฟตามไป (0.25 A คงเดิม), Alt+ลาก ถอดสาย, ย้อนกลับได้, ขั้วชนกันได้สายเชื่อม, ซูมออกยังจับขั้วได้',
    Math.abs(mv[0] - 0.25) < 0.002 && Math.abs(mv[1] - 0.25) < 0.002 && mv[2] < 1e-3 && Math.abs(mv[3] - 0.25) < 0.002 && Math.abs(mv[4] - 0.5) < 0.002 && mv[5] === true, JSON.stringify(mv.map(v => typeof v === 'number' ? +v.toFixed(4) : v))]);
  // ลากสายผ่านมุม/จุดต่อของสายอื่นกลางเส้น → ไม่ต่อกัน; ปลายสายตกกลางสายอื่น → ต่อ (T)
  // วงจร: B1 10 V → R1 100 Ω ปิดวงจรเอง และสายแนวตั้งของ B2 มีจุดหักที่ y = 6 — สายใหม่แนวนอน y = 6 ผ่านทั้งสองจุดหัก
  await page.evaluate(() => { window.__sim.load({comps:[{id:1, t:'bat', x:4, y:3, r:1, V:10, n:'B1'}, {id:2, t:'res', x:4, y:9, r:1, R:100, Pr:5, n:'R1'}, {id:3, t:'bat', x:8, y:3, r:1, V:5, n:'B2'}, {id:4, t:'res', x:8, y:9, r:1, R:100, Pr:5, n:'R2'}],
    wires:[{x1:4, y1:4, x2:4, y2:6}, {x1:4, y1:6, x2:4, y2:8}, {x1:8, y1:4, x2:8, y2:6}, {x1:8, y1:6, x2:8, y2:8}, {x1:4, y1:10, x2:4, y2:12}, {x1:4, y1:12, x2:3, y2:12}, {x1:3, y1:12, x2:3, y2:2}, {x1:3, y1:2, x2:4, y2:2},
      {x1:8, y1:10, x2:8, y2:12}, {x1:8, y1:12, x2:9, y2:12}, {x1:9, y1:12, x2:9, y2:2}, {x1:9, y1:2, x2:8, y2:2}], nid:5}); });
  await page.waitForTimeout(100);
  const IR = () => page.evaluate(() => { window.__sim.solveNow(); const R = window.__sim.RES.comp; return [R[2].Ir, R[4].Ir]; });
  const cr = [await IR()];
  await page.keyboard.press('w'); await dragTo([2, 6], [10, 6]); cr.push(await IR());
  cr.push(await page.evaluate(() => window.__sim.S.wires.filter(w => w.y1 === 6 && w.y2 === 6).length));
  await dragTo([6, 1], [6, 6]); cr.push(await page.evaluate(() => window.__sim.S.wires.filter(w => w.y1 === 6 && w.y2 === 6).length));
  await page.keyboard.press('Escape');
  checks.push(['ลากสายผ่านจุดหักของสายอื่นไม่ต่อกัน (กระแส R1/R2 เท่าเดิม), ปลายสายตกกลางสาย → แยกเป็นจุดต่อ T',
    Math.abs(cr[0][0] - 0.1) < 0.002 && Math.abs(cr[0][1] - 0.05) < 0.002 && Math.abs(cr[1][0] - 0.1) < 0.002 && Math.abs(cr[1][1] - 0.05) < 0.002 && cr[2] === 1 && cr[3] === 2, JSON.stringify(cr)]);
  for (const md of ['lad', 'txt']){ const e = r['elev_' + md];
    checks.push([`ลิฟต์ 3 ชั้น (${md === 'lad' ? 'แลดเดอร์' : 'ข้อความ'}): ขึ้นไปชั้น 3 แวะชั้น 2 ที่เรียกระหว่างทาง (ประตูเปิด) แล้วลงชั้น 1`,
      e[0] && Math.abs(e[1] - 1.5) < 0.07 && e[2] && e[3] && e[4] && Math.abs(e[5] - 3) < 0.07 && e[6] && Math.abs(e[7]) < 0.07 && e[8] && e[9], JSON.stringify(e.map(v => typeof v === 'number' ? +v.toFixed(2) : v))]); }
  for (const md of ['lad', 'txt']) checks.push([`เซนเซอร์อุตสาหกรรม (${md === 'lad' ? 'แลดเดอร์' : 'ข้อความ'}): โฟลว์/ความดัน (ดิฟเฟอเรนเชียล)/ม่านแสง/แก๊ส/อัลตราโซนิก/เทอร์โมสตัท/คาปาซิทีฟ`,
    JSON.stringify(r['ind_' + md]) === JSON.stringify(['1011','1011','1111','0011','0011','1011','0100','0101','1010','1001','1000']), JSON.stringify(r['ind_' + md])]);
  checks.push(['RS-485 (MAX485): มาสเตอร์ส่ง P=60 → สเลฟรับ, หมุน pot 20% → LED หรี่ลง, บอดไม่ตรง → อ่านไม่ออก',
    r.c485[0] === null && r.c485[1] && r.c485[3] && r.c485[4] < r.c485[2] && !r.c485[5], JSON.stringify(r.c485)]);
  checks.push(['LoRa (E32): 1.5 km รับได้ (RSSI ≈ −110 dBm), 9 km ที่ SF9 ขาด, เปลี่ยนเป็น SF12 → รับได้อีกครั้ง',
    JSON.stringify(r.clora) === JSON.stringify([true, true, -110, true, false, true, true]), JSON.stringify(r.clora)]);
  checks.push(['RS-232 (MAX3232): บอร์ดทักทายเทอร์มินัล, สั่ง ON/OFF ได้, บอดเทอร์มินัลไม่ตรง → คำสั่งไม่ผ่าน',
    JSON.stringify(r.c232) === JSON.stringify([true, 1, true, 0, 0]), JSON.stringify(r.c232)]);
  for (const md of ['lad', 'txt']){ const e = r['mb_' + md];
    checks.push([`Modbus RTU (${md === 'lad' ? 'แลดเดอร์' : 'ข้อความ'}): PLC อ่าน pot 75% → D0 = 767, H1 + coil 0 ติด, D8 → PWM; pot 30% → D0 = 307 ดับ + LED หรี่; ปุ่ม → coil 1; บอดสเลฟไม่ตรง → CRC ผิด/timeout`,
      e[0] === 767 && e[1] === 767 && e[2] && e[3] && e[5] === 307 && e[6] && e[7] && e[8] && e[9] && e[10] && e[11] && e[12], JSON.stringify(e)]); }
  checks.push(['PLC: D3 := (AI0 + 10)*2 − D1/4 = 60, Q0 := D3 >= 60 · CRC Modbus ของ 01 03 00 00 00 01 = 84 0A',
    JSON.stringify(r.mbexpr) === '[0,60,1]' && r.crc === '01 03 00 00 00 01 84 0A', JSON.stringify([r.mbexpr, r.crc])]);
  for (const md of ['lad', 'txt']) checks.push([`HMI ↔ PLC Modbus RTU (${md === 'lad' ? 'แลดเดอร์' : 'ข้อความ'}): อ่านไฟ/ค่า D5 = 1234, START → M2 = 1, STOP → M2 = 0, ID ผิด → timeout + เตือน`,
    JSON.stringify(r['hmb_' + md]) === JSON.stringify([true, 1, 1234, 1, 1, 0, 0, true, true]), JSON.stringify(r['hmb_' + md])]);
  checks.push(['PLC สเลฟ: อ่านคอยล์ 40 → ข้อยกเว้น 02 (0x81), เขียน holding 3 = 500 → D3', JSON.stringify(r.mbex) === '[2,129,0,500]', JSON.stringify(r.mbex)]);
  for (const md of ['lad', 'txt']) checks.push([`PLC 2 พอร์ต (${md === 'lad' ? 'แลดเดอร์' : 'ข้อความ'}): #1 มาสเตอร์อ่าน Arduino + #2 สเลฟให้ HMI พร้อมกัน, ปุ่ม HMI → LED Arduino, บอดพอร์ต #2 ผิด → HMI timeout แต่ #1 ยังปกติ`,
    JSON.stringify(r['p2_' + md]) === JSON.stringify([767, true, true, 767, 1, 1, true, true, 307, 0, true, true]), JSON.stringify(r['p2_' + md])]);
  for (const md of ['lad', 'txt']) checks.push([`Modbus TCP (${md === 'lad' ? 'แลดเดอร์' : 'ข้อความ'}): S1 ที่ PLC2 → H1 ที่ PLC1, ตัวนับ D0 ถึง HMI, ปุ่ม HMI → PLC1 → PLC2 ไฟ H2, ซับเน็ตผิด/IP ซ้ำ/ไม่มีลิงก์ แจ้งเตือน`,
    JSON.stringify(r['tcp_' + md]) === JSON.stringify([0, true, true, 1, 1, 1, 1, 0, true, true, true]), JSON.stringify(r['tcp_' + md])]);
  checks.push(['Modbus TCP: MBAP ของ TID 7 อ่าน holding 0–3 = 00 07 00 00 00 06 01 03 00 00 00 04', r.mbap === '00 07 00 00 00 06 01 03 00 00 00 04', r.mbap]);
  checks.push(['บัส RS-485 วัดแรงดันได้: ว่าง A−B ≈ 0.21 V (ไบแอส 680 Ω), A−GND ≈ 2.6 V; ขณะส่ง A−B ≈ 2.8 V',
    r.busV[0] && r.busV[1] && Math.abs(r.busV[0][0] - 0.21) < 0.05 && Math.abs(r.busV[0][1] - 2.6) < 0.2 && r.busV[1][0] > 2, JSON.stringify(r.busV)]);
  checks.push(['ESP32 Wi-Fi + Modbus TCP: ได้ IP/RSSI −55, pot 30% → D10 ≈ 1228, 90% → H1 + LED บอร์ด, ปุ่ม → M5, ไกล 500 m → หลุด, กลับ 15 m → ต่อใหม่, รหัสผิด → WL_CONNECT_FAILED',
    JSON.stringify(r.wifi_txt) === JSON.stringify([null, true, true, 0, true, 1, 1, 1, 1, 0, 6, true, 3, true, 4, 'รหัสผ่าน Wi-Fi ไม่ถูกต้อง']), JSON.stringify(r.wifi_txt)]);
  checks.push(['ESP32 Wi-Fi + Modbus TCP (PLC แบบแลดเดอร์): ผลเหมือนกัน', JSON.stringify(r.wifi_lad) === JSON.stringify(r.wifi_txt.slice(0, 14)), JSON.stringify(r.wifi_lad)]);
  checks.push(['สโคปจับเฟรม UART บนบัส RS-485: ถอดรหัส "P=60⏎" (50 3D 36 30 0A), บิต 104 µs, A/B สลับกัน, Auto Set → 1 ms/div',
    JSON.stringify(r.sbus) === JSON.stringify(['P=60⏎', '50 3D 36 30 0A', 104, true, true, true, 0.001]), JSON.stringify(r.sbus)]);
  checks.push(['สโคปวัดสัญญาณจริง: เซอร์โว 50 Hz ดิวตี้ 7.5% 3.3 V · DHT22 02 58 00 FA 54 (0–5 V) · ECHO HC-SR04 ≈ 5800 µs (100 cm) · RS-232 ±5.1 V · LoRa TXD 0–3.3 V',
    JSON.stringify(r.sigs) === JSON.stringify({servo:[50, 0.075, 3.3], dht:['02 58 00 FA 54', 4.9, 0], echo:['HC-SR04 ECHO', 5800], r232:[5.1, -5.1], lora:['RF2', 3.3, 0]}), JSON.stringify(r.sigs)]);
  const tsr = await page.evaluate(() => { const s = __sim, o = {}, I = n => s.RES.comp[s.find(n).id].Ir;
    // จุดเสียเปลี่ยนผลจำลองจริง
    s.load('series'); o.base = I('H1');
    s.find('H1').hf = 'open'; s.solveNow(); o.open = I('H2'); { const p = pinsOf(s.find('H1')); o.vh = Math.abs(s.probe({x:p[0][0], y:p[0][1]}, {x:p[1][0], y:p[1][1]}, 'v').dc); }
    delete s.find('H1').hf; s.solveNow(); o.back = I('H1');
    s.S.wires[0].hf = 'hiR'; s.solveNow(); o.hiR = I('H1'); delete s.S.wires[0].hf;
    s.load('dol'); const K = s.S.comps.find(c => c.t === 'k3'); K.hf = 'weld'; s.solveNow(); s.run(3); o.weld = s.find('M1')._run;
    s.load('dol'); s.find('K1').hf = 'open'; s.solveNow(); const st = s.find('START'); st._pr = true; s.poke(); s.run(0.3); st._pr = false; s.poke(); s.run(1);
    o.coil = [!!s.find('K1')._on, s.find('M1')._run];
    // สุ่ม → ชี้ผิด → ชี้ถูก → ครบ
    s.load('dol'); o.n = s.ts.start(2, 11); o.f = s.ts.faults().length; o.card = !document.querySelector('#task').hidden;
    const pt = x => x.t ? (() => { const p = pinsOf(x); return isTwo(x) ? [(p[0][0] + p[1][0])/2, (p[0][1] + p[1][1])/2] : (b => [(b[0] + b[2])/2, (b[1] + b[3])/2])(compBox(x)); })() : [(x.x1 + x.x2)/2, (x.y1 + x.y2)/2];
    const ok = s.S.comps.find(c => !c.hf && isTwo(c) && hitComp(...pt(c)) === c); o.wrong = s.ts.tap(...pt(ok));
    o.hits = []; for (let k = 0; k < 2; k++){ const f = s.S.comps.find(c => c.hf) || s.S.wires.find(w => w.hf); const q = pt(f); const h = hitComp(...q); o.hits.push(s.ts.tap(...q)); }
    o.done = [s.ts.st.done, s.ts.st.wrong, s.ts.faults().length, document.querySelector('#task').textContent.includes('คะแนน 90/100')];
    // ครูวางเอง → แชร์ → เปิดแล้วเข้าโหมดเอง
    s.load('series'); s.ts.teach(); const h1 = pt(s.find('H1')); s.ts.tap(...h1); o.teach = s.ts.faults(); s.ts.act('tsgo');
    const code = JSON.stringify(JSON.parse(ser())); s.load('mixed'); o.off = s.ts.st.on; s.load(JSON.parse(code)); o.shared = [s.ts.st.on, s.ts.st.n, s.ts.st.mode, I('H2') < 1e-6];
    s.ts.act('tsx'); s.load('series'); o.clean = [s.ts.st.on, s.ts.faults().length];
    return o; });
  checks.push(['หาจุดเสีย: หลอดขาด → 0 A แรงดันคร่อมหลอดที่ขาด = 12 V เต็ม, ซ่อมคืน 0.25 A, จุดต่อหลวม → กระแสลด, คอนแทกเตอร์เชื่อมติด → มอเตอร์หมุนเอง, คอยล์ขาด → กด START ไม่ติด',
    tsr.base > 0.24 && tsr.open < 1e-6 && Math.abs(tsr.vh - 12) < 0.05 && Math.abs(tsr.back - tsr.base) < 1e-6 && tsr.hiR > 0.08 && tsr.hiR < 0.2 && tsr.weld === true && tsr.coil[0] === false && tsr.coil[1] === false,
    JSON.stringify([tsr.base, tsr.open, tsr.vh, tsr.back, tsr.hiR, tsr.weld, tsr.coil])]);
  checks.push(['หาจุดเสีย: สุ่ม 2 จุด → การ์ด, ชี้ผิด −10, ชี้ถูก 2 ครั้ง → ครบ คะแนน 90 · ครูวางเอง → แชร์ → เปิดแล้วเข้าโหมดหาจุดเสียเอง',
    tsr.n === 2 && tsr.f === 2 && tsr.card && tsr.wrong === false && JSON.stringify(tsr.hits) === '[true,true]' && JSON.stringify(tsr.done) === '[true,1,0,true]'
    && JSON.stringify(tsr.teach) === '[["H1","open"]]' && tsr.off === false && JSON.stringify(tsr.shared) === '[true,1,"play",true]' && JSON.stringify(tsr.clean) === '[false,0]',
    JSON.stringify(tsr)]);
  const drv = await page.evaluate(() => { const s = __sim, o = {}, R = n => s.RES.comp[s.find(n).id], f = x => +(+x).toFixed(3);
    s.load(s.EX.l298dc.f()); s.solveNow(); s.run(3); const M = s.find('M1');
    o.a = [f(R('M1').v.d), f(M._sp), M._dir, s.find('MD1')._du[0]]; s.find('RV1').pos = 30; s.solveNow(); s.run(3); o.b = [f(R('M1').v.d), f(M._sp)];
    s.find('S1').on = true; s.solveNow(); s.run(3); o.c = [f(R('M1').v.d), M._dir]; o.ser = s.find('U1')._vm.serial.includes('ถอยหลัง');
    s.find('MD1').reg5 = false; s.solveNow(); s.run(0.5); o.nov = [f(R('M1').v.d), s.find('MD1')._pw, warnList().some(w => /ไม่มีไฟเลี้ยงลอจิก/.test(w[1]))];
    s.load(s.EX.stepper.f()); s.solveNow(); const st = s.find('M1'); s.run(1.7); o.s1 = [f(stepDeg(st)), st._nst, st._miss || 0, (R('M1').ic || []).map(f)];
    s.run(2.5); o.s2 = f(stepDeg(st));
    const U = s.find('U1'); U.code = U.code.replace('setSpeed(10)', 'setSpeed(30)'); delete U._vm; st._e = 0; st._nst = 0; st._miss = 0; s.solveNow(); s.run(2);
    o.s3 = [f(stepDeg(st)), st._miss, warnList().some(w => /สเต็ปหลุด/.test(w[1]))];
    s.load(s.EX.dcdc.f()); s.solveNow(); s.run(0.5); o.d = ['PS1','PS2'].map(n => [f(R(n).vout), f(R(n).iout), f(R(n).iin)]);
    s.find('B1').V = 6; s.solveNow(); s.run(0.3); o.dlow = [f(R('PS1').vout), warnList().some(w => /บักต้องการไฟเข้า/.test(w[1]))];
    s.find('B2').V = 1.5; s.solveNow(); s.run(0.3); o.blow = [f(R('PS2').vout), !!s.find('PS2')._sw];
    s.find('RL2').R = 2; s.find('B2').V = 3.7; s.solveNow(); s.run(0.2); o.ocp = [(s.find('PS2')._ocp || 0) > simT, f(R('PS2').vout)];
    return o; });
  checks.push(['L298N: pot 70% → มอเตอร์ ≈ 7.3 V (PWM 0.7), pot 30% → ≈ 2.9 V ช้าลง, S1 → กลับทิศ −2.9 V, ถอดจัมเปอร์ 5V → มอเตอร์หยุด + เตือน',
    Math.abs(drv.a[0] - 7.3) < 0.4 && Math.abs(drv.a[3] - 0.698) < 0.01 && drv.a[2] === 1 && Math.abs(drv.b[0] - 2.9) < 0.3 && drv.b[1] < drv.a[1]*0.6
    && drv.c[0] < -2.5 && drv.c[1] === -1 && drv.ser && Math.abs(drv.nov[0]) < 0.05 && drv.nov[1] === false && drv.nov[2], JSON.stringify([drv.a, drv.b, drv.c, drv.nov])]);
  checks.push(['สเต็ปเปอร์ 28BYJ-48 + ULN2003: step(512) ที่ 10 rpm → 90° ใน ≈ 1.5 s ไม่หลุด แล้วกลับ 0°, ขด 2 เฟส ≈ 84 mA · setSpeed(30) → สเต็ปหลุด ไม่หมุน + เตือน',
    Math.abs(drv.s1[0] - 90) < 1 && drv.s1[1] === 512 && drv.s1[2] === 0 && drv.s1[3].filter(x => Math.abs(x - 0.084) < 0.005).length === 2 && Math.abs(drv.s2) < 1
    && Math.abs(drv.s3[0]) < 5 && drv.s3[1] > 50 && drv.s3[2], JSON.stringify([drv.s1, drv.s2, drv.s3])]);
  checks.push(['DC-DC: บัก 12 → 5 V 0.5 A กินไฟเข้า ≈ 0.24 A, บูสต์ 3.7 → 12 V 0.5 A กินไฟเข้า ≈ 1.8 A, บักไฟเข้า 6 V → 4.5 V + เตือน, บูสต์ไฟเข้าต่ำกว่า vmin → ไม่สวิตช์, ลัดวงจร → ตัด',
    Math.abs(drv.d[0][0] - 5) < 0.05 && Math.abs(drv.d[0][2] - 0.24) < 0.01 && Math.abs(drv.d[1][0] - 12) < 0.1 && Math.abs(drv.d[1][2] - 1.8) < 0.05
    && Math.abs(drv.dlow[0] - 4.5) < 0.1 && drv.dlow[1] && drv.blow[1] === false && drv.blow[0] < 1.5 && drv.ocp[0], JSON.stringify([drv.d, drv.dlow, drv.blow, drv.ocp])]);
  const tcc = await page.evaluate(() => { const s = __sim, o = {}, R = n => s.RES.comp[s.find(n).id], f = x => +(+x).toPrecision(4);
    s.load('selectivity'); s.solveNow(); s.run(1); o.open = !document.querySelector('#tccwin').hidden && !!document.querySelector('#tccv');
    o.isc = f(s.tcc.isc()); o.pairs = s.tcc.pairs(); o.sel = o.pairs.map(([a, b]) => s.tcc.sel(a, b, s.tcc.isc()).ok);
    o.t = [f(s.tcc.time('F2', 32)), f(s.tcc.time('F2', 200)), f(s.tcc.time('F2', 17)), s.tcc.time('F2', 18) === Infinity];
    s.find('S1').on = true; s.solveNow(); o.If = f(R('S1').Ir); s.run(0.3);
    o.sc = [s.find('F2').on, !!s.find('FU1')._blown, s.find('F3').on, f(R('H1').Ir)];
    s.load('selectivity'); const M = s.find('FU1'); M.t = 'mcb'; M.In = 63; M.curve = 'C'; M.on = true; delete M.inst; delete M.tc; s.solveNow(); s.run(0.5);
    const q = s.tcc.sel('FU1', 'F2', s.tcc.isc()); o.ns = [q.ok, Math.round(q.Is), q.tie];
    s.find('S1').on = true; s.solveNow(); s.run(0.3); o.ns2 = [s.find('F2').on, s.find('FU1').on];
    M.im = 10; M.sd = 0.1; M.In = 250; M.on = true; s.find('F2').on = true; s.find('F2')._trip = false; s.solveNow(); s.run(0.5); o.sd = [s.find('F2').on, M.on, s.tcc.sel('FU1', 'F2', s.tcc.isc()).ok];
    s.load('selectivity'); const H = s.find('ฮีตเตอร์'); H.R = 230/32; H.Pr = 1e5; s.solveNow(); const t0 = simT;
    for (let i = 0; i < 400 && s.find('F2').on; i++) s.step(0.05); o.ovl = [f(simT - t0), f(s.tcc.time('F2', s.find('F2')._ti))];
    document.querySelector('#tccwin [data-tcb="x"]').click(); o.closed = document.querySelector('#tccwin').hidden;
    return o; });
  checks.push(['ประสานการป้องกัน (TCC): ฟิวส์ gG 100 A → C16/C10 เลือกตัดได้ถึง Isc 1.79 kA, ลัดวงจร 1.38 kA → เฉพาะ F2 ตัด (H1 ยังติด) · เมน MCB C63 → ตัดพร้อมกันที่ ≈ 630 A · MCCB หน่วง 0.1 s → เลือกตัดได้ · โหลดเกิน 2 × In → ตัด ≈ 10 s ตรงกราฟ',
    tcc.open && Math.abs(tcc.isc - 1793) < 20 && JSON.stringify(tcc.pairs) === '[["FU1","F2"],["FU1","F3"]]' && tcc.sel.every(Boolean) && Math.abs(tcc.t[0] - 10) < 0.1 && tcc.t[1] === 0.01 && !isFinite(tcc.t[2]) && tcc.t[3]
    && Math.abs(tcc.If - 1375) < 40 && JSON.stringify(tcc.sc.slice(0, 3)) === '[false,false,true]' && tcc.sc[3] > 0.4
    && tcc.ns[0] === false && Math.abs(tcc.ns[1] - 630) < 15 && tcc.ns[2] && JSON.stringify(tcc.ns2) === '[false,false]' && JSON.stringify(tcc.sd) === '[false,true,true]'
    && Math.abs(tcc.ovl[0] - tcc.ovl[1]) < 0.15 && Math.abs(tcc.ovl[0] - 10.3) < 0.5 && tcc.closed, JSON.stringify(tcc)]);
  const thy = await page.evaluate(() => { const s = __sim, o = {}, R = n => s.RES.comp[s.find(n).id], f = x => +(+x).toPrecision(4);
    s.load('dimmer'); s.solveNow(); s.run(0.5); const Q = s.find('Q1'); o.trans = s.RES.trans;
    o.sw = [5, 30, 50, 70, 90].map(p => { s.find('RV1').pos = p; s.solveNow(); s.run(0.4); const a = Q._fa*Math.PI/180;
      return [p, f(Q._fa), f(R('H1').P), f(R('H1').Vr), f(230*Math.sqrt(Math.max(0, 1 - a/Math.PI + Math.sin(2*a)/(2*Math.PI)))), !!R('Q1').on]; });
    s.load('scrlatch'); s.solveNow(); s.run(0.2); o.l = [f(R('H1').Ir)];
    s.find('S1')._pr = true; s.poke(); s.run(0.2); o.l.push(f(R('H1').Ir)); s.find('S1')._pr = false; s.poke(); s.run(0.3); o.l.push(f(R('H1').Ir));
    s.find('S2')._pr = true; s.poke(); s.run(0.2); s.find('S2')._pr = false; s.poke(); s.run(0.3); o.l.push(f(R('H1').Ir));
    s.find('H1').P = 0.12; s.find('S1')._pr = true; s.poke(); s.run(0.2); s.find('S1')._pr = false; s.poke(); s.run(0.3); o.l.push(f(R('H1').Ir));   // 10 mA < Ih 20 mA → ไม่สลัก
    return o; });
  checks.push(['TRIAC + DIAC หรี่ไฟ (ตามเวลา): RV1 5/30/50/70% → α ≈ 25/72/104/144° หลอด 97/70/35/5 W, แรงดันหลอดตรงสูตร √(1 − α/π + sin2α/2π) ± 3%, 90% → ไม่จุดชนวน · SCR สลัก DC: กด S1 → 229 mA ค้างหลังปล่อย, S2 ตัด → ดับ, โหลด 10 mA < Ih → ไม่สลัก',
    thy.trans && thy.sw.slice(0, 4).every((r, i) => r[5] && Math.abs(r[1] - [25, 72, 104, 144][i]) < 10 && Math.abs(r[3] - r[4]) < 0.03*230) && thy.sw[0][2] > 95 && thy.sw[3][2] < 10
    && thy.sw[1][1] < thy.sw[2][1] && thy.sw[4][2] < 0.1 && !thy.sw[4][5]
    && thy.l[0] < 1e-6 && Math.abs(thy.l[1] - 0.229) < 0.005 && Math.abs(thy.l[2] - 0.229) < 0.005 && thy.l[3] < 1e-6 && thy.l[4] < 1e-6, JSON.stringify(thy)]);
  const mq = await page.evaluate(() => { const s = __sim, o = {}, B = () => s.mqtt.broker('MQ1'), U = () => s.find('U1'), P = () => s.find('PLC1');
    s.load('mqtt'); s.solveNow(); s.run(5);
    o.top = Object.fromEntries(Object.entries(B().top).map(([k, e]) => [k, e.p])); o.cl = Object.keys(B().cl).sort(); o.D0 = P()._img.D[0]; o.Q0 = P()._img.Q[0];
    o.lint = s.codeLint(U().code, U()).length;
    s.find('DHT1').temp = 35; s.run(3); o.hot = [P()._img.D[0], P()._img.Q[0], B().top['farm/fan'].p, s.RES.comp[s.find('H1').id].P > 1];
    s.mqtt.act('MQ1', 'sw', 3); s.run(0.3); o.led = [U()._vm.pins[2].v];
    U().wdist = 500; s.run(4); o.lost = U()._vm.mqtt.st; s.mqtt.act('MQ1', 'sw', 3); o.ret = B().ret['farm/pump'];
    U().wdist = 15; s.run(10); o.back = [U()._vm.mqtt.st, U()._vm.pins[2].v];
    o.match = [s.mqtt.match('farm/+', 'farm/temp'), s.mqtt.match('farm/+', 'farm/a/b'), s.mqtt.match('farm/#', 'farm/a/b'), s.mqtt.match('+/temp', 'farm/hum')].map(Number).join('');
    s.find('MQ1').user = 'farm'; s.find('MQ1').pass = 'x'; delete U()._vm; s.run(8); o.auth = [U()._vm.mqtt.st, /state=4/.test(U()._vm.serial)];
    return o; });
  checks.push(['MQTT: ESP32 + DHT22 → โบรกเกอร์ (farm/temp 25.0, hum 60) → PLC D0 = 250, ร้อน 35 °C → Q0 + farm/fan = 1, แดชบอร์ดสั่งปั๊ม → LED, Wi-Fi หลุด → state −2 แล้ว retain OFF ได้หลังต่อใหม่, + / # ถูก, รหัสผ่านผิด → state 4, โค้ดไม่มีคำเตือน',
    mq.top['farm/temp'] === '25.0' && mq.top['farm/hum'] === '60' && mq.cl.join() === 'PLC-PLC1,esp32-farm' && mq.D0 === 250 && mq.Q0 === 0 && mq.lint === 0
    && mq.hot[0] === 350 && mq.hot[1] === 1 && mq.hot[2] === '1' && mq.hot[3] && mq.led[0] === 1 && mq.lost < 0 && mq.ret === 'OFF' && mq.back[0] === 0 && mq.back[1] === 0
    && mq.match === '1010' && mq.auth[0] === 4 && mq.auth[1], JSON.stringify(mq)]);
  const pw = await page.evaluate(() => { const s = __sim, o = {}, R = n => s.RES.comp[s.find(n).id], f = x => +(+x).toPrecision(4), W = re => warnList().filter(w => re.test(w[1])).length;
    const start = () => { s.find('START')._pr = true; s.poke(); s.run(0.3); s.find('START')._pr = false; s.poke(); };
    s.load('mpanel'); s.solveNow(); s.run(1); o.r1 = [s.find('R1')._st, !!s.find('R1')._ok, warnList().length]; start(); s.run(4);
    o.run = [!!s.find('M1')._run, f(R('Q1').I), f(R('CT1').Is), f(R('A1').Ir*s.find('A1').k)];
    s.find('F2').on = false; s.poke(); s.run(1); o.loss = [s.find('R1')._st, !!s.find('R1')._ok, f(R('Q1').I), R('H2').P > 1, W(/เฟสขาด/)];
    s.find('F2').on = true; s.poke(); s.run(1); start(); s.run(3); o.re = f(R('Q1').I);
    s.find('S9').on = false; s.poke(); s.run(0.2); o.open = [f(R('CT1').Vs), W(/ขั้วทุติยภูมิเปิดวงจร/)]; s.find('S9').on = true; s.poke(); s.run(0.2);
    s.find('Q1').Ir = 2; s.run(12); o.trip = [!!s.find('Q1')._trip, f(R('Q1').I), !!s.find('K1') ? 0 : 0];
    o.pt = [f(protTime({t:'mpcb', In:18, Ir:14.3, im:13, cls:10}, 7.2*14.3)), f(protTime({t:'mpcb', In:18, Ir:14.3, im:13, cls:10}, 240))];
    s.load('mpanel'); s.find('การไฟฟ้า').seq = -1; s.solveNow(); s.run(1); start(); s.run(1); o.seq = [s.find('R1')._st, !!s.find('R1')._ok, f(R('Q1').I)];
    s.load('tr3'); s.solveNow(); s.run(3); const T = R('TR1'); o.tr = [f(T.sh), f(Math.hypot(T.vw[0].r, T.vw[0].i)), W(/./)];
    for (const k of [1, 2, 3]) s.find('F' + k).on = false; s.poke(); s.run(0.2); o.un = [R('TR1').I1.map(f), f(R('TR1').I2[0]), f(R('TR1').In)];
    s.find('TR1').vg = 'Dyn1'; s.poke(); s.run(0.1); o.vg = [f(R('TR1').sh)]; s.find('TR1').vg = 'Yyn0'; s.poke(); s.run(0.1); o.vg.push(f(R('TR1').sh));
    s.load('cablecalc'); s.solveNow(); s.run(0.5); o.cab = ['W1', 'W2'].map(n => { const K = cableCheck(s.find(n)); return [f(K.Ib), f(K.vd), K.In, K.recA]; });
    o.cw = [W(/W2.*เกินพิกัดสาย/), W(/W2.*ไม่ได้รับการป้องกัน/), W(/W2: แรงดันตก/), W(/W1/)];
    return o; });
  checks.push(['ตู้ควบคุม: รีเลย์ป้องกันเฟสปกติ → START มอเตอร์ 14.2 A, CT 20/5 → 3.55 A (หน้าปัด ×4 = 14.2 A) · ปลด F2 → เฟสขาด K1 หลุด ไฟเตือนติด · ลำดับเฟสกลับ → สตาร์ทไม่ได้ · เปิดวงจร CT → ≈ 1.4 kV + เตือน · MPCB Ir 2 A → ทริป, 7.2 × Ir ≈ 10 s, 13 × In = 5 ms',
    pw.r1[0] === 'ok' && pw.r1[1] && pw.r1[2] === 0 && pw.run[0] && Math.abs(pw.run[1] - 14.2) < 0.3 && Math.abs(pw.run[2] - pw.run[1]/4) < 0.05 && Math.abs(pw.run[3] - pw.run[1]) < 0.2
    && pw.loss[0] === 'loss' && !pw.loss[1] && pw.loss[2] < 1e-3 && pw.loss[3] && pw.loss[4] > 0 && Math.abs(pw.re - 14.2) < 0.3
    && pw.open[0] > 1000 && pw.open[1] > 0 && pw.trip[0] && pw.trip[1] < 1e-3 && Math.abs(pw.pt[0] - 10) < 0.5 && pw.pt[1] <= 0.005
    && pw.seq[0] === 'seq' && !pw.seq[1] && pw.seq[2] < 1e-3, JSON.stringify(pw)]);
  checks.push(['หม้อแปลง Dyn11 22 kV/416 V: VX1 นำ VH1 30°, เฟส ≈ 239 V, โหลด 1 เฟส X1–X0 → กระแสปฐมภูมิไหลเฉพาะ H1/H2 (H3 ≈ 0), นิวทรัล = กระแสโหลด · Dyn1 −30°, Yyn0 ≈ 0° · สาย วสท.: W1 ผ่าน, W2 เตือนกระแสเกิน/ไม่ได้รับการป้องกัน/แรงดันตก (สาย 70 °C) → แนะนำ 10 mm²',
    Math.abs(pw.tr[0] - 30) < 2 && Math.abs(pw.tr[1] - 239) < 3 && pw.tr[2] === 0 && Math.abs(pw.un[0][0] - pw.un[0][1]) < 0.01 && pw.un[0][2] < 1e-3 && pw.un[0][0] > 0.2
    && Math.abs(pw.un[2] - pw.un[1]) < 0.1 && Math.abs(pw.vg[0] + 30) < 2 && Math.abs(pw.vg[1]) < 3
    && pw.cab[0][3] === 2.5 && Math.abs(pw.cab[0][1] - 1.84) < 0.05 && pw.cab[1][2] === 32 && pw.cab[1][3] === 10 && pw.cab[1][1] > 7.5 && pw.cw.slice(0, 3).every(x => x === 1) && pw.cw[3] === 0, JSON.stringify(pw)]);
  const ks = await page.evaluate(() => { const s = __sim, o = {};
    s.load('i2cspi'); s.run(2.2); const u = s.find('U1'), L = () => s.find('LCD1')._lcd.buf;
    o.ser = u._vm.serial.split('\n')[0]; o.lcd = L().map(r => r.trim()); const cap = s.scope('OSC1'); o.dec = cap && cap.uart ? [cap.uart.proto, cap.uart.text] : null;
    o.edge = cap && cap.ch[1] ? [cap.ch[1].min, cap.ch[1].max] : null;
    const so = COMM_HIST.find(e => e.key.c === s.find('TC1') && e.key.p === 'so'); o.spi = so && so.dec.hex;
    const R = bmpRaw({temp:128422/5120, pres:1006.5327}); o.bmp = [R.at, R.ap];
    s.find('BMP1').addr = 119; needSolve = true; s.run(1.2); o.nobmp = /T=nan/.test(u._vm.serial.split('\n').filter(Boolean).slice(-1)[0]);
    s.find('BMP1').addr = 104; needSolve = true; s.run(0.2); o.dup = warnList().some(x => /แอดเดรส I2C ซ้ำ 0x68/.test(x[1]));
    s.load('i2cspi'); s.find('TC1').open = true; s.find('IMU1').az = 0.5; s.run(1.5); o.open = L()[3].trim(); o.az = L()[2].trim();
    s.load('linealert'); s.run(3); const Q = () => (s.find('LINE1')._q || []).filter(m => m.at <= simT).map(m => m.text);
    o.boot = Q().slice(); s.find('DHT1').temp = 35; s.run(1); o.hot = Q().slice(-1)[0];
    const S1 = s.find('S1'); S1._pr = true; needSolve = true; s.run(0.5); S1._pr = false; needSolve = true; s.run(0.5); o.bell = Q().slice(-1)[0];
    s.find('DHT1').temp = 25; s.run(1); o.n = Q().length;
    s.find('LINE1').token = 'WRONG'; s.find('DHT1').temp = 35; s.run(1); o.e401 = [s.find('U1')._vm.httpLast.code, Q().length];
    s.find('LINE1').token = 'DEMO-TOKEN-1234'; s.find('AP1').inet = false; s.find('DHT1').temp = 25; s.run(1); s.find('DHT1').temp = 35; s.run(1);
    o.noinet = [s.find('U1')._vm.httpLast.code, warnList().some(x => /HTTP -1/.test(x[1]))];
    return o; });
  checks.push(['เซนเซอร์ I2C/SPI (i2cspi): Serial "T=28.00 P=1008.00 Az=9.81 TC=250.00", LCD 20×4 ครบ 4 แถว, สโคปถอดรหัส I2C, SPI MAX6675 = 1F 40, ค่าดิบ BMP280 ตาม datasheet (519888/415148), แอดเดรสผิด → nan, แอดเดรสซ้ำ → เตือน, TC ขาด → nan, az 0.5 g → 4.90 m/s²',
    ks.ser === 'T=28.00 P=1008.00 Az=9.81 TC=250.00' && ks.lcd[0] === 'T 28.0C P 1008.0' && ks.lcd[1] === 'ALT 43.8 m' && ks.lcd[3] === 'TC 250.00 C' && ks.dec && ks.dec[0] === 'I2C 100 kHz'
    && ks.edge && ks.edge[0] < 0.5 && ks.edge[1] > 4.5 && ks.spi === '1F 40' && Math.abs(ks.bmp[0] - 519888) <= 2 && Math.abs(ks.bmp[1] - 415148) <= 3 && ks.nobmp && ks.dup && ks.open === 'TC nan C' && ks.az === 'AZ 4.90 m/s2', JSON.stringify(ks).slice(0, 600)]);
  checks.push(['แจ้งเตือน LINE (linealert): เริ่มทำงาน → ข้อความเข้าโทรศัพท์, ร้อน 35 °C → "⚠️ อุณหภูมิสูง 35.0 °C", กดกริ่ง → 🔔, token ผิด → 401 ไม่มีข้อความ, เน็ตล่ม → −1 + เตือน',
    ks.boot.length === 1 && /เริ่มทำงาน/.test(ks.boot[0]) && ks.hot === '⚠️ อุณหภูมิสูง 35.0 °C' && /กดกริ่ง/.test(ks.bell) && ks.n === 4 && ks.e401[0] === 401 && ks.e401[1] === 4 && ks.noinet[0] === -1 && ks.noinet[1], JSON.stringify(ks).slice(600)]);
  const ls = await page.evaluate(() => { const s = __sim, o = {ex:{}, ls:{}};
    for (const id of ['pfcx', 'cablex', 'plcss', 'plctmr', 'plccnt', 'ardblink', 'ardbtn', 'ardpot']){ exStart(id); const a = exCheck(), n0 = S.comps.length; exStart(id, true); const t0 = simT; const c = exCheck(); o.ex[id] = [a[0], c[0], S.comps.length > 0 && simT === t0]; }
    EXCUR = null; exCard();
    const acts = {ohm:[null, null, null, () => { lsC('B1').V = 9; needSolve = true; }], pf:[null, null, null, () => { lsC('S1').on = true; commit(); }],
      sd:[null, () => { lsC('START')._pr = true; needSolve = true; s.run(0.3); lsC('START')._pr = false; needSolve = true; }, null, null, () => s.run(6)],
      earth:[null, () => { lsC('EQ1 TN-S').flt = 'L'; commit(); }, null, () => { lsC('EQ2 TT').flt = 'L'; commit(); }, null, null, () => { lsC('EQ3 TT+RCD').flt = 'L'; commit(); }]};
    for (const L of LESSONS){ lsStart(L.id); running = true; s.run(3); let ok = true, wrong = 0;
      for (let i = 0; i < L.steps.length && ok; i++){ const st = L.steps[i], a = (acts[L.id] || [])[i]; if (a) a(); s.run(0.5); lsPoll();
        if (st.q){ if (st.q.mc){ lsAns(st.q.ans === 0 ? 1 : 0); wrong += LS.ok ? 0 : 1; lsAns(st.q.ans); } else { const v = typeof st.q.ans === 'function' ? st.q.ans() : st.q.ans; lsAns(v*2 + 1); wrong += LS.ok ? 0 : 1; lsAns(+v.toPrecision(3)); } }
        ok = LS.ok && LS.i === i; lsAct('L:next'); }
      o.ls[L.id] = [ok, wrong, LS.on]; running = false; }
    return o; });
  checks.push(['แบบฝึกหัดใหม่ 8 ข้อ (แก้ PF, สาย วสท., PLC สตาร์ท-สต็อป/TON/CTU, Arduino กะพริบ/ปุ่มสลับ/pot→PWM): วงจรเริ่มต้นไม่ผ่าน เฉลยผ่าน ตรวจบนสำเนาแล้วคืนวงจรเดิม · บทเรียนทีละขั้น 4 เรื่อง (โอห์ม, PF, สตาร์-เดลต้า, สายดิน) เดินครบทุกขั้น คำตอบผิดไม่ผ่าน',
    Object.values(ls.ex).every(r => r[0] === false && r[1] === true && r[2]) && Object.keys(ls.ex).length === 8
    && Object.values(ls.ls).every(r => r[0] && !r[2]) && Object.values(ls.ls).every(r => r[1] > 0) && Object.keys(ls.ls).length === 4, JSON.stringify(ls)]);
  const lt = await page.evaluate(() => { const s = __sim, o = {}, f = n => s.find(n), R = n => s.RES.comp[f(n).id] || {};
    const sn = () => { const h = f('HY1'), b = f('BAT1'); return {h:+s.clock().toFixed(2), st:h._st, fl:h._fl || '', ppv:Math.round(h._ppv || 0), pb:Math.round(h._pb || 0), soc:+(+b.soc).toFixed(1), pm:Math.round(R('PM1').P || 0),
      fr:Math.round(R('ตู้เย็น').Vr || 0), air:Math.round(R('แอร์').Vr || 0)}; };
    // ใช้เองก่อน: เช้ามืดใช้แบตจนเหลือ 20%, กลางวันซื้อไฟ ≈ 0 + ชาร์จ, แบตเต็มแล้วขายคืน
    s.load('hybrid'); s.run(4); o.dawn = sn(); s.run(8); o.noon = sn(); s.run(12); o.aft = sn();
    // ไฟดับตอนกลางวัน → ไฟสำรอง, ไฟกลับ → รอ 5 s แล้วต่อกริด
    s.load('hybrid'); s.S.day.h0 = 11; s.run(3); f('การไฟฟ้า').out = true; s.run(0.3); o.out = sn(); s.run(2); o.out2 = sn();
    f('การไฟฟ้า').out = false; s.run(2); o.back2 = sn(); s.run(5); o.back7 = sn();
    // TOU: ชาร์จจากกริดช่วง Off-Peak, คายช่วง On-Peak
    s.load('hybrid'); s.S.day.on = false; s.S.day.h0 = 23; f('HY1').mode = 'tou'; s.solveNow(); s.run(2); o.night = sn(); s.S.day.h0 = 19; s.run(2); o.peak = sn();
    // ไฟดับ + แบตหมด → หยุดจ่ายไฟสำรอง
    s.load('hybrid'); s.S.day.on = false; s.S.day.h0 = 22; f('BAT1').soc = 3; s.solveNow(); s.run(1); f('การไฟฟ้า').out = true; s.run(3); o.low = sn();
    // มิเตอร์ TOU (ปิดอินเวอร์เตอร์ 06:00–18:00)
    s.load('hybrid'); f('HY1').on = false; s.solveNow(); s.run(36); const m = f('PM1'); o.tou = [+s.clock().toFixed(2), +(m._eon || 0).toFixed(2), +(m._eoff || 0).toFixed(2), +(m._dmax || 0).toFixed(2)];
    // ความร้อนมอเตอร์: ภาระ 130% คลาส B → PTC ตัด แล้วต่อใหม่เมื่อเย็นลง; สาย 1.5 mm² ร้อนเกิน 70 °C
    s.load('thermal'); const st = f('START'); st._pr = true; s.poke(); s.run(0.3); st._pr = false; s.poke();
    const th = () => { const mm = f('M1'); return [+(mm._th || 0).toFixed(1), !!mm._ptc, +Math.max(...(R('M1').ph || [0])).toFixed(1)]; };
    s.run(60); o.th60 = th(); s.run(45); o.th105 = th(); let rs = false; for (let k = 0; k < 120 && !rs; k++){ s.run(1); rs = !f('M1')._ptc; } o.reset = [rs, th()];
    let cm = 0; for (let k = 0; k < 240; k++){ s.run(1); cm = Math.max(cm, f('W1')._th || 0); } o.cab = +cm.toFixed(1);
    return o; });
  checks.push(['ไฮบริด ใช้เองก่อน: เช้ามืดแบตลงเหลือ 20%, กลางวันซื้อไฟ ≈ 0 + ชาร์จ, แบตเต็มแล้วขายคืน',
    lt.dawn.soc >= 19.5 && lt.dawn.soc <= 21 && Math.abs(lt.noon.pm) < 60 && lt.noon.pb < -1000 && lt.noon.ppv > 3500 && lt.aft.soc > 99 && lt.aft.pm < -500, JSON.stringify([lt.dawn, lt.noon, lt.aft])]);
  checks.push(['ไฮบริด ไฟดับ: ไฟสำรอง ตู้เย็น 230 V แอร์ดับ, ไฟกลับรอ 5 s แล้วต่อกริด',
    lt.out.st === 'bk' && lt.out.fr >= 225 && lt.out.air === 0 && lt.out2.st === 'bk' && lt.back2.st === 'bk' && lt.back2.air >= 225 && lt.back7.st === 'grid', JSON.stringify([lt.out, lt.back2, lt.back7])]);
  checks.push(['ไฮบริด TOU: 23:00 ชาร์จจากกริด 5 kW, 19:00 คายแบต ซื้อไฟ ≈ 0 · ไฟดับแบตหมด → หยุดจ่าย',
    lt.night.pb <= -4900 && lt.night.pm > 6000 && lt.peak.pb > 1500 && Math.abs(lt.peak.pm) < 60 && lt.low.st === 'bkoff' && lt.low.fl === 'low' && lt.low.fr === 0, JSON.stringify([lt.night, lt.peak, lt.low])]);
  checks.push(['มิเตอร์ TOU 06:00–18:00 โหลด 1.85 kW → On-Peak ≈ 16.7 kWh, ดีมานด์ 1.85 kW',
    Math.abs(lt.tou[0] - 18) < 0.01 && Math.abs(lt.tou[1] - 16.68) < 0.3 && lt.tou[2] > 5.4 && Math.abs(lt.tou[3] - 1.85) < 0.05, JSON.stringify(lt.tou)]);
  checks.push(['ความร้อนมอเตอร์: 130% คลาส B → PTC ตัด แล้วต่อใหม่เมื่อเย็น · สาย 1.5 mm² > 70 °C',
    lt.th60[0] > 95 && lt.th60[0] < 125 && !lt.th60[1] && lt.th105[1] && lt.th105[2] === 0 && lt.reset[0] && lt.reset[1][0] < 115 && lt.cab > 70, JSON.stringify([lt.th60, lt.th105, lt.reset, lt.cab])]);

  const tr = await page.evaluate(() => { const s = __sim, o = {}, R = n => s.RES.comp[s.find(n).id];
    s.load('rectifier'); s.run(1); let cap = s.scope('OSC1');
    o.rect = [s.RES.trans, R('V1').v.d, cap.ch[1].max - cap.ch[1].min, cap.ch[1].f, s.find('D1')._on];
    s.find('S1').on = false; s.run(0.5); cap = s.scope('OSC1'); o.nocap = [R('V1').v.d, cap.ch[0].max, cap.ch[0].min];
    s.load('halfwave'); s.run(0.5); cap = s.scope('OSC1'); o.half = [cap.ch[1].max, cap.ch[1].min, R('RL').v.d];
    s.find('S1').on = true; s.run(1); cap = s.scope('OSC1'); o.half2 = [cap.ch[1].max, cap.ch[1].min];
    s.load('rccharge'); s.run(1); const c1 = s.find('C1'); s.find('S1').pos = 'A'; s.run(4.7); o.rc1 = c1._vc; s.run(20); s.find('S1').pos = 'B'; s.run(4.7); o.rc3 = c1._vc;
    return o; });
  const nr = (a, b, e) => Math.abs(a - b) <= e;
  checks.push(['เรียงกระแสเต็มคลื่น (จำลองตามเวลา): C 1000 µF → V1 ≈ 14.36 V DC, ริปเปิล ≈ 1.27 Vpp ที่ 100 Hz, LED ติด',
    tr.rect[0] && nr(tr.rect[1], 14.36, 0.1) && nr(tr.rect[2], 1.27, 0.1) && nr(tr.rect[3], 100, 2) && tr.rect[4], JSON.stringify(tr.rect)]);
  checks.push(['เรียงกระแสเต็มคลื่น ไม่มี C: เฉลี่ย ≈ 9.0 V, ไฟกระเพื่อม 0–15 V',
    nr(tr.nocap[0], 9.03, 0.15) && nr(tr.nocap[1], 15.1, 0.3) && tr.nocap[2] < 0.3, JSON.stringify(tr.nocap)]);
  checks.push(['เรียงกระแสครึ่งคลื่น: 0–16.3 V เฉลี่ย ≈ 5.06 V; ใส่ C 470 µF → 15.6–16.3 V',
    nr(tr.half[0], 16.27, 0.2) && tr.half[1] < 0.3 && nr(tr.half[2], 5.06, 0.15) && nr(tr.half2[0], 16.27, 0.2) && nr(tr.half2[1], 15.63, 0.2), JSON.stringify([tr.half, tr.half2])]);
  checks.push(['RC ชาร์จ/ดิสชาร์จ (τ = 4.7 s): ชาร์จ τ → ≈ 5.66 V, คายประจุ τ → ≈ 3.22 V',
    nr(tr.rc1, 5.66, 0.1) && nr(tr.rc3, 3.22, 0.1), JSON.stringify([tr.rc1, tr.rc3])]);
  const lg = await page.evaluate(() => { const s = __sim, o = {}, R = n => s.RES.comp[s.find(n).id];
    s.load('logic'); s.run(0.2); o.tt = [];
    for (const [a, b] of [[0,0],[0,1],[1,0],[1,1]]){ s.find('S1').on = !!a; s.find('S2').on = !!b; s.poke(); s.run(0.1);
      o.tt.push(['U1','U2','U3','U4'].map(n => s.find(n)._q | 0).join('') + '/' + ['D1','D2','D3','D4'].map(n => s.find(n)._on ? 1 : 0).join('')); }
    s.load('flipflop'); s.run(1); let ck = s.find('U1')._q | 0, q = s.find('U2')._q | 0, rise = 0, tog = 0;
    for (let k = 0; k < 120; k++){ s.run(0.05); const c2 = s.find('U1')._q | 0, q2 = s.find('U2')._q | 0; if (c2 && !ck) rise++; if (q2 !== q) tog++; ck = c2; q = q2; }
    o.ff = [s.RES.trans, rise, tog];
    s.load('opamp'); s.run(0.3); const tr0 = s.RES.trans; let cap = s.scope('OSC1'); o.op = [tr0, cap.ch[1].max, cap.ch[1].min, cap.ch[1].f];
    s.find('Vs').V = 1.5; s.poke(); s.run(0.3); cap = s.scope('OSC1'); o.clip = [cap.ch[1].max, cap.ch[1].min, s.find('U1')._os];
    s.load('opamposc'); s.run(1.5); let st = s.find('U1')._os === 'hi', sw = [];
    for (let k = 0; k < 120; k++){ s.run(0.05); const n2 = s.find("U1")._os === "hi"; if (n2 && !st) sw.push(k*0.05); st = n2; }   // ขอบขึ้นของขาออก
    cap = s.scope('OSC1'); o.osc = [sw.length, sw.length > 1 ? (sw[sw.length - 1] - sw[0])/(sw.length - 1) : 0, cap.ch[0].max, cap.ch[0].min];
    // DC: ขยายไม่กลับเฟส ×11 และชมิตต์ทริกเกอร์ (ไม่มีตัวเก็บประจุ → solver ปกติ)
    const base = (C, W) => { C('bat',2,6,{r:1,n:'B1',V:12}); W([2,5],[2,1],[15,1]); W([2,7],[2,13],[22,13]);
      C('opamp',14,6,{n:'U1',A:100000,gbw:1,ro:75,hd:1.5,ld:0.02,iq:0.5,vmin:3,vmax:32,isc:40,oc:false}); W([14,4],[15,4],[15,1]); W([14,8],[14,13]); };
    s.load(build((C, W) => { base(C, W); C('pot',8,9,{n:'RV1',R:10000,pos:95}); W([7,8],[7,1]); W([9,8],[9,13]); W([8,8],[8,7],[12,7]);
      W([12,5],[11,5],[11,2],[12,2]); C('res',13,2,{n:'Rf',R:100000}); W([14,2],[17,2],[17,6]); W([16,6],[17,6],[20,6]);
      W([11,5],[10,5],[10,10]); C('res',10,11,{r:1,n:'R1',R:10000}); W([10,12],[10,13]);
      C('vm',20,9,{r:1,n:'V1'}); W([20,6],[20,8]); W([20,10],[20,13]); }));
    s.run(0.1); o.ni = [s.RES.trans, R('V1').v.d];
    s.load(build((C, W) => { base(C, W); C('pot',8,9,{n:'RV1',R:10000,pos:30}); W([7,8],[7,1]); W([9,8],[9,13]); W([8,8],[8,5],[12,5]);
      C('res',10,3,{r:1,n:'Ra',R:10000}); W([10,2],[10,1]); W([10,4],[10,7],[12,7]);
      C('res',11,10,{r:1,n:'Rb',R:10000}); W([11,9],[11,7]); W([11,11],[11,13]);
      C('res',17,9,{n:'Rh',R:100000}); W([16,9],[11,9]); W([18,9],[18,6]); W([16,6],[22,6]);
      C('vm',22,9,{r:1,n:'V1'}); W([22,6],[22,8]); W([22,10],[22,13]); }));
    o.sch = []; for (const pos of [30, 52, 56, 52, 45]){ s.find('RV1').pos = pos; s.poke(); s.run(0.1); o.sch.push(Math.round(R('V1').v.d)); }
    return o; });
  checks.push(['ลอจิกเกต (74HC): AND/OR/XOR/NOT ตามตารางความจริง และ LED ตรงกับขาออก',
    JSON.stringify(lg.tt) === JSON.stringify(['0001/0001','0111/0111','0110/0110','1100/1100']), JSON.stringify(lg.tt)]);
  checks.push(['74HC14 ออสซิลเลเตอร์ RC + D ฟลิปฟล็อป: Q สลับทุกขอบขาขึ้นของ CLK (หาร 2), ≈ 1 Hz',
    lg.ff[0] && lg.ff[1] >= 5 && lg.ff[1] <= 7 && lg.ff[2] === lg.ff[1], JSON.stringify(lg.ff)]);
  checks.push(['ออปแอมป์ขยายกลับเฟส ×10: 0.5 V RMS → ±7.07 V 1 kHz; 1.5 V RMS → ตัดยอด ±9.9 V',
    lg.op[0] && nr(lg.op[1], 7.07, 0.1) && nr(lg.op[2], -7.07, 0.1) && nr(lg.op[3], 1000, 20) && nr(lg.clip[0], 9.92, 0.1) && nr(lg.clip[1], -9.92, 0.1), JSON.stringify([lg.op, lg.clip])]);
  checks.push(['ออปแอมป์ออสซิลเลเตอร์ (ชมิตต์ + RC): คาบ ≈ 2.2RC ≈ 1.03 s, ตัวเก็บประจุแกว่ง ±3.5 V',
    lg.osc[0] >= 4 && nr(lg.osc[1], 1.03, 0.12) && nr(lg.osc[2], 3.54, 0.15) && nr(lg.osc[3], -3.54, 0.15), JSON.stringify(lg.osc)]);
  checks.push(['ออปแอมป์ (solver DC): ขยายไม่กลับเฟส ×11 (0.6 V → 6.6 V) · ชมิตต์ทริกเกอร์มีฮิสเทอรีซิส 52% ค้างค่าเดิม',
    !lg.ni[0] && nr(lg.ni[1], 6.6, 0.05) && JSON.stringify(lg.sch) === '[0,0,10,10,0]', JSON.stringify([lg.ni, lg.sch])]);
  const ic = await page.evaluate(() => { const s = __sim, o = {}, R = n => s.RES.comp[s.find(n).id];
    s.load('chaser'); s.run(0.3); const seq = []; let okLed = true;
    for (let k = 0; k < 60; k++){ s.run(0.1); const n = s.find('U2')._cnt | 0; seq.push(n);
      for (let i = 0; i < 10; i++) if (!!s.find('D' + (i + 1))._on !== (i === n)) okLed = false; }
    o.chase = [Math.max(...seq), seq.some((v, i) => i && v === 0 && seq[i - 1] === 9), okLed, warnList().length];
    s.load('cnt7seg'); s.run(0.3); const SEG = [0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7C, 0x07, 0x7F, 0x67]; let okSeg = true, wrap = false, prev = -1;
    for (let k = 0; k < 24; k++){ s.run(0.5); const n = s.find('U2')._cnt | 0, js = s.find('DS1')._js || [];
      for (let i = 0; i < 7; i++) if (!!js[i] !== !!((SEG[n] >> i) & 1)) okSeg = false; if (prev === 9 && n === 0) wrap = true; prev = n; }
    o.c7 = [okSeg, wrap, warnList().length];
    s.load('shift595'); s.run(0.2); o.sh = [];
    for (let k = 0; k < 6; k++){ s.run(0.5); o.sh.push((s.find('U2')._lt | 0) + '/' + [7,6,5,4,3,2,1,0].map(i => s.find('D' + (i + 1))._on ? 1 : 0).join('')); }
    s.load('lm317'); s.run(0.2); o.lm = [R('V1').v.d]; s.find('RV1').pos = 60; s.poke(); s.run(0.2); o.lm.push(R('V1').v.d);
    s.find('RV1').pos = 100; s.poke(); s.run(0.3); o.lm.push(R('V1').v.d, s.find('U1')._rs); s.find('B1').V = 0; s.poke(); s.run(0.3); o.lm.push(R('V1').v.d);
    s.load('tempalarm'); s.run(0.2); o.ta = [R('V1').v.d, !!s.find('D1')._on]; s.find('U1').temp = 35; s.poke(); s.run(0.2); o.ta.push(R('V1').v.d, !!s.find('D1')._on);
    return o; });
  checks.push(['CD4017 ไฟวิ่ง: นับ 0→9 แล้ววนกลับ, LED ติดทีละดวงตรงกับค่านับ, ไม่มีคำเตือน',
    ic.chase[0] === 9 && ic.chase[1] && ic.chase[2] && ic.chase[3] === 0, JSON.stringify(ic.chase)]);
  checks.push(['CD4518 → CD4511 → 7 ส่วน: ทุกค่านับแสดงส่วน a–g ถูกต้อง (6/9 ไม่มีหาง) และ 9 → 0',
    ic.c7[0] && ic.c7[1] && ic.c7[2] === 0, JSON.stringify(ic.c7)]);
  checks.push(['Arduino shiftOut → 74HC595: ตัวจับ = 1, 2, 3… และ LED Q7…Q0 ตรงกับเลขฐานสอง',
    JSON.stringify(ic.sh) === JSON.stringify(['1/00000001','2/00000010','3/00000011','4/00000100','5/00000101','6/00000110']), JSON.stringify(ic.sh)]);
  checks.push(['LM317: R2 = 730 Ω → 5.08 V, 1530 Ω → 9.26 V, 2330 Ω → dropout 13.0 V (15 − 2), ไม่มีไฟเข้า → 0 V',
    nr(ic.lm[0], 5.08, 0.03) && nr(ic.lm[1], 9.26, 0.05) && nr(ic.lm[2], 13.0, 0.05) && ic.lm[3] === 'do' && Math.abs(ic.lm[4]) < 0.05, JSON.stringify(ic.lm)]);
  checks.push(['LM35 + คอมพาราเตอร์: 25 °C → 0.25 V LED ดับ, 35 °C → 0.35 V LED ติด',
    nr(ic.ta[0], 0.25, 0.005) && !ic.ta[1] && nr(ic.ta[2], 0.35, 0.005) && ic.ta[3], JSON.stringify(ic.ta)]);
  const sp = await page.evaluate(() => { const s = __sim, o = {};
    // RC low-pass: −3 dB = 1/(2πRC) = 159.2 Hz, เฟส −45°
    s.load(build((C,W) => { C('fgen',3,6,{n:'FG1',f:100,vpp:2,zo:0.05}); W([4,7],[4,9]); W([2,7],[2,3],[6,3]); C('res',7,3,{n:'R1',R:1000}); W([8,3],[10,3],[10,5]); C('cap',10,6,{r:1,n:'C1',C:1}); W([10,7],[10,9],[4,9]); C('gnd',4,9,{}); }));
    let a = s.spRun({kind:'ac', src:'FG1', from:10, to:1e5, ppd:200, probes:['V(C1)']}); const i3 = a.mag[0].findIndex(v => 20*Math.log10(v) < -3);
    o.rc = [a.xs[i3], a.ph[0][i3]];
    let t = s.spRun({kind:'tran', tstop:0.05, tstep:1e-5, probes:['V(C1)']}); o.rct = [t.meas[0].pp, t.meas[0].f];
    // คลื่นสี่เหลี่ยม: H3/H1 = 1/3, THD = 48.3%
    s.find('FG1').wave = 'square'; s.find('FG1').f = 1000; t = s.spRun({kind:'four', tstop:0.01, tstep:2e-6, probes:['V(R1)'], f0:1000, nh:9}); const F4 = t.four[0];
    o.sq = [F4.H[3].amp/F4.H[1].amp, F4.H[2].amp/F4.H[1].amp, F4.thd];
    // ไดโอด 1N4007: Vf ที่ ≈ 42 mA, สัมประสิทธิ์อุณหภูมิติดลบ
    s.load(build((C,W) => { C('bat',2,5,{r:1,n:'B1',V:5}); C('res',5,3,{n:'R1',R:100}); C('diode',8,5,{r:1,n:'D1',Vf:0.7,N:1.8,Rs:0.034,Cj:15,TT:4300,BV:1000}); W([2,4],[2,3],[4,3]); W([6,3],[8,3],[8,4]); W([8,6],[8,7],[2,7],[2,6]); }));
    const d = s.spRun({kind:'dc', param:'temp', from:27, to:127, pts:2, probes:['V(D1)', 'I(D1)']}); o.dio = [d.ys[0][0], d.ys[1][0], (d.ys[0][1] - d.ys[0][0])/100];
    // วงจรขยายอีมิตเตอร์ร่วม
    s.load('ceamp'); o.net = s.spNetlist(); const op = s.spRun({kind:'op'}); const q = op.net.comp.get(s.find('Q1')); o.ce = [op.op.ok, q.ic, q.vbc < 0];
    a = s.spRun({kind:'ac', src:'FG1', from:10, to:1e7, ppd:20, probes:['V(RL)']}); o.ceg = Math.max(...a.mag[0].map(v => 20*Math.log10(v)));
    t = s.spRun({kind:'four', tstop:0.01, tstep:2e-6, probes:['V(RL)'], f0:1000, nh:5}); o.cethd = t.four[0].thd;
    // ออปแอมป์ ×−10: −3 dB ≈ GBW/11, ชั่วคราว ±7.07 V, ตัดยอด ±9.92 V
    s.load('opamp'); a = s.spRun({kind:'ac', src:'Vs', from:100, to:1e7, ppd:100, probes:['V(RL)']}); const m = a.mag[0].map(v => 20*Math.log10(v)); o.oa = [m[0], a.xs[m.findIndex(v => v < m[0] - 3)], a.ph[0][0]];
    t = s.spRun({kind:'tran', tstop:0.005, tstep:2e-6, probes:['V(RL)']}); o.oat = [t.meas[0].max, t.meas[0].min];
    // เรียงกระแส (ไดโอดแบบ Shockley + หม้อแปลงมีความเหนี่ยวนำแม่เหล็ก)
    s.load('rectifier'); t = s.spRun({kind:'tran', tstop:0.3, tstep:5e-5, probes:['V(V1)']}); o.rect = [t.meas[0].avg, t.meas[0].pp, t.meas[0].f, t.msg.length];
    o.ex = []; for (const k of Object.keys(s.EX)){ try { s.load(k); if (!s.spRun({kind:'op'}).op.ok) o.ex.push(k); } catch (e){ o.ex.push(k + ':' + e.message); } }
    return o; });
  checks.push(['SPICE AC: RC low-pass −3 dB ≈ 159 Hz เฟส −45° · ชั่วคราว 100 Hz → 1.69 Vpp',
    nr(sp.rc[0], 159.2, 1.5) && nr(sp.rc[1], -45, 1.5) && nr(sp.rct[0], 1.693, 0.01) && nr(sp.rct[1], 100, 0.5), JSON.stringify([sp.rc, sp.rct])]);
  checks.push(['SPICE ฟูเรียร์: คลื่นสี่เหลี่ยม H3/H1 = 1/3, ไม่มีฮาร์มอนิกคู่, THD (ถึง H9) ≈ 42.9%',
    nr(sp.sq[0], 0.3333, 0.01) && sp.sq[1] < 0.01 && nr(sp.sq[2], 42.9, 1.5), JSON.stringify(sp.sq)]);
  checks.push(['SPICE ไดโอด Shockley: 1N4007 ≈ 0.77 V ที่ 42 mA, อุณหภูมิเพิ่ม → Vf ลด (−1 ถึง −2.5 mV/°C)',
    nr(sp.dio[0], 0.768, 0.02) && nr(sp.dio[1], 0.0423, 0.002) && sp.dio[2] < -1e-3 && sp.dio[2] > -2.5e-3, JSON.stringify(sp.dio)]);
  checks.push(['SPICE BJT: วงจรขยายอีมิตเตอร์ร่วม Ic ≈ 2.6 mA ย่านแอคทีฟ, อัตราขยาย ≈ 44 dB, THD > 3% (ความไม่เชิงเส้นจริงของ BJT)',
    sp.ce[0] && nr(sp.ce[1], 2.6e-3, 0.2e-3) && sp.ce[2] && nr(sp.ceg, 44, 2) && sp.cethd > 3, JSON.stringify([sp.ce, sp.ceg, sp.cethd])]);
  checks.push(['SPICE ออปแอมป์: 20 dB เฟส 180°, −3 dB ≈ GBW/11 ≈ 90 kHz, ชั่วคราว ±7.07 V',
    nr(sp.oa[0], 20, 0.05) && nr(sp.oa[1], 90900, 4000) && nr(Math.abs(sp.oa[2]), 180, 1) && nr(sp.oat[0], 7.07, 0.03) && nr(sp.oat[1], -7.07, 0.03), JSON.stringify([sp.oa, sp.oat])]);
  checks.push(['SPICE ชั่วคราว: เรียงกระแสเต็มคลื่น ≈ 14.4 V ริปเปิล ≈ 1.24 Vpp ที่ 100 Hz',
    nr(sp.rect[0], 14.4, 0.25) && nr(sp.rect[1], 1.24, 0.15) && nr(sp.rect[2], 100, 1) && sp.rect[3] === 0, JSON.stringify(sp.rect)]);
  checks.push(['SPICE: netlist มี .model + แหล่ง SIN และทุกตัวอย่างหาจุดทำงาน DC ได้',
    /\.model .*NPN/.test(sp.net) && /SIN\(/.test(sp.net) && sp.ex.length === 0, JSON.stringify(sp.ex)]);
  const sc2 = await page.evaluate(() => { const s = __sim, o = {};
    s.load('ceamp'); s.run(1); let cap = s.scope('OSC1'); o.ce = [cap.ch[0].max - cap.ch[0].min, cap.ch[1].max - cap.ch[1].min];
    s.load('opamposc'); s.run(3); const h = s.find('OSC1')._hist.filter(e => e.t > 1.5); let mx = 0; for (let i = 1; i < h.length; i++) mx = Math.max(mx, Math.abs(h[i].d[0] - h[i - 1].d[0]));
    o.roll = [h.length, mx];
    s.load(build((C,W) => { C('fgen',3,6,{n:'FG1',wave:'square',f:1000,vpp:4,zo:50}); W([4,7],[4,10]); W([2,7],[2,3],[6,3]); C('res',7,3,{n:'R1',R:1000}); W([8,3],[10,3],[10,6]); C('res',10,7,{r:1,n:'R2',R:1000}); W([10,8],[10,10],[4,10]);
      C('scope',16,6,{n:'OSC1',vdiv1:1,vdiv2:1,tdiv:0.0005,trig:'1'}); W([15,8],[15,9],[12,9],[12,2],[2,2],[2,3]); W([16,8],[16,10],[13,10],[13,6],[10,6]); W([18,8],[18,11],[4,11],[4,10]); }));
    s.run(0.5); cap = s.scope('OSC1'); o.sq = [s.RES.trans, cap.ch[0].max, cap.ch[0].min, cap.ch[1].max, cap.ch[0].duty];
    return o; });
  checks.push(['สโคป 2 แชนเนล: วงจรขยาย BJT (จำลองสด) CH1 20 mVpp → CH2 ≈ 3.1 Vpp (สัญญาณเล็ก rπ = β·Vt/Ic ตรงกับ SPICE 3.17 Vpp)',
    nr(sc2.ce[0], 0.019, 0.002) && nr(sc2.ce[1], 3.15, 0.15), JSON.stringify(sc2.ce)]);
  checks.push(['สโคปโหมดเลื่อน (ตามเวลา): บันทึกละเอียดทุกคอลัมน์ ไม่เป็นขั้นบันได (ตัวเก็บประจุเปลี่ยน < 0.15 V ต่อจุด)',
    sc2.roll[0] > 300 && sc2.roll[1] < 0.15, JSON.stringify(sc2.roll)]);
  checks.push(['เครื่องกำเนิดสัญญาณคลื่นสี่เหลี่ยม → จำลองตามเวลา: CH1 ±1.95 V, CH2 (ตัวแบ่ง) ±0.98 V, ดิวตี้ 50%',
    sc2.sq[0] && nr(sc2.sq[1], 1.95, 0.03) && nr(sc2.sq[2], -1.95, 0.03) && nr(sc2.sq[3], 0.975, 0.02) && nr(sc2.sq[4], 0.5, 0.03), JSON.stringify(sc2.sq)]);
  const flt = await page.evaluate(() => { const s = __sim;
    const mk = toCircuit => { s.load('cnt7seg'); const d = JSON.parse(JSON.stringify(s.S));
      d.comps.push({id:900, t:'scope', x:30, y:4, n:'OSC1', vdiv1:5, vdiv2:5, pos1:1, pos2:-2, tdiv:2, trig:'1', on2:true, run:true, earth:true, px1:10, px2:10, cpl1:'DC', cpl2:'DC', disp:'yt', math:'off', cur:'off', tmode:'auto', slope:'up', tlev:0.01});
      d.wires.push({x1:29,y1:6,x2:29,y2:10}, {x1:29,y1:10,x2:21,y2:10}, {x1:30,y1:6,x2:30,y2:13}, {x1:30,y1:13,x2:18,y2:13});
      if (toCircuit) d.wires.push({x1:32,y1:6,x2:32,y2:17}, {x1:32,y1:17,x2:27,y2:17}); else { d.comps.push({id:901, t:'gnd', x:34, y:8, n:''}); d.wires.push({x1:32,y1:6,x2:34,y2:6}, {x1:34,y1:6,x2:34,y2:8}); }
      d.nid = 1000; s.load(d); s.run(12); const c = s.scope('OSC1');
      return [scopeFloat(s.find('OSC1')).join(','), warnList().some(w => /กราวด์โพรบ \(⏚\) ไม่ได้ต่อ/.test(w[1])), c.ch[0].max - c.ch[0].min]; };
    const ex = Object.keys(s.EX).filter(k => { s.load(k); return s.S.comps.some(c => c.t === 'scope' && scopeFloat(c).some(Boolean)); });
    return {f:mk(false), g:mk(true), ex}; });
  checks.push(['สโคป: ⏚ ต่อสัญลักษณ์กราวด์แยกจากวงจรแบตเตอรี่ → ตรวจพบวงจรลอย + เตือน; ต่อ ⏚ เข้า GND วงจร → 0–9 V ถูกต้อง, ไม่มีตัวอย่างใดเตือนผิด',
    flt.f[0] === 'true,true' && flt.f[1] && flt.g[0] === 'false,false' && !flt.g[1] && nr(flt.g[2], 9, 0.1) && flt.ex.length === 0, JSON.stringify(flt)]);
  { const { devices } = require('playwright'); const mctx = await browser.newContext({...devices['iPhone 13']}); const mp = await mctx.newPage(); const merr = [];
    mp.on('pageerror', e => merr.push(e.message)); await mp.goto('file://' + require('path').resolve(__dirname, '../circuit-lab.html')); await mp.waitForTimeout(400);
    await mp.evaluate(() => __sim.load('series'));
    const lay = await mp.evaluate(() => { const r = id => document.querySelector(id).getBoundingClientRect();
      return {hdr:r('header').height, cvW:r('#cv').width, vw:innerWidth, over:document.documentElement.scrollWidth > innerWidth + 1, palHidden:r('#pal').right <= 0}; });
    await mp.tap('#bPal'); await mp.waitForTimeout(300); const palOpen = await mp.evaluate(() => document.querySelector('#pal').getBoundingClientRect().left >= -1);
    await mp.tap('[data-dclose="pal"]'); await mp.waitForTimeout(300);
    const cdp = await mctx.newCDPSession(mp), z0 = await mp.evaluate(() => view.z);
    const TT = (type, pts) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints:pts.map((q, i) => ({x:q[0], y:q[1], id:i}))});
    await TT('touchStart', [[150,400],[250,400]]); for (let k = 1; k <= 8; k++) await TT('touchMove', [[150 - k*8,400],[250 + k*8,400]]); await TT('touchEnd', []);
    const z1 = await mp.evaluate(() => view.z), I = await mp.evaluate(() => __sim.RES.comp[__sim.find('H1').id].Ir);
    checks.push(['มือถือ (iPhone): ส่วนหัวแถวเดียว ≤ 60 px, แผงวงจรเต็มกว้าง, ไม่เลื่อนแนวนอน, แถบอุปกรณ์เป็นลิ้นชักเปิด/ปิดได้, ซูมสองนิ้วได้ วงจรเดิม',
      lay.hdr <= 60 && lay.cvW >= lay.vw - 2 && !lay.over && lay.palHidden && palOpen && z1 > z0*1.5 && nr(I, 0.25, 0.01) && merr.length === 0, JSON.stringify({lay, palOpen, z0, z1, I, merr})]);
    // เมนู ⋯ / ลิ้นชักเต็มจอ / แถวสัญลักษณ์ / ไม่เปิดหน้าต่างเองบนมือถือ
    const m2 = {};
    await mp.evaluate(() => __sim.load('pidtank')); await mp.waitForTimeout(200);
    m2.auto = await mp.evaluate(() => [document.querySelector('#trwin').hidden, document.querySelector('header').scrollWidth <= innerWidth, [...document.querySelectorAll('header > *')].filter(e => getComputedStyle(e).display !== 'none').length]);
    await mp.tap('#bMore'); m2.sheet = await mp.evaluate(() => !document.querySelector('#more').hidden && document.querySelectorAll('#mbody [data-mp]').length);
    await mp.tap('[data-mp="bLad"]'); await mp.waitForTimeout(250);
    m2.lad = await mp.evaluate(() => { const r = document.querySelector('#lad').getBoundingClientRect(); return [document.querySelector('#more').hidden, Math.round(r.bottom) >= innerHeight - 1, r.top < 80]; });
    await mp.evaluate(() => { ladOpen = false; ladStruct(); __sim.load('arduino'); const c = __sim.S.comps.find(x => x.t === 'uno'); ladPid = c.id; ladOpen = true; ladStruct(); });
    m2.off3d = await mp.evaluate(() => fx.mode);
    await mp.evaluate(() => { const t = document.querySelector('#mcode'); t.focus(); t.setSelectionRange(0, 0); });
    await mp.tap('#kbar [data-kb="()"]'); await mp.tap('#kbar [data-kb=";"]');
    m2.kb = await mp.evaluate(() => document.querySelector('#mcode').value.slice(0, 3));
    await mp.evaluate(() => { ladOpen = false; ladStruct(); });
    m2.ph3d = await mp.evaluate(() => { __sim.load('gate'); const a = fx.mode; __sim.load('rs232'); S.fac = facPreset('gate'); setView('split'); fxHud(true);
      const btn = !!document.querySelector('#fhud [data-f="dropfac"]'); txtZ = 0.5; let sz = 0; const f = ctx.fillText; ctx.fillText = function(){ sz = parseFloat(ctx.font.split(' ')[1]); }; text('X', 0, 0, 9, '#000'); ctx.fillText = f; return [a, btn, sz]; });
    await mp.tap('#fhud [data-f="dropfac"]'); m2.drop = await mp.evaluate(() => [fx.mode, !!S.fac]);
    await mp.evaluate(() => { __sim.load('factory'); setView('split'); fx.hmin = null; fxHud(true); }); await mp.waitForTimeout(300);
    m2.hud = await mp.evaluate(() => { const c = document.querySelector('#fhud .fcard'); return [c.classList.contains('min'), Math.round(c.getBoundingClientRect().height)]; });
    await mp.tap('#fhud [data-press="START"]'); await mp.waitForTimeout(500);
    m2.hud.push(await mp.evaluate(() => { __sim.run(2); return Math.abs(frt(S.fac.items.find(i => i.k === 'conv')).v) > 0.02; }));
    { await mp.evaluate(() => setView('full')); await mp.waitForTimeout(300); const d0 = await mp.evaluate(() => [fx.dist, fx.yaw]);
      await TT('touchStart', [[150,500],[250,500]]); for (let k = 1; k <= 8; k++) await TT('touchMove', [[150 - k*10,500],[250 + k*10,500]]); await TT('touchEnd', []);
      const d1 = await mp.evaluate(() => [fx.dist, fx.yaw]); await mp.tap('#fzoom [data-z="out"]'); const d2 = await mp.evaluate(() => fx.dist);
      m2.z3d = [d1[0] < d0[0]*0.6, d1[1] === d0[1], d2 > d1[0]*1.2]; await mp.evaluate(() => setView('split')); }
    await mp.tap('#fhud [data-f="hmin"]'); m2.hud.push(await mp.evaluate(() => !document.querySelector('#fhud .fcard').classList.contains('min'))); await mp.evaluate(() => setView('off'));
    checks.push(['มือถือ: ส่วนหัวเหลือ 4 ปุ่มไม่ล้นจอ, เมนู ⋯ แผ่นล่างสั่งเปิดตัวเขียนโปรแกรมเต็มจอ, ไม่เปิดเทรนด์เอง, ตัวอย่างไม่มีฉากปิด 3D, แถวสัญลักษณ์แทรก ( ) และ ; · ตัวอย่างมีฉากไม่แบ่งจอเอง, ฉากที่ไม่ผูกอุปกรณ์มีปุ่มลบ, ตัวอักษรบนแผงขยายเมื่อซูมออก · แผง 3D ย่อเป็นแถบ แตะ START ครั้งเดียวสายพานวิ่ง · ฉาก 3D ถ่างสองนิ้วซูมเข้า (ไม่หมุน) ปุ่ม − ซูมออก',
      m2.auto[0] && m2.auto[1] && m2.auto[2] === 4 && m2.sheet >= 14 && m2.lad.every(Boolean) && m2.off3d === 'off' && m2.kb === '(;)' && m2.ph3d[0] === 'off' && m2.ph3d[1] && m2.ph3d[2] === 16.2 && m2.drop[0] === 'off' && !m2.drop[1] && m2.hud[0] && m2.hud[1] < 60 && m2.hud[2] && m2.hud[3] && m2.z3d.every(Boolean), JSON.stringify(m2)]);
    { // หัวหน้าต่างลอยบนโทรศัพท์: ปุ่มหลักทุกปุ่มอยู่ในจอ (ไม่ถูกซ่อนหลัง ✕ หรือเลื่อนออกนอกจอ)
      const hw = {}; await mp.evaluate(() => { __sim.load(__sim.EX.osc.f()); });
      for (const [btn, w] of [['#bAn', '#anwin'], ['#bScope', '#scopewin'], ['#bTrend', '#trwin'], ['#bExp', '#exwin']]){
        hw[w] = await mp.evaluate(([btn, w]) => { document.querySelectorAll('#anwin,#scopewin,#trwin,#exwin').forEach(e => e.hidden = true); if (w === '#scopewin') scopeOpen(__sim.S.comps.find(c => c.t === 'scope')); else { const B = document.querySelector(btn); if (B) B.click(); }
          const el = document.querySelector(w); if (!el || el.hidden) return null; const W = innerWidth, x = el.querySelector('.swh [data-aa="close"],.swh [data-sa="close"],.swh [data-tb="x"],.swh [data-eb="x"]'), xr = x && x.getBoundingClientRect();
          const bs = [...el.querySelectorAll('.swh>button,.swh>select')].filter(b => b.offsetParent && b !== x);
          const r = [el.querySelector('.swh').offsetHeight >= 50, bs.every(b => { const q = b.getBoundingClientRect(); return q.left >= 0 && q.right <= W + 1 && !(xr && q.right > xr.left && q.top < xr.bottom && q.bottom > xr.top); })]; el.hidden = true; return r; }, [btn, w]); }
      await mp.evaluate(() => { __sim.load(__sim.EX.pfc.f()); anOpen(); AN.kind = 'tran'; anUI(); }); await mp.tap('#anwin [data-aa="run"]'); await mp.waitForTimeout(1200);
      hw.scroll = await mp.evaluate(() => { const r = [document.scrollingElement.scrollTop === 0, document.querySelector('header').getBoundingClientRect().top === 0, $('#anwin').scrollTop > 50]; $('#anwin').hidden = true; return r; });
      hw.kb = await mp.evaluate(async () => { anOpen(); const inp = $('#anwin input[data-an="filter"]'); inp.focus(); document.scrollingElement.scrollTop = 276; inp.blur();
        await new Promise(r => setTimeout(r, 600)); const r = [scrollY === 0, getComputedStyle($('#insp')).visibility === 'hidden']; $('#anwin').hidden = true; return r; });
      hw.lg = await mp.evaluate(() => { document.querySelectorAll('#anwin,#scopewin,#trwin,#exwin').forEach(e => e.hidden = true); LG.on = true; LG.win = '2c';
        __sim.load(__sim.EX.dol.f()); setView('off'); const st = __sim.find('START'); st._pr = true; __sim.poke(); __sim.run(0.3); st._pr = false; __sim.poke(); __sim.run(3);
        sel = {k:'c', c:__sim.find('H1')}; lgDraw(); const a = [!$('#lgraph').hidden, /21\.\d mA/.test($('#lgval').textContent), /PF 1\.00/.test($('#lgval').textContent)];
        sel = {k:'c', c:__sim.find('M1')}; lgDraw(); a.push(/2\.55 A ×3/.test($('#lgval').textContent));
        __sim.load(__sim.EX.series.f()); sel = {k:'c', c:__sim.find('H1')}; __sim.run(1); lgDraw(); a.push(LG.ph.length >= 1, /250 mA/.test($('#lgval').textContent));
        LG.win = '0.04'; __sim.load(__sim.EX.pfc.f()); sel = {k:'c', c:__sim.find('PM1')}; __sim.run(1); INR.fix = 90; __sim.find('S1').on = true; __sim.solveNow(); __sim.run(0.02); lgDraw(); INR.fix = null;
        a.push(LG.roll && LG.evMark > 0 && LG.evMark < 0.04, $('#lgspd').options.length >= 6); LG.win = '2c';
        sel = null; lgDraw(); a.push($('#lgraph').hidden);
        __sim.load(__sim.EX.dol.f()); setView('off'); sel = {k:'c', c:__sim.find('M1')}; lgDraw(); $('#lglock').click(); const st2 = __sim.find('START'); sel = {k:'c', c:st2};
        st2._pr = true; __sim.poke(); __sim.run(0.3); st2._pr = false; __sim.poke(); __sim.run(3); lgDraw();
        a.push(/M1/.test($('#lgname').textContent), /2\.55 A ×3/.test($('#lgval').textContent)); $('#lglock').click(); lgDraw(); a.push(!LG.lock, /START/.test($('#lgname').textContent) || $('#lgraph').hidden); __sim.load(__sim.EX.pfc.f()); __sim.run(4); const pm = () => { sel = {k:'c', c:__sim.find('PM1')}; lgDraw(); return +($('#lgval').textContent.match(/I ([\d.]+) A/) || [])[1]; };
        const i0 = pm(); __sim.find('S1').on = true; __sim.solveNow(); __sim.run(1); a.push(i0 > 7 && pm() < 5); return a; });
      checks.push(['มือถือ: หัวหน้าต่างวิเคราะห์/สโคป/เทรนด์/ทดลองชุด ตัดบรรทัดได้ ปุ่ม ▶ จำลอง ฯลฯ อยู่ในจอไม่ถูก ✕ บัง · กดจำลอง/ปิดคีย์บอร์ดแล้วหน้าไม่เลื่อนค้าง แผ่นข้อมูลที่ปิดไม่โผล่ · กราฟสด: H1 21.8 mA PF 1.00, M1 2.55 A ×3, series DC ประวัติ 250 mA, ไม่เลือก = ซ่อน, 📌 ล็อก M1 แล้วกด START กราฟยังเป็น M1 · แบบไหล 40 ms เห็นจุดสับ C1 ในหน้าต่าง, ความเร็ว ×0.01–×20 · PM1 7.16 → 4.78 A เมื่อสับ C1', Object.values(hw).every(v => v && v.every(Boolean)), JSON.stringify(hw)]); }
      const am = await mp.evaluate(() => { const xs = [], y = []; for (let k = 0; k <= 1000; k++){ xs.push(k*1e-4); y.push(325*Math.sin(2*Math.PI*50*k*1e-4)); } const m = spMeas(xs, y);
        __sim.load(__sim.EX.pfc.f()); AN.sig = null; anOpen(); const ids = [...document.querySelectorAll('#anwin .anlist label')].map(l => l.textContent.trim()); AN.pt = 'I'; anPtApply($('#anwin'));
        const vis = [...document.querySelectorAll('#anwin .anlist label')].filter(l => l.style.display !== 'none').map(l => l.textContent.trim()); AN.pt = ''; $('#anwin').hidden = true;
        __sim.load(__sim.EX.series.f()); const rs = spRun({kind:'tran', probes:['I(B1)', 'P(B1)'], tstop:0.04, tstep:1e-4}), tot = rs.ys.map(y => +spMeas(rs.xs, y).avg.toFixed(3));
        __sim.load(__sim.EX.home.f()); AN.sig = null; anDefaults(); const defSrc = AN.probes.includes('I(การไฟฟ้า)');
        __sim.load(__sim.EX.pfc.f()); __sim.find('S1').on = true; __sim.solveNow(); __sim.run(3); const rp = spRun({kind:'tran', probes:['I(M1)', 'I(PM1)', 'I(การไฟฟ้า)', 'P(PM1)'], tstop:0.1, tstep:5e-5});
        const pm = __sim.find('PM1'), m1 = __sim.find('M1'), eqv = [rp.eq.includes('M1'), rp.unsup.length === 0, ...rp.ys.map(y => +spMeas(rp.xs, y).rms.toFixed(2)), +spMeas(rp.xs, rp.ys[3]).avg.toFixed(0), +__sim.RES.comp[m1.id].Ir.toFixed(2), +__sim.RES.comp[pm.id].P.toFixed(0)];
        const ovs = anOvScale([[-325, 325], [-10, 10], [-200, 2600]], 8); AN.ov = true; AN.kind = 'tran'; anOpen(); AN.probes = ['V(การไฟฟ้า.L)', 'I(การไฟฟ้า)', 'P(การไฟฟ้า)']; anRun();
        const ovOk = [ovs.k === 4, ovs.s.join() === '100,5,1000', $('#anwin [data-aa="ov"]').classList.contains('on'), AN.res && AN.res.ys.length === 3]; $('#anwin').hidden = true;
        return {ovOk, eqv, tot, defSrc, avg:+m.avg.toFixed(2), rms:+m.rms.toFixed(1), defI:AN.probes.some(x => x.startsWith('I(')), vis:vis.length > 0 && vis.every(x => x.startsWith('I(')), all:ids.length > vis.length}; });
      checks.push(['วิเคราะห์ SPICE: ไซน์ 325 V ครึ่งคาบเกิน → เฉลี่ย 0 V, RMS 230 V (นับเฉพาะคาบเต็ม) · ปุ่มกรองโพรบ "กระแส I" + โพรบกระแสตั้งต้น · กระแสรวมจากแหล่งจ่าย I(B1) = +0.25 A, P = 3 W, ไฟบ้านตั้งต้น I(การไฟฟ้า) · pfc: มอเตอร์ M1 อิมพีแดนซ์เทียบเท่า I/P ตรงกับจำลองสด, PM1 วัดกระแสรวมหลังชดเชย PF · รวมช่อง V/A/W สเกลแยก ศูนย์ร่วม (100 V, 5 A, 1 kW/ช่อง)', Math.abs(am.avg) < 0.5 && am.tot[0] === 0.25 && am.ovOk.every(Boolean) && am.eqv[0] && am.eqv[1] && Math.abs(am.eqv[2] - am.eqv[7]) < 0.05 && Math.abs(am.eqv[4] - am.eqv[3]) < 0.01 && am.eqv[3] < am.eqv[2] && Math.abs(am.eqv[6] - am.eqv[8]) < 5 && Math.abs(am.tot[1] - 3) < 0.01 && am.defSrc && Math.abs(am.rms - 229.8) < 0.5 && am.defI && am.vis && am.all, JSON.stringify(am)]);
    await mctx.close(); }
  const ed = await page.evaluate(async () => { const s = __sim, o = {};
    // เลือกหลายชิ้น + คัดลอก/วาง + ย้อนกลับ/ทำซ้ำ + ย้ายทั้งชุด
    s.load('series'); boxSelect(-50, -50, 50, 50); o.sel = [sel.k, sel.cs.length, sel.ws.length]; copySel(); pasteClip(0, 8); s.run(0.2);
    o.paste = [s.S.comps.length, new Set(s.S.comps.map(c => c.n)).size, s.RES.comp[s.find('H3').id].Ir];
    undo(); o.undo = s.S.comps.length; redo(); o.redo = s.S.comps.length;
    boxSelect(-50, -50, 50, 6); const d = mmoveInit(0, 0); mmoveApply(d, 3, 0); mmoveEnd(d); s.run(0.2); o.move = s.RES.comp[s.find('H1').id].Ir;
    // โค้ดแชร์ไป-กลับ + ส่งออกภาพ
    const code = await encCircuit(ser()); o.share = [code.slice(0, 4), (await decCircuit(code)) === ser(), code.length < ser().length];
    o.png = (circuitPNG() || '').startsWith('data:image/png');
    // ป้ายชื่อสาย + มิเตอร์จิ้มวัด
    s.load(build((C, W) => { C('bat',2,5,{r:1,n:'B1',V:9}); W([2,4],[2,3],[3,3]); C('lbl',3,3,{net:'VCC'}); W([2,6],[2,7],[3,7]); C('lbl',3,7,{net:'GND'});
      C('res',12,5,{r:1,n:'R1',R:1000,Pr:0.25}); W([12,4],[12,3],[13,3]); C('lbl',13,3,{net:'vcc'}); W([12,6],[12,7],[13,7]); C('lbl',13,7,{net:'GND'}); }));
    s.run(0.2); o.lbl = [s.RES.comp[s.find('R1').id].Ir, s.spRun({kind:'op'}).rows.find(x => x.nm === 'R1').i];
    probeTap(12, 4); probeTap(12, 6); o.probe = probeVal().dc;
    // ความเสียหาย: 9 V คร่อม 100 Ω 0.25 W (0.81 W) → ไหม้ · อิเล็กโทรไลต์กลับขั้ว → ระเบิด
    s.find('R1').R = 100; s.poke(); s.run(3); o.burn = [!!s.find('R1')._blown, s.RES.comp[s.find('R1').id].Ir < 1e-6];
    s.load(build((C, W) => { C('bat',2,5,{r:1,n:'B1',V:12}); W([2,4],[2,3],[6,3],[6,4]); C('cap',6,5,{r:3,n:'C1',C:100,Vr:25,pol:true}); W([6,6],[6,7],[2,7],[2,6]); })); s.run(1.5); o.cap = !!s.find('C1')._blown;
    // จอ LCD I2C
    s.load('lcdi2c'); s.run(2.5); const L = s.find('LCD1'); o.lcd = L._lcd.buf.slice(); s.find('U2').temp = 40; s.poke(); s.run(1); o.lcd40 = L._lcd.buf[0];
    // แบบฝึกหัด: วงจรเริ่มต้นไม่ผ่าน, เฉลยผ่าน
    o.ex = EXER.filter(e => ['led', 'div', 'par', 'stair', 'reg', 'rc'].includes(e.id)).map(e => { exStart(e.id); s.run(0.3); const a = exCheck()[0]; exStart(e.id, true); s.run(0.5); const b = exCheck()[0]; return (a ? 'X' : '-') + (b ? 'P' : 'F'); }).join(''); EXCUR = null; exCard();
    // Monte Carlo
    s.load(build((C, W) => { C('fgen',3,6,{n:'FG1',f:100,vpp:2,zo:0.05}); W([4,7],[4,9]); W([2,7],[2,3],[6,3]); C('res',7,3,{n:'R1',R:1000}); W([8,3],[10,3],[10,5]); C('cap',10,6,{r:1,n:'C1',C:1}); W([10,7],[10,9],[4,9]); C('gnd',4,9,{}); }));
    AN.mc = {n:40, tolR:5, tolC:10, seed:7}; const opt = {kind:'ac', src:'FG1', from:10, to:1e5, ppd:40, probes:['V(C1)']}, r = s.spRun(opt); mcRun(opt, r);
    const f3 = [mcMetric(r, 0), ...r.mc.map(m => mcMetric(r, 0, m))].map(a => a[1][1]), mu = f3.reduce((a, b) => a + b, 0)/f3.length, sd = Math.sqrt(f3.reduce((a, b) => a + (b - mu)**2, 0)/(f3.length - 1));
    o.mc = [r.mc.length, mu, sd, s.find('R1').R, s.find('C1').C]; AN.mc.n = 0;
    return o; });
  checks.push(['แก้ไข: ลากกรอบเลือก 4 อุปกรณ์ 8 สาย → คัดลอก/วาง (ชื่อไม่ซ้ำ, วงจรที่วาง 0.25 A) → ย้อนกลับ/ทำซ้ำ → ย้ายทั้งชุดกระแสเดิม',
    JSON.stringify(ed.sel) === '["m",4,8]' && ed.paste[0] === 8 && ed.paste[1] === 8 && nr(ed.paste[2], 0.25, 0.005) && ed.undo === 4 && ed.redo === 8 && nr(ed.move, 0.25, 0.005), JSON.stringify(ed.sel.concat(ed.paste, ed.undo, ed.redo, ed.move))]);
  checks.push(['ไฟล์: โค้ดแชร์บีบอัด (CL1.) ถอดกลับตรงทุกตัวอักษรและสั้นกว่าเดิม · ส่งออกภาพวงจร PNG', ed.share[0] === 'CL1.' && ed.share[1] && ed.share[2] && ed.png, JSON.stringify([ed.share, ed.png])]);
  checks.push(['ป้ายชื่อสาย VCC/GND ต่อวงจรโดยไม่ลากสาย → 9 mA (จำลองสดและ SPICE) · มิเตอร์จิ้มวัด 9.00 V', nr(ed.lbl[0], 0.009, 0.0002) && ed.lbl[1] === '9.00 mA' && nr(ed.probe, 9, 0.01), JSON.stringify([ed.lbl, ed.probe])]);
  checks.push(['ความเสียหายจริง: ตัวต้านทาน 0.25 W ได้ 0.81 W → ไหม้ วงจรขาด · ตัวเก็บประจุอิเล็กโทรไลต์กลับขั้ว → ระเบิด', ed.burn[0] && ed.burn[1] && ed.cap, JSON.stringify([ed.burn, ed.cap])]);
  checks.push(['จอ LCD I2C + LM35: แสดง "TEMP 27.9 C" (28 °C ผ่าน ADC 10 บิต) และ "ADC  57" · 40 °C → 40.1 C', ed.lcd[0].startsWith('TEMP 27.9 C') && ed.lcd[1].startsWith('ADC  57') && ed.lcd40.startsWith('TEMP 40.1 C'), JSON.stringify([ed.lcd, ed.lcd40])]);
  checks.push(['แบบฝึกหัด 6 ข้อ: วงจรเริ่มต้นไม่ผ่าน และเฉลยผ่านทุกข้อ', ed.ex === '-P-P-P-P-P-P', ed.ex]);
  checks.push(['Monte Carlo (R ±5%, C ±10%, 41 รอบ): RC −3 dB เฉลี่ย ≈ 159 Hz, σ ≈ 4–8 Hz, ค่าอุปกรณ์คืนค่าเดิม',
    ed.mc[0] === 40 && nr(ed.mc[1], 159.5, 4) && ed.mc[2] > 4 && ed.mc[2] < 8 && ed.mc[3] === 1000 && ed.mc[4] === 1, JSON.stringify(ed.mc)]);
  const disp = await page.evaluate(() => { const s = __sim, o = {};
    s.load('mixed'); s.run(0.3); const r1 = s.find('R1'), save = Object.assign({}, DISP);
    Object.assign(DISP, {val:true, v:true, i:true, p:true}); showVal = true; o.all = measText(r1, s.RES.comp[r1.id], dispFor(r1)).map(m => m[0]);
    showVal = false; o.off = measText(r1, s.RES.comp[r1.id], dispFor(r1)).length; r1.vshow = 'v'; o.own = measText(r1, s.RES.comp[r1.id], dispFor(r1)).map(m => m[0]);
    o.saved = JSON.parse(ser()).comps.find(c => c.n === 'R1').vshow; Object.assign(DISP, save); showVal = true;
    s.load('semi'); s.run(0.5); const u = s.S.comps.find(c => c.t === 'reg'); o.pins = pinsOf(u).map(p => +nodeVAt(p[0], p[1]).d.toFixed(2)); return o; });
  checks.push(['ป้ายค่าบนสัญลักษณ์: R1 แสดง 5.45 V / 54.5 mA / 297 mW, ปิดรวมแล้วตั้งเฉพาะตัว (บันทึกได้) · แรงดันขา 7805 = 12/0/5 V',
    JSON.stringify(disp.all) === '["5.45 V","54.5 mA","297 mW"]' && disp.off === 0 && JSON.stringify(disp.own) === '["5.45 V"]' && disp.saved === 'v' && JSON.stringify(disp.pins) === '[12,0,5]', JSON.stringify(disp)]);
  const vfd = await page.evaluate(() => { const s = __sim, o = {};
    // VFD + มอเตอร์: ทางลาดความถี่, AVI → ความถี่, กระแสพิกัดไม่มีกระแสสตาร์ทสูง
    s.load(build((C, W) => { C('src3',4,2,{n:'G1'}); C('vfd',6,7,{n:'VFD1',acc:5,dec:5}); W([3,3],[3,5]); W([4,3],[4,5]); W([5,3],[5,5]);
      C('motor3',9,12,{n:'M1',P:1.1}); W([8,5],[8,4],[12,4],[12,9],[8,9],[8,11]); W([9,5],[9,3],[13,3],[13,10],[9,10],[9,11]); W([10,5],[10,2],[14,2],[14,11],[10,11]);
      C('sw',4,11,{r:1,n:'S1',on:false}); W([3,9],[3,10],[4,10]); W([5,9],[5,12],[4,12]); C('pot',6,11,{n:'RV1',pos:60}); W([6,9],[6,10]); W([7,9],[7,10]); }));
    const v = s.find('VFD1'), m = s.find('M1'); s.run(1); s.find('S1').on = true; s.poke(); let pk = 0;
    for (let k = 0; k < 40; k++){ s.run(0.25); pk = Math.max(pk, s.RES.comp[v.id].Iout); } const R = s.RES.comp[v.id];
    o.run = [+v._f.toFixed(2), +m._sp.toFixed(3), +R.Iout.toFixed(2), +pk.toFixed(2), m._dir];
    s.find('S1').on = false; s.poke(); s.run(3); o.dec = +v._f.toFixed(1);
    // PID ระดับน้ำ (แลดเดอร์/ข้อความ)
    o.pid = ['lad', 'txt'].map(md => { s.load('pidtank'); const P = s.find('PLC1'); P.prog.mode = md; delete P._cp; s.run(1); s.find('S1').on = true; s.poke(); s.run(100);
      const a = [+s.find('TK1').lvl.toFixed(1), +Math.abs(s.find('VFD1')._f).toFixed(1), +s.RES.comp[s.find('VFD1').id].P.toFixed(0)]; s.find('TK1').out = 4.5; s.run(60);
      return a.concat([+s.find('TK1').lvl.toFixed(1), +Math.abs(s.find('VFD1')._f).toFixed(1), s.trend().t.length > 1500]); });
    // Modbus RTU: PLC มาสเตอร์ → VFD
    s.load('pidtank'); const P = s.find('PLC1'), V = s.find('VFD1'); V.run = 'mb'; V.fsrc = 'mb';
    Object.assign(P, {mbOn:true, mbMode:'master', mbList:'1 06 1 1 D12\n1 06 0 1 D11\n1 03 2 2 D13'}); P.prog.mode = 'txt';
    P.prog.txt += 'D11 := 1 IF M0\nD11 := 0 IF NOT M0\nD12 := D10 * 5\n'; delete P._cp; s.find('S1').on = true; s.poke(); s.run(60);
    o.mb = [+s.find('TK1').lvl.toFixed(0), P._img.D[13] === Math.round(Math.abs(V._f)*100), (P._mb || {}).err];
    // ตัวนับ + MOV นิพจน์ + AQ0
    const c = compile('C0 := CTU(I0, I1, 3)\nAQ0 := (CV0 + 1) * 10\nD5 := 2 IF C0'), img = newImage();
    for (const x of [1,0,1,0,1,0]){ img.I[0] = x; runText(c.code, img, 0.1); } o.ctu = [img.C[0].cv, img.C[0].q, img.AQ[0], img.D[5]]; img.I[1] = 1; runText(c.code, img, 0.1); o.ctu.push(img.C[0].cv);
    const lad = [{cmt:'', rows:[{cells:[nc('NO','I0'),null,null,null,null,null,null], out:{k:'CTU', a:'C1', p:2}}], links:[]}, {cmt:'', rows:[{cells:[nc('NO','C1'),null,null,null,null,null,null], out:{k:'MOV', a:'D3', p:'(AI0+10)*2'}}], links:[]}];
    const im2 = newImage(); im2.AI[0] = 5; for (const x of [1,0,1]){ im2.I[0] = x; runLadder(lad, im2, 0.1); } o.lad = [validateLad(lad).length, im2.C[1].cv, im2.D[3]];
    // ฟอลต์: มอเตอร์ 7.5 kW บน VFD 1.5 kW
    s.load('pidtank'); s.find('M1').P = 7.5; s.find('S1').on = true; s.poke(); s.run(30); o.flt = s.find('VFD1')._flt;
    return o; });
  checks.push(['VFD: AVI 6.98 V → 34.9 Hz ทางลาด 10 Hz/s, มอเตอร์ 1.1 kW กระแส 2.55 A ไม่มีกระแสสตาร์ทสูง (< 1.3 × In), ปลด FWD → ลดความถี่',
    nr(vfd.run[0], 34.88, 0.1) && nr(vfd.run[1], 0.698, 0.01) && nr(vfd.run[2], 2.55, 0.05) && vfd.run[3] < 3.3 && vfd.run[4] === 1 && nr(vfd.dec, 4.9, 0.3), JSON.stringify([vfd.run, vfd.dec])]);
  checks.push(['pidtank (แลดเดอร์/ข้อความ): PID คุมระดับ 60% ≈ 25 Hz ปั๊มกินไฟ < 250 W (กฎกำลังสาม), ใช้น้ำมากขึ้น → ≈ 37.6 Hz ระดับยังคง 60%, บันทึกเทรนด์',
    vfd.pid.every(a => nr(a[0], 60, 1) && nr(a[1], 25, 1) && a[2] < 250 && nr(a[3], 60, 1) && nr(a[4], 37.5, 1) && a[5]), JSON.stringify(vfd.pid)]);
  checks.push(['VFD ผ่าน Modbus RTU: PLC เขียนคำสั่ง/ความถี่ อ่านความถี่ขาออกกลับ, ระดับ 60% · CTU นับ 3 → C0, RST ล้าง, AQ0 = 40% · แลดเดอร์ CTU + MOV (AI0+10)*2 = 30 · มอเตอร์ใหญ่เกิน → ฟอลต์ oC',
    vfd.mb[0] === 60 && vfd.mb[1] && vfd.mb[2] === 0 && JSON.stringify(vfd.ctu) === '[3,1,40,2,0]' && JSON.stringify(vfd.lad) === '[0,2,30]' && vfd.flt === 'oC', JSON.stringify([vfd.mb, vfd.ctu, vfd.lad, vfd.flt])]);
  const exr = await page.evaluate(() => { const s = __sim, o = {};
    // ค่าวัดกับระบบอันดับหนึ่ง y = 1 − e^(−t/τ), τ = 1 s: rise 10–90% = τ ln 9 = 2.197 s, settling 2% = τ ln 50 = 3.912 s, IAE = τ
    const t = [], y = []; for (let k = 0; k <= 2000; k++){ t.push(k*0.005); y.push(1 - Math.exp(-k*0.005)); } const m = s.expMetrics(t, y, null, 1, 0); o.fo = [m.rise, m.ts, m.os, m.iae];
    // กวาด Kp ของ PID ใน pidtank: Kp สูงขึ้น overshoot ลดลง, ทุกรอบเข้าเป้า 60%, วงจรคืนสภาพเดิม
    s.load('pidtank'); const lv = s.find('TK1').lvl, pl = s.find('PLC1').pidList, R = s.expRunSync();
    o.runs = R.runs.map(r => [r.v, +r.m.yf.toFixed(1), +r.m.os.toFixed(1), +r.m.ts.toFixed(0), +r.m.en.toFixed(1)]);
    o.restore = s.find('TK1').lvl === lv && s.find('PLC1').pidList === pl && !s.S.comps.some(c => c.t === 'plc' && /PID/.test(c.pidList) && / 8 8 /.test(c.pidList));
    o.csv = s.expCSV(R).split('\n').length; const h = s.reportHTML(); o.rep = [(h.match(/<img/g) || []).length, h.includes('ทดลองแบบชุด'), h.includes('รัง 1'), h.includes('M0 AI0 D1 D10')];
    // เหตุการณ์กลางรอบ + กวาดฟิลด์ของอุปกรณ์ (อัตราใช้น้ำ) ด้วยรูปแบบ เริ่ม:ก้าว:จบ
    const R2 = s.expRunSync({par:'TK1.out', vals:'2:1:4', dur:90, sig:'VFD1.f', sig2:'', tgt:'', tm:0, ev:'S1.on = 1\n@1 PLC1.D1 = 50'});
    o.f = R2.runs.map(r => +r.m.yf.toFixed(1)); o.lv2 = s.find('TK1').out;
    return o; });
  checks.push(['ค่าวัดการตอบสนองขั้น (ระบบอันดับหนึ่ง τ = 1 s): rise 2.20 s, settling 2% 3.91 s, overshoot 0, IAE 1.00',
    nr(exr.fo[0], 2.197, 0.01) && nr(exr.fo[1], 3.912, 0.01) && exr.fo[2] === 0 && nr(exr.fo[3], 1, 0.01), JSON.stringify(exr.fo)]);
  checks.push(['ทดลองชุด pidtank: Kp 1/2/4/8 → overshoot ลดลงตามลำดับ settling เร็วขึ้น ทุกรอบเข้า 60%, คืนวงจรเดิม, CSV + รายงาน (ภาพวงจร/ผลทดลอง, แลดเดอร์, PID)',
    exr.runs.length === 4 && exr.runs.every(r => nr(r[1], 60, 2.5) && r[4] > 5) && exr.runs[0][2] > exr.runs[1][2] && exr.runs[1][2] > exr.runs[2][2] && exr.runs[2][2] > exr.runs[3][2] && exr.runs[3][3] < exr.runs[0][3]
    && exr.restore && exr.csv > 9000 && exr.rep[0] >= 2 && exr.rep.slice(1).every(Boolean), JSON.stringify([exr.runs, exr.restore, exr.csv, exr.rep])]);
  checks.push(['ทดลองชุดกวาดฟิลด์อุปกรณ์ TK1.out = 2:1:4 พร้อมเหตุการณ์ @1 PLC1.D1 = 50 → ความถี่ VFD ≈ 16.7/25/33.3 Hz (ใช้น้ำมาก ปั๊มเร็วขึ้น) และค่าเดิมคืน',
    exr.f.length === 3 && nr(exr.f[0], 16.7, 1) && nr(exr.f[1], 25, 1) && nr(exr.f[2], 33.3, 1) && exr.lv2 === 3, JSON.stringify([exr.f, exr.lv2])]);
  { await page.setViewportSize({width:1400, height:900});
    // โรงงาน 3D: แผนที่เงาทำงาน — พื้นในเงาตู้ควบคุมมืดกว่าพื้นที่โดนแดด, มีอาคาร (ผนังด้านไกล), ไม่มี GL error
    const r3 = await page.evaluate(async () => { __sim.load('factory'); setView('full'); await new Promise(r => setTimeout(r, 300));
      const gl = fx.gl, rc = $('#fx').getBoundingClientRect(), cab = S.fac.items.find(i => i.k === 'cab'), o = {};
      fxDraw(); o.sm = !!(fx.dprog && fx.smap && fx.tmap); o.err = gl.getError(); o.vn = VN/VSTR; o.floor = fx.nFloor/VSTR;
      const px = (x, y, z) => { const p = fxProj(x, y, z, rc), a = new Uint8Array(4);
        gl.readPixels(Math.round(p[0]*gl.drawingBufferWidth/rc.width), Math.round(gl.drawingBufferHeight - p[1]*gl.drawingBufferHeight/rc.height), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, a); return a[0] + a[1] + a[2]; };
      o.sh = px(cab.x - 0.6, 0, cab.z - 0.5); o.lit = px(cab.x + 0.2, 0, cab.z + 1.0);
      setView('off'); return o; });
    checks.push(['โรงงาน 3D สมจริง: แผนที่เงา + AO ทำงาน, พื้นในเงาตู้มืดกว่าพื้นโดนแดด (< 75%), มีอาคาร/ทางเดิน (จุดยอดก่อนเครื่องจักร > 300), ไม่มี GL error',
      r3.sm && r3.err === 0 && r3.lit > 200 && r3.sh < r3.lit*0.75 && r3.floor > 300, JSON.stringify(r3)]);
    await page.evaluate(() => { __sim.load('arduino'); const c = __sim.S.comps.find(x => x.t === 'uno'); ladPid = c.id; ladOpen = true; ladStruct(); });
    await page.waitForTimeout(200); await page.click('#mcode'); await page.keyboard.press('Control+End'); await page.keyboard.press('Enter');
    const items = () => page.evaluate(() => { const p = document.querySelector('#acpop'); return p && !p.hidden ? [...p.querySelectorAll('.it code')].map(x => x.textContent) : null; });
    const r = {}; await page.keyboard.type('d'); r.d = (await items() || []).slice(0, 2);
    await page.keyboard.type('igitalW'); await page.keyboard.press('Enter');
    r.sel = await page.evaluate(() => { const t = document.querySelector('#mcode'); return t.value.slice(t.selectionStart, t.selectionEnd); });
    await page.keyboard.type('9'); await page.keyboard.press('Tab'); await page.keyboard.type('LOW');
    await page.keyboard.press('Escape'); await page.keyboard.press('End'); await page.keyboard.press('Enter'); await page.keyboard.type('Servo sv;'); await page.keyboard.press('Enter'); await page.keyboard.type('sv.');
    r.mem = await items(); await page.keyboard.press('Escape');
    r.code = await page.evaluate(() => { const t = document.querySelector('#mcode').value.split('\n'); return t.slice(-3, -1).join('|'); });
    r.inStr = await page.evaluate(() => { const t = document.querySelector('#mcode'); t.value += '\nSerial.println("di'; t.setSelectionRange(t.value.length, t.value.length); return !!acCtx(t); });
    await page.evaluate(() => { ladOpen = false; ladStruct(); });
    checks.push(['ตัวเขียนโค้ด Arduino: พิมพ์ d → ป๊อปอัป digitalWrite/digitalRead, Enter ใส่ digitalWrite(13, HIGH); เลือกขา, Tab ไปอาร์กิวเมนต์ถัดไป, "sv." → เมธอด Servo, ไม่เด้งในสตริง',
      JSON.stringify(r.d) === '["digitalWrite","digitalRead"]' && r.sel === '13' && r.code === 'digitalWrite(9, LOW);|Servo sv;' && r.mem && r.mem.includes('attach') && r.mem.includes('write') && r.inStr === false, JSON.stringify(r)]); }
  const lint = await page.evaluate(() => { const s = __sim, o = {};
    o.clean = []; for (const k in EX){ let d; try { d = EX[k].f(); } catch (e){ continue; } for (const c of d.comps || []) if (c.code){ if (cToJs(c.code).split('\n').length !== c.code.split('\n').length) o.clean.push(k + ':lines'); if (s.codeLint(c.code, c).length) o.clean.push(k); } }
    const bad = 'Servo sv;\nconst int LED = 9, BTN = 2;\nvoid setup() {\n  pinmode(LED, OUTPUT);\n  Serial.begin(9600)\n  sv.atach(3);\n}\nvoid loop() {\n  if (v = 1) digitalWrite(LED, HIHG);\n  Serial.println("ok");\n}';
    o.bad = s.codeLint(bad, {t:'uno'}).map(q => q.line + q.sev);
    o.syn = s.codeLint('void setup(){}\nvoid loop(){\n  int x = 5 +* 3;\n}', {t:'uno'}).map(q => q.line + ':' + /ไวยากรณ์/.test(q.msg));
    o.br = s.codeLint('void setup(){\n  if (x > 1 {\n  }\n}\nvoid loop(){}', {t:'uno'}).map(q => q.line);
    o.str = s.codeLint('void setup(){\n  Serial.println("abc);\n}\nvoid loop(){}', {t:'uno'}).map(q => q.line + q.msg.slice(0, 7));
    o.nosetup = s.codeLint('void loop(){}', {t:'uno'}).length;
    o.tok = s.edTokens('void loop(){ digitalWrite(13, HIGH); // c\n}').filter(t => t[0]).map(t => t[0] + ':' + t[1].trim()).join(' ');
    // หน้าจอ: ชั้นระบายสีตรงกับ textarea และแสดงจุดแดง/รายการปัญหา
    s.load('arduino'); const c = s.S.comps.find(x => x.t === 'uno'); c.code = bad; ladPid = c.id; ladOpen = true; ladStruct();
    const ta = document.querySelector('#mcode'), pre = document.querySelector('#chl'); o.ui = [document.querySelectorAll('#cgut .e').length, document.querySelectorAll('#ladmsg .prob a').length, pre.querySelectorAll('.sq').length >= 4];
    const pos = ta.value.indexOf('HIHG'), cp = acCaret(ta, pos), li = ta.value.slice(0, pos).split('\n').length - 1, col = pos - ta.value.lastIndexOf('\n', pos - 1) - 1;
    const tw = document.createTreeWalker(pre.children[li], NodeFilter.SHOW_TEXT); let n, acc = 0, rr = null;
    while ((n = tw.nextNode())){ if (n.parentElement.closest('.lens')) continue; if (acc + n.textContent.length >= col){ const r = document.createRange(); r.setStart(n, col - acc); r.setEnd(n, col - acc); rr = r.getBoundingClientRect(); break; } acc += n.textContent.length; }
    const pR = pre.getBoundingClientRect(); o.align = [Math.abs(cp.x - (rr.left - pR.left)) < 2, Math.abs(cp.y - (rr.top - pR.top)) < 2];
    ladOpen = false; ladStruct(); return o; });
  checks.push(['ตัวตรวจโค้ด: ตัวอย่างทุกตัวไม่มีคำเตือนผิด + เลขบรรทัด cToJs คงเดิม · จับ pinmode/ขาด ;/atach/HIHG/= ในเงื่อนไข, ไวยากรณ์ +* บรรทัด 3, วงเล็บไม่ปิด, สตริงไม่ปิด, ไม่มี setup',
    lint.clean.length === 0 && JSON.stringify(lint.bad) === '["4e","5e","6e","9e","9w"]' && JSON.stringify(lint.syn) === '["3:true"]' && JSON.stringify(lint.br) === '[2]'
    && lint.str.length === 1 && lint.str[0].startsWith('2') && lint.nosetup === 1, JSON.stringify(lint)]);
  checks.push(['ระบายสีโค้ด: โทเคน ชนิด/ฟังก์ชัน/ตัวเลข/ค่าคงที่/คอมเมนต์ · ชั้นสีตรงกับเคอร์เซอร์ textarea · จุดแดงที่เลขบรรทัด, ขีดเส้นหยัก, รายการปัญหาคลิกได้',
    lint.tok === 'ht:void hf:digitalWrite hn:13 hc:HIGH hm:// c' && lint.ui[0] === 4 && lint.ui[1] === 5 && lint.ui[2] && lint.align.every(Boolean), JSON.stringify([lint.tok, lint.ui, lint.align])]);
  // แอปบนโทรศัพท์ (PWA): เสิร์ฟผ่าน http ชั่วคราว → manifest + ไอคอน + service worker → ตัดเน็ตแล้วยังเปิดได้
  { const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
    const TY = {'.html':'text/html; charset=utf-8', '.js':'text/javascript', '.webmanifest':'application/manifest+json', '.png':'image/png'};
    const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ r.writeHead(404); r.end(); return; }
      r.writeHead(200, {'content-type': TY[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(r); });
    await new Promise(z => srv.listen(0, '127.0.0.1', z));
    const pctx = await browser.newContext(), pp = await pctx.newPage(), perr = []; pp.on('pageerror', e => perr.push(e.message));
    try {
      // เปิดหน้า root ก่อน (index.html) — ต้องไม่ทับสำเนาของแอปในแคช
      await pp.goto(`http://127.0.0.1:${srv.address().port}/`); await pp.waitForTimeout(400);
      await pp.goto(`http://127.0.0.1:${srv.address().port}/circuit-lab.html`); await pp.waitForTimeout(1200);
      const pr = await pp.evaluate(async () => { const reg = await navigator.serviceWorker.ready; const mf = await (await fetch(document.querySelector('link[rel=manifest]').href)).json();
        return [!!reg.active, mf.short_name, mf.display, (await Promise.all(mf.icons.map(i => fetch(i.src).then(x => x.status)))).every(x => x === 200), mf.icons.some(i => i.purpose === 'maskable')]; });
      await pp.reload(); await pp.waitForTimeout(800); await pctx.setOffline(true); await pp.reload(); await pp.waitForTimeout(1200);
      pr.push(await pp.evaluate(() => typeof __sim === 'object' && __sim.S.comps.length > 0));
      checks.push(['แอปบนโทรศัพท์ (PWA): manifest "Circuit Lab" standalone, ไอคอน 192/512/maskable, service worker ทำงาน, ตัดเน็ตแล้วเปิดแอปได้', pr[0] && pr[1] === 'Circuit Lab' && pr[2] === 'standalone' && pr[3] && pr[4] && pr[5] && !perr.length, JSON.stringify([pr, perr])]);
      // ปุ่มติดตั้ง 📲 + แถบชวนติดตั้ง: iPhone (แสดงวิธีเพิ่มไปยังหน้าจอโฮม) และ Android (จำลอง beforeinstallprompt)
      const { devices } = require('playwright'), url = `http://127.0.0.1:${srv.address().port}/circuit-lab.html`, inst = {};
      for (const [nm, dv] of [['ios', devices['iPhone 13']], ['and', devices['Pixel 7']]]){
        const ic = await browser.newContext({...dv}), ip = await ic.newPage(); await ip.goto(url); await ip.waitForTimeout(500);
        if (nm === 'and') await ip.evaluate(() => { const ev = new Event('beforeinstallprompt'); ev.prompt = () => { window.__prompted = true; }; ev.userChoice = Promise.resolve({outcome:'accepted'}); window.dispatchEvent(ev); });
        await ip.waitForTimeout(3000);
        const r = await ip.evaluate(() => [!document.querySelector('#bInst').hidden, !document.querySelector('#instbar').hidden, document.querySelector('header').scrollWidth <= innerWidth]);
        await ip.tap('#instbar [data-ib="go"]'); await ip.waitForTimeout(300);
        r.push(await ip.evaluate(nm => nm === 'ios' ? !document.querySelector('#modal').hidden && /หน้าจอโฮม/.test(document.querySelector('#modal').textContent) : window.__prompted === true && document.querySelector('#bInst').hidden, nm));
        inst[nm] = r; await ic.close(); }
      inst.file = await page.evaluate(() => [document.querySelector('#bInst').hidden, document.querySelector('#instbar').hidden]);
      checks.push(['ปุ่ม 📲 ติดตั้งแอปที่ส่วนหัว + แถบชวนติดตั้งบนโทรศัพท์: iPhone → วิธีเพิ่มไปยังหน้าจอโฮม, Android → หน้าต่างติดตั้งของเบราว์เซอร์ แล้วปุ่มหายไป, เปิดจากไฟล์ไม่แสดง',
        inst.ios.every(Boolean) && inst.and.every(Boolean) && inst.file.every(Boolean), JSON.stringify(inst)]);
    } finally { await pctx.close(); srv.close(); } }
  // โรงงาน I/O: เซนเซอร์/ตัวขับต่อ PLC ผ่านแท็ก (ไม่ลากสาย)
  { const r = await page.evaluate(() => {
      const s = __sim, o = {};
      const press = (t) => { const st = s.S.fac.items.find(i => i.k === 'station'); s.FXS.press[st.id + '.' + t] = 1; s.run(0.4); delete s.FXS.press[st.id + '.' + t]; };
      const start = k => { s.load(s.EX[k].f()); s.solveNow(); s.run(1); press('b1'); };
      const item = (k, n) => s.S.fac.items.filter(i => i.k === k)[n || 0];
      const bins = () => s.S.fac.items.filter(i => i.k === 'bin').map(i => s.FXS.rt[i.id].metal + s.FXS.rt[i.id].other);
      const plc = () => s.find('PLC1')._img;
      // A → B + STOP
      start('fio_ab'); s.run(60); o.ab = [plc().D[0], s.FXS.cnt.floor, fxMissing().length];
      press('b2'); s.run(1); const c0 = plc().D[0]; s.run(10); o.abStop = [plc().M[0], plc().Q.slice(0, 2).join(''), plc().D[0] - c0];
      // บังคับค่า + อุปกรณ์เสีย
      start('fio_ab'); s.run(10);
      const conv = item('conv'), end = item('photo', 1); s.FXS.force[conv.id + '.run'] = 0; s.run(1); o.force = [plc().Q[0], s.FXS.rt[conv.id].v]; delete s.FXS.force[conv.id + '.run'];
      end.fail = {det:'off'}; s.run(1); const d1 = plc().D[1], d0 = plc().D[0]; s.run(20); o.fail = [plc().D[1] - d1, plc().D[0] - d0, /"fail":\{"det":"off"\}/.test(ser())];
      // คัดความสูง / คัดโลหะ
      start('fio_height'); s.run(80); o.height = [bins(), s.FXS.cnt.wrong, s.FXS.cnt.floor];
      start('fio_wheel'); s.run(80); o.wheel = [bins(), s.FXS.cnt.miss, s.FXS.cnt.wrong, s.FXS.cnt.floor];
      // รีโมต I/O เกินขั้วจริง: เซนเซอร์ → I20, โปรแกรม → Q12 → ไฟในฉาก + แมปอัตโนมัติ + ที่อยู่ผิดชนิด
      start('fio_blank'); const p = s.find('PLC1'), ph = item('photo'), lt = item('light');
      ph.io.det = 'I20'; lt.io.r = 'Q12'; p.prog.txt = 'Q12 := I20'; delete p._cp; s.FXS.force[ph.id + '.det'] = 1; s.run(0.5);
      o.remote = [plc().I[20], plc().Q[12], s.FXS.val[lt.id + '.r'] === undefined ? 'draw' : s.FXS.val[lt.id + '.r'], fout(lt, 'r')];
      s.S.fac.items.forEach(i => delete i.io); fioAuto(); const a = s.S.fac.items.flatMap(i => Object.values(i.io || {}));
      o.auto = [a.length, new Set(a).size, item('emit').io.emit, item('conv').io.run, item('bin').io.count, fioValid('out', 'I3'), fioValid('in', 'I31'), fioValid('out', 'Q32')];
      fioOpen(true); o.win = [document.querySelectorAll('#iowin tr[data-k]').length, !document.querySelector('#iowin').hidden]; fioOpen(false);
      // เดินชม: ระดับสายตา เดินหน้า 1 m ตามทิศที่มอง แล้วออกคืนมุมกล้องเดิม
      const cam = [fx.dist, fx.yaw, fx.pitch]; fxWalk(true); const e0 = fxEyePos(); fxMove(1, 0, 0); const e1 = fxEyePos();
      o.walk = [e0[1], Math.hypot(e1[0] - e0[0], e1[2] - e0[2]), e1[1] - e0[1]]; fxWalk(false); o.walk.push([fx.dist, fx.yaw, fx.pitch].every((v, i) => Math.abs(v - cam[i]) < 1e-9));
      return o;
    });
    checks.push(['โรงงาน I/O A→B: START ในฉาก → กล่องถึงถัง ≥ 12 ไม่ตกพื้น · STOP (NC) หยุดสายพานและการนับ', r.ab[0] >= 12 && r.ab[1] === 0 && r.ab[2] === 0 && r.abStop[0] === 0 && r.abStop[1] === '00' && r.abStop[2] === 0, JSON.stringify([r.ab, r.abStop])]);
    checks.push(['โรงงาน I/O บังคับค่า/อุปกรณ์เสีย: บังคับสายพาน OFF ทั้งที่ Q0 = 1 · เซนเซอร์ปลายทางเสียค้าง → PLC ไม่นับแต่กล่องยังลงถัง · บันทึกไปกับวงจร',
      r.force[0] === 1 && r.force[1] === 0 && r.fail[0] === 0 && r.fail[1] >= 4 && r.fail[2], JSON.stringify([r.force, r.fail])]);
    checks.push(['โรงงาน I/O คัดความสูง (โต๊ะหมุน): เตี้ย/สูง ลงถังของตัวเอง ≥ 2 ใบ ไม่คัดผิด ไม่ตกพื้น', r.height[0].every(n => n >= 2) && r.height[1] === 0 && r.height[2] === 0, JSON.stringify(r.height)]);
    checks.push(['โรงงาน I/O คัดโลหะ (ล้อป๊อปอัป): สองถัง ≥ 2 ใบ ไม่หลุด ไม่คัดผิด ไม่ตกพื้น', r.wheel[0].every(n => n >= 2) && r.wheel[1] === 0 && r.wheel[2] === 0 && r.wheel[3] === 0, JSON.stringify(r.wheel)]);
    checks.push(['โรงงาน I/O รีโมต I20 → Q12 · แมปอัตโนมัติไม่ซ้ำ · ที่อยู่ผิดชนิดใช้ไม่ได้ · หน้าต่าง I/O', r.remote[0] === 1 && r.remote[1] === 1 && r.remote[3] === 1 &&
      r.auto[0] === r.auto[1] && r.auto[2] === 'Q0' && r.auto[3] === 'Q1' && r.auto[4] === 'D20' && !r.auto[5] && r.auto[6] && !r.auto[7] && r.win[0] >= 10 && r.win[1], JSON.stringify([r.remote, r.auto, r.win])]);
    checks.push(['โรงงาน 3D เดินชม: ระดับตา 1.65 m เดินหน้า 1 m ไม่ลอยขึ้นลง ออกแล้วคืนมุมกล้อง', Math.abs(r.walk[0] - 1.65) < 0.01 && Math.abs(r.walk[1] - 1) < 0.01 && Math.abs(r.walk[2]) < 0.01 && r.walk[3], JSON.stringify(r.walk)]); }
  { const r = await page.evaluate(() => {
      const keys = EXCAT.flatMap(c => c[1]), opts = [...document.querySelectorAll('#ex optgroup option')].map(o => o.value);
      const miss = Object.keys(EX).filter(k => k !== 'blank' && !keys.includes(k)), extra = keys.filter(k => !EX[k]);
      const bad = [];
      for (const k of ['rectifier', 'home', 'pfc']){ __sim.load(k); __sim.solveNow(); const lines = __sim.spNetlist().split('\n').filter(l => /^[A-Za-z]/.test(l));
        const names = lines.map(l => l.split(/\s+/)[0].toLowerCase()); if (new Set(names).size !== names.length || lines.some(l => /Rser=/.test(l))) bad.push(k); }
      const cab = ph => cableAmp({A:2.5, ph, mat:'Cu', meth:'B', amb:30, grp:1});
      return {miss, extra, dup:keys.length - new Set(keys).size, n:opts.length, total:Object.keys(EX).length - 1, bad, cab:[cab('1'), cab('3')]};
    });
    checks.push(['เมนูตัวอย่างเป็นหมวด: ทุกตัวอย่างอยู่หมวดเดียว ไม่ตกหล่น', !r.miss.length && !r.extra.length && !r.dup && r.n === r.total, JSON.stringify(r)]);
    checks.push(['netlist SPICE: ชื่อไม่ซ้ำ ไม่มี Rser (ngspice รันได้) · พิกัดสาย 2.5 mm² 30 °C ≈ 24 A (1 เฟส) / 21 A (3 เฟส)',
      !r.bad.length && Math.abs(r.cab[0] - 24) < 0.5 && Math.abs(r.cab[1] - 21) < 0.5, JSON.stringify([r.bad, r.cab])]); }
  { const r = await page.evaluate(() => {
      const flat = PAL.flatMap(([, subs]) => subs.flatMap(([, ts]) => ts)), mains = EXCAT.map(c => c[0].split(' · ')[0]).filter((v, i, a) => v !== a[i - 1]);
      const open = () => [...document.querySelectorAll('#plist .pg[open]>summary')].map(s => s.dataset.g);
      const q = document.querySelector('#psearch'), find = v => { q.value = v; q.dispatchEvent(new Event('input')); };
      const before = open();
      document.querySelector('#plist summary[data-g="เครื่องมือวัด"]').click(); const saved = JSON.parse(localStorage.getItem('circuit-lab-pal'));
      find('vfd'); const hit = [!!document.querySelector('#plist button[data-t="vfd"]'), document.querySelectorAll('#plist .pg:not([open])').length];
      find(''); const after = open();
      document.querySelector('#plist summary[data-g="เครื่องมือวัด"]').click();
      return {miss: Object.keys(T).filter(t => !flat.includes(t)), dup: flat.length - new Set(flat).size, order: mains.join('|') === PAL.map(c => c[0]).join('|'), before, saved, hit, after};
    });
    checks.push(['หมวดอุปกรณ์: ทุกชนิดอยู่ที่เดียว · หมวดตัวอย่างเรียงตามหมวดหลักชุดเดียวกัน', !r.miss.length && !r.dup && r.order, JSON.stringify([r.miss, r.dup, r.order])]);
    checks.push(['แถบอุปกรณ์พับได้: เริ่มกางหมวดพื้นฐาน จำหมวดที่กาง ค้นหาแล้วกางหมวดที่พบ ล้างคำค้นคืนเดิม',
      r.before.join() === 'พื้นฐานวงจร' && r.saved.includes('เครื่องมือวัด') && r.hit[0] && r.hit[1] === 0 && r.after.join() === 'พื้นฐานวงจร,เครื่องมือวัด', JSON.stringify([r.before, r.saved, r.hit, r.after])]); }
  // ---------- มุมมองอุปกรณ์จริง + แมกเนติกคอนแทกเตอร์ครบตัว ----------
  { const rp = await browser.newPage({viewport:{width:1400, height:1000}}), rerr = []; rp.on('pageerror', e => rerr.push(e.message));
    await rp.route(/fonts\.(googleapis|gstatic)\.com/, x => x.abort());
    await rp.goto('file://' + path.resolve(__dirname, '..', 'circuit-lab.html'));
    const first = await rp.evaluate(() => [REAL, $('#bSym').classList.contains('on')]);
    const w = await rp.evaluate(() => { loadEx('wiring'); const s = window.__sim, f = n => s.find(n), out = [REAL];
      const st = () => [+!!f('KM1')._on, +!!f('KM2')._on, +!!f('M1')._run, f('M1')._run ? s.RES.comp[f('M1').id].dir : 0].join('');
      const press = n => { f(n)._pr = true; needSolve = true; s.run(0.3); f(n)._pr = false; needSolve = true; s.run(1.5); out.push(st()); };
      s.run(0.3); press('FWD'); press('REV'); press('STOP'); press('REV'); press('FWD'); press('STOP');
      f('KM1').hf = 'weld'; needSolve = true; s.run(2); out.push(st()); delete f('KM1').hf; needSolve = true; s.run(3);
      f('KM1').hf = 'open'; needSolve = true; press('FWD'); delete f('KM1').hf;
      f('KM1').V = 24; press('FWD'); out.push(!!f('KM1')._burnt, warnList().some(x => /คอยล์ KM1 ไหม้/.test(x[1])));
      return out; });
    checks.push(['คอนแทกเตอร์ครบตัว: FWD/REV อินเตอร์ล็อกกันได้ เชื่อมติด/คอยล์ขาด/คอยล์ไหม้ถูกต้อง',
      w.join(' ') === 'true 1011 1011 0000 011-1 011-1 0000 1011 0000 0000 true true', w.join(' ')]);
    const all = await rp.evaluate(() => { const bad = []; setReal(true);
      for (const k of Object.keys(EX)) try { window.__sim.load(EX[k].f()); fit(); draw(performance.now()); } catch (e){ bad.push(k + ': ' + e.message); }
      for (const t of Object.keys(T)) try { window.__sim.load({v:2, nid:3, comps:[mkComp(t, 5, 5, {id:1, n:'X1'})], wires:[]});
        for (const rot of T[t].pins ? [0] : [0,1,2,3]){ S.comps[0].r = rot; draw(performance.now()); } } catch (e){ bad.push(t + ': ' + e.message); }
      return {bad, png:(circuitPNG() || '').slice(0, 22)}; });
    checks.push(['มุมมองอุปกรณ์จริง: วาดได้ทุกชนิด ทุกทิศ และทุกตัวอย่าง · ส่งออก PNG ได้', all.bad.length === 0 && all.png === 'data:image/png;base64,', all.bad.join(' | ')]);
    await rp.evaluate(() => { loadEx('wiring'); });
    await rp.waitForTimeout(300);
    const q = await rp.evaluate(() => { const c = window.__sim.find('FWD'), b = $('#cv').getBoundingClientRect(); return {x:b.left + view.x + c.x*G*view.z, y:b.top + view.y + (c.y*G - 27)*view.z}; });
    await rp.mouse.move(q.x, q.y); await rp.mouse.down(); await rp.waitForTimeout(600); await rp.mouse.up(); await rp.waitForTimeout(600);
    const tap = await rp.evaluate(() => !!window.__sim.find('KM1')._on);
    await rp.click('#bSym'); const off = await rp.evaluate(() => [REAL, localStorage.getItem('circuit-lab-real')]);
    await rp.click('#bReal'); await rp.reload(); const kept = await rp.evaluate(() => [REAL, $('#bReal').classList.contains('on')]);
    checks.push(['มุมมองอุปกรณ์จริง: เริ่มเป็นผังสัญลักษณ์ กดที่หัวปุ่มได้ สลับและจำค่าที่เลือกไว้',
      first.join() === 'false,true' && tap && off.join() === 'false,0' && kept.join() === 'true,true' && !rerr.length, JSON.stringify({first, tap, off, kept, rerr})]);
    await rp.close(); }
  checks.push(['ไม่มี error ในหน้าเว็บ', errors.length === 0, errors.join(' | ')]);

  let fail = 0;
  for (const [name, ok, v] of checks){ if (!ok) fail++; console.log((ok ? 'ผ่าน  ' : 'ไม่ผ่าน ') + name + '  → ' + (typeof v === 'number' ? +v.toFixed(5) : v)); }
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
