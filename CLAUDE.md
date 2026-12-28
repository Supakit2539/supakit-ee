# แผงทดลองวงจรไฟฟ้า (Circuit Lab)

เว็บแอปหน้าเดียวสำหรับสอนและจำลองวงจรไฟฟ้า: DC, AC 1 เฟส/3 เฟส, ตู้ควบคุมรีเลย์,
PLC (แลดเดอร์ + ข้อความ), HMI ผ่าน RS-485, ระบบปั๊มน้ำ–ถังน้ำ ไมโครคอนโทรลเลอร์ (Arduino Uno, ESP32, Raspberry Pi Pico) เซนเซอร์ (บอร์ดและอุตสาหกรรม) อุปกรณ์อิเล็กทรอนิกส์ ออสซิลโลสโคป และมุมมองโรงงาน 3D ที่ควบคุมด้วยวงจร/PLC บนแผง
ผู้ใช้คนไทย: ข้อความใน UI เป็นภาษาไทยทั้งหมด

> repo `Supakit2539/supakit-ee` (เดิมชื่อ `-`, Pages: https://supakit2539.github.io/supakit-ee/) · ย้ายมาจาก repo `Supakit2539/claude-rc` (ประวัติ commit เดิมอยู่ที่นั่น) · `index.html` เป็นเพียงหน้าส่งต่อไป `circuit-lab.html` (หน้าแรกของ GitHub Pages)

## ไฟล์
- `circuit-lab.html` — ทั้งแอปอยู่ในไฟล์เดียว (HTML + CSS + JS, ไม่มี build step, ไม่มี dependency)
  ฟอนต์จาก Google Fonts: IBM Plex Sans Thai, IBM Plex Mono
- เปิดดูได้โดยตรงในเบราว์เซอร์ (file://)
- `tests/circuit-lab.test.js` — ชุดทดสอบ Playwright
- `tests/validate.js` → `VALIDATION.md` — เทียบผลจำลองกับค่าอ้างอิงแยกต่างหาก (สูตร, ngspice, แหล่งภายนอก); แก้แบบจำลองแล้วให้รันใหม่และอ่านแถว ⚠️ (อย่าแก้ค่าอ้างอิงให้ตรงโปรแกรม) · ห้ามแก้ `VALIDATION.md` ด้วยมือ
- แอปบนโทรศัพท์ (PWA): `circuit-lab.webmanifest`, `circuit-lab-sw.js` (service worker: HTML เครือข่ายก่อน/ไฟล์อื่นสำเนาในเครื่องก่อน รวมฟอนต์ Google, แคช `circuit-lab-vN` — เพิ่มเลขเมื่อเปลี่ยนรายการ CORE),
  `icons/circuit-lab-{192,512,maskable-512,apple-180}.png` · `pwaInit()` ใส่ลิงก์ manifest/ไอคอนและลงทะเบียน SW เฉพาะเมื่อเปิดผ่าน http(s) ที่ไม่ใช่ claude.ai (`pwaHost`);
  ปุ่มติดตั้ง (`beforeinstallprompt` → `pwaInstall`, iOS แสดงวิธี "เพิ่มไปยังหน้าจอโฮม") ในเมนูไฟล์ `#finstall` และ ⋯ เมนู · standalone ใช้ safe-area ที่ส่วนหัว
  `APP_VER` (ต้นสคริปต์) แสดงท้าย ⋯ เมนู — **เพิ่มเลขทุกครั้งที่ push ของใหม่** · SW ขอ HTML แบบ `cache:'no-cache'` (ไม่ติดสำเนา HTTP 10 นาที)
  ปุ่มไอคอน 📲 ที่ส่วนหัว `#bInst` (โทรศัพท์แสดงเป็นไอคอนอย่างเดียว) + แถบชวนติดตั้ง `#instbar` บนโทรศัพท์ (ขึ้นหลัง 2.5 s, ✕ = เลื่อนไป 7 วันใน localStorage `circuit-lab-instbar`) — `pwaRefresh()` แสดงทั้งหมดเมื่อ `pwaCanInstall()`

## โครงสร้างโค้ด (ตามลำดับในไฟล์ `<script>`)
1. **ค่าคงที่และชนิดอุปกรณ์** — `T` คือรีจิสทรีของอุปกรณ์ทุกชนิด (`nm` ชื่อไทย, `pre` คำนำหน้าชื่ออัตโนมัติ, `d` ค่าเริ่มต้น)
   - อุปกรณ์ 2 ขั้ว: ไม่มี `pins`; มี `L` (ครึ่งความยาว, ค่าเริ่มต้น 1 ช่อง) หมุนได้ด้วย `r` (0–3); ขั้วแรก = + / แอโนด / L
   - บล็อก: มี `pins` (ออฟเซ็ตแบบกริด + ชื่อขั้ว) และ `box`, หมุนไม่ได้
   - `pinsOf(c)` คืนพิกัดกริดของขั้ว
   - ห้ามตั้งชื่อฟิลด์ว่า `t` (ชนิดอุปกรณ์) — เวลาตั้งของไทเมอร์ใช้ `td`
   - **หมวดแถบอุปกรณ์** `PAL` = [หมวดหลัก, [[หมวดย่อย, [ชนิด]]]] — อุปกรณ์ใหม่ต้องใส่หมวดเดียว (เทสต์ตรวจว่าครบและไม่ซ้ำ); หมวดหลัก 9 หมวดใช้ชื่อและลำดับเดียวกับ `EXCAT`;
     หมวดหลักพับได้ จำที่กางไว้ใน localStorage `circuit-lab-pal` (ครั้งแรกกางเฉพาะพื้นฐาน) ค้นหาแล้วกางทุกหมวดที่พบ
   - **รุ่น/ชนิดย่อย**: `MODELS[ชนิด] = [{id, nm, sh, p, spec}]` — `applyModel(c, id)` คัดลอก `p` ลงอุปกรณ์และเก็บ `c.model`;
     `modelOf(c)` คืนรุ่นปัจจุบัน; แก้ฟิลด์ที่อยู่ใน `p` แล้ว `c.model = ''` (กำหนดเอง) · แถบซ้ายแสดงรุ่นย่อยแบบพับได้ + ช่องค้นหา (`renderPalette`)
     ค่าในแค็ตตาล็อกเป็นสเปกทั่วไปของอุปกรณ์จริง (ไม่อ้างยี่ห้อ) เช่น MCB B/C/D, ฟิวส์ gG/aM/F/T, มอเตอร์ IE3, สาย THW ตาม mm², 1N4007, 2N2222, IRLZ44N
   - งานไฟฟ้ากำลัง/อุตสาหกรรม: `rcd` (ตัดเมื่อ |I_L + I_N| > IΔn, RCBO มีกระแสเกิน), `human` (ร่างกาย ~1 kΩ), `ol` (โอเวอร์โหลด Class 10, NC 95–96),
     `motor6` (6 ขั้ว U1–U2/V1–V2/W1–W2 สำหรับสตาร์-เดลต้า), `cable` (R = ρL/A, ตารางกระแส `CABLE`), `capbank` (kvar ต่อเดลต้า), `pmeter` (V, I, P, Q, PF, kWh),
     สวิตช์ `swint` (4 ทาง), `estop` (NC ล็อก), `sel3` (3 ตำแหน่ง)
   - มอเตอร์เหนี่ยวนำใช้ `motY()`: กระแส = Ist × In และ pf ≈ 0.35 ตอนสตาร์ท ลดลงตาม `_sp²`; เร่งถึงความเร็วพิกัดใน 1.5 s (`continuous`);
     ความเร็วเปลี่ยนเกิน 2% ต้องแก้วงจรใหม่ (`spDirty`) · `motor3.conn` = Y/D · มอเตอร์ DC มีแรงเคลื่อนย้อนกลับ (กระแสลดเมื่อหมุน)
   - **การป้องกันกระแสเกิน (TCC)**: `protRates(c, I)` → [อัตราสะสมความร้อน/s, เวลาตัดแม่เหล็ก] ชุดเดียวใช้ทั้งจำลองและกราฟ (`protTime` = เวลาตัดจากสภาพเย็น):
     MCB/RCBO ความร้อน (x² − 1)/30 เมื่อ x > 1.13, x ≥ `im` (ว่าง = B5/C10/D20 ตาม `MCB_MAG`) → 10 ms + `sd` (หน่วง MCCB, ช่วงนี้ไม่คิดความร้อน)
     ฟิวส์ (x² − 1)/`tc` + 10·(x/`inst`)^6 ใต้ inst / ^2 เหนือ inst (`inst` = × In ที่ขาดใน 0.1 s) · OL (x² − 1)/(51·cls) (เฟสขาด ×2)
     `protStep(dt)` ต้น `discrete`: หาตัวที่ถึงเวลาตัดเร็วสุดในสเต็ป → ตัดเฉพาะตัวนั้น (ห่าง < 0.1 ms = พร้อมกัน) ตัวอื่นสะสมถึงเวลานั้น → เลือกตัดได้จริง · `protTrip` เก็บ `_ti` กระแส `_tt` เวลา
     หน้าต่าง TCC (`#tccwin`, ปุ่ม `#bTcc`, `tccOpen`/`tccUI`/`tccPaint` log-log 1 ms–10⁴ s, ▲ กระแสที่ไหล, ✕ จุดตัดล่าสุด, เส้น Isc = `sysIsc()` หรือกรอกเอง `TCC.isc`)
     `protTree()` หาคู่ต้นทาง→ปลายทางที่ติดกัน (`protReach(ex)`: ถอดตัว ex แล้วขั้วปลายทางหลุดจากแหล่งจ่าย) · `protSel(a, b, Imax)` ไล่กระแสหาจุดแรกที่ต้นทางตัดก่อน/พร้อมกัน
     ตัวอย่าง `selectivity` (`tcc:true` → `loadEx` เปิดหน้าต่างเอง): ฟิวส์ NH gG 100 A + C16/C10, S1 ลัดวงจร 1.38 kA · รุ่น `mccb250s` (im 10, sd 0.1 s), `nh63`
   - **ตู้ควบคุมไฟฟ้ากำลัง**: `mpcb` เบรกเกอร์มอเตอร์ (1 3 5 / 2 4 6 + ช่วย 13–14; `Ir` ตั้ง, `In` สูงสุดของช่วง, `im` 13, `cls`, `icu`) อยู่ใน `PROT_T` (ความร้อนแบบ ol, เฟสขาด ×2, แม่เหล็ก ≥ im × In → 5 ms), `mpcbOn`, แตะ = โยกขึ้น/ลง
     `pfr` รีเลย์ป้องกันเฟส (L1 L2 L3 / 11 12 14, `nolab`): `pfrState` จากแรงดันระหว่างสาย → ลำดับบวก/ลบ → off / loss (< 60%, ตรวจก่อน) / seq (V2 > 1.05·V1) / asym / uv / ov (`PFR_ST`),
     `pfrTick` ใน discrete: ปกติ 0.5 s → `_ok` (11–14 ปิด), ผิดปกติ ≥ `td` (เฟสขาด/ลำดับผิด ≤ 0.2 s) → เปิด, `_last` · `ct` หม้อแปลงกระแส (P1 P2 / S1 S2 ซ้าย, NV 1): ปฐมภูมิ = แหล่งแรงดัน 0 V,
     AC ฉีดกระแส j/k ที่ S1→S2 (`ctK` = ip/is) + รีแอกแตนซ์แม่เหล็ก `ctXm` = 2000/is Ω (เปิดวงจร → Is·Xm ≈ 1.4 kV, `ctOpen` เตือน), DC ไม่ผ่าน · แอมมิเตอร์ `k` = อัตราส่วน CT (หน้าปัดคูณ)
     `tr3` หม้อแปลง 3 เฟส (H1–H3 / X1–X3 X0, NV 3 + `_star`): `tr3W` ขดเฟส k คู่ขดปฐมภูมิ `pq[k]` (Dyn11 = Hk–Hk+1 → นำ 30°, Dyn1 = Hk–Hk+2, Yyn0 = Hk–สตาร์ + Y ลำดับศูนย์ 0.5 pu ลงดิน), `tr3Z` = Uk·V2²/S ต่อเฟส,
     แม่เหล็ก 1.5% · ผล `R.sh` เฟส VX1 − VH1, `R.I1` กระแส H, `R.I2`/`R.vw`/`R.iw` (กราฟสด), `R.In`, `R.S2` · `sysIsc` รวม tr3 · `passPairs(o)` = คู่ขาที่ต่อกันของ k3/ol/mpcb/ct ใช้ทุก union-find
     **ขนาดสาย วสท.** (`cable`: `meth` A–E `CABLE_METH`, `amb` °C `cableFt`, `grp` `CABLE_GRP`, `ph` 1/3, `vdl` %): `cableAmp` = ตาราง (2 ตัวนำ) × ตัวคูณ × `cablePh` (3 เฟส 0.875), `cableCheck` → {Ib, Iz, vd % (สาย 70 °C `cableRd`; การจำลองใช้ `cableR` สายเย็น; ×2 หรือ ×√3), P/In อุปกรณ์ป้องกันที่กระแสเท่ากัน (`cableProt`), recA, recIn (`STD_IN`)}
     → แผงขวา + `warnList` (Ib > Iz, In > Iz = ไม่ได้รับการป้องกัน, แรงดันตกเกิน) · ตัวอย่าง `mpanel`, `tr3`, `cablecalc` · อุปกรณ์ตู้ควบคุมอยู่ในหมวดแถบซ้ายตามหน้าที่
   - ไทเมอร์ `mode` = TON/TOF; คอยล์ `dc` = คอยล์ไฟตรง (R = V²/P)
   - MOSFET นำบางส่วนเมื่อ Vth < Vgs < `Vfull` (`c._mg` 0–1); BJT ใช้ `Vbe`; 78xx ใช้ `drop`; มีการเตือนเมื่อเกินพิกัด (`Pr`, `Vr`, `In`, `Imax`, `Pmax`, ขนาดสาย)
   - อุปกรณ์รุ่นหลังเพิ่มเข้า `T` ทีละตัวหลังประกาศหลัก (ไมโครคอนโทรลเลอร์, `pot`, เซนเซอร์)
   - เซนเซอร์ 2 ขั้ว: `ldr` (`ldrR`), `ntc` (`ntcR`), `limit`, `buzzer`; โมดูล (บล็อก): `pir`, `sr04`, `dht`, `soil`, `servo`, `prox`, `photo`, `tx420`
     `SENS[t] = [ขาไฟเลี้ยง, ขากราวด์]` ใช้ตรวจไฟเลี้ยง (`c._pw`); ค่าสิ่งแวดล้อม (lux, temp, dist, moist, det ฯลฯ) เป็นฟิลด์ที่บันทึกได้
     โมดูลดิจิทัลต่อขา OUT ไปขาไฟเลี้ยง/กราวด์ด้วย 100 Ω; แอนะล็อกเป็นวงจรแบ่งแรงดัน; `prox`/`photo` PNP/NPN สวิตช์ OUT ไป +V/0V
     `tx420` เป็นแหล่งกระแส 4–20 mA (`txI`) เมื่อแรงดันลูป ≥ 10 V (สถานะพีชคณิต `c._on`)
   - เซนเซอร์อุตสาหกรรมดิจิทัล 3 สาย (`DIG3`): `prox`, `photo`, `capx` คาปาซิทีฟ, `magsw` แม่เหล็กกระบอกลม, `ultra` อัลตราโซนิก (`dist` ≤ `sp`), `curtain` ม่านแสง (OSSD ON เมื่อไม่ถูกบัง),
     `gasdet` (`lel` ≥ `sp`) — ใช้ stamp เดียวกัน (OUT → +V หรือ 0V ตาม `kind`), สถานะจาก `dig3Act(c)` × ไฟเลี้ยง ≥ 10 V (`c._pw`)
   - สวิตช์กระบวนการ 2 ขั้ว (`PSW`): `presw`, `flowsw`, `tstat` — `pv` ถึง `sp` → `c._st` ทำงาน, คืนเมื่อ ≤ `sp − hys` (`pswAct`), หน้าสัมผัส `mode` NO/NC (`pswClosed`)
   - `MODELS` มีรุ่นจริงของ prox (M8–M30), photo (diffuse/BGS/retro/through-beam), capx, magsw, ultra, curtain (Type 2/4), gasdet, presw, flowsw, tstat, tx420 (PT100/TC-K/ความดัน/ระดับ/การไหล/โหลดเซลล์/%RH), limit
     (ตัวอย่างที่สร้างด้วย `build` ไม่เรียก `applyModel` — ใส่ค่าสเปกเองถ้าต้องการ)
   - อิเล็กทรอนิกส์: 2 ขั้ว `diode`, `zener`, `dcm`; บล็อก `npn`, `pnp`, `nmos`, `reg` (78xx), `opto`, `ne555`, `seg7`, `rgb`, `spdt`
     รอยต่อ PN แบบ piecewise ใน `JUNC[t](c)` = `[ขาแอโนด, ขาแคโทด, Vf, R]` ต่อรอยต่อ ใช้ตัวแปรกระแส 1 ตัว (`NV`), สถานะใน `c._js[i]`
     (diode 1, zener 2 = ตรง + ซีเนอร์, seg7 8, rgb 3, opto 1) · ทรานซิสเตอร์ BJT: สถานะ `c._bj` = off/act/sat, ตัวแปร 2 ตัว (Ib, Ic);
     AC (เฟเซอร์) ใช้แบบจำลองสัญญาณเล็ก rπ = β·Vt/Ic (`c._ic` จากผล DC, `c._icu` ค่าที่ใช้ — ต่างเกิน 2% → วนแก้ใหม่) + Ic = β·Ib จึงเห็นอัตราขยายบนสโคป
     MOSFET: สวิตช์ตาม Vgs ≥ Vth (`c._mon`) · 78xx: แหล่งแรงดัน `c._vs` = min(V, Vin − 2) ดึงกระแสจากขา IN · NE555: สลับ OUT ใน `discrete` ตาม `timing555()`, ถ้าคาบ < 0.1 s ใช้ค่าเฉลี่ย
     ทุกตัวจำลองเฉพาะไฟ DC · BJT จำลองสดมีความต้านทานรั่ว B–E 10 MΩ (ค่าน้อยกว่านี้ทำจุดไบแอสเพี้ยน)
   - **ลอจิก/ออปแอมป์** (บล็อก 4×4 ช่อง, `nolab` = วาดป้ายขาเอง, ชุด `NLT`): `gate` (A B Y VCC GND; `fn` AND/OR/NOT/NAND/NOR/XOR/XNOR ตาม `GFN`, `fam` HC/4000/LS ตาม `LFAM`, `st` ชมิตต์),
     `dff` (D CLK Q Q̄ VCC GND; ขอบขาขึ้น, `c._ck`), `opamp` (IN− IN+ OUT V+ V−; `A`, `gbw` MHz, `ro`, `hd`/`ld` สวิงห่างราง, `vmin`/`vmax`, `iq`, `isc` mA, `oc` = คอมพาราเตอร์ open collector)
     ฟังก์ชันร่วมของทั้ง solver ปกติและ `trRun`: `nlStamp(c, n, add, rhs, md)` (md = {ac, w} หรือ {h}), `nlUpdate(c, V, h, edge)` (สถานะ `_pw`, `_ib` บิตอินพุตพร้อมฮิสเทอรีซิส `lthr`, `_q`;
     ออปแอมป์ `_os` lin/hi/lo, `_sk` ทิศกระแสขาออก → รางที่จ่าย, `_x` สถานะขั้ว GBW), `nlRes` · ขาออกเกต = Norton ไป VCC/GND ผ่าน `roH`/`roL`; อินพุต CMOS 1 GΩ, TTL pull-up 20 kΩ
     ออปแอมป์: E = กลางไฟเลี้ยง + A·(V+ − V−) ผ่าน `ro` (AC: A/(1 + jf/fp), transient: ขั้วเดียวแบบ implicit, ตอนอิ่มตัวตั้ง `_x` ที่ราง กัน wind-up)
     ป้อนกลับบวก: `opUnstable` แก้ซ้ำด้วยการรบกวน e0 = 1 → dE/de0 < 0 = สมดุลไม่เสถียร → ดีดไปรางตรงข้ามกับ `_last` (ชมิตต์ทริกเกอร์/ออสซิลเลเตอร์ทำงานได้ทั้ง DC และตามเวลา)
     เมื่อโหมดตามเวลาทำงาน (`trOn`) solver ปกติไม่แตะสถานะเหล่านี้ · FORCE ของสโคปไม่ทำให้ D-FF จับขอบ · `nodeLinked` ใช้เตือนอินพุตลอย
   - **ไอซีลอจิกหลายขา** (`DIG[t] = {vcc, gnd, ins, outs, roH?, run(c, b, r)}` → บิตขาออก, −1 = Hi-Z; อยู่ใน `NLT` จึงใช้ `nlStamp`/`nlUpdate`/`nlRes` ร่วม,
     ขอบขาขึ้น `r` จาก `c._pb`, ขาออกใน `c._ob`): `cd4017` (CLK EN RST → Q0–Q9 CO, `_cnt`), `hc595` (SER SRCLK RCLK OE̅ MR̅ → Q0–Q7 Q7S, `_sr`/`_lt`),
     `cnt4` (CD4518 BCD / CD4520 ฐานสอง ตาม `mode`, CLK EN RST → Q0–Q3), `cd4511` (ขาออก a–g ด้านบน — วาง seg7 ไว้เหนือไอซีต่อตรงได้; A–D LT̅ BI̅ LE ด้านล่าง, `_lt`, เลข 6/9 ไม่มีหาง)
     ไมโครคอนโทรลเลอร์ `digitalWrite` แก้วงจรทันทีเมื่อมีไอซีจับขอบ (DIG/dff) เพื่อไม่พลาดขอบนาฬิกา · `shiftOut(data, clock, MSBFIRST|LSBFIRST, ค่า)`
   - **ไทริสเตอร์** (อิเล็กทรอนิกส์กำลัง): `scr` (A K G), `triac` (MT2 MT1 G), `diac` (2 ขั้ว) — รอยต่อใน `JUNC` มีตัวเลือกที่ 5 `{von, ih, gate:[ดัชนีรอยต่อเกต], igt}`:
     ขาหลักเริ่มนำเมื่อไบแอสตรงและรอยต่อเกตนำด้วยกระแส ≥ Igt (`trRun` ใช้ Igt × min(1, 20 µs/ก้าว) = ประจุเกตของพัลส์ DIAC ที่สั้นกว่าก้าวเวลา), นำค้าง (สลัก) จนกระแส < Ih;
     DIAC เริ่มนำเมื่อ V ≥ `von` (Vbo) แล้วตกเหลือ Vbo − dV · `trRun` ตัดสินสถานะทุกรอยต่อจากผลรอบเดียวกันก่อนแล้วจึงเปลี่ยน (`flip`) — กระแสเกตต้องมาจากรอยต่อเกตที่นำอยู่จริง
     · มุมจุดชนวน `c._fa` (องศาในครึ่งคาบ) แสดงบนสัญลักษณ์/แผงขวา · `thyI(c)` ดัชนีรอยต่อขาหลัก · `drawThy` (ไม่มีกรอบ) · รุ่น BT151/C106D/TYN612, BT136/BT139/BTA41, DB3/DB4
     · ตัวอย่าง `dimmer` (TRIAC + DIAC + RC 470 kΩ/0.1 µF + สโคป CH1 แรงดันสาย, CH2 ⊂ H1), `scrlatch` (SCR สลัก DC, S1 จุดชนวน, S2 NC ตัด)
   - ไอซีแอนะล็อก: `lm317` (IN ADJ OUT, NV 1, สถานะ `_rs` = reg: V(OUT) − V(ADJ) = `Vref` / do: V(IN) − V(OUT) = `drop` / off; กระแส ADJ 50 µA; รุ่น LM317T/LM317L/AMS1117-ADJ),
     `lm35` (+VS OUT GND; Norton `off + sl·temp` ผ่าน 100 Ω เมื่อไฟเลี้ยง ≥ `vmin`; รุ่น LM35DZ/TMP36)
   - โมดูลสื่อสาร (บล็อก, อยู่ใน `SENS` เพื่อตรวจไฟเลี้ยง `c._pw`): `rs485` (RO RE DE DI / VCC B A GND; รุ่น MAX485/MAX487/MAX3485 ต่างกันที่ `vmin`, `maxbd`),
     `rs232` (MAX3232: T1IN→T1OUT, R1IN→R1OUT, ขั้ว DB9), `lora` (E32/E22 UART โปร่งใส: M0 M1 RXD TXD AUX VCC GND; `band`, `ch`, `addr`, `sf`, `pw` dBm, `loc` m, `env`, `baud`),
     `term` (คอมพิวเตอร์ + เทอร์มินัล RS-232: TX RX GND, `baud`, `eol`; ช่องพิมพ์ส่งในแผงขวา → `termSend`, หน้าจอ `c._log`)
   - **อินเวอร์เตอร์** `vfd` (L1 L2 L3 / U V W / FWD REV DCM +10V AVI ACM / A B; NV 3 + จุดสตาร์ภายใน `c._star`): ขาออก = แหล่งแรงดัน 3 เฟสแบบ V/f
     (V_LL = inV·max(0.02, |f|/fb), ลำดับเฟสกลับเมื่อ REV) · ไฟเข้ากินกำลัง `_pout`/0.96 + 15 W · FWD/REV ดึงขึ้น 24 V ภายใน 4.7 kΩ (ต่อลง DCM = สั่ง), +10V ผ่าน 100 Ω, AVI 10 kΩ, DCM–ACM ร่วมกัน
     `vfdTick` (ใน discrete): `run` = di/kp/mb, `fsrc` = ai/kp/mb, ทางลาด `acc`/`dec` (0 ↔ fmax), `_f` มีเครื่องหมาย, ฟอลต์ `_flt` oC (> 2.2 × `vfdIn`) / oL (150% 60 s) / Lu (ไฟตกขณะเดิน)
     Modbus สเลฟ (`vfdSlave`, `vfdTables`): holding 0 คำสั่ง (บิต0 RUN, บิต1 REV, บิต7 รีเซ็ต), 1 ความถี่ ×0.01 Hz, 2 ความถี่ขาออก, 3 กระแส ×0.01 A, 4 สถานะ, 5 แรงดัน, 6 ฟอลต์, 7 DC bus
     `vfdFeed()` (ท้าย discrete) หามอเตอร์ที่ต่อกับ U/V/W (สาย + อุปกรณ์ที่นำ, k3 ที่ปิด, ol, pmeter) → `m._fs` = |f|/fb, `m._vfd`
   - **ภาระทางกล** `load` (% แรงบิดพิกัด, ค่าเริ่มต้น 100, `motLoad`) ของ motor1/pump/motor3/motor6: กำลังเข้า = P·L/η… (ความสูญเสียคงที่ 40% + ทองแดง 60%·L²), Q = 57% คงที่ (แม่เหล็ก) + 43%·L² (รีแอกแตนซ์รั่ว) → PF สูงสุดราว 115–130% แล้วลดลง
     → ภาระน้อย กระแสลดไม่มากแต่ PF ต่ำ (pfc 0% = 3.15 A PF 0.18) · ภาระ = 100 ใช้สูตรเดิมทุกประการ · เร่งช้าลงตามภาระ, ≥ 200% มอเตอร์ติด · `motRpm` สลิป 4%·L (4 ขั้ว)
     · แผงขวาแสดงภาระ/แรงบิด/รอบ/กำลังเพลา, `warnList` เตือนเกินพิกัด/มอเตอร์ติด
   - `motY` ใช้สลิปจริง = `_fs − _sp` (ไฟบ้าน `_fs` ไม่มี = 1 → เหมือนเดิม) และ admittance ÷ fs (ขดลวด ∝ f) จึงไม่มีกระแสสตาร์ทสูงเมื่อขับด้วย VFD; ความเร็วเป้าหมาย = `_fs`
     · `spDirty(c, tg)` แก้วงจรอีกครั้งเมื่อความเร็วถึงเป้าพอดี · `motor3.tank`/`flow` = ขับปั๊มเติมถัง (แรงบิด ∝ n², จึงกำลัง ∝ n³ เมื่อมี VFD) · `tx420.tank` = วัดระดับถังจริง
   - **ไฟสำรอง/สตาร์ทมอเตอร์**: `gen` เครื่องกำเนิด 3 เฟส (L1 L2 L3 N, NV 3, `kva` `zpct` (xd″) `xr` ใช้ `srcZ` ร่วม, N ลงดิน) — `genTick`: run/ATS `_dem` → crank `tc` s → rise 1.5 s (`_vf`) → run,
     เกิน 110% สะสม → `_flt` (แตะรีเซ็ต) · `ats` 4 ขั้ว (A L1–N 0–3, B 4–7, โหลด 8–11, `nolab`): `atsTick` ขั้น `_ph` norm → start (สั่ง gen) → xb (กลาง 0.5 s) → emer → xa → cool (`ATS_PH`),
     ตรวจ L–N 196–253 V (`atsOk`, ข้ามขาที่ไม่ได้ต่อ), โหมด auto/A/B/off · `src1`/`src3` ฟิลด์ `out` = ไฟดับ (แรงดัน 0) · `gridLinked` ข้ามแหล่งที่ดับ/ตัวเอง, รู้จัก ATS/ซอฟต์สตาร์ท
     `sst` ซอฟต์สตาร์ทเตอร์ (แบบ k3; `ref` คอยล์หรือ `on`): `sstTick` off → ramp (α จาก v0% ใน `ramp` s, ค้างเมื่อกระแส > `ilim` × In) → byp; ซอฟต์สต็อป `stop` s
     เฟเซอร์: รีแอกแตนซ์อนุกรม `_xs` ต่อเฟสคำนวณจาก Z มอเตอร์ (V จุดสตาร์เสมือน / I) ในลูปสถานะ ให้แรงดันมอเตอร์ = α พอดี (กระแสสาย = กระแสมอเตอร์) · มอเตอร์ปลายทาง (`sstMotors`) ได้ `_tq` = α² → `continuous` ใช้ภาระ/`_tq`
     · ตัวอย่าง `genats` (30 kVA + ATS, มอเตอร์ 4 kW + หลอด), `softstart` (15 kW ปั๊มภาระ 50%)
   - **โซลาร์**: `pv` แผง/อาร์เรย์ (บล็อก + −; `ns` อนุกรม × `np` ขนาน, `G` W/m², `T` °C, สเปกต่อแผง Pmax Voc Isc Vmp Imp bv ai; รุ่นใน MODELS) แบบไดโอดเดียว `pvP`/`pvI`
     (a จาก Voc/Isc/Vmp/Imp ให้เส้นโค้งผ่าน MPP) stamp แบบนิวตัน (Norton ที่ `c._vo`, จำกัดก้าวแบบ pnjlim ในลูปสถานะพีชคณิต) · `pvMpp` golden section · แผงขวามีกราฟ I-V/P-V (`pvCurveSVG`)
     `pvinv` อินเวอร์เตอร์ออนกริด (PV+ PV− / L N, NV 1, `nolab`): DC = แหล่งแรงดัน `c._vd` ขณะ `_st = 'run'`, AC = แหล่งกระแสเฟเซอร์ `c._ia` ตามเฟสแรงดันกริด (P = `_pac`)
     `pvinvTick` (discrete): wait → (กริดปกติ 196–253 V + Vpv ≥ vstart ต่อเนื่อง `rcn` s) → run → MPPT P&O ทุก 0.1 s, จำกัดกำลัง `Pac`/`lim` (เลื่อนแรงดันขึ้น), ไม่มีกริด → `isl` ทันที (`gridLinked`: union-find ผ่านสาย/อุปกรณ์ที่ปิดวงจรถึง src1/src3/acs)
     · `pmeter` ฟิลด์ `tar`/`fit` ฿/kWh, `hpd` → ซื้อ `_ei` / ขาย `_ee`, ค่าไฟ, ประมาณรายเดือน · ตัวอย่าง `solar` (10 × 550 W, อินเวอร์เตอร์ 5 kW, CB หลัก, มิเตอร์)
   - **นาฬิกาจำลอง (เวลาย่อ)** `S.day = {on, h0, spd}` (บันทึกในวงจร, แผงขวาภาพรวม `data-day`): `clockH()` = h0 + simT·spd/3600 (ปิด = คงที่ที่ h0), `dayDt(dt)` = dt·spd เมื่อเปิด — พลังงาน kWh, SoC, ค่าไฟคิดตามเวลานาฬิกา
     (มอเตอร์/ความร้อน/ฟิสิกส์ยังเป็นเวลาจำลองจริง → ช่วงสตาร์ทมอเตอร์ถูกยืดในบัญชีพลังงาน) · `isPeak` 09:00–22:00 · ป้ายนาฬิกามุมล่างซ้ายของแผง · `__sim.clock()`
     · `pv.prof` = fix / day (G × sin(π(h−6)/12)^1.2) / cloud (+ เมฆผ่าน) ผ่าน `pvGv(c)` (ใช้ใน `pvP` และการวาด)
   - **แบตเตอรี่ LFP**: `bat.Ah` > 0 → `batV(c)` = V ระบุ × `LFP_OCV`(SoC) แทน `c.V` ทุก solver, `batTick` อินทิเกรต SoC จาก −P (ชาร์จ η 0.98) ด้วย `dayDt`, SoC 0 → `_bms` เปิดวงจร
   - **ค่าไฟ TOU** (`pmeter.tou`, `ton`/`toff` ฿/kWh, `dem` ฿/kW): `_eon`/`_eoff`, ความต้องการพลังไฟฟ้า = ค่าเฉลี่ยทุก 15 นาทีนาฬิกาสูงสุดช่วง On-Peak (`_dq`/`_de`/`_dmax`)
   - **อินเวอร์เตอร์ไฮบริด** `hyb` (PV+ PV− B+ B− / L N Lo No, NV 2): PV = แหล่งแรงดัน MPPT (`_vd`, ลดกำลังด้วย `_plim`), แบต = แหล่งกระแส `_ib` = Pb/Vb (`hybBat` หาแบตที่มี Ah ผ่าน union-find),
     มีกริด: รีเลย์ L→Lo/N→No (GW) + ฉีดกระแสเฟเซอร์ `_ia` ตาม Pac · กริดหาย (`gridLinked(c, 4)` + 196–253 V) → `_isl` เปิดรีเลย์ + แหล่ง 230 V ที่ Lo/No (`_bk`), ไฟกลับรอ `rcn` s
     `hybTick` โหมด self (อ่านมิเตอร์ `meas`: Pac += 0.6·P_ซื้อ ให้ซื้อไฟ ≈ 0, ส่วนเกินชาร์จ → ขายคืนถ้า `exp`) / tou (Off-Peak ชาร์จจากกริด Pbat, On-Peak คาย) / backup (`gchg`) · `socmin`, โหลดเกิน → `_fl` ol/low
     ผล `R.pdc`/`R.vb`/`R.Pbk`/`R.Vo`, สะสม `_epv`/`_ec`/`_ed` kWh · sigVal `HY1.ppv`/`HY1.pb`/`HY1.pac`/`BAT1.soc` · `gridLinked` ถือว่า hyb ที่ไม่ islanded เป็นทางผ่าน
   - **ความร้อน**: มอเตอร์ (`MOT_T`, ฟิลด์ `MOTH`: `ins` B/F/H `INS_T`, `amb`, `tth` นาที (0 = 8 + 6·log10(1 + 10·kW)), `ptc`) `motHeat` อันดับหนึ่ง ΔT = 80·(0.35 + 0.65·(I/In)²) ที่ขดลวด (`motIw`),
     I > 1.5 In ใช้ τ อัตโนมัติ/4 (อะเดียแบติก ไม่ย่อตาม tth), หยุดหมุน τ × 3 · PTC: `_ptc` → `motY` คืน ≈ 0 จนเย็นกว่าคลาส − 25 K · สาย `cabHeat`: θ = amb + (70 − amb)(I/Iz)², τ = 120·A^0.6 s
     → แผงขวา/`warnList` (เกินคลาส, PTC ตัด, สาย > 70/160 °C) · sigVal `M1.th`, `W1.th` · ตัวอย่าง `hybrid` (5 kW + LFP 51.2 V 200 Ah + PM1 TOU, นาฬิกา 06:00 ×1200), `thermal` (7.5 kW ภาระ 130% คลาส B tth 1, สาย 1.5 mm²)
   - **ระบบสายดิน**: `erod` หลักดิน (1 ขั้ว, `R` Ω ลงโหนด 0) · `appl` เครื่องใช้ไฟฟ้าโครงโลหะ Class I (L N PE; `P`, `pf`, `flt` none/L/N = ฉนวนเสียลัดโครงผ่าน `rf` Ω, `riso` MΩ, `touch` + `Rb` = คนยืนบนพื้นแตะโครง;
     `applY`/`applGf`/`applGi`; ผล `R.Vt` แรงดันสัมผัสเทียบดิน, `R.Ib`, `R.If`; แตะตัวเครื่อง = สลับ touch) · `src1`/`src3` ฟิลด์ `rb` = หลักดินที่นิวทรัลหม้อแปลง (`srcGN`, 0/ว่าง = ต่อตรง)
     ทุก solver (สด, `trRun`, `harmSolve`, `spBuild`, `scopeFloat`, `vRefNode`) · ตัวอย่าง `earthing`: TN-S (PE กลับนิวทรัล) / TT ไม่มี RCD (RA 50 Ω) / TT + RCD
   - **ขับมอเตอร์ / DC-DC**: `l298` (OUT1–4 / +12V GND +5V ENA IN1–IN4 ENB; H-bridge ต่อช่อง = stamp rank-1 ไป +12V/GND ผ่าน `ron` ตาม h = EN·IN ค่าเฉลี่ย PWM, `reg5` = เร็กกูเลเตอร์ 5 V บนบอร์ด (Vs − 2), ไม่มีไฟ 5V `_pw` → ปิด)
     `uln2003` (IN1–7 GND / OUT1–7 COM; ดาร์ลิงตันจมกระแส 0.8 V) · `drvInputs(c)` บิตอินพุตมีฮิสเทอรีซิส `_ib` + ดิวตี้ `_du` จาก `pwmAt(โหนด)` (PWM ของขา MCU บน net เดียวกัน — `RES.net` คำนวณก่อนลูปสถานะ)
     สเต็ปเปอร์ `step5` (28BYJ-48 ยูนิโพลาร์ A B C D COM) / `step4` (ไบโพลาร์ A+ A− B+ B−): เวกเตอร์สนามจากกระแสขด (`stepVec`) → โรเตอร์ `_e` (องศาไฟฟ้า) ตามทีละสเต็ป `stepUpd`,
     ห่าง > 140° หรือเร็วเกิน `pps` → สเต็ปหลุด (`_miss`, `_mt`), `stepDeg(c)` มุมเพลา · `EDGE_T` (dff/step5/step4) → `digitalWrite` เรียก `mcuEdge(vm)` แก้วงจร + อัปเดตสเต็ปเปอร์ทันที ณ เวลาเสมือน
     ไลบรารี `Stepper(spr, p1, p2[, p3, p4])`: setSpeed(rpm), step(n) เป็น generator (`yield*` ใส่ใน cToJs) ลำดับ 4 สาย 1010→0110→0101→1001
     `dcdc` (IN+ IN− OUT+ OUT−; `kind` buck/boost/bb, `Vo`, `eff`, `Imax`, `vmin`, `drop`; NV 1): ขาออก = แหล่งแรงดัน 0.05 Ω, ขาเข้าดึง (Pout/eff + 5 mA·Vin)/Vin, บักตก `drop`, บูสต์ต่ำกว่า vmin = ผ่านไดโอด (Vin − 0.4), เกิน 1.5 × Imax → ตัด 1 s (`_ocp`)
     · ตัวอย่าง `l298dc`, `stepper`, `dcdc`
   - หน้าสัมผัส `no`/`nc`/`k3` อ้างอิงคอยล์ (`coil`/`tmr`) ด้วยชื่อในฟิลด์ `ref`; ปั๊ม (`tank`) และลูกลอย (`ref`) อ้างอิงถังด้วยชื่อ
2. **โทโพโลยี** — สายต่อกันเฉพาะที่ปลายสายร่วมกัน (โหนด = จุดกริด); สายที่ตัดหรือผ่านมุม/ปลายสาย/ขั้วอื่นกลางเส้นไม่เชื่อมกัน
   - `normalize(full)` ลบสายซ้ำ และแยกสายเฉพาะที่จุดใน `splitPts` (`markSplit`) = ปลายสองข้างของสายที่เพิ่งลาก (ต่อแบบ T เข้ากลางสายอื่น)
     และขั้วของอุปกรณ์ที่เพิ่งวาง/ย้าย/หมุน · `full = true` (ข้อมูลจาก `build()` มี `raw:true`) แยกทุกจุดปลายสาย/ขั้วแบบเดิม — ไฟล์ที่บันทึกแล้วไม่ถูกแยกซ้ำ
   - จุดที่สายผ่านโดยไม่ต่อ (ปลายสาย/ขั้วกลางเส้น, สายตั้งตัดสายนอน) วาดเป็นสะพานโค้ง (`wireHops`, `hopLine`); `wirePts` เลือกทิศหักมุมไม่ให้มุมตกบนจุดต่อที่มีอยู่
   - ย้าย/หมุนอุปกรณ์: `followInit(c)` จำสายเดิม + ขั้วที่ชนกับขั้วอุปกรณ์อื่น แล้ว `followApply(c, F)` ย้ายปลายสายตามขั้วใหม่ (เอียง → หักฉาก โดยมุมต้องไม่อยู่ในกรอบอุปกรณ์ `compBox`;
     ขั้วที่เคยชนกันได้สายเชื่อมใหม่) · Alt + ลาก = ย้ายโดยไม่พาสาย · `hitPin` เลือกขั้ว/ปลายสายที่ใกล้ที่สุดในระยะ `pinTol` (≈10 px บนจอ, สัมผัส 18 px, 0.22–0.45 ช่อง)
3. **โมเดลไฟฟ้า** — `solveAll()` ใช้ Modified Nodal Analysis
   - แก้ 2 ครั้ง: DC (จำนวนจริง, `rsolve`) และ AC phasor (จำนวนเชิงซ้อน, `csolve`) แล้วรวมกันแบบ superposition
   - ทุกจุดกริดที่ใช้ = 1 โหนด, สายไฟ = 1 mΩ (`GW=1e3`), `GMIN=1e-9` ทุกโหนด; มอเตอร์ 3 เฟสมีโหนดจุดสตาร์ภายใน (`c._star`)
   - โหลดเหนี่ยวนำใช้ `yInd(V,S,pf)`; `admit(c,isAC,w)` คืน admittance ของอุปกรณ์ 2 ขั้วแบบพาสซีฟ
   - แหล่งจ่าย/LED/PSU/หม้อแปลงใช้ตัวแปรกระแสเพิ่ม (`NV`, ดัชนีใน `c._kv`) ใช้ดัชนีเดียวกันทั้ง DC และ AC
   - แหล่งจ่ายไฟบ้าน/3 เฟสต่อ N ลงดิน; ขั้ว N ของ `src1`/`src3` มีความต้านทานแหล่ง 0.05 Ω
   - **หม้อแปลงจ่ายไฟ** (`src1`/`src3` ฟิลด์ `kva` ว่าง = อุดมคติเหมือนเดิม, `zpct` Uk %, `xr`): `srcZ(c)` → Z = %Z·V²/S (1 เฟส = ทั้งลูป, 3 เฟส = ต่อเฟส), R + jX ใส่ใน `V(p, m, j, vr, vi, rs, xs)` (AC มี X)
     · แผงขวา `srcRows`: Z, Isc, กระแสพิกัด/ใช้อยู่ %, แรงดันตก (เตือน > 5/10%) · `sysIsc()` ตรวจ `mcb.icu` (kA, รุ่นใน MODELS) · กระแสกระชากใช้ L ของหม้อแปลง (`inrSrc`)
     · รุ่น: src1 `thhome` (Isc ≈ 1.8 kA), src3 `tr160`/`tr500`/`tr1000`
   - **ตัวควบคุม PF อัตโนมัติ** `pfcr` (L C / N Q1–Q4; `meas` ชื่อแหล่งจ่าย/มิเตอร์, `pft`, `steps` kvar 4 สเต็ป, `delay`, `dis` เวลาคายประจุ, `auto`): `pfcTick` ต้น `discrete`
     อ่าน P/Q (`pfcPQ`, บวก = จ่ายให้โหลด) → เลือกชุดสเต็ปจาก 16 แบบ (ต่ำกว่าเป้าเสียตามที่ขาด, นำหน้าเสีย 2 เท่า, +0.05 ต่อสเต็ปที่เปลี่ยน) ต้องต้องการต่อเนื่อง `delay` s → เปลี่ยนทีละสเต็ป (สับก่อนปลด)
     หน้าสัมผัส C–Qk ใน stamp (`c._st`, ต้องมีไฟเลี้ยง `c._pw` ≥ 180 V) · ตัวอย่าง `pfcauto` (หม้อแปลง 160 kVA, มอเตอร์ 3 ตัว, แบงก์ 2.5/5/5/10 kvar ผ่าน K1–K4, M3 ผ่าน K10/S1)
   - **ฮาร์มอนิก** (`harmSolve(nn, w)` ท้าย `solveAll` เมื่อมีโหลดไม่เชิงเส้น): `nl1` (2 ขั้ว, `kind` smps/led/apfc; ฮาร์มอนิกหลักเป็น R = V²/P ใน `admit`), `nl3` (บล็อก L1–L3 แบบ capbank, `kind` 6p/6pdc/afe, R เดลต้า)
     สเปกตรัม `HSPEC` · แหล่งกระแสลำดับ h เฟส = π/2 − h(π/2 − φ1) (6 พัลส์ h = 6k−1 กลับเครื่องหมาย) · วงจรต่อลำดับ: แหล่งจ่าย R + jhX (`srcZ`), C ×h, โหลดเหนี่ยวนำ X×h, มอเตอร์ = รีแอกแตนซ์ล็อกโรเตอร์ ×h,
     capbank + ดีจูน `det` % (Z = j(hp − 1/h)Xc), k3/ol/pmeter/rcd ปิด = สาย · ผล `R.hv`/`R.hi` = [คู่][[h, re, im]] (RMS), `RES.harm.V[h]` แรงดันโหนด
     → `lgPairs` แนบ `hh` (กราฟสด/`lgAt` รวมฮาร์มอนิก, ป้าย THDi/THDv), สโคป (`scopeProbe` → `ch.hh`, FFT `syn`), แผงขวา (THD, สเปกตรัม, `harmRes()` h = √(Ssc/Qc)), `warnList` (THDv > 8%, คาปาซิเตอร์ THDi > 30%)
     · ตัวอย่าง `harmonic` (160 kVA, ไดรฟ์ 60 kW, มอเตอร์ 30 kW, แบงก์ 80 + 80 kvar ผ่าน S1/S2) · คำเตือนลัดวงจรของแหล่งที่มีหม้อแปลง = เกิน 2 เท่าพิกัด
   - วนแก้ซ้ำสำหรับสถานะพีชคณิต: LED on/off/เสีย, รอยต่อ PN (`JUNC`), BJT, MOSFET, 78xx, ออปโต, หลอดขาด, คอยล์ไหม้, PSU on/โหลดเกิน, ทรานสมิตเตอร์ 4–20 mA
   - ผลลัพธ์อยู่ใน `RES.comp[id]` (`v`,`i` = {d,r,i}, `Vr`,`Ir` = RMS, `P`,`Q`, `ac`; บล็อกมีฟิลด์เฉพาะ เช่น `ph`, `Iph`, `pw`, `inp`),
     `RES.wire`, `RES.src`, `RES.nvv` (แรงดันโหนด), `RES.net` (เส้นสายที่ต่อถึงกันด้วยสายไฟล้วน ใช้ตรวจ RS-485)
4. **PLC** — `compile()`/`ev()` สำหรับโหมดข้อความ, `runLadder()` สำหรับแลดเดอร์,
   `validateLad()` ตรวจตำแหน่ง, `plcScan()` สแกนทุกเฟรม, อิมเมจหน่วยความจำจาก `newImage()` (I0–31, Q0–31 — I0–7/Q0–3 มีขั้ว ที่เหลือเป็นรีโมต I/O ของโรงงาน 3D, M0–31, T0–7, D0–31 รีจิสเตอร์ 16 บิต)
   - รีจิสเตอร์ D: `numA`/`setD` (0–65535) · เปรียบเทียบ `GT`/`LT` ใช้ AI0/AI1 หรือ Dn (`isNumA`) · ข้อความ `D8 := D0 / 4 + AI0` (นิพจน์ตัวเลข `evn`) · แลดเดอร์เอาต์พุต `MOV` (`{k:'MOV', a:'D8', p:ตัวเลข|'D0'|'AI0'}`)
   - **Modbus RTU 2 พอร์ต** (`plcPorts(p)`): #1 = A/B ฟิลด์ `mbOn`, `mbMode`, `mbId`, `mbBaud`, `mbList`; #2 = A2/B2 ฟิลด์ `mb2*` — แต่ละพอร์ตเป็นมาสเตอร์หรือสเลฟได้อิสระพร้อมกัน
     สถานะรันไทม์ต่อพอร์ตอยู่ใน `rt` (#1 = ตัว PLC เอง: `p._mb`, `p._mbs`, `p._mbrx`, `p._mbBusy`, `p._mbp`; #2 = `p._p2`) · `busPorts(o)` คืนจุดต่อบัสของแต่ละอุปกรณ์
   - **Modbus TCP / Ethernet**: ฟิลด์ `ip`, `ethSrv` (เซิร์ฟเวอร์ พอร์ต 502, ค่าเริ่มต้นเปิด), `mbtOn`, `mbtList` (บรรทัดละ `IP Unit ฟังก์ชัน แอดเดรส จำนวน รีจิสเตอร์PLC`) — เป็นพอร์ตที่ 3 ใน `plcPorts` (`tcp:true`, rt = `p._p3`)
     เครือข่าย `ethLan()`: ขา ETH (`ethIdx`) ของ PLC/HMI ต่อถึงกันตรง ๆ หรือผ่านสวิตช์ `ethsw` (มีไฟ 24 V → ทุกพอร์ตรวมเป็นวงเดียว); `ethFind(src, ip)` ตรวจลิงก์, IP, ซับเน็ต /24
     `ethSend(rt, src, ip, เฟรมRTU)` สร้าง MBAP (`tcpAdu`) แล้วเข้าคิว `dst._tcprx` → `plcTcpServer` ตอบด้วย `mbServe` + `plcMbTables` (ไม่สน Unit ID) → คำตอบเข้าคิว `rt._mbrx` เป็นเฟรมแบบ RTU (มี CRC) เพื่อใช้ `mbCheck`/`mbHandle` เดิม
     HMI `proto = 'tcp'`: `ip`, `srvIp` (IP ของ PLC) · เตือน IP ซ้ำ (IP conflict) / IP ไม่ถูกต้อง · IP ของทุกอุปกรณ์อ่านด้วย `ipOf(o)`
   - **Wi-Fi**: `wifiap` (ขา 24V 0V ETH; `ssid`, `pass`, `ip` เกตเวย์, `pw` dBm) เป็นสมาชิก LAN ผ่านขา ETH · บอร์ดที่มี `MCU[t].wifi` (ESP32, ฟิลด์ `wdist` m ถึง AP)
     ไลบรารี `WiFi` (begin/status/localIP/RSSI/disconnect, `WL_*`) สถานะใน `vm.wifi` — เชื่อมต่อหลัง ~1.5 s ถ้า SSID/รหัสตรงและ RSSI = pw − 40 − 30·log10(d) ≥ −90 (`wifiResolve`),
     IP จาก DHCP = 3 ชุดแรกของ AP + (100 + id); `wifiUpkeep` ทุกสเต็ป: หลุดเมื่อไกล/AP ดับ แล้วต่อใหม่เองทุก ~3 s · `ethLan` รวมไคลเอนต์ Wi-Fi เข้า LAN ของ AP
     `ModbusTCPClient` (แบบ ArduinoModbus: begin(ip, 502), connected, coilRead/discreteInputRead/holdingRegisterRead/inputRegisterRead, coilWrite/holdingRegisterWrite, lastError)
     เรียก `tcpCall` → `mbServe` ของ PLC ทันที (สถิติ `vm.mbtcp`) · `IPAddress`, `WiFiClient`, `const char*` รองรับใน `cToJs`
   - **MQTT**: โบรกเกอร์ `mqtt` (24V 0V ETH; `ip`, `port` 1883, `user`/`pass`, `dash`) เป็นสมาชิก LAN (`ethIdx` = 2, `SENS`) · สถานะ `c._mq = {top ค่าล่าสุด, ret ข้อความ retain, cl ไคลเอนต์ตาม Client ID, log}`
     `mqConnect(src, ip, port, cl, id, user, pass)` (ethFind, พอร์ต, รหัสผ่าน → state 4, ID ซ้ำ → ตัวเก่าถูกตัด, clean session), `mqAlive` (Wi-Fi/ไฟ/ลิงก์ ตรวจเครือข่ายครั้งละสเต็ป), `mqSub` (ส่ง retain ที่ตรง), `mqPub` (ส่งต่อหน่วง 5 ms, payload ว่าง + retain = ลบ), `mqMatch` (+ #)
     ESP32: ไลบรารี `PubSubClient client(espClient)` (setServer/setCallback/connect/connected/state/publish/subscribe/unsubscribe/loop/disconnect, สถานะ `vm.mqtt`, รหัส `MQ_ST`) — `cToJs` แปลง `client.loop()` เป็น `(yield* client.loop())`
     เพื่อเรียก callback (ฟังก์ชันผู้ใช้ = generator) · payload เป็นสตริง (`(char)payload[i]` ใช้ได้) · `String(ค่า, ทศนิยม)` แบบ Arduino, `strcmp`/`strlen`/`atoi`/`atof`/`dtostrf` อยู่ใน `mcuApi`
     PLC: `mqOn`, `mqIp`, `mqList` (`PUB ตัวแปร topic [ตัวหาร]` ส่งเมื่อเปลี่ยน + retain / `SUB topic ตัวแปร [ตัวคูณ]`; `mqParse`, `plcMqtt` ท้ายสแกน, ต่อใหม่ทุก 2 s, สถานะ `p._mqc`)
     แดชบอร์ด (แผงขวาของโบรกเกอร์ = แอปบนโทรศัพท์ที่ subscribe #): `dash` บรรทัดละ `ป้าย | topic | ชนิด | เพิ่มเติม` (val หน่วย / led / sw ON/OFF retain / btn / num; `mqDash`, `mqDashAct`, `mqDashLive` ใน `liveUI`) + ช่อง publish อิสระ
     · เทรนด์ `MQ1.farm/temp` · `__sim.mqtt = {broker, act, pub, match}` · ตัวอย่าง `mqtt` (ESP32 + DHT22, PLC SUB farm/temp D0 10 → Q0 พัดลม → PUB farm/fan, แดชบอร์ดสั่ง farm/pump)
   - **มาสเตอร์**: `mbList` (บรรทัดละ `สเลฟ ฟังก์ชัน แอดเดรส จำนวน รีจิสเตอร์PLC`, ฟังก์ชัน 1 2 3 4 5 6 15 16; บิต ↔ M/Q, รีจิสเตอร์ ↔ D; `mbParse`)
     **สเลฟ** (`mbMode = 'slave'`, `mbId`): `plcSlave` ตอบคำขอใน `p._mbrx` ผ่าน `mbServe` + `plcMbTables` — คอยล์ 0–31 = M, 100–131 = Q · อินพุต 0–31 = I · holding 0–31 = D · input reg 0–1 = AI×10; สถิติ `p._mbs`
     บัส RS-485 รวมที่ `busDeliver(src, A, B, data, baud, at)` (MAX485 → RO, PLC/HMI ที่เปิด Modbus → `_mbrx`) · `mbCheck` ตรวจคำตอบ (CRC, ID, ข้อยกเว้น)
     `plcModbus` ส่งทีละบรรทัด (`mbRequest` + `crc16`/`mbFrame`, `plcBusSend` → MAX485 บนบัส) รอคำตอบใน `p._mbrx` (ส่งเข้ามาจาก `rs485Tx`) หมดเวลา 0.3 s → `mbHandle` (CRC, ข้อยกเว้น `MB_EXC`), สถิติ `p._mb`
   - **ตัวนับ** C0–C7 (`img.C[n] = {pre, cv, q, last}`, `ctr`): ข้อความ `C0 := CTU(นับ, รีเซ็ต, ค่าตั้ง)` / `CTD(นับลง, โหลด, ค่าตั้ง)`, `RST C0 := expr`; แลดเดอร์เอาต์พุต `CTU` (`{k:'CTU', a:'C0', p}`) + `RST C0`
     ค่า `CV0`–`CV7` ใช้เป็นตัวเลขได้ (`isNumA`) · ปลายทางตัวเลข `isNumDst` = Dn / AQ0 / CVn · ข้อความ `D1 := 60 IF NOT M2` (เงื่อนไขท้ายบรรทัด)
     แลดเดอร์ MOV รับนิพจน์ (`movVal`/`nexpr`/`movOk`, เช่น `D10/10`)
   - **AQ0** (ขาสุดท้ายของ `PLC_PINS`, 0–100% → 0–10 V เทียบ AM ผ่าน 100 Ω, `img.AQ`) · `aim` = '420' (250 Ω) | '010' (20 kΩ, AI = V × 10%)
   - **PID** (`pidList` บรรทัดละวง `EN PV SP MV Kp Ti Td [ต่ำ สูง]`, `pidParse`/`plcPid` ทุกสแกนหลังโปรแกรม): e = SP − PV, อนุพันธ์จาก PV, จำกัด 0–100% กัน wind-up,
     สเกลเป็น ต่ำ…สูง ลง MV; EN = 0 → MV = ต่ำ รีเซ็ตอินทิกรัล; สถานะ `p._pid[i] = {I, u, e, pv, sp}`
   - ขั้ว PLC: L+, M (ไฟเลี้ยง 24 VDC), COM, I0–I7 (ON เมื่อ |V| ≥ 15 V เทียบ COM: ใช้ได้ทั้ง sink/source), C–Q0..Q3 (หน้าสัมผัสรีเลย์), A/B (RS-485 #1), A2/B2 (RS-485 #2), ETH (Ethernet, ต่อท้าย `PLC_PINS` เพื่อไม่ให้ดัชนีขาเดิมเลื่อน),
     AI0/AI1–AM (อินพุต 4–20 mA ผ่าน 250 Ω, อ่านเป็น 0–100% ใน `img.AI`)
   - เปรียบเทียบแอนะล็อก: แลดเดอร์ช่องชนิด `GT`/`LT` (`{k, a:'AI0', p:ค่า}`), ข้อความ `AI0 > 75` (`>`, `<`, `>=`, `<=`)
   - แลดเดอร์: รัง = `{cmt, rows:[{cells:[LC=7], out}], links:[rows-1][LC+1]}`
     ไฟไหลซ้ายไปขวาผ่านช่อง เส้นแนวตั้ง (`links`) ไหลได้สองทาง ช่องว่างในช่วงของแถว (`rowSpan`) = เส้นตรง
     ผลการไหลเก็บใน `plc._mon` เพื่อมอนิเตอร์
   - HMI: `proto` = `link` (ลิงก์ตรงแบบเดิม: `hmiLink` ตรวจ A–A/B–B แล้วเขียนบิตของ PLC โดยตรง) | `modbus` (HMI = มาสเตอร์ `hmiModbus`: ปุ่มกด/ปล่อย → FC05 คอยล์,
     ไฟ M/Q → FC01, I → FC02, D → FC03 แสดงตัวเลข; ค่าใน `h._mbv`, สถิติ `h._mb`, `sid`, `baud`) — `hmiVal(h, a)` ใช้ได้ทั้งสองโหมด
   - ข้อความ: `Q0 := expr`, `SET Q1 := expr`, `RST Q1 := expr`, `T0 := TON(expr, วินาที)`; ตัวดำเนินการ AND/OR/NOT (& | !)
   - โปรแกรมที่คอมไพล์แล้วแคชใน `plc._cp` — ลบทิ้ง (`delete p._cp`) ทุกครั้งที่แก้โปรแกรม
   - ไมโครคอนโทรลเลอร์: บอร์ดนิยามใน `MCU` (สร้างด้วย `mkBoard`: ขา, `role` ต่อขา = GPIO/G/V5/V33, `vcc`, `bits` ของ ADC, `rout`, `imax`, `adc`, `pwm`, `inOnly`)
     โค้ดสไตล์ Arduino เก็บใน `c.code`; `cToJs()` แปลงเป็น JavaScript generator (`delay` → `yield`, ฟังก์ชันผู้ใช้เรียกด้วย `yield*`,
     ลูปแทรก `__chk` กันค้าง) แล้ว `compileSketch()` รันด้วย API จาก `mcuApi()`; สถานะรันไทม์อยู่ใน `c._vm` (`mcuBoot`, `runVm`)
     ขา GPIO ในวงจร: OUTPUT = Norton Vcc/0 ผ่าน `rout`, PWM = Vcc ผ่าน `rout/duty`, INPUT_PULLUP = 35 kΩ ไป Vcc, INPUT = 100 MΩ
     การอ่านขาหลังเปลี่ยนสถานะขาจะแก้วงจรใหม่ก่อน (`vm.dirty`)
     ตัวแปรจำนวนเต็มที่ประกาศพร้อมค่าเริ่มต้นถูกตัดเศษด้วย `__i()` (`wrapInts`); การกำหนดค่าภายหลังยังเป็นทศนิยม
     ไลบรารีจำลอง: `DHT` (readTemperature/readHumidity), `Servo` (attach/write/read), `pulseIn` (HC-SR04), `tone`/`noTone`
     **พอร์ตอนุกรม** (`mkPort` ใน `mcuApi`, สถานะใน `vm.uarts`): `Serial` = Serial Monitor (รับข้อความจากช่องพิมพ์ใต้ Serial Monitor), `SoftwareSerial s(rx, tx)` ทุกบอร์ด,
     `MCU[t].uarts`: ESP32 `Serial2` (16/17), `Serial1` (ต้องระบุขาใน begin), Pico `Serial1` (GP1/GP0), `Serial2` (GP5/GP4) — begin(baud[, cfg, rx, tx]), print/println/write,
     available/read/peek/readString/readStringUntil/parseInt/parseFloat; `read()` คืนอักขระ 1 ตัว (สตริง) หรือ −1; การอ่านแบบรอดึงก้อนที่ตามมาในคิวภายใน 1 s (เลียนแบบ timeout)
     ไลบรารี `ModbusRTUSlave modbus(พอร์ต, ขาDE)`: configureCoils/DiscreteInputs/HoldingRegisters/InputRegisters(อาร์เรย์, n), begin(ID, บอด), poll() — ตอบเฟรม/ข้อยกเว้น สลับ DE เอง, สถิติ `vm.mb`
     String แบบ Arduino: `.length()`, `s.trim();`/`toUpperCase();` (แก้ในตัว), `toInt()`, `toFloat()`, `equals()` (เพิ่มใน `String.prototype`)
   - **การสื่อสาร** (`commSend(net, data, baud, src, at)`): ข้อความเดินตาม `RES.net` จากขา TX → ขารับของบอร์ด / DI ของ `rs485` (`rs485Tx`: ต้อง DE = HIGH, ปลายทาง RE = LOW,
     A/B ต้องตรงกัน สลับ = ข้อมูลกลับบิต `invMix`) / T1IN–R1IN ของ `rs232` / RXD ของ `lora` (`loraTx`: ช่อง/แบนด์/SF/แอดเดรสตรงกัน, M0 = M1 = LOW, ลิงก์ `loraLink`:
     RSSI = pw − (PL1m + 10·n·log d) ≥ `LORA_SENS[sf]`, หน่วง `loraAir`) / RX ของ `term`; เวลาถึง = คิวผู้ส่ง + ไบต์ × 10/บอด; บอดต่างเกิน 3% → `baudMix` (อักขระขยะ)
     · TTL ต่อเข้า RS-232 ตรง → กลับขั้ว + เตือน
   - **ไฟฟ้าบนบัส RS-485**: อินพุตตัวรับดึง A/B ไปราว Vcc/2 (12 kΩ, MAX487 48 kΩ), ตัวขับทำงานช่วงส่ง (`busDrive` → `_drvUntil`/`_drv`, `busDrvTick` ใน discrete): A → Vcc, B → GND ผ่าน 25 Ω,
     ไบแอส fail-safe ของโมดูล `bias` = none/20k/680 · PLC/HMI ใช้ `busStamp` (อ้างอิง M/0V) — บัสว่างที่มีปลายสาย 120 Ω สองปลายวัด A−B ≈ 0 V เป็นเรื่องปกติ
     โมดูลเซนเซอร์ถูกค้นด้วย `sensorAt(ชนิด, ขาของเซนเซอร์, ขาบอร์ด)` ผ่าน `RES.net`; เซอร์โวหาขาที่ควบคุมด้วย `servoTarget()`
   - **จำลองตามเวลา (transient)** `trRun(dt)` — ใช้แทนผล phasor เมื่อ `trApplicable()`: อุปกรณ์ทุกตัวอยู่ใน `TR_OK` และ (มี `cap`/`ind` หรือ มีแหล่ง AC + รอยต่อ PN/ลอจิก/ออปแอมป์)
     สเต็ปย่อย ≈ 100 µs (≥ 200 จุด/คาบ), ตัวเก็บประจุ/ขดลวดแบบ BDF2 (Gear อันดับ 2, สถานะ `_vc`/`_il`), รอยต่อ PN แบบ piecewise (`trJ`, LED = Vf + 1 Ω) วนหาสถานะ ≤ 25 รอบ,
     LU หนาแน่น (`luFactor`/`luSolve`) แคชตามชุดสถานะรอยต่อ · บัฟเฟอร์รูปคลื่นทุกโหนด 1 s (`TR.tw`, อ่านด้วย `trNodeAt(k, t)`)
     ผลใน RES จากคาบเต็มล่าสุด: `v.d` = ค่าเฉลี่ย, `v.r/v.i` = ฮาร์มอนิกหลัก (DFT), `Vr` = True RMS, `Vdc`/`Vac`; `bridge` มี `Vdc`, `Vrip`, `Idc`; `RES.trans = true`
     สโคปอ่านบัฟเฟอร์โดยตรง (ความถี่จากจุดตัดจริง `scCross`), มิเตอร์ `am`/`vm` มี `mode` = rms/dc/ac · ไม่รองรับ: 3 เฟส, มอเตอร์, MCU/PLC, อิเล็กทรอนิกส์บล็อกอื่น (กลับไปใช้ solver เดิม)
     · หม้อแปลงในโหมดนี้ไม่มีความเหนี่ยวนำแม่เหล็ก (ผ่าน DC ได้) · `bridge` ไดโอดบริดจ์ (~1 ~2 + −, รุ่น KBP206/GBU808/KBPC3510)
5. **พฤติกรรมตามเวลา** — `discrete(dt)` (คอยล์/ไทเมอร์, เบรกเกอร์ทริป, PSU retry, ลูกลอย, HMI link, PLC scan, รันโค้ดไมโครคอนโทรลเลอร์เมื่อ dt > 0)
   และ `continuous(dt)` (ความเร็วมอเตอร์, ลำดับเฟส 3 เฟส, หลอดฟลูออเรสเซนต์, ระดับน้ำ)
   - `step(dt)`: continuous → `facStep` → discrete → `settle()` (แก้วงจรซ้ำสูงสุด 8 รอบ ถ้าสถานะเปลี่ยน) → `trRun` ถ้าใช้โหมดตามเวลาได้ → `scopeRecord`
   - ลูปหลัก `frame()` แบ่งเวลาเป็นช่วงละ ≤ 0.05 s ตามความเร็วจำลองที่เลือก
6. **State/ประวัติ** — `ser()`, `load()`, `commit()`, `pushHist()`, `undo()`; บันทึกลง localStorage คีย์ `circuit-board-v2`
   ฟิลด์ที่ขึ้นต้นด้วย `_` เป็นสถานะรันไทม์ ไม่ถูกบันทึก
7. **ตัวอย่าง** — เมนูจัดหมวดด้วย `EXCAT` ("หมวดหลัก · หมวดย่อย"; ตัวอย่างใหม่ต้องใส่หมวด ไม่งั้นเทสต์ไม่ผ่าน) · `EX` (series, parallel, mixed, led, home, wiring, mpanel, tr3, cablecalc, genats, softstart, solar, hybrid, thermal, earthing, dol, plcpump, arduino, esp32, pico, ardsense, espgarden, selectivity, l298dc, stepper, dcdc, dimmer, scrlatch, i2cspi, linealert, plcsense, indsense, rs485, lora, rs232, modbus, plc2port, hmimodbus, modbustcp, esp32wifi, mqtt, lcdi2c, rectifier, halfwave, rccharge, logic, flipflop, opamp, opamposc, chaser, cnt7seg, shift595, lm317, tempalarm, ceamp, semi, timer555, pidtank, counter, motor, stardelta, rcdtest, pfc, pfcauto, harmonic, stair, fio_ab, fio_height, fio_wheel, fio_blank, factory, seqconv, gate, pickplace, lift, elevator, osc, oscxy, oscprobe, blank) — dol/stardelta/plcpump/pico มีฉาก 3D ผูกมาด้วย สร้างด้วย `build((C,W)=>…)`
8. **การวาด** — canvas, `drawTwo()` (อุปกรณ์ 2 ขั้ว, วาดในพิกัดท้องถิ่นที่หมุนแล้ว), `drawBlock()`, `labelTwo()`, `drawFlow()` (จุดกระแส: DC ไหลทางเดียว, AC แกว่งตามมุมเฟส)
   - สีสาย: L1 น้ำตาล, L2 ดำ, L3 เทา (ตามมุมเฟส), N/สายกลับฟ้า, DC + แดง
8b. **มุมมองอุปกรณ์จริง (เดินสายจริง)** — ปุ่มสลับบนแผง `#vseg` (`#bReal` / `#bSym`, `setReal(on, keep)`, `REAL` จำใน localStorage `circuit-lab-real`; ค่าเริ่มต้นผังสัญลักษณ์)
    เปลี่ยนเฉพาะการวาด: ขั้วอยู่ตำแหน่งเดิม จึงต่อสาย/กด/จำลองได้เหมือนเดิม · รูปวาดเองทั้งหมด ไม่ใช้ยี่ห้อ
    `drawTwo`/`drawBlock` ส่งต่อไป `drawTwoReal`/`drawBlockReal` → ตัวถังตามชนิด (`REALB[ชนิด]` วาดเองทั้งตัว, `RPCB` บอร์ดสีตามโมดูล, `RCASE` กล่อง/ตู้, `RDIP` บอร์ดแยกขาไอซี, ที่เหลือ = โมดูลราง DIN)
    ชนิดที่ไม่มี `REALB` จะเรียก `drawBlock(c, ghost, true)` วาดเนื้อหาเดิม (จอ ไฟสถานะ) บนตัวถังใหม่โดยเปลี่ยนสี `K` ชั่วคราว (`PAL_DARK`/`PAL_LIGHT`) · **ชนิดใหม่ต้องวาดได้ทั้งสองมุมมอง** (เทสต์วาดทุกชนิด)
    สายไฟ = `realWire` (หุ้มฉนวน; สายถึงขั้ว N สีฟ้าเสมอ `neutralNets`), หัวสกรูทุกขั้ว (ยกเว้น `OWN_TERM`), ข้อความบนตัวถังไม่ขยายอัตโนมัติ (`txtZ = 1`) · หัวปุ่มกดอยู่เหนือแนวสาย กดได้ (`hitComp`)
    **ความสมจริง**: แสงจากซ้ายบนของจอเสมอ — ตั้ง `LROT` = การหมุนของอุปกรณ์ แล้วใช้ `lv(dx, dy)` แปลงทิศ · ชิ้นส่วนพื้นฐาน `slab` (ตัวถังมีความหนา + เงา), `solid`, `cyl` (ทรงกระบอก), `ball`, `steel`, `hexnut`, `screw`, `pilot`, `legs`, `rail`, `ink` (พิมพ์บนตัวอุปกรณ์)
    ลำดับวาด: แผ่นตู้เจาะรู `backPlate` → ราง `dinRails` (ชั้นของตัวเอง) → เงาสาย `wireShadows` → สาย (มุมโค้ง `wireRounds` เฉพาะจุดที่สายสองเส้นตั้งฉากกันและไม่มีขั้ว) → อุปกรณ์ → หัวสาย `wireFerrules` (หางปลาแบบหลอด; บอร์ด/โมดูลใช้หัวดูปองท์) → หัวสกรู
    ป้ายชื่อ/ค่าใช้ `plateTag` (มีฉลากรอง) · เบรกเกอร์/ฟิวส์แนวตั้งที่วางชิดกันติดชื่อบนตัวอุปกรณ์
    **ความเร็ว**: เงานุ่ม (`softShadow`/`shadowSprite`), หัวสกรู (`SCW`) และแผ่นตู้ (`PLATE_SHOT`) วาดเป็นภาพครั้งเดียวแล้วแปะซ้ำ — อย่าใช้ `shadowBlur` ตรง ๆ ในเฟรม · `softShadow(..., filled)` แบบแปะเฉพาะขอบใช้ได้กับตัวถังสี่เหลี่ยมทึบเท่านั้น
    ลูปหลักเรียก `draw(now, true)`: ชั้นแผ่นตู้ + สาย + อุปกรณ์ (`drawScene`) เก็บเป็นภาพ (`LAYER`) วาดใหม่ไม่เกินราว 25 ครั้ง/วินาที (เครื่องช้าเว้นนานขึ้น, ลากของ/เลื่อน/ซูม/เปลี่ยนวงจร = วาดใหม่ทันที) · จุดกระแสและป้ายวาดสดทุกเฟรม · `draw(now)` ธรรมดา (เทสต์, ส่งออก PNG) วาดเต็มเสมอ
    ชื่อฟังก์ชันระดับบนสุดห้ามซ้ำกับของเดิม (ประกาศซ้ำจะทับกันเงียบ ๆ เช่น `tag`, `tube`, `glow` มีอยู่แล้ว)
    · **แมกเนติกคอนแทกเตอร์ครบตัว** `kmag` (L1–L3 / T1–T3 / A1 A2 / 13–14 NO / 21–22 NC; ขั้ว 0–5 เรียงเหมือน `k3`): ชื่อของมันเป็นคอยล์ให้ `no`/`nc`/`k3` อ้างได้ (`byName`), สถานะหน้าสัมผัส `kmagCl`/`kmagPairs` (ใช้ใน union-find ผ่าน `passPairs`), คอยล์ `kmagCoil`
      · hf 'open' = คอยล์ขาด, 'weld' = หน้าสัมผัสเชื่อมติด · ตัวอย่าง `wiring` (`real:true` → เปิดมุมมองอุปกรณ์จริงให้ โดยไม่เขียนทับค่าที่ผู้ใช้เลือกไว้): กลับทางหมุนมอเตอร์ 3 เฟส Q1 + KM1/KM2 อินเตอร์ล็อก
9. **แผงขวา (inspector)** — `F` = สเปกฟิลด์ของแต่ละชนิด, `NOTES`, `compHTML()`, `warnList()`
10. **ตัวเขียนโปรแกรม** — ลิ้นชักด้านล่าง `#lad` ใช้ร่วมกันระหว่าง PLC และไมโครคอนโทรลเลอร์ (`drawerTarget()` เลือกเป้าหมาย):
    PLC ใช้ `ladStruct()` สร้างโครง, `rungSVG()` วาดรัง, `ladMon()` อัปเดตสด; ไมโครคอนโทรลเลอร์ใช้ `mcuStruct()` (โค้ด + Serial Monitor) และ `mcuMon()`
    **เติมคำสั่งอัตโนมัติ** (`acAttach` บน `#mcode`, ป๊อปอัป `#acpop` ใน body): พิมพ์ตัวอักษร/`#` → `AC_CORE` (ฟังก์ชัน Arduino, ค่าคงที่, ชนิดข้อมูล, โครง if/for/setup/blink, ไลบรารี; ตัวที่มี `'esp32'` แสดงเฉพาะ ESP32)
    + ตัวแปร/ฟังก์ชัน/ออบเจ็กต์ที่ผู้ใช้ประกาศ (`acUser`); "ชื่อ." → เมธอดตามชนิด (`AC_MEM`: Serial, Servo, DHT, LiquidCrystal_I2C, Wire, WiFi, ModbusTCPClient, PubSubClient, ModbusRTUSlave, String, SoftwareSerial)
    ไม่เด้งในคอมเมนต์/สตริง (`acCtx`) · ↑↓ Enter/Tab Esc Ctrl+Space (`acKey`) · ใส่ฟังก์ชันแล้วเลือกอาร์กิวเมนต์แรก, Tab ในวงเล็บ → อาร์กิวเมนต์ถัดไป (`acNextArg`) · ตำแหน่งเคอร์เซอร์ `acCaret` (div จำลอง)
    เพิ่มฟังก์ชันใหม่ใน `mcuApi` แล้วควรเพิ่มใน `AC_CORE`/`AC_MEM` ด้วย
    **ระบายสี + ตรวจโค้ด**: `.cedit` = เลขบรรทัด `#cgut` + `<pre id="chl">` ใต้ textarea โปร่งใส (ฟอนต์/padding/การตัดบรรทัดเดียวกัน, `edScroll` เลื่อนตาม, padding ขวาชดเชยสกรอลบาร์)
    `edTokens` → คลาส hk/ht/hf/hc/hs/hn/hm/hp/ho (สี CSS `--hkw` …) · `edRender` วาดทุกครั้งที่พิมพ์, `edLintSoon` ตรวจหลังหยุดพิมพ์ 350 ms → `c._lint`
    `codeLint(code, c)` → [{line, sev e/w, msg, col, len}]: สตริง/คอมเมนต์ไม่ปิด (`edClean`), วงเล็บไม่คู่, ขาด ; (ฮิวริสติก), ฟังก์ชัน/เมธอด/ค่าคงที่ไม่รู้จัก + แนะนำชื่อใกล้ (`edNear`, Damerau ≤ 1–2; รู้จักจาก `AC_CORE`, คีย์ของ `mcuApi`, `AC_MEM_X`),
    = ในเงื่อนไข (เตือน), ไม่มี setup/loop, แล้วจึงคอมไพล์จริง → SyntaxError หาบรรทัดด้วย `edSyntaxLine` (สคริปต์ทดลอง + lineno) — **`cToJs` ต้องรักษาจำนวนบรรทัด** (คอมเมนต์ /* */ เก็บ \n, regex ใช้ `^[ \t]*`)
    แสดง: จุดแดง/เหลืองที่เลขบรรทัด (คลิกไปบรรทัด), พื้นหลังบรรทัด, ขีดหยัก `.sq`, ข้อความท้ายบรรทัด `.lens`, รายการใน `#ladmsg` (`data-goto`) · อัปโหลดเมื่อมีข้อผิดพลาด → ถามยืนยัน

11. **โรงงาน 3D** — ฉากประกอบจากชิ้นเครื่องจักรที่ผู้ใช้จัดวางเอง วาดด้วย WebGL โดยตรงใน `#fx` ไม่ใช้ไลบรารี (ออกแบบฉากเอง)
    - state: `S.fac = {items:[{id, k, x, z, r, …}], btn:[ชื่อปุ่มกดบนแผง]}` (บันทึก/undo ได้) · `k` คือชนิดใน `FKIND`
      (`conv` สายพาน (ลาดเอียงได้: `h` → `h2`), `roller`, `lift` ลิฟต์ยกชิ้นงาน, `elev` ลิฟต์โดยสาร, `emit` ตัวปล่อยกล่อง, `push` กระบอกลม, `stop` ตัวกั้น, `robot` แขนหยิบวางแกนทรี, `photo`, `prox`, `bin`, `station` แท่นปุ่มกด,
      `light`, `beacon` ไฟหมุน, `traffic` ไฟจราจร, `fan` พัดลม, `tank` (+ใบกวน `ag`), `pump`, `gate` ประตูเลื่อน, `fence`, `cab`)
      `FKIND[k] = {nm, d ค่าเริ่มต้น, fp(i) ขอบเขตท้องถิ่น [a0,a1,b0,b1]}`; ป้าย/ชนิดฟิลด์อยู่ใน `FFLD` (ชนิด `bind` = **ชื่ออุปกรณ์บนแผง**, หาด้วย `fcomp(ชื่อ)`)
      ห้ามใช้ชื่อฟิลด์ `r` (การหมุน 0–3), `k`, `x`, `z`, `id` กับความหมายอื่น · พิกัดท้องถิ่น ↔ โลกใช้ `fLoc`/`fWorld` (a ตามทิศ `FDIR[r]`, b ด้านข้าง)
    - การเชื่อมกับแผง: มอเตอร์ (`_sp`, `_dir`, `_run`) → สายพาน/ปั๊ม/ประตู/พัดลม, คอยล์ (`_on`) → กระบอกลม/ตัวกั้น (มีไฟ = เปิดทาง)/แขนหยิบวาง (ขอบขาขึ้น = เริ่มรอบ,
      ตั้ง `det` ของเซนเซอร์ที่ผูกเมื่อ "พร้อม"), `flit(ชื่อ)` = อุปกรณ์ทำงานอยู่ (หลอด/LED/คอยล์/มอเตอร์) → ไฟสัญญาณ, ปุ่มบนแท่นปุ่มกดในฉาก → `fxPress()` กดปุ่มบนแผง,
      กล่องในฉาก → `det` ของเซนเซอร์, ตำแหน่งประตู → `act` ของลิมิตสวิตช์ (ตั้งแล้ว `needSolve`), ถังน้ำ 3D อ่าน `lvl` ของถังบนแผง
    - `facStep(dt)` (เรียกใน `step` หลัง `continuous`): กล่องเคลื่อนตามตัวพา (`facCarrier`) ที่อยู่ใต้, ไม่ทับกัน (รอคิว), ไม่มีตัวพา → ตก; ตกในถัง → นับใน `FXS.cnt`
      (`metal`/`other` ลงถังถูก, `miss` โลหะลงถัง `other`, `wrong` ไม่ใช่โลหะลงถัง `metal`, `floor` ตกพื้น) · สุ่มแบบมี seed เพื่อให้ทดสอบซ้ำได้
      สถานะรันไทม์ต่อชิ้นอยู่ใน `FXS.rt[id]` (`frt(i)`), ไม่ถูกบันทึก, `facReset()` ตอน `load`
    - ฉากสำเร็จรูป `facPreset('sort'|'seq'|'pick'|'lift'|'elev'|'tank'|'gate'|'fan'|'traffic'|'empty')`; ไฟล์เก่าที่มี `fac.map` ถูกแปลงเป็นฉาก `sort`
    - **หลายระดับ**: ชิ้นที่ทำงานระดับสายพานมี `h` (ความสูงผิวบน, ค่าเริ่มต้น 0.8 m; `fH(i)`); `facSurf(i, a)` คืนความสูงผิวตัวพา ณ ตำแหน่ง a
      `facCarrier(b, any)` คืน `[ตัวพา, y ของกล่อง, a]` เฉพาะตัวพาที่อยู่ระดับเดียวกับกล่อง (±0.2 m) — กล่องที่ตกจะลงบนตัวพาระดับล่างได้ (`any`)
      เซนเซอร์/กระบอกลม/ตัวกั้นทำงานเฉพาะกับกล่องระดับเดียวกัน (`fNear`); ตอนวาดยกทั้งชุดด้วย `yo` · สายพานลาดเอียงวาดด้วย `IB` (กล่องเอียงตามแนวลาด)
    - ลิฟต์ (`lift`): คอยล์ `yu`/`yd` เลื่อนแท่น 0.5 m/s ระหว่าง `h` กับ `h2` (`rt.p` 0–1), ตั้ง `act` ของลิมิต `lo`/`hi` และ `det` ของเซนเซอร์ `s` เมื่อแท่นรับกล่องไว้;
      สายพานบนแท่น (`rt.dv`) ดึงกล่องเข้ากลางที่ชั้นล่างและส่งออกที่ชั้นบนเอง
    - ลิฟต์โดยสาร (`elev`): `fl` ชั้น (2–4) สูงชั้นละ `fh`; มอเตอร์ `m` (`_run`, `_sp`, `_dir`) → 0.5 m/s, `rt.p` = ความสูงห้องโดยสาร, ลิมิต `l1`–`l4` ทำงานในช่วง ±6 cm ของแต่ละชั้น,
      ประตูห้องโดยสาร (`rt.ang`) เปิดเมื่อจอดตรงชั้นและ `flit(dr)`; ชนสุดปล่อง → `rt.over` · ตัวอย่าง `elevator` (ฉาก `elev`): PLC จำการเรียก (M1–M3) ชั้นล่าสุด (M11–M13) แวะชั้นที่เรียกระหว่างทาง ประตูเปิด 3 s
    - สายพานมีความเร็วของตัวเอง (`rt.v`): เร่งตามมอเตอร์ แต่หยุดใน ≈ 0.25 s เมื่อตัดไฟ (เกียร์) · กล่องที่ถูกแขนจับ (`held`) ไม่คิดฟิสิกส์
    - ตัววาด: จุดยอด `VSTR` = 11 ค่า (ตำแหน่ง, นอร์มัล, สี, ความมันวาว, วัสดุ `VM`: 0 ทั่วไป / 1 พื้นคอนกรีต / 3 ผนังลอนตั้ง / 4 แถบเตือนเหลือง-ดำ / 5 ประตูม้วน / 6 ผนังคอนกรีต / 7 สีทาพื้น (สึก) / 8 แอสฟัลต์ / 9 หญ้า / 10 แผ่นลาย (c = [u, v, ความสว่าง], s < 0 = เปล่งแสง) / 11 เงาสัมผัส (c = [u, v, ความเข้ม], วาดแบบผสม) / 12 แสงเรือง (s = ความสว่าง, บวกแสง)) ใน `VB`;
      ชิ้นส่วนพื้นฐาน `fbox`, `obox` (กล่องเอียงได้), `fcyl` (ทรงกระบอก/ส่วนโค้ง) · ตั้ง `VM` ก่อนวาดแล้วคืน 0
      **แสงแบบสมจริง**: แสงเชิงเส้น (sRGB → linear) + ดวงอาทิตย์ `FX_LD` + ท้องฟ้า/พื้นสะท้อน (hemisphere) + สะท้อนสภาพแวดล้อม/Fresnel ตามความมันวาว (≥ 0.5 = โลหะ) + Blinn ปรับพลังงาน + ACES tone mapping
      **แผนที่เงา** (`fx.dprog` เก็บความลึกแบบ RGBA 8 บิต × 4, `fxTarget`, `fxLightM` กล้องมุมฉากครอบ `facBounds()` สแนปตามพิกเซล): `fx.smap` มองจากดวงอาทิตย์ (2048, PCF bilinear 4 จุด; จอสัมผัส 1024 จุดเดียว `fx.q = 0`),
      `fx.tmap` มองจากด้านบน = แผนที่ความสูง → AO (บดบังแสงรอบข้าง ใต้สายพาน/ข้างตู้) · normal offset `no` + bias `sb` · ผิวเปล่งแสง (นอร์มัล 0) ไม่สร้างเงา · พื้น/อาคาร (ก่อน `fx.nFloor`) ไม่สร้างเงา
      ไม่มี highp ใน fragment shader / สร้าง FBO ไม่ได้ → สำรองเป็นเงาฉายระนาบ + stencil (`sh = 1`) แบบเดิม · ความละเอียดจอ 3D ไม่เกิน 2 เท่า (จอสัมผัส 1.75)
      **อาคาร** `facHall(fb, cam)`: ผนังเฉพาะด้านไกลกล้อง (ด้านที่กล้องอยู่นอกตัดออก — หมุนกล้องแล้วผนังสลับเอง), ผนังคอนกรีตล่าง + เมทัลชีท, หน้าต่างแถบบน (เปล่งแสง), เสา I-beam ทุก ≈ 6 m ทาแถบเตือนที่โคน, ประตูม้วน 1 บาน,
      เส้นเหลืองล้อมพื้นที่ทำงาน, ทางเดินคนสีเขียว, กรอบแถบเตือนรอบ robot/lift/elev/push · ฉากที่มี gate/traffic = กลางแจ้ง (ไม่มีอาคาร) · พื้น: ลายด่าง + รอยตัดทุก 3 m ใน shader; เส้นกริด 1 m เฉพาะโหมดแก้ไข
      กล่องกระดาษสีต่างกันเล็กน้อย (`b._t`, ตัวสุ่มแยก `FX_TINT` ไม่กระทบ `facRnd`) · ท้องฟ้าเป็น CSS gradient (`--sky1/2`)
      **ภาพสมจริง** (`fx.hq`, ปุ่มในแผงโรงงาน 3D, localStorage `circuit-lab-3dhq`; ยังไม่เคยเลือกและเฟรมช้า > 55 ms สะสม 5 s → `fxAutoQuality` ปิดให้): ขอบมน (`fx.bevel` → `cbox` ใน `obox`, เฉพาะ `VM` 0 ครึ่งด้าน ≥ 12 mm),
      เงาสะท้อนพื้นในอาคาร (วาดกลับหัว `mir` = 1 ลง `fxMirrorTarget` ครึ่งความละเอียด จางตามความสูง แล้ว shader พื้นผสมแบบเบลอ), โคมไฮเบย์ 4 ดวง (`lp`, `lk`; ตัวโคม/โครงหลังคาวาดเมื่อกล้องต่ำกว่า),
      ลายจาก canvas (`fxConcreteCanvas` R = สว่าง G = มัน, `fxAtlasCanvas` + `DEC`/`decal`/`carton` — ป้ายภาษาไทย หน้ากล่อง หน้าตู้), สายไฟ/ท่อลม (`tube`), แสงเรือง (`glow` → `fxGlows`),
      ของประกอบฉาก `facProps` (ชั้นพาเลท ตู้ MDB ถังดับเพลิง โต๊ะช่าง ถังน้ำมัน รางสาย ท่อดับเพลิง — ข้ามผนังที่ใกล้กล้อง < 3.5 m) / กลางแจ้ง `facYard`, คนงาน `fworker` (ยืน 1 + เดินบนทางเดินตาม `FXS.t` = เวลาจำลอง) · ของประกอบไม่มีผลต่อการจำลอง
      **บัฟเฟอร์**: ส่วนนิ่ง `facStatic` (พื้น → อาคาร → ของประกอบ → เงาสัมผัส, ช่วงใน `fx.SR`) ส่งใหม่เมื่อ `fx.skey` เปลี่ยน; ส่วนเคลื่อนไหว `facScene` ทุกเฟรม (เงาคนเดิน → เครื่องจักร/กล่อง → แสงเรือง) · `fx.nFloor` = ขนาดส่วนนิ่ง (เทสต์ใช้)
      uniform ที่ใช้ร่วมสอง shader ต้องประกาศ precision ให้ตรงกัน (`mediump`) ไม่เช่นนั้นลิงก์ไม่ผ่าน (fragment หลักใช้ highp เมื่อมี) · ตำแหน่ง attribute ผูกด้วย `bindAttribLocation` (p n c s mt = 0–4) ใช้ร่วมสองโปรแกรม
    - `facScene()` สร้างรูปทรงทั้งฉากทุกเฟรม, `fxDraw()` วาด + ป้ายชื่อ HTML ใน `#flab`, `fxHud()` แผงควบคุม/แก้ไขใน `#fhud` (สร้างใหม่เมื่อคีย์เปลี่ยน — เพิ่ม `fx.hv` เมื่อฉากเปลี่ยน)
    - โหมดแก้ไข (`fx.edit`): `fxPick` เลือกชิ้นจากรังสีเมาส์ (`fxRay`) ตัดระนาบ, ลากย้ายบนพื้น (สแนป 0.1 m), หมุน/ทำซ้ำ/ลบ/แก้ค่า → `facEdited()` (commit)
    - `setView('off'|'split'|'full')` สลับมุมมอง; โหลดตัวอย่างที่มี `fac` จะเปิดแบ่งจอและเล็งกล้องกลางฉาก (`fxFrame`)

11b. **โรงงาน I/O (แท็กต่อ PLC ตรง ไม่ต้องลากสาย — แนวซอฟต์แวร์โรงงานเสมือน ออกแบบเอง ไม่ใช้โมเดล/ชื่อ/ฉากของผลิตภัณฑ์อื่น)**
    - `FTAG[k]` = [[แท็ก, ชนิด, ป้าย]] ชนิด `in` (เซนเซอร์ → I/M) · `out` (Q/M → ตัวขับ) · `num` (→ D) · `disp` (D/CV/AI/AQ0 → จอในฉาก); `item.io = {แท็ก: ที่อยู่}`, `item.fail = {แท็ก:'off'|'on'}` (บันทึก),
      `FXS.force['id.แท็ก']` บังคับค่า (ไม่บันทึก), `FXS.val` ค่าสด, `S.fac.plc` ชื่อ PLC (`fioPlc()`)
    - `fout(i,t)` คืน null เมื่อไม่ได้ต่อแท็ก → ใช้การผูกอุปกรณ์บนแผงตามเดิม (`fcmd(i,t,ค่าบนแผง)`, `fon`); `fin`/`fnum` เขียนลง `FXS.bus` → `plc._fio` → `fioIn()` ใน `plcScan` (I0–7 = OR กับขั้ว)
      ลำดับความสำคัญ: เซนเซอร์ = บังคับ > เสียค้าง > จริง · ตัวขับ = เสียค้าง > บังคับ > คำสั่ง
    - ปุ่มแท่นที่ต่อแท็ก (`fioPress`, `FXS.press`) ไม่ต้องมีอุปกรณ์บนแผง (`b1`… เป็นป้าย); ปุ่มชื่อ STOP/หยุด/EMG เป็น NC (ปกติ = 1) · `fxBinds` ไม่นับปุ่มแท็กเป็นชื่อที่หาไม่เจอ
    - ชิ้นใหม่: `turn` โต๊ะหมุน 90° (`side` 1/3, ชิ้นงานหมุนตาม, `det` กลางโต๊ะ), `sorter` ล้อป๊อปอัป (ดันข้างเมื่อกล่องอยู่กลาง), `height` (lo/hi/mm), `disp` จอตัวเลข ·
      กล่องมีความสูง `hh` (`BOX_H`; ตัวปล่อย `size` std/mix/small/tall), ถัง `want` มี tall/small · โต๊ะหมุน/ตัวคัดแยกเป็นตัวพาที่มาก่อนสายพานใน `facCarrier`, ความเร็วเป็นเวกเตอร์ `facVel`
    - ตัวปล่อยแบบแท็กปล่อยเมื่อตัวพาใต้มันวิ่ง (ระยะห่างกล่อง = every × ความเร็ว)
    - หน้าต่าง `#iowin` (ปุ่ม I/O ในแผงโรงงาน, `fioUI`/`fioLive`): แก้ที่อยู่ (ตรวจชนิดด้วย `fioValid`), บังคับ, ความเสียหาย, เลือก PLC, `fioAuto` (in → I, out → Q, num → D20+ ที่ยังว่าง), ล้างแมป
    - ฉาก `io_ab`, `io_height`, `io_wheel`, `io_bench` + ตัวอย่าง `fio_*` (`fioExample`: วงจรมีแค่ไฟบ้าน → PSU → PLC + โปรแกรมข้อความ)
    - **เดินชม** (`fxWalk`, ปุ่ม "เดินชม"): ระยะกล้อง 1 m ตรึงตำแหน่งตา 1.65 m; W A S D/ลูกศร, Q/E, Shift, Esc (ใช้ `e.code` จึงใช้ได้แม้แป้นไทย), ปุ่มสัมผัส `#fpad`

12. **ออสซิลโลสโคป** — อุปกรณ์ `scope` (ขา CH1, CH2, ⏚ กราวด์โพรบ; โพรบ 1 MΩ; `earth` = กราวด์โพรบต่อสายดินผ่าน 0.1 Ω) + หน้าต่าง `#scopewin`
    - ตั้งค่าเป็นฟิลด์ที่บันทึกได้: `vdiv1/2`, `pos1/2` (ช่อง), `cpl1/2` DC/AC, `on2`, `tdiv`, `trig` '1'/'2', `slope` up/down, `tlev`, `run`
    - `scopeRefresh()` (ทุก 200 ms ใน `frame` และใน `__sim.scope`) สร้าง `c._cap = {roll, T, t0, trig, ch:[{mn, mx (Float32Array 600 คอลัมน์), max, min, avg, rms, f, duty, src}]}`
    - โหมดเร็ว (`tdiv < 0.1`): v(t) = DC + √2·|เฟเซอร์|·sin(2π·RES.f·t + φ) + สัญญาณสวิตชิ่ง; สวิตชิ่ง (`scopeSwitchers`: PWM/tone ของไมโครคอนโทรลเลอร์,
      NE555 ที่ `_fast`) หาระดับจริงด้วยการแก้วงจรซ้ำโดยตั้ง `FORCE = {c, p, v}` (stamp ของขา MCU และ NE555 อ่าน `FORCE`) แล้วแก้วงจรปกติคืน
      ความถี่ PWM: Uno 490 Hz (ขา 5, 6 = 980 Hz), ESP32/Pico 1 kHz · ทริกเกอร์หาจุดตัดระดับแรกภายใน 1.5 คาบ
    - **เฟรมอนุกรม (UART/RS-485)**: ทุกการส่งถูกบันทึกใน `COMM_HIST` (`commRec(c, p, data, baud, at)`: p = ขา TX ของบอร์ด, `'drv'` ตัวขับ MAX485, `'ro'` ขา RO ฝั่งรับ, `'port'+k` PLC, `'port'` HMI)
      `scopeRefresh` เลือกก้อนล่าสุด (ภายใน 0.4 s, รวมก้อนที่ส่งติดกันจากผู้ส่งเดียวกัน) แล้วหาระดับ mark/space ที่ปลายโพรบด้วย `FORCE = {c, p, v}` (stamp ของ rs485/PLC/HMI/MCU อ่าน FORCE)
      สัญญาณที่ไม่ใช่ UART บันทึกด้วย `waveRec(c, p, t0, idle, segs, dec)` (ลำดับช่วง [ระยะเวลา, บิต]) และอ่านด้วย `waveBit`:
      DHT11/22 (`dhtWave`: start → 80/80 µs → 40 บิต 26/70 µs, FORCE `'data'` ดึงลง), HC-SR04 (`pulseIn`: TRIG 10 µs ที่ขาบอร์ด + ECHO = ระยะ × 58.3 µs, FORCE `'echo'`)
      ระดับไฟฟ้าจริง: RS-232 T1OUT ±5.4 V (`'t1out'`, mark = ลบ), R1OUT TTL (`'r1out'`), PC `term` TX ±12 V (`'tx'`), LoRa TXD (`'txd'`), เซอร์โว = PWM 50 Hz 1–2 ms (`st.servo`, อยู่ใน `scopeSwitchers`)
      → `scopeCapture(c, sws, bs)` วาดบิตจริง (`uartBit`: start 0, 8 บิต LSB ก่อน, stop 1) จุดทริก = start bit ที่ 1 ช่อง, `cap.uart` = ถอดรหัสข้อความ/HEX; Auto Set เลือก Time/div ให้พอดีเฟรม
    - โหมดเลื่อน (`tdiv ≥ 0.1`): ใช้ `c._hist` ที่ `scopeRecord()` บันทึกทุก `step` (DC + แอมพลิจูด AC → วาดเป็นแถบ); สวิตชิ่งเร็วเห็นเป็นค่าเฉลี่ย
      โหมดตามเวลา: แบ่งแต่ละสเต็ปเป็นรายการละ 1 คอลัมน์จอ (min/max จากบัฟเฟอร์) + `md` = ช่วงจริงของ Math (sub/add/mul) ต่อคอลัมน์ — ไม่เป็นขั้นบันได
    - `disp` = `yt` | `xy` | `fft`: XY ใช้ `cap.xy` (คู่ตัวอย่าง CH1/CH2 2400 จุด; โหมดเลื่อนใช้ประวัติ DC), `cap.phase` = เฟส CH2 − CH1 จากเฟเซอร์ (องศา)
      FFT (`scopeFFT`, เฉพาะโหมดเร็ว): บันทึกแยกจากจอ N = 8192, fs = 2.56 × ช่วง (`fspan` หรืออัตโนมัติ = 10 × ความถี่หลัก), หน้าต่าง Hann, `fftRadix2`;
      สัญญาณสร้างแบบจำกัดแบนด์ (DC + ไซน์ + อนุกรมฟูเรียร์ของคลื่นสี่เหลี่ยมถึง Nyquist) จึงไม่มี aliasing; ยอด = รวมกำลัง ±3 ช่อง ÷ ENBW 1.5 → Vrms,
      `cap.fft = {k, span, df, P (Vrms² ต่อช่อง), peaks[{f, v, h}], fund, thd, dc}`; แกนตั้ง dBV (`fref` บนสุด, 10 dB/div)
    - ช่อง Math (`math` = off/sub/add/mul ตาม `SC_MATH`, สเกล `vdivm`/`posm`, สีม่วง) = `cap.ch[2]`: โหมดเร็วคำนวณจุดต่อจุดจาก `fn(0,t)`, `fn(1,t)`,
      โหมดเลื่อนใช้เฟเซอร์ใน `c._hist[].c` (แอมพลิจูด √2·|p1 ∓ p2|; ผลคูณใช้เฉพาะ DC), FFT เลือกแชนเนล `fftch = 'M'` · `scV/scP/scU(c, k)` คืนสเกล/ตำแหน่ง/หน่วยของแชนเนล k
    - เคอร์เซอร์ (`cur` = off/time/volt, `cch` แชนเนลอ้างอิง 1/2/M): เวลา `ta`/`tb` (div 0–10) อ่าน Δt, 1/Δt และค่าที่จุดตัด (`ch.vc` ค่ากลางคอลัมน์),
      แรงดัน `va`/`vb` (div −4..4) = (div − pos)·V/div; ในโหมด FFT เป็นเคอร์เซอร์ความถี่ + dBV · `scopeCursorVals(c)` · ลากบนจอ `#scv` ได้
    - โพรบ `px1`/`px2` = 1 | 10: โหลดวงจร 1 MΩ / 10 MΩ, ช่วง V/div = อินพุต 1 mV–10 V/div × อัตราลดทอน (`scVlist`), พิกัดแรงดันยอด 300 / 600 V (เตือนใน `warnList`)
    - โหมดทริก `tmode` = auto/norm/single (`scopeTrigHold`): Normal ไม่ทริก → ค้างภาพล่าสุด (`cap.wait`) หรือจอว่าง (`cap.blank`); Single ทริกแล้ว `run = false` (`cap.done`), ปุ่ม SINGLE/`scopeArm()` เริ่มรอใหม่ (`c._arm`)
      โหมดเร็ว + DC: ระดับเปลี่ยนข้ามระดับทริกจากภาพก่อน (`c._pd`) = ขั้นบันได วางจุดทริกที่ 1 ช่อง (`cap.tpos`); โหมดเลื่อน: หาจุดตัดใน `c._hist` (Single เอาครั้งแรกหลัง `_arm`) แล้วรอบันทึกอีก 9 ช่อง
    - **โพรบกระแส** (คล้องสาย ไม่โหลดวงจร): ช่อง "โพรบ" ของแต่ละแชนเนลเลือก "⊂ ชื่ออุปกรณ์" → `c.cp1`/`c.cp2` (`scCp`, รายการ `scCpList` = อุปกรณ์ 2 ขั้ว + แหล่งจ่าย), หน่วย A (`scU`), A/div = `SC_V` (`scVl`)
      ค่า: เฟเซอร์ `scCurPh` (RES.comp.i, แหล่งจ่าย = บวกเมื่อจ่ายออก) · โหมดตามเวลา `trCurAt` (R/สวิตช์ = G·v, C = C·dv/dt, ไดโอด/LED จาก `trJ`; ขดลวด/แหล่งจ่าย → เฟเซอร์) ผ่าน `scTr`
      Math ผลคูณ V×A = W · แชนเนลกระแสไม่เตือนลอย/พิกัดแรงดัน · ป้ายค่า Ipp/Irms
    - **แบบไหล** (ช่อง "การกวาด" → `c.flow = '1'`, ใช้เมื่อ Time/div < 0.1 s และ Y–T, `scFlow`): จอ 10 ช่องจบที่ "ตอนนี้" ไม่ทริก · ค่าจาก `scFlowVal` = ประวัติเฟเซอร์ `c._hist` (step ที่ครอบเวลานั้น) หรือบัฟเฟอร์โหมดตามเวลา
      + สวิตชิ่ง (ระดับ FORCE ล่าสุด `c._sws`) + กระแสกระชากของ `INR.ev` บนโพรบกระแส · ไม่ถอดรหัสเฟรมอนุกรม · `scopeFlowTick` วาดทุกเฟรมใน `frame` ขณะรัน (หน้าต่างสโคปเปิด)
    - `scopeFloat(c)` → [CH1, CH2] ลอย = ขาโพรบอยู่คนละเกาะไฟฟ้ากับ ⏚ (union-find ของสาย + ขาอุปกรณ์อื่น, `gnd`/`src1`/`src3` และ earth ของสโคปผูกโหนด 0) → แถบเตือนแดงบนจอ + `warnList`
      (ฟิสิกส์ยังจำลองจริง: วงจรแบตเตอรี่ที่ไม่ได้ต่อ ⏚ ลอยตามความต้านทานโพรบ รูปคลื่นเปลี่ยนเมื่อต่อ/ถอดอีกแชนเนล)
    - `scopeDraw(ctx, x, y, w, h, c, small)` ใช้ทั้งจอเล็กใน `drawBlock` และหน้าต่างเต็ม (`scopeUI`/`scopeLive`); `scopeAutoset(c)` ปรับสเกล/ทริกอัตโนมัติ

13. **เครื่องวิเคราะห์แบบ SPICE** (หน้าต่าง `#anwin`, ปุ่ม "วิเคราะห์") — แยกจากการจำลองสด ใช้แบบจำลองไม่เชิงเส้นจริงแก้ด้วย Newton–Raphson
    - `spBuild()` → netlist: โหนดจาก union-find ของปลายสาย (สายไฟ = 0 Ω), กราวด์ (0) = `gnd`/N ของ `src1`/กราวด์โพรบสโคป, เกาะที่ลอยผูกจุดอ้างอิงลงกราวด์ 1 จุด (`tie`);
      อุปกรณ์ 2 ขั้วอื่นที่ `admit` ให้ค่าได้ (มอเตอร์ 1 เฟส/ปั๊ม, ฟลูออเรสเซนต์, คอยล์, หน้าสัมผัส ฯลฯ) → อิมพีแดนซ์เทียบเท่า R + L (หรือ R + C) ที่สถานะปัจจุบัน (`net.eq`, แจ้งใต้กราฟ),
      `pmeter` = ทางผ่าน L/N (มี I/P) · ที่เหลือ (มอเตอร์ 3 เฟส, PLC, MCU, โมดูล) อยู่ใน `net.unsup` · ชนิดในชุด `SP_OK`
    - `spLoad(net, st)` stamp ทุกอุปกรณ์ (st.mode dc/tran, a0, srcK, gmin, T °C, Cm = เมทริกซ์ความจุสำหรับ AC): ไดโอด Shockley + RS + CJO/VJ/M + TT + BV (`spDioP`, `spDio`, `pnjlim`),
      BJT Ebers–Moll + Early (`spBjtP`), MOSFET Level 1 + Cgs/Cgd + ไดโอดบอดี (`spMosP`), ออปแอมป์มาโครโมเดล (โหนด x: G1 = 1 µS + Cp → ขั้ว GBW, กระแสจำกัด → สลูว์เรต `sr`,
      หนีบ x ด้วย `ramp`, ขาออก tanh จำกัด `isc`, `vos`, `rin`), หลอดไส้ R ∝ V^0.42, หม้อแปลง (อุดมคติ + Lm แม่เหล็ก 3% + R ขด), 78xx/LM317 พฤติกรรม,
      ลอจิกแบบผสม (`spDigEval`: DC วนจนนิ่ง, ชั่วคราวประเมินหลังแต่ละขั้น = หน่วง 1 ขั้น, สถานะเงาใน `el.sh`), NE555 พฤติกรรมตามเวลา
      อุปกรณ์พฤติกรรมใช้ `BI(p, q, ตัวควบคุม, f)` อนุพันธ์เชิงตัวเลข · ประจุ `charge()` อินทิเกรตแบบ BDF2 (ขั้นแรก/หลังลอจิกเปลี่ยน = BE)
    - `spOP` (NR → gmin stepping → source stepping) · `spRun({kind:'op'|'dc'|'ac'|'tran'|'four', probes, temp, …})`: กวาด DC ได้ทั้งค่าแหล่งจ่าย/ฟิลด์ตัวเลขของอุปกรณ์/อุณหภูมิ,
      AC = จาโคเบียนที่จุดทำงาน + jωCm (แหล่งที่เลือก 1 V), ชั่วคราวขั้นคงที่ลดลง ÷4 เมื่อไม่ลู่เข้า, ฟูเรียร์จากคาบเต็มท้ายสุด (`spFourier`, THD), ค่าวัด `spMeas`
    - โพรบ (`spProbes`): `V(ชื่อ)` คร่อม 2 ขั้ว, `V(ชื่อ.ขา)` เทียบกราวด์, `I(ชื่อ)`, `P(ชื่อ)`, สโคป `V(OSC.CH1−⏚)` · ปุ่มกรองชนิด `AN_PT` (ทั้งหมด/V/I/P → `AN.pt`, `anPtOk`/`anPtApply`) · แหล่งจ่าย (`SP_SRC` bat/acs/src1/fgen) มี I/P เป็นบวกเมื่อจ่ายออก (`neg`) = กระแส/กำลังรวม · ค่าตั้งต้น: V ≤ 2 ตัว + I ของแหล่งจ่ายแรก (ไม่มี → โหลดแรก) · ปุ่ม "⧉ รวมช่อง" (`AN.ov`, ค่าเริ่มต้นเปิด): V/A/W ซ้อนในกราฟเดียว กริด 8 ช่องร่วม ศูนย์ร่วม สเกล 1-2-5 แยกหน่วย (`anOvScale`, ป้ายซ้าย = หน่วยแรก ขวา = ที่เหลือ) · `spMeas` เฉลี่ย/RMS เฉพาะคาบเต็ม (ระหว่างจุดตัดแรก–สุดท้าย ถ่วงตามเวลา) · ตารางจุดทำงาน `spOpTable` (ย่าน BJT/MOSFET/ออปแอมป์/ไดโอด)
    - ส่งออก CSV / PNG / netlist (`spNetlist`: ngspice/LTspice, .model ของไดโอด/BJT/MOSFET, ออปแอมป์เป็น G + RC + B-source, หม้อแปลงเป็น L คู่ K)
      ต้องรันใน ngspice ได้: ชื่ออุปกรณ์ ASCII ไม่ซ้ำ (`uniq`), ไม่ใช้ `Rser=`, เร็กกูเลเตอร์ดึงกระแสโหลดจากขาเข้า (แหล่ง 0 V วัดกระแส)
    - พารามิเตอร์ SPICE แก้ได้ในแผงขวา (`SPX` ต่อท้าย `F`, เว้นว่าง = อัตโนมัติ `SPF`), ค่าตามรุ่นใน `SPMOD` · IS คำนวณจาก Vf ที่กระแสอ้างอิงเมื่อไม่ระบุ
    - เครื่องกำเนิดสัญญาณ `fgen` (OUT COM, `wave` sine/square/tri/saw/pulse, `f`, `vpp`, `off`, `duty`, `ph`, `zo` 50 Ω): solver ปกติใช้ฮาร์มอนิกหลัก (`fgenPh`), `trRun` ใช้ `fgenV(c, t)` จริง · คลื่นที่ไม่ใช่ไซน์บังคับโหมดตามเวลาเสมอ (ถ้าอุปกรณ์ทุกตัวรองรับ) · ดิวตี้บนสโคปโหมดตามเวลาคำนวณจากสัดส่วนคอลัมน์ที่สูงกว่าค่ากลาง

14. **จอสัมผัส / มือถือ / iPad** — `@media (pointer:coarse)`: ปุ่ม ≥ 38 px, ช่องกรอก 16 px (iOS ไม่ซูม) · `@media (max-width:1100px)` (`compact()`): ส่วนหัวแถวเดียวเลื่อนแนวนอนได้
    (ลำดับ ☰/ⓘ → รัน/หยุด → อื่น ๆ, ขอบขวาจาง), แผงวงจรเต็มกว้าง, `#pal`/`#insp` เป็นลิ้นชักซ้าย/ขวา (`drawer('pal'|'insp'|null)` → `#main.palopen/.inspopen`, หัว `.dclose` ปิด),
    เลือกอุปกรณ์จากแถบแล้วปิดลิ้นชักเอง, ปุ่ม ⓘ กะพริบเมื่อเลือกอุปกรณ์ + จุดเหลือง/แดงเมื่อมีคำเตือน · `max-width:600px`: ข้อมูลเป็นแผ่นเลื่อนขึ้นจากล่าง, แถบเครื่องมือลอย `#ftools`
    (ส่งคลิกต่อไปยังปุ่มหัว `data-px`), สโคป/วิเคราะห์เต็มจอ · สัมผัสบน `#cv` (ตัวจับแบบ capture ก่อนตัวจับเดิม): สองนิ้ว = ซูม/เลื่อน (`TP`, `pinch`; ยกเลิกการลากของนิ้วแรกและคืนตำแหน่ง),
    แตะสองครั้งที่อุปกรณ์ = เปิดข้อมูล · มุมมอง 3D เต็มจอซ่อน `#ftools` (เครื่องมือแผงวงจรใช้ไม่ได้ตอนนั้น)
    **โทรศัพท์ (≤ 600 px, `phone()`)**: ส่วนหัวเหลือ ☰ อุปกรณ์ / ⓘ ข้อมูล / รัน / `#bMore` "⋯ เมนู" → แผ่นล่าง `#more` (`moreOpen`, `MORE`: ตัวอย่าง + ความเร็ว (select สำเนา `data-msel`)
    และปุ่มกริดที่ส่งคลิกต่อไปยังปุ่มหัวจริง `data-mp`) · `.pop` (เมนูไฟล์/ค่า) เป็นแผ่นล่าง · ลิ้นชัก `#lad.open` เต็มจอใต้ส่วนหัว (`--hdr` จาก `hdrVar`), ปุ่ม `#lhalf` ย่อครึ่งจอ (`.half`)
    · แลดเดอร์: `.ltools`/`.lfields` แถวเลื่อนแนวนอน · โค้ด: แถวสัญลักษณ์ `#kbar` (`KBAR`, `kbarAttach`: ใส่คู่วงเล็บ/คำพูดครอบส่วนที่เลือก, ⇥ = อาร์กิวเมนต์ถัดไป, ⏎ ย่อหน้าอัตโนมัติ; pointerdown preventDefault คงคีย์บอร์ด)
    · หน้าต่างลอยเต็มจอ หัวติดบน (≥ 54 px, ตัดบรรทัดได้ — ปุ่มหลักเช่น ▶ จำลอง ต้องอยู่ในจอเสมอ) ปุ่ม ✕ ตรึงมุมขวาบน · `[data-dclose]` ปิดทั้ง click และ pointerup (สัมผัส) · วิเคราะห์: กด ▶ จำลองแล้วเลื่อนไปที่กราฟเอง (เลื่อนเฉพาะ `#anwin` — ห้าม scrollIntoView เพราะลากทั้งหน้าเลื่อนตาม; มีตัวดึง window.scrollY กลับ 0 ทั้งตอน scroll, focusout (คีย์บอร์ดปิด), visualViewport resize, `drawer()`) · ลิ้นชักที่ปิดอยู่ `visibility:hidden` (ไม่โผล่เมื่อหน้าถูกดัน) · `loadEx` บนโทรศัพท์ไม่เปิดเทรนด์/แบ่งจอ 3D เอง (แจ้ง toast) และปิดมุมมอง 3D เมื่อตัวอย่างไม่มีฉาก (ทุกขนาดจอ)
    · จอสัมผัส (`TOUCH()`): `text()` ขยายตัวอักษรบนแผงให้ ≥ 9.5 px บนจอเมื่อซูมออก (`txtZ` ตั้งใน `draw`, ไม่เกิน 1.8 เท่า) · ฉากที่ผูกชื่ออุปกรณ์แต่ไม่พบบนแผงเลย (`fxOrphan`) มีปุ่ม "ลบฉากนี้"/"ปิดมุมมอง 3D" · แผง 3D บนโทรศัพท์กะทัดรัด (ซ่อนคำแนะนำ, 3D 42%)
    · แผงควบคุม 3D ย่อ/ขยายได้ (`fx.hmin`, ปุ่ม `data-f="hmin"`, `.fcard.min` = แถบเดียว: ชื่อ + ปุ่มกดของฉาก) เริ่มแบบย่อบนโทรศัพท์ ยกเว้นฉากที่ไม่ผูกอุปกรณ์ · `fxPress` ค้างปุ่มอย่างน้อย 0.2 s (แตะสั้นบนจอสัมผัส)
    · ฉาก 3D: สองนิ้วถ่าง/หุบ = ซูม, ลากสองนิ้ว = เลื่อน (`fx.pinch`, ตัวจับ capture บน `#fx` ยกเลิกการหมุนของนิ้วแรก) + ปุ่มลอย `#fzoom` (+ / − / ⤢ = `fxFrame`) ทุกขนาดจอ

15. **แก้ไขวงจร / ไฟล์** — เลือกหลายชิ้น: เครื่องมือ `'box'` (ปุ่ม "เลือกหลายชิ้น" หรือ Shift + ลาก), Shift + คลิกสลับ → `sel = {k:'m', cs, ws}` (`boxSelect`, `selAll`)
    คัดลอก/วาง/ทำสำเนา `copySel`/`pasteClip(dx, dy)`/`dupSel` (คลิปบอร์ดภายใน `CLIP`, ตั้งชื่อใหม่ไม่ซ้ำ, แก้ `ref`/`tank` ที่อ้างถึงกันในชุด), ลบ `delMulti`, ย้ายทั้งชุด `mmoveInit/Apply/End`
    ประวัติ `hist`/`fut`: `undo()`/`redo()` (Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z), Ctrl+C/V/D/A/S/O
    เมนู "ไฟล์ ▾" (`fileAct`): บันทึก/เปิด .json, โค้ดแชร์ `encCircuit`/`decCircuit` (deflate-raw + base64url, ขึ้นต้น `CL1.`; `CL0.` ไม่บีบอัด), ลิงก์ `#c=…`, ส่งออก PNG `circuitPNG()`
    · `clipWrite` ครอบ `navigator.clipboard` (ไม่มีสิทธิ์ → toast) · `solveNow()` เป็นฟังก์ชันระดับบนสุด
16. **ป้ายชื่อสาย** `lbl` (1 ขั้ว, ฟิลด์ `net`, ไม่สนตัวพิมพ์) — ป้ายชื่อเดียวกันเป็นโหนดเดียวกันทุก solver (`lblPairs` ใน stamp, `RES.net`, `trRun`, `spBuild`, `scopeFloat`)
17. **มิเตอร์จิ้มวัด** (ปุ่ม "มิเตอร์", เครื่องมือ `'probe'`): `probeTap` แตะจุดแดงแล้วจุดดำ → `probeVal()` = {dc, ac, …} วาดด้วย `probeDraw`
    โหมด `PROBE.m` (แถบ `#pbar` ล่างแผง, `pbarSync`): v แรงดัน / ohm โอห์ม-ต่อเนื่อง (OL > 40 MΩ, 🔊 < 30 Ω) / ins ฉนวน 500 V (OL > 2000 MΩ, ผ่าน ≥ 1 MΩ)
    → `ohmMeasure(na, nb)` เครือข่ายความนำ DC ขณะตัดไฟ (`ohmG2`: ไส้หลอดเย็น ×10, ขดลวดคอยล์/มอเตอร์/หม้อแปลง = ความต้านทานลวด, C/บัลลาสต์ = เปิด, แหล่งจ่าย = R ภายใน, สวิตช์เปิด = `GOPEN`)
    BFS หาส่วนที่ต่อถึงกันแล้ว `rsolve` (คำนวณซ้ำทุก 0.4 s) · มีแรงดัน > 2 V ระหว่างจุด → เตือน "มีไฟ — ตัดไฟก่อนวัด" · `__sim.probe(a, b, m)` สำหรับทดสอบ
18. **ความเสียหายจริง** (ใน `discrete`): ตัวต้านทานสะสม `_heat += ((P/Pr) − 1)²·dt` (เย็นลง 0.3/s) > 4 → `_blown` (วงจรเปิด, ควัน);
    อิเล็กโทรไลต์ `_stress` จากกลับขั้ว (< −1.5 V) หรือ > 1.25·Vr นาน 0.6 s → ระเบิด (เปิดวงจร) · ปุ่ม "เปลี่ยนใหม่" ในแผงขวา
19b. **เซนเซอร์ I2C/SPI + LINE**: `bmp280` (VCC GND SCL SDA, `addr` 0x76/0x77, `temp`, `pres` hPa), `mpu6050` (0x68/0x69, `ax ay az` g, `gx gy gz` °/s, `temp`), `max6675` (GND VCC SCK CS SO, `temp`, `open`)
    · บัส I2C ร่วม: `I2C_T[ชนิด] = [ขา SDA, ขา SCL]` (lcd/bmp280/mpu6050) → `Wire._dev(addr)` หาอุปกรณ์บน net SDA+SCL ที่มีไฟ · เตือนแอดเดรสซ้ำบนบัส
    · ไลบรารี: `Adafruit_BMP280` (begin/readTemperature/readPressure Pa/readAltitude; ค่าดิบ 20 บิตจาก `bmpRaw` = ผกผันสูตรชดเชย datasheet ด้วยสอบเทียบตัวอย่าง `BMP_CAL`),
      `Adafruit_MPU6050` (begin/setAccelerometerRange/setGyroRange/getEvent(&a, &g, &temp) → a.acceleration.x m/s², g.gyro rad/s; ค่าดิบ 16 บิตอิ่มตัวตามช่วง; `cToJs` แปลง `sensors_event_t a, g;` → `let a = {}` และตัด & ใน getEvent),
      `MAX6675 tc(SCK, CS, SO)` (readCelsius 0.25 °C, อ่านห่าง < 220 ms ได้ค่าเดิม, `open` → NAN) · `LiquidCrystal_I2C` ส่งไบต์ PCF8574 จริงบนบัส (4 ไบต์/อักขระ, setCursor = คำสั่ง 0x80|addr)
    · สโคป: `i2cRec(c, addr, ops, ack, text)` สร้างรูปคลื่น SDA/SCL 100 kHz (START/Sr/ACK/NACK/STOP, ช่วงละ 2.5 µs) บนขา `MCU[t].i2c` · เฟรมในสเต็ปเดียวกันต่อกัน (`c._i2cEnd`) เก็บเฉพาะเฟรมล่าสุดของบัส
      `spiRec` = CS/SCK ที่ขาบอร์ด + SO ที่ FORCE `'so'` ของ max6675 · ถอดรหัสใน `dec` (proto/text/hex) · `scopeRefresh` รับเฟรมได้ 6 ชุด, ข้ามเฟรมของอุปกรณ์ที่ไม่อยู่ในวงจร, `load()` ล้าง `COMM_HIST`
    · `print(ตัวแปร float, n)` / `String(float, n)` → `__dec(n)` = ทศนิยม n ตำแหน่งเสมอ (28.00 ไม่ใช่เลขฐานสอง) · `fmtSerial` ใช้ BIN/OCT/HEX เฉพาะจำนวนเต็ม
    · `lineapp` (ไม่มีขา; `oa`, `token`, `uid`, `quota`) = โทรศัพท์แอป LINE · ESP32 `HTTPClient` (begin/addHeader/POST/GET/getString/end/errorToString) + `WiFiClientSecure` → `httpSim`:
      ต้องต่อ Wi-Fi ที่ AP มี `inet` (ไม่ = −1), เฉพาะ https://api.line.me/v2/bot/message/push|broadcast, Bearer token ตรง (401), Content-Type JSON + JSON ถูก + `to` = uid (400), โควตา (429) → `_q` แสดงหลัง 0.3 s
      สถานะ `vm.httpLast` (แผงขวา ESP32 + เตือน) · ตัวอย่าง `i2cspi` (Uno + LCD 20×4 + BMP280 + MPU6050 + MAX6675 + สโคป SDA/SCL), `linealert` (ESP32 + DHT22 + ปุ่มกริ่ง → LINE1)
19. **จอ LCD I2C** `lcd` (GND VCC SDA SCL; รุ่น 16×2/20×4, `addr` 0x27/0x3F) — `MCU[t].i2c` = ขา SDA/SCL (Uno A4/A5, ESP32 21/22, Pico GP4/GP5), pull-up 4.7 kΩ
    ไลบรารี `Wire` (begin/beginTransmission/endTransmission → 0 หรือ 2 ถ้าไม่พบแอดเดรส) และ `LiquidCrystal_I2C lcd(addr, cols, rows)`
    (init/begin/backlight/noBacklight/clear/home/setCursor/print/write) — บัฟเฟอร์ข้อความ `c._lcd.buf`; ก่อน init แถวแรกเป็นกล่องดำเหมือนจริง; รองรับเฉพาะข้อความ (ไม่มีอักขระกำหนดเอง)
20. **Monte Carlo** (หน้าต่างวิเคราะห์): `AN.mc = {n, tolR, tolC, seed}` — `mcRun(opt, base)` สุ่มค่า R/C แบบเกาส์ σ = tol/3 ตัดที่ ±tol (mulberry32 มี seed) แล้วคืนค่าเดิมใน `finally`;
    ผลใน `r.mc` วาดเส้นจางซ้อน + สถิติ (`mcMetric`, `mcStats`: ค่ากลาง ± σ, ต่ำสุด–สูงสุด ของ −3 dB/ยอด/ค่าเฉลี่ย)
21b. **โหมดหาจุดเสีย** (ในหน้าต่างแบบฝึกหัด): ฟิลด์ `hf` (บันทึก/แชร์ได้ ไม่วาดบนแผง) ของอุปกรณ์ตาม `HF[ชนิด]` ('open' วงจรเปิด / 'weld' หน้าสัมผัสเชื่อมติด) และของสาย (`HFW`: 'open' / 'hiR' 50 Ω)
    · `admit`/`ohmG2` คืนเปิด/ปิดเมื่อมี hf, `k3Cl(c)` แทน contactClosed ของ k3 ทุก solver, `wG(w)` ความนำของสาย (สด/ฮาร์มอนิก/ตามเวลา/โอห์ม), union-find ข้ามสายที่ขาด, คอยล์/ไทเมอร์/มอเตอร์ 1 เฟสไม่ทำงาน, ol 95–96 เปิด
    · หลอด/คอยล์/C ที่ขาด (hf) ไม่ "ไหม้ซ้ำ" จากแรงดันคร่อม · `normalize`/`ser`/`load` เก็บ hf ของสาย
    · `TS` = {on, mode play/teach, n, t0, wrong, hint, show, done, log}: `tsStart(n, seed)` สุ่ม (น้ำหนักสายรวม ≈ 0.6 × อุปกรณ์, weld 0.4), `tsTap` (เครื่องมือ 'tsel' ชี้ครั้งเดียว / 'tset' ครูแตะวนชนิด),
      การ์ด `#task` (`tsCard`, ⏱, คำใบ้ 2 ระดับ `tsHints`, เฉลยกรอบแดง `tsDraw`), คะแนน `tsScore` = 100 − 10·ชี้ผิด − 15·คำใบ้ − (เวลาเกิน 90 s/จุด)/10 · โหลดวงจรที่มี hf → `tsSync` เข้าโหมดเอง (ครูแชร์โจทย์ผ่านลิงก์/โค้ด)
21. **แบบฝึกหัด** (ปุ่ม "แบบฝึกหัด"): `EXER` (หมวด `cat`) = วงจรพื้นฐาน led, div, par, stair, reg, rc · ไฟฟ้ากำลัง pfcx (ค่า C ให้ PF ≥ 0.95 ไม่นำหน้า), cablex (`cableCheck` W2)
    · PLC plcss (ค้างสถานะ, STOP ชนะ), plctmr (TON 3 s), plccnt (CTU 3) บนวงจร `exPlcBase(prog)` (START I0 NO, STOP I1 NC, H1 ที่ Q0) · Arduino ardblink (1 Hz), ardbtn (toggle INPUT_PULLUP), ardpot (A0 → PWM ขา 9) บน `exArdBase(kind, code)`
    — แต่ละข้อมี `start` (วงจรเริ่ม), `sol` (เฉลย), `check()` → [ผ่าน, ข้อความ] · โจทย์ที่ต้องจำลองตามเวลาใช้ `exSandbox(fn)` (`load(ser())` ที่ simT = 0 แล้วคืนวงจร/เวลา/TRD/running/sel เดิมใน finally) + `exRun(s)`, `exPress(ชื่อ, s)`, `exFind`
    `exStart(id, sol?)`, การ์ด `#task` (`exCard`), `exCheck()`; ข้อที่ผ่านแล้วเก็บใน localStorage `circuit-lab-ex`
    **บทเรียนทีละขั้น** `LESSONS` = ohm (series), pf (pfc), sd (stardelta), earth (earthing): ขั้น `{t, go(), ok() ตรวจทุก 0.4 s (lsPoll), q {mc, ans} | {num, ans: ค่า/ฟังก์ชันอ่านวงจร, tol, u}, x คำอธิบาย}`
    · `LS` สถานะ, `lsStart` (loadEx), `lsEnter`, `lsAns`, `lsAct` (`data-tk` ขึ้นต้น `L:`), `lsCard` ใน `#task` (แถบความคืบหน้า, ปุ่มย้อน/ถัดไปติดล่าง `.tknav`, ผิด 2 ครั้ง → ข้ามได้), ความคืบหน้าใน localStorage `circuit-lab-ls`
    · `#task` ใช้ร่วมกับโจทย์/หาจุดเสีย (เปิดอันใดอันหนึ่งปิดอันอื่น) · เดสก์ท็อป: การ์ดเลื่อนลงใต้กราฟสด (`lgDraw` ตั้ง `top`)
22. **ป้ายค่าบนสัญลักษณ์** — ปุ่ม "ค่า ▾" (`#vmenu`): ค่ารวมทั้งแผง `showVal` + `DISP = {val, v, i, p, pin}` (บันทึกใน localStorage `circuit-lab-disp`)
    รายอุปกรณ์ `c.vshow` (บันทึกในวงจร, ตาม `VSHOW`: '' ตามค่ารวม | vi | v | i | p | all | pin | none) → `dispFor(c)`; 2 ขั้ว: `measText` (V สี `--vlab`, I `--ilab`, P `--plab`, `~` = RMS)
    บล็อก: แรงดันที่ขา `pinVLabel` ผ่าน `nodeVAt` เทียบ `vRefNode()` (กราวด์/ไฟบ้าน → โหนด 0, ไม่มี → ขั้วลบแบตเตอรี่/COM fgen ตัวแรก) · ค่าจิ๋วปัดเป็น 0 (`tiny`)
22b. **กราฟสด** (`#lgraph` ลอยบนแผงวงจรมุมบน, ปุ่ม "กราฟสด" `#bLive` / ⋯ เมนู, เปิด/ปิดจำใน localStorage `circuit-lab-lg`): แตะอุปกรณ์ (`sel`) → V, I, P ซ้อนในกราฟเดียว (สเกลแยกหน่วย `anOvScale`)
    `lgPairs(c)` = คู่เฟเซอร์ [V, I]: 2 ขั้ว (แหล่งจ่าย = บวกเมื่อจ่ายออก), `src1`, `pmeter`/`rcd` (L–N, กระแส L: solver เก็บ `R.vL`/`R.iL`), `src3`/`motor3`/`motor6` (3 เฟส: V เฟส U + I U V W + P รวม; solver เก็บ `R.vw`/`R.iw`)
    AC: 2 คาบ ทริกที่แรงดันตัดศูนย์ (โหมดตามเวลาใช้ `trNodeAt`/`trCurAt`) · DC: ประวัติ 10 s (`lgRec` ท้าย `step` → `LG.h`) · ค่าอ่าน Vrms/Irms/P/PF · `lgDraw` ทุก 200 ms ใน `frame` · ไม่เลือก/มุมมอง 3D เต็ม → ซ่อน
    · **กระแสกระชากตอนสับตัวเก็บประจุ** (`capInrush` ใน `step` หลัง `settle`, เฉพาะเฟเซอร์): `cap` ที่แรงดันกระโดดจาก 0 → ≈ แรงดันไฟหลัก = เหตุการณ์ (`INR.ev`, `c._inr` = {pk, f0, x เท่าของยอดปกติ})
      RLC อนุกรม L = 20 µH (ระบบ) + `lr` µH (รีแอกเตอร์จำกัดกระแส, ฟิลด์ของ cap), R 0.1 Ω, vc(0) = i(0) = 0 · มุมสับสุ่ม (`INR.fix` องศาสำหรับทดสอบ)
      `capbank` (เดลต้า, คอนแทกเตอร์ 3 ขั้วสับพร้อมกัน): แต่ละขา Lk–Lk+1 = LC กับ 2 × (20 µH + `lr`), กระแสสาย = ขา k − ขา k−1 (solver เก็บ `R.vLL`/`R.iLeg`/`R.iL`/`R.Cp`); แหล่งจ่าย `src3` เห็นภาพเดียวกัน
      อุปกรณ์ในเส้นทาง (กระแสเฟเซอร์ ≈ ±Ic: สวิตช์อนุกรม; หรือ src1/acs/pmeter/rcd) → กราฟสดแสดง −2…+8 ms รอบจุดสับ 6 s (เส้น "สับ", ป้าย ⚡ ยอด/ความถี่สั่น) · แผงขวา: ยอดล่าสุด, เตือน > 100 เท่า
    · **แบบไหล** (`#lgwin` → `LG.win` = '2c' ภาพนิ่ง 2 คาบ | 0.04/0.1/0.5/2/10 s, ค่าเริ่มต้น 0.1, localStorage `circuit-lab-lgwin`): `lgRec` เก็บเฟเซอร์ `LG.ph` [{t, pr}] เมื่อเปลี่ยน (ตอนสับใช้เวลาสับจริง `INR.ev.tEv`)
      → ทุกคอลัมน์ min/max: คอลัมน์ ≥ 1/10 คาบ = แถบขอบเขตจากเฟเซอร์ (P = ค่าเฉลี่ย ± |Σ V·I|), สั้นกว่า/ใกล้จุดสับ = สุ่มค่าจริง + กระแสกระชาก · โหมดตามเวลาใช้ `trNodeAt`/`trCurAt`
      วาดทุกเฟรมใน `frame` ขณะรัน · `#lgspd` สำเนา `#spd` (เพิ่ม ×0.01 ×0.05 ×0.2 เพื่อดูคลื่น 50 Hz ไหลช้า) · `inrT(w, dt)` สุ่มเวลาสับในสเต็ปล่าสุด
    · ปุ่ม 📌 `#lglock` ล็อกอุปกรณ์ (`LG.lock` id + `LG.lockN` ชื่อ, `lgTarget()`) — แตะอุปกรณ์อื่น/กดสวิตช์ กราฟไม่เปลี่ยน
23. **กราฟเทรนด์ / บันทึกข้อมูล** (ปุ่ม "เทรนด์", `#trwin`): `S.trend = {sig:[≤ 6], win, ax}` (บันทึกในวงจร) · `trendRec()` ท้าย `step` สุ่มทุก 0.1 s ใน `TRD` (≤ 36000 จุด)
    สัญญาณ `sigVal('ชื่อ.ค่า')`: PLC → AI0/D1/AQ0/CV0/M0/Q0/PID1 (MV %), VFD → f/I/P/Pin, ถัง → lvl, มอเตอร์ → sp (%)/I/P, 2 ขั้ว → V/I/P, อื่น ๆ → ฟิลด์ตัวเลข · ส่งออก `trendCSV()`
    ตัวอย่างที่มี `trend` เปิดหน้าต่างเองตอน `loadEx` · `#trwin[hidden]` ต้องมี display:none (มิฉะนั้นบังแผงวงจร)
    กราฟทุกชนิดวาดด้วย `plotPaint(g, W, H, ss, pal, o)` (ss = [{t, y, col, w, dash}]) · `plotImage` = PNG พื้นขาวสำหรับรายงาน (`PAL_PRINT`)
24. **ทดลองแบบชุด** (ปุ่ม "ทดลองชุด", `#exwin`): `S.exp = {par, vals, dur, tm, sig, tgt, sig2, ev}` (บันทึกในวงจร) · `expGen(cfg)` generator: ทุกรอบ `load(snap)` ที่ simT = 0,
    `expSet(par, ค่า)` แล้วจำลองด้วย `step(0.05)` ตามเหตุการณ์ `[@t] ชื่อ.ค่า = ตัวเลข` (`expParseEv`; รีจิสเตอร์ PLC เขียนหลังสแกนแรก) — สุดท้ายคืนวงจร/TRD/simT/running เดิมใน `finally`
    `expSet`: ฟิลด์ของอุปกรณ์ (ตัวเลข/บูลีน), `PLC1.PID1.Kp|Ti|Td|SP|lo|hi` (แก้บรรทัดใน pidList), `PLC1.D1`/AQ0/M0 · ค่า `expParseVals`: "1 2 4" หรือ "เริ่ม:ก้าว:จบ" (≤ 50 รอบ)
    `expMetrics(t, y, y2, เป้าหมาย, tm)` → {yf, os %, rise 10–90%, ts ±2%, iae, ess, en Wh (∫ y2 dt)}; เป้าหมายว่าง = ค่าสุดท้าย · `expRunSync` (ทดสอบ) / `expRunUI` (แบ่งช่วงไม่ค้างจอ) · `expCSV`
25. **รายงาน** (เมนูไฟล์ → รายงาน, `#rpt` + iframe srcdoc): `reportHTML()` = HTML แยกไฟล์ (ภาพวงจร, คำเตือน, ตารางอุปกรณ์ + ค่าวัด, โปรแกรม PLC (`ladText`) + PID + Modbus,
    โค้ด MCU, เทรนด์ + สถิติ, ผลทดลองชุด, ภาพ SPICE) · พิมพ์/บันทึก PDF ผ่าน `print()` ของ iframe (ถ้าถูกบล็อก → แจ้งให้ดาวน์โหลด .html) หรือดาวน์โหลด .html

## ข้อตกลง
- สีทั้งหมดเป็น CSS token บน `:root` และรองรับ dark mode (`prefers-color-scheme` + `data-theme`); canvas อ่านค่าผ่าน `readColors()` เก็บใน `K`
- กริด 1 ช่อง = 40 px (`G`)
- แรงดันไฟบ้านค่าเริ่มต้น 230 V, 3 เฟส 400/230 V, 50 Hz
- ทุกการแก้ไขโครงสร้างวงจรต้องเรียก `commit()`; การแก้ค่าพารามิเตอร์แบบต่อเนื่องตั้ง `needSolve=true`
- `window.__sim` เปิดไว้สำหรับทดสอบ (`S`, `RES`, `load`, `EX`, `solveNow`, `poke`, `step`, `run(วินาที)`, `find(ชื่อ)`, `FXS`, `setView`, `flit`, `scope(ชื่อ)` คืน `_cap`, `scopeCursor(ชื่อ)`, `scopeArm(ชื่อ)`, `scopeAutoset(ชื่อ)`)

## การทดสอบ
```bash
NODE_PATH=$(npm root -g) node tests/circuit-lab.test.js
```
GitHub Actions (`.github/workflows/test.yml`) รันชุดเดียวกันทุกครั้งที่ push เข้า main / `claude/**` และเมื่อเปิด PR (Playwright รุ่นเดียวกับที่ระบุในไฟล์) · `tests/validate.js` ไม่รันใน CI
สคริปต์เปิดไฟล์ด้วย Playwright แล้วเรียก `window.__sim` ค่าที่ควรได้:
- series: 0.25 A · parallel: ≈1.5 A · mixed: ≈54.5 mA · led: ≈21 mA
- dol: กด START (ตั้ง `_pr=true` แล้ว `poke()`) → คอยล์ K1 ทำงาน, กระแสสตาร์ท ≈ 15.3 A แล้วลดเหลือ 2.55 A/เฟส หลัง `run(6)`; ปลดเบรกเกอร์เฟสกลาง → `_hum=true`
- plcpump: กด START → Q0 ทำงานเมื่อน้ำต่ำกว่า 30% และหยุดที่ 90% (ทั้งโหมดแลดเดอร์และข้อความ), HMI เชื่อมต่อ PLC
- arduino: pot 70% → A0 ≈ 716, LED (PWM) หรี่ลงเมื่อหมุน pot ลง · esp32: กดปุ่มครั้งเดียว → LED ติด นับ 1 ครั้ง · pico: ไฟแดง ≈3.5 mA แล้วเปลี่ยนเป็นเขียว
- ardsense: บรรทัดแรกของ Serial = `T=25C H=60% แสง=936 ระยะ=100cm PIR=0` · espgarden: ดินแห้ง → เซอร์โว 90°, ชื้น → 0°
- plcsense: ทรานสมิตเตอร์ 40% → AI0 ≈ 40, พร็อกซิมิตี้ → Q0, ลิมิตสวิตช์ตัด Q0, AI0 > 75 → Q2
- indsense: H1–H4 = 1011 → ไม่มีน้ำไหล 3 s → เตือน; ความดัน 3 bar ตัด, 2 bar ค้าง, 1.3 bar ต่อ; บังม่านแสง → 0100; แก๊ส → 0101; วัตถุใกล้ UB1 → H4 ดับ; ร้อน → H3 ดับ (แลดเดอร์/ข้อความ)
- rs485: สเลฟรับ `P=60` แล้วหรี่ LED, pot 20% → LED หรี่ลง, บอดไม่ตรง → อ่านไม่ออก · lora: 1.5 km RSSI ≈ −110 dBm รับได้, 9 km SF9 ขาด, SF12 กลับมารับได้
- สโคปบนบัส RS-485 (rs485 + โพรบ A/B): ถอดรหัส `P=60⏎` (50 3D 36 30 0A), บิต 104 µs, A/B กลับขั้วกันทุกคอลัมน์, Auto Set → 1 ms/div
- สัญญาณอุปกรณ์ (สโคปต่อสายเฉพาะปลาย): เซอร์โว 50 Hz ดิวตี้ 7.5% 3.3 V · DHT22 02 58 00 FA 54 (0–4.9 V) · ECHO HC-SR04 ≈ 5800 µs (100 cm) · RS-232 T1OUT ±5.1 V · LoRa TXD 0–3.3 V
- บัส RS-485 (rs485): ว่าง A−B ≈ 0.21 V (MD1 ไบแอส 680 Ω), A−GND ≈ 2.6 V, ขณะส่ง > 2 V
- rs232: เทอร์มินัลได้ข้อความทักทาย, ส่ง ON/OFF คุม LED ขา 13, บอดเทอร์มินัล 2400 → คำสั่งไม่ผ่าน
- modbus (แลดเดอร์/ข้อความ): pot 75% → D0 = 767, H1 + coil 0 (LED ขา 9) ติด, D8 → PWM ขา 6; pot 30% → D0 = 307; ปุ่ม S1 → coil 1; บอดสเลฟ 4800 → CRC ผิด + timeout · `D3 := (AI0 + 10)*2 − D1/4` = 60; CRC ของ 01 03 00 00 00 01 = 84 0A
- hmimodbus (แลดเดอร์/ข้อความ): HMI อ่านไฟ + D5 = 1234, START → M2 = 1, STOP → M2 = 0, ID ผิด → timeout + เตือน · PLC สเลฟ อ่านคอยล์ 40 → ข้อยกเว้น 02
- plc2port (แลดเดอร์/ข้อความ): #1 มาสเตอร์อ่าน Arduino (D0 = 767) + #2 สเลฟ ID 2 19200 ให้ HMI พร้อมกัน, ปุ่ม HMI (M20) → M17 → LED ขา 12 ของ Arduino, บอดพอร์ต #2 ผิด → HMI timeout แต่ #1 ปกติ
- modbustcp (แลดเดอร์/ข้อความ): S1 ที่ PLC2 → H1 ที่ PLC1, ตัวนับ D0 ของ PLC2 → PLC1 → HMI, ปุ่ม HMI → PLC1 M5 → PLC2 → H2; HMI ต่างซับเน็ต → แจ้ง, IP ซ้ำ → เตือน, ถอดสวิตช์ → ไม่มีลิงก์ · MBAP ของ TID 7 = 00 07 00 00 00 06 01 03 …
- esp32wifi (PLC แบบข้อความ/แลดเดอร์): ได้ IP + RSSI −55, pot 30% → D10 ≈ 1228, 90% → H1 + LED บนบอร์ด (Q0), ปุ่ม → M5, ไกล 500 m → หลุด, กลับ 15 m → ต่อใหม่เอง, รหัสผิด → WL_CONNECT_FAILED
- mqtt: farm/temp 25.0 hum 60 → PLC D0 = 250, DHT 35 °C → Q0 + farm/fan = 1, แดชบอร์ด sw → LED_BUILTIN, Wi-Fi หลุด → state −2 แล้วต่อใหม่ได้ retain OFF, รหัสผ่านโบรกเกอร์ผิด → state 4
- rectifier (ตามเวลา): C 1000 µF → V1 ≈ 14.36 V DC, ริปเปิล ≈ 1.27 Vpp 100 Hz; ปลด S1 → เฉลี่ย ≈ 9.0 V กระเพื่อม 0–15.1 V
  · halfwave: 0–16.27 V เฉลี่ย ≈ 5.06 V, ใส่ C → 15.63–16.27 V · rccharge (τ 4.7 s): ชาร์จ τ → 5.66 V, คายประจุ τ → 3.22 V
- logic: AND/OR/XOR/NOT ตามตารางความจริง (0001/0111/0110/1100) · flipflop: Q สลับทุกขอบขึ้นของ CLK (74HC14 RC ≈ 1 Hz)
- opamp: ×−10 → ±7.07 V 1 kHz, Vs 1.5 V → ตัดยอด ±9.92 V · opamposc: คาบ ≈ 1.05 s, ตัวเก็บประจุ ±3.54 V · DC: ไม่กลับเฟส ×11 (0.6 → 6.6 V), ชมิตต์มีฮิสเทอรีซิส
- chaser: CD4017 นับ 0→9 วนกลับ LED ติดทีละดวง · cnt7seg: CD4518 → CD4511 แสดงส่วน a–g ถูกทุกค่า, 9 → 0 · shift595: shiftOut → ตัวจับ 1, 2, 3… LED ตรงเลขฐานสอง
- lm317: 5.08 V / 9.26 V / dropout 13.0 V / ไม่มีไฟเข้า 0 V · tempalarm: 25 °C → 0.25 V LED ดับ, 35 °C → ติด
- SPICE: RC −3 dB ≈ 159 Hz เฟส −45° · คลื่นสี่เหลี่ยม H3/H1 = 1/3 THD(ถึง H9) ≈ 42.9% · 1N4007 ≈ 0.77 V ที่ 42 mA, −1.4 mV/°C · ceamp Ic ≈ 2.6 mA, ≈ 44 dB, THD > 3%
  · ไซน์ 325 V ช่วงไม่ครบคาบ → เฉลี่ย 0 V RMS 230 V · ปุ่มกรอง "กระแส I" + โพรบกระแสตั้งต้น · I(B1) series = +0.25 A, P = 3 W · pfc: I/P ของมอเตอร์ M1 (เทียบเท่า) ตรงกับจำลองสด, PM1 กระแสลดลงเมื่อสับ C1 · รวมช่อง ±325 V/±10 A/2.6 kW → 100 V, 5 A, 1 kW ต่อช่อง ศูนย์ช่อง 4
  · ออปแอมป์ ×−10: 20 dB, −3 dB ≈ 90 kHz (GBW/11), ±7.07 V · rectifier ≈ 14.4 V ริปเปิล ≈ 1.24 Vpp · ทุกตัวอย่างหาจุดทำงานได้
- สโคป 2 แชนเนล: ceamp (จำลองสด) CH1 20 mVpp → CH2 ≈ 3.15 Vpp · opamposc โหมดเลื่อนเปลี่ยน < 0.15 V ต่อจุด · fgen สี่เหลี่ยม → ±1.95 V / ±0.98 V ดิวตี้ 50%
- สโคป ⏚ ต่อสัญลักษณ์กราวด์แยกจากวงจร cnt7seg → `scopeFloat` = [true, true] + เตือน; ต่อ ⏚ เข้า GND → 0–9 V · ไม่มีตัวอย่างใดเตือนผิด
- มือถือ (iPhone 13): ส่วนหัว ≤ 60 px, แผงวงจรเต็มกว้าง ไม่เลื่อนแนวนอน, ลิ้นชักอุปกรณ์เปิด/ปิด, ซูมสองนิ้ว > 1.5 เท่า วงจรเดิม (0.25 A)
  · หัวหน้าต่างวิเคราะห์/สโคป/เทรนด์/ทดลองชุด ปุ่มอยู่ในจอไม่ถูก ✕ บัง · กราฟสด dol: H1 21.8 mA PF 1.00, M1 2.55 A ×3; series DC 250 mA, 📌 ล็อก M1 แล้วกด START ยังแสดง M1 · pfc PM1 7.16 → 4.78 A PF 0.97 เมื่อสับ C1 (M1 คงเดิม)
  · ส่วนหัว 4 ปุ่มไม่ล้น, ⋯ เมนู → เขียนโปรแกรมเต็มจอ, ไม่เปิดเทรนด์เอง, ตัวอย่างไม่มีฉาก → 3D off, แถวสัญลักษณ์ ( ) + ; → "(;)"
- semi: 7805 = 5.00 V, ซีเนอร์ ≈ 5.11 V, S1 เปิด → NPN อิ่มตัว LED ≈ 8.5 mA · timer555: ≈ 1 Hz · counter: 1.5 s → เลข 1 · motor: กดปุ่ม → กระแสสตาร์ทสูงแล้วลดลง < 0.15 A เมื่อหมุน
- กระแสกระชากสับ C1 (pfc): ที่ 90° ≈ 490 A (≈ 70×) สั่น ≈ 4.6 kHz, ที่ 0° ≈ 11 A, รีแอกเตอร์ 200 µH ≈ 160 A · เส้นทาง C1/S1/PM1/การไฟฟ้า · capbank 10 kvar 400 V ที่ 90° ≈ 1 kA 3 kHz, lr 100 µH ลดกว่าครึ่ง
- หม้อแปลงจ่ายไฟ: 160 kVA 4% → Isc 5774 A; 500 kVA → เตือน MCB Icu 6 kA; 5 kVA dol สตาร์ท 212.9 V เดิน 228.3 V; pfc + thhome → กระชาก C1 128 A 1.08 kHz
- pfcauto: PF 0.823 → ≥ 0.95 ใน 8 s, สับ S1 (M3) → ปรับจน ≥ 0.95 ไม่นำหน้า, กระชาก > 100 A, ไม่มีคำเตือน
- harmonic: ไดรฟ์ THDi 74.3%, THDv ≈ 5.8% → สับ 160 kvar เรโซแนนซ์ h = 5.00 THDv ≈ 30% + เตือน → ดีจูน 7% THDv ≈ 3% · SMPS 1 เฟส THDi ≈ 110%
- ภาระทางกล: pfc M1 0/50/100/150% → 3.15 A PF 0.18 / PF 0.55 / 7.16 A PF 0.65 1440 rpm / 11.1 A PF 0.66 · dol 220% → มอเตอร์ติด เบรกเกอร์ตัด
- stardelta: สตาร์ท ≈ 34 A, สตาร์ ≈ 4.8 A, หลัง 5 s เดลต้า ≈ 14.3 A, เฟสขาด → คราง + อุปกรณ์ป้องกันตัด, E-Stop → K1 หลุด
- factory: กด START → สายพานวิ่ง; ผ่านไป 60 s `FXS.cnt` = โลหะ ≥ 5, ชิ้นงานอื่น ≥ 5, `miss` = 0, `wrong` = 0; กด STOP → สายพานหยุด
- seqconv: ปลายทาง (M2) เริ่มก่อน ต้นทาง (M1) ตามหลัง 3 s; STOP → ต้นทางหยุดทันที ปลายทางหยุดหลัง 4 s; กล่องลงถังครบ `floor` = 0
- pickplace: ผ่านไป 60 s กล่องลงถัง ≥ 10 ใบ `floor` = 0 · ตัวกั้น: คอยล์ไม่มีไฟกล่องต่อคิว มีไฟแล้วไหลลงถัง
- lift: เริ่มที่ชั้นล่าง (SQ1) → ยกกล่องถึง y = 2.15; ผ่านไป 120 s กล่องลงถัง ≥ 6 ใบ `floor` = 0 · กล่องตกจากสายพานสูงลงสายพานล่างได้
- elevator: เรียกชั้น 3 แล้วเรียกชั้น 2 ระหว่างทาง → จอดชั้น 2 (H1 ประตูเปิด) → ชั้น 3; เรียกชั้น 1 → ลงจอด (ทั้งแลดเดอร์และข้อความ)
- gate: OPEN → `FXS.rt[1].p` = 1 แล้ว SQ1 ตัด K1; STOP กลางทางหยุดนิ่ง; CLOSE → p = 0 แล้ว SQ2 ตัด K2
- โรงงาน I/O: fio_ab กด START → กล่องถึงถัง, STOP (NC) หยุด · บังคับสายพาน OFF / เซนเซอร์เสียค้าง → PLC ไม่นับ · fio_height 80 s เตี้ย/สูง 5/5 คัดผิด 0 · fio_wheel โลหะ/กระดาษ ไม่หลุด ไม่ตกพื้น · I20 → Q12
- 3D สมจริง: แผนที่เงาทำงาน, พื้นในเงาตู้ควบคุม (factory) มืดกว่าพื้นโดนแดด < 75%, มีอาคาร/ทางเดิน, ไม่มี GL error
- osc: CH1 ไซน์ Vpp ≈ 33.8 V 50 Hz, CH2 พัลส์ NE555 0–8.85 V ≈ 687 Hz ดิวตี้ ≈ 52%; Auto Set → 10 V/div, 5 V/div, 5 ms/div; โหมดเลื่อนวัดพัลส์ช้าได้ ≈ 0.69 Hz
- FFT: ไซน์ 50 Hz → ยอดเดียว 11.97 Vrms; พัลส์ NE555 → H1 3.97 V, H3 1.29 V, H5 0.74 V, DC 4.64 V (ตามอนุกรมฟูเรียร์) · oscxy: ผลต่างเฟส ≈ −46°; Math CH1−CH2 = แรงดันคร่อม R ≈ 8.64 Vrms
- โพรบกระแส: osc ⊂ RL = Ir ของ RL · rectifier RL ≈ 144 mA, C1 เฉลี่ย 0 พีค > 1 A คาย ≈ −0.16 A · Math V×A = W
- สโคปแบบไหล: osc 5 ms/div → ไม่ทริก เลื่อนตามเวลา, ±16.9 V, พัลส์ 0–8.85 V
- เคอร์เซอร์: 2→6 div ที่ 5 ms/div → Δt 20 ms, 1/Δt 50 Hz; แรงดัน CH2 A=2, B=−2 div → 25 V, 5 V
- oscprobe: ตัวแบ่ง 1 MΩ/1 MΩ ×1 = 3.33 V, ×10 = 4.76 V; Single รอทริก → กด S1 → จับขั้นบันไดแล้ว STOP; Normal โหมดเลื่อนค้างพัลส์ · วัด 322 Vpk ด้วย ×1 → เตือน
- ลากสายผ่านจุดหักของสายอื่น → ไม่ต่อ (กระแสเดิม), ปลายสายตกกลางสายอื่น → ต่อแบบ T
- ลากหลอด H1 ใน series / หมุน H2 → กระแส 0.25 A คงเดิม, Alt+ลาก → วงจรขาด, Ctrl+Z คืน
- genats: ไฟดับ → ATS ยืนยัน 3 s สั่งเครื่องกำเนิด → สลับไป B (หลอด > 190 V มอเตอร์หมุน) · ไฟกลับ → รอ 10 s คืน A → ระบายความร้อน 5 s แล้วเครื่องดับ
- softstart: แรงดันมอเตอร์ = α (35% → 0.38), กระแสเริ่ม < 40% ของสตาร์ทตรง, จำกัด ≤ 3.6 × In, บายพาสแล้ว ≈ 15 A ความเร็วเต็ม
- solar: แดด 1000 W/m² → จำกัดกำลัง 5 kW ขายไฟคืน, 600 W/m² MPPT ≈ 3.2 kW (AC = 97.5%), ปลด CB หลัก → หยุดจ่ายทันที (กันไฟย้อน) แล้วรอ 5 s เชื่อมใหม่, G = 0 → ซื้อไฟ ≈ 2.98 kW
- hybrid: เช้ามืดใช้แบตจน 20% → กลางวันซื้อไฟ ≈ 0 ชาร์จแบต → 14:00 เต็มแล้วขายคืน · ไฟดับ → ไฟสำรอง (ตู้เย็น 230 V แอร์ดับ) ไฟกลับรอ 5 s · TOU 23:00 ชาร์จจากกริด 5 kW, 19:00 คาย · แบตหมด + ไฟดับ → หยุดจ่าย
  · มิเตอร์ TOU 06–18 น. โหลด 1.85 kW → On-Peak 16.68 kWh ดีมานด์ 1.85 kW · thermal: 60 s ≈ 114 °C, PTC ตัดที่ 130 °C แล้วต่อใหม่เมื่อเย็น, สาย 1.5 mm² > 70 °C
- earthing (ฉนวนเสีย L ลัดโครงทีละเครื่อง): TN-S → F1 ตัด · TT ไม่มี RCD → โครง ≈ 204 V คนถูกดูด 0.2 A F2 ไม่ตัด · TT + RCD → RCD ตัด · ปกติโครง < 1 V
  · มิเตอร์: วัด Ω ขณะมีไฟ → เตือน, ตัดไฟ + ปลดโหลด L–PE > 100 MΩ, สาย PE ≈ 0 Ω, ฉนวนเสีย ≈ 1 Ω
- หาจุดเสีย: series หลอดขาด → 0 A คร่อมหลอด 12 V, ซ่อม → 0.25 A, จุดต่อหลวม ≈ 0.12 A · dol คอนแทกเตอร์เชื่อมติด → มอเตอร์หมุนเอง, คอยล์ขาด → กด START ไม่ติด · สุ่ม 2 จุด ชี้ผิด 1 → คะแนน 90 · ครูวางเอง → แชร์ → เปิดแล้วเข้าโหมดเอง
- wiring: FWD → KM1 + มอเตอร์หมุนตรง, REV ซ้อนถูกอินเตอร์ล็อก, STOP แล้ว REV → กลับทาง (2.55 A) · คอนแทกเตอร์เชื่อมติด → หมุนเอง, คอยล์ขาด → ไม่ดูด, คอยล์ 24 V ที่ 230 V → ไหม้
- rcdtest: คนแตะสายไฟ → RCD ตัด · pfc: PF 0.65 → > 0.95 · stair: สลับสวิตช์ตัวใดก็ได้ไฟสลับ
- แก้ไข: เลือก 4 อุปกรณ์ 8 สาย → คัดลอก/วาง ได้ชื่อไม่ซ้ำ 0.25 A, undo/redo, ย้ายทั้งชุดกระแสเดิม · โค้ดแชร์ `CL1.` ถอดกลับตรง · PNG
- ป้ายชื่อสาย VCC/GND → 9 mA (สด + SPICE), มิเตอร์จิ้ม 9.00 V · 100 Ω 0.25 W ที่ 9 V → ไหม้ · อิเล็กโทรไลต์กลับขั้ว → ระเบิด
- i2cspi: Serial "T=28.00 P=1008.00 Az=9.81 TC=250.00", LCD "ALT 43.8 m", สโคป I2C 100 kHz, SPI 1F 40, ค่าดิบ BMP280 519888/415148, แอดเดรสผิด → nan, ซ้ำ → เตือน, TC ขาด → nan
  · linealert: บูต → ข้อความ, 35 °C → "⚠️ อุณหภูมิสูง 35.0 °C", กริ่ง → 🔔, token ผิด → 401, เน็ตล่ม → −1 + เตือน
- lcdi2c: "TEMP 27.9 C" / "ADC  57", 40 °C → "TEMP 40.1 C" · แบบฝึกหัด 6 ข้อ: เริ่มต้นไม่ผ่าน เฉลยผ่าน
  · แบบฝึกหัดใหม่ 8 ข้อ (pfcx C1 60 µF → PF 0.973, cablex 10 mm² → vd ≈ 2.1%, PLC 3 ข้อ, Arduino 3 ข้อ): เริ่มต้นไม่ผ่าน เฉลยผ่าน วงจร/เวลาคืนเดิม · บทเรียน 4 เรื่องเดินครบทุกขั้น ตอบผิดไม่ผ่าน (A1 0.25 → 0.1875 A, PM1 7.16 A, F4 14.2 A, โครง EQ2 204 V) · Monte Carlo RC −3 dB ≈ 159 Hz σ 4–8 Hz
- ป้ายค่า: mixed R1 = 5.45 V / 54.5 mA / 297 mW · semi แรงดันขา 7805 = 12 / 0 / 5 V
- VFD: AVI 6.98 V → 34.9 Hz (ทางลาด 10 Hz/s), มอเตอร์ 1.1 kW 2.55 A ไม่มีกระแสสตาร์ทสูง, ปลด FWD → ลดความถี่ · มอเตอร์ 7.5 kW บน VFD 1.5 kW → oC
- pidtank (แลดเดอร์/ข้อความ): ระดับ 60% ≈ 25 Hz ปั๊ม < 250 W, ใช้น้ำ 4.5 %/s → ≈ 37.6 Hz ระดับคง 60% · Modbus (PLC มาสเตอร์ → VFD) ได้ผลเดียวกัน
- ค่าวัด (ระบบอันดับหนึ่ง τ = 1 s): rise 2.20 s, settling 3.91 s, IAE 1 · ทดลองชุด pidtank Kp 1/2/4/8 → overshoot ≈ 36/19/4/0% ทุกรอบเข้า 60% วงจรคืนเดิม
  · กวาด TK1.out = 2:1:4 → VFD ≈ 16.7/25/33.3 Hz
- ตัวเขียนโค้ด: พิมพ์ d → digitalWrite/digitalRead, Enter → digitalWrite(13, HIGH); เลือก 13, Tab → HIGH, "sv." (Servo sv;) → attach/write, ไม่เด้งในสตริง
- ตัวตรวจโค้ด: ตัวอย่างทุกตัวไม่มีคำเตือน · จับ pinmode→pinMode, ขาด ;, atach→attach, HIHG→HIGH, = ในเงื่อนไข, +* บรรทัด 3, วงเล็บ/สตริงไม่ปิด · ชั้นสีตรงเคอร์เซอร์ (< 2 px)
- PWA (เสิร์ฟ http ชั่วคราวในเทสต์): manifest standalone + ไอคอนครบ, service worker ทำงาน, ตัดเน็ตแล้วยังเปิดได้
  · ปุ่ม 📲 + แถบชวนติดตั้ง: iPhone → วิธีเพิ่มไปยังหน้าจอโฮม, Android (จำลอง beforeinstallprompt) → prompt แล้วปุ่มหาย, file:// ไม่แสดง
- l298dc: pot 70% → มอเตอร์ ≈ 7.3 V, 30% → ≈ 2.9 V, S1 → −2.9 V, ถอดจัมเปอร์ 5V → หยุด + เตือน · stepper: step(512) 10 rpm → 90° ใน 1.5 s แล้วกลับ 0°, ขด ≈ 84 mA, setSpeed(30) → สเต็ปหลุด + เตือน
  · dcdc: บัก 12 → 5 V 0.5 A ไฟเข้า ≈ 0.24 A, บูสต์ 3.7 → 12 V ไฟเข้า ≈ 1.8 A, บักไฟเข้า 6 V → 4.5 V + เตือน, บูสต์ต่ำกว่า vmin ไม่สวิตช์, ลัดวงจร → ตัด
- selectivity (TCC): เลือกตัดได้ถึง Isc 1.79 kA, ลัดวงจร 1.38 kA → เฉพาะ F2 ตัด H1 ยังติด · เมน MCB C63 → ตัดพร้อมกัน ≈ 630 A · MCCB sd 0.1 s → เลือกตัดได้ · 2 × In → ตัด ≈ 10 s ตรงกราฟ
- dimmer (ตามเวลา): RV1 5/30/50/70% → α ≈ 25/72/104/144° หลอด 97/70/35/5 W แรงดันหลอดตรงสูตร √(1 − α/π + sin2α/2π), 90% → ไม่จุดชนวน
  · scrlatch: กด S1 → 229 mA ค้างหลังปล่อย, S2 ตัด → ดับ, โหลด 10 mA < Ih → ไม่สลัก
- mpanel: รีเลย์เฟสปกติ → START มอเตอร์ 7.5 kW 14.2 A, CT 20/5 → 3.55 A (หน้าปัด ×4), ปลด F2 → เฟสขาด K1 หลุด H2 ติด, ลำดับเฟสกลับ → สตาร์ทไม่ได้, เปิด S9 → CT ≈ 1.4 kV + เตือน, Q1 Ir 2 A → ทริป · MPCB 7.2 × Ir ≈ 10 s, 13 × In 5 ms
- tr3 (Dyn11 22 kV/416 V 160 kVA): VX1 นำ VH1 30°, เฟส ≈ 239 V, เฉพาะฮีตเตอร์ X1–X0 → H1 = H2 ≈ 0.227 A, H3 ≈ 0, นิวทรัล 20.8 A · Dyn1 −30°, Yyn0 ≈ 0° (237–243 V)
- cablecalc: W1 (C16 + 2.5 mm² 20 m, 12.8 A) ผ่าน 1.84% · W2 (C32 + 2.5 mm² 45 m, 24.9 A) → เกิน Iz 21 A, ไม่ได้รับการป้องกัน, แรงดันตก 8.0% → แนะนำ 10 mm²
- เมนูตัวอย่าง: ทุกตัวอย่างอยู่หมวดเดียว · netlist ชื่อไม่ซ้ำ ไม่มี Rser · สาย 2.5 mm² 30 °C ≈ 24 A / 21 A (3 เฟส)
- CTU นับ 3 → C0, RST ล้าง · แลดเดอร์ CTU + MOV `(AI0+10)*2` = 30 · AQ0 := (CV0 + 1) * 10 = 40

## งานที่วางแผนไว้
- โซลาร์: เงาบังบางแผง + บายพาสไดโอด, อินเวอร์เตอร์ 3 เฟส, ชาร์จเจอร์ PWM/MPPT 12 V
- กราวด์ระบบ TN-C / IT, ความต้านทานสาย PE จริง (แรงดันสัมผัสใน TN), เครื่องวัดค่าดิน 3 ขั้ว
- ภาระทางกลแบบเส้นโค้ง (ปั๊ม/พัดลม/สายพาน) + ความเฉื่อย, VFD แบบเวกเตอร์/แรงบิด + เบรกต้านทาน, มอเตอร์สเต็ปเปอร์, ขนานเครื่องกำเนิด (ซิงโครไนซ์)/การไฟฟ้า, หม้อแปลง 3 เฟส
- บล็อกหมุนได้ (ตอนนี้หมุนได้เฉพาะอุปกรณ์ 2 ขั้ว), หมุนชุดที่เลือกหลายชิ้น
- ลอจิกแอนะไลเซอร์, สลับภาษา TH/EN, รายงาน PDF, บทเรียนเพิ่ม (PLC/MCU/ไฟฟ้ากำลังเชิงลึก), ตัวสร้างบทเรียนของครู
- โรงงาน I/O: เครนจัดเก็บ + ชั้นคลังสินค้า, เครื่องประกอบฝา-ฐาน, จัดเรียงพาเลท, โหลดเซลล์ชั่งน้ำหนัก, เชื่อม PLC จริง (Modbus ผ่านเกตเวย์)
- โรงงาน 3D: เครื่องจักรเพิ่ม (แขนปัด, สายพานโค้ง), กล่องเอียงตามทางลาด, แขนหยิบวางต่างระดับ, หลังคาเต็ม + ฉากกลางคืน, ลายสายพานเคลื่อนที่, เสียงเครื่องจักร, ตัวนับ (CTU) ใน PLC, เซนเซอร์แอนะล็อกในฉาก
- ฮาร์มอนิก: หม้อแปลง/สายในโหมดตามเวลา, ฟิลเตอร์แอกทีฟ, ไดรฟ์ 12 พัลส์, ลำดับ 3 ใน N (4 สาย)
- ออสซิลโลสโคป: FFT แบบ dB/Vrms สลับได้และหน้าต่างอื่น, สวิตชิ่งเร็วในโหมดเลื่อน, ตัวถอดรหัส I2C/SPI (ยังไม่มีอุปกรณ์ I2C/SPI), อินเวอร์เตอร์, โพรบดิฟเฟอเรนเชียล, กระแสขดลวดในโหมดตามเวลา
- โหมดตามเวลา: ขยายให้ครอบคลุมทรานซิสเตอร์/MOSFET/78xx/NE555/MCU PWM, 3 เฟส, ความเหนี่ยวนำแม่เหล็กหม้อแปลง
- MOSFET/ทรานซิสเตอร์รับ PWM แบบเฉลี่ย (ตอนนี้ PWM ที่เกตถือว่าเปิดเต็ม), สลูว์เรตออปแอมป์, เกต 3–4 อินพุต, ไอซีเพิ่ม (ULN2003, 74HC138, L293D, LCD I2C), ขา PRE/CLR ของ D-FF
- ไมโครคอนโทรลเลอร์: ชนิดตัวแปรจริง (print(float) ไม่ระบุหลักควรพิมพ์ 2 ตำแหน่ง, หารจำนวนเต็ม), Wire.requestFrom/read จริง, I2C ที่ 400 kHz, SPI ฮาร์ดแวร์ (SPI.transfer), LINE Flex/รูปภาพ, Modbus: บอร์ดเป็นมาสเตอร์ RTU / เซิร์ฟเวอร์ TCP, MQTT, W5500 Ethernet, เกตเวย์/เราเตอร์ข้ามซับเน็ต, LoRa แบบ SPI (RA-02), CAN/I2C/SPI
- SPICE: MCU/PLC ในการวิเคราะห์ (ใช้สถานะขาปัจจุบัน), ขั้นเวลาปรับอัตโนมัติ (LTE), วิเคราะห์สัญญาณรบกวน/ความไว, กวาดพารามิเตอร์หลายเส้น, โหมดจำลองสดด้วยเครื่อง SPICE
- PLC: เทอร์โมคัปเปิล, PID ปรับจูนอัตโนมัติ, AQ หลายช่อง, CTD ในแลดเดอร์
- งานวิจัย: กวาด 2 พารามิเตอร์ (ตาราง), Monte Carlo บนวงจรสด, ปรับจูน PID อัตโนมัติจากผลทดลอง, ส่งออก .mat/JSON · การเรียน (ระยะ 3): โหมดหาจุดเสีย, บทเรียนทีละขั้น, โหมดครู
- พิจารณาแยกไฟล์เป็นโมดูล (solver / plc / render / ui) เมื่อโค้ดใหญ่ขึ้น
