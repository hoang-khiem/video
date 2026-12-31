// Kiểm tra bộ tách nhiều kịch bản và cú pháp script của trang Anime.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, 'src', 'anime.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.ok(scripts.length >= 1, 'không tìm thấy script trong anime.html');
new vm.Script(scripts[scripts.length - 1][1], { filename: 'anime-inline.js' });
assert.ok(/<section data-b=5 id=sec5>/.test(html), 'thiếu tab tạo loạt riêng');
assert.ok(/<button data-b=5[^>]*>.*?Tạo loạt<\/button>/.test(html), 'thiếu nút tab Tạo loạt');
assert.ok(!/id=amloatHop/.test(html), 'không để lại khối tạo loạt cũ trong bước 3');
assert.ok(/repeat\(6,minmax\(0,1fr\)\)/.test(html), 'thanh tab mobile phải chia 6 cột');
assert.ok(/id=amloatCd/.test(html) && /function capNhatCdLoat/.test(html), 'thiếu dòng cài đặt đang dùng trong tab tạo loạt');
const body = html.match(/function tachLoat\(s\)\{[\s\S]*?\n\}/);
assert.ok(body, 'không tìm thấy tachLoat trong anime.html');
const sb = {};
vm.createContext(sb);
vm.runInContext(body[0] + '\n;globalThis.__tachLoat = tachLoat;', sb);
const tach = sb.__tachLoat;

const hai = tach('TÊN: Phim một\nCẢNH: phòng trọ, đêm | Tôi\nKỂ: câu một\nKẾT: hết\nTÊN: Phim hai\nCẢNH: sân nhà quê, sáng | Tôi\nKỂ: câu hai');
assert.equal(hai.length, 2);
assert.equal(hai[0].ten, 'Phim một');
assert.equal(hai[1].ten, 'Phim hai');
assert.ok(hai[0].t.startsWith('TÊN: Phim một'));
assert.ok(hai[1].t.startsWith('TÊN: Phim hai'));

const ba = tach('TÊN: A\nCẢNH: quán mì\nKỂ: một câu đủ dài\n=====\nTÊN: B\nCẢNH: phố đêm\nKỂ: hai câu đủ dài\n=====\nngắn');
assert.equal(ba.length, 2);
assert.deepEqual(ba.map(x => x.ten), ['A', 'B']);

const khongTen = tach('Ngày xưa có một cậu bé nghèo đi làm thêm ở thành phố.\nMột hôm cậu nhặt được chiếc ví.\nTÊN: Phim sau\nCẢNH: phố đêm\nKỂ: câu mở đầu phim sau');
assert.equal(khongTen.length, 2);
assert.equal(khongTen[1].ten, 'Phim sau');
assert.ok(khongTen[0].ten.length > 0);

// Gửi cả loạt lên /api/am/loat một lượt, không chờ phim trước xong mới gửi phim sau.
const loatSrc = 'async function chayLoat(){' + html.split('async function chayLoat(){')[1].split("$('amtaoLoat')")[0];
const worker = fs.readFileSync(path.join(__dirname, 'src', 'worker.js'), 'utf8');
assert.ok(worker.includes("p === '/api/am/loat'"), 'worker thiếu /api/am/loat');
assert.ok(worker.includes('Promise.all(items.map'), 'worker chưa gửi cả loạt song song');
let db = [0, 1, 2].map(i => ({ k: 'k' + i, ten: 'P' + i, script: 'TÊN: P' + i + '\nKỂ: câu đủ dài ' + i, st: 'moi' }));
const calls = [];
const ctx = {
  loatChay: 0, loatPhien: 0, loatThuc: null, loatKetThuc: s => s === 'xong' || s === 'loi' || s === 'dung',
  docLoat: () => db.map(x => ({ ...x })), luuLoat: ds => { db = ds.map(x => ({ ...x })); },
  suaLoat: (k, f) => { const x = db.find(y => y.k === k); if (x) f(x); },
  veLoat: () => {}, dsphim: () => {}, noi: () => {}, nghiLoat: () => Promise.resolve(),
  api: async (p, b) => {
    calls.push([p, b]);
    if (p === '/api/am/loat') return { ok: true, ds: b.items.map((_, i) => ({ id: 'id' + i })) };
    const m = p.match(/^\/api\/am\/trangthai\/(.+)$/);
    return { state: 'xong', info: {} };
  },
};
vm.createContext(ctx);
vm.runInContext(loatSrc + '\n;globalThis.__chayLoat = chayLoat;', ctx);
(async () => {
  await ctx.__chayLoat();
  const loat = calls.filter(c => c[0] === '/api/am/loat');
  assert.equal(loat.length, 1, 'phải gửi cả loạt trong đúng 1 lần gọi');
  assert.equal(loat[0][1].items.length, 3, 'một lần gửi đủ 3 kịch bản');
  assert.deepEqual(db.map(x => x.id), ['id0', 'id1', 'id2']);
  assert.ok(db.every(x => x.st === 'xong' && !x.script), 'cập nhật trạng thái xong và bỏ kịch bản khỏi máy');
  // Máy chủ nhận kịch bản loạt: kiểm tra dữ liệu gửi lên GitHub và báo lỗi kịch bản ngắn.
  const src = worker.match(/async function amTaoMot\(env, d\) \{[\s\S]*?\n\}/);
  assert.ok(src, 'không tìm thấy amTaoMot trong worker.js');
  const sent = [];
  const ctx2 = { AM_WF: 'anime.yml', gh: (env, path, opt) => { sent.push(JSON.parse(opt.body)); return { ok: true, text: () => '' }; } };
  vm.createContext(ctx2);
  vm.runInContext(src[0] + '\n;globalThis.__amTaoMot = amTaoMot;', ctx2);
  const kq = await ctx2.__amTaoMot({}, { script: 'TÊN: Thử\nKỂ: một câu đủ dài để dựng phim.', che: 'ke', nhac: 'tram_lang', giong_ke: '' });
  assert.ok(kq.id && sent.length === 1 && sent[0].inputs.job_id === kq.id, 'không gửi được lệnh dựng lên GitHub');
  const ngan = await ctx2.__amTaoMot({}, { script: 'ngắn' });
  assert.ok(/quá ngắn/.test(ngan.error), 'phải từ chối kịch bản quá ngắn');
  // Dừng tạo: đánh dấu các phim đang chờ/dựng là dừng, giữ phim đã xong, báo máy chủ hủy run.
  assert.ok(worker.includes("p === '/api/am/dung'"), 'worker thiếu /api/am/dung');
  const hs = worker.match(/async function huyLoatAm\(env, ids\) \{[\s\S]*?\n\}/);
  assert.ok(hs, 'worker thiếu huyLoatAm');
  const cancels = [];
  const hctx = {
    AM_WF: 'anime.yml',
    ghJson: async () => ({ workflow_runs: [
      { id: 1, display_title: 'am ida', status: 'in_progress' },
      { id: 2, display_title: 'am idb', status: 'completed' },
      { id: 3, display_title: 'am idc', status: 'queued' },
    ] }),
    gh: async (env, p) => { cancels.push(p); return { ok: true, status: 202 }; },
  };
  vm.createContext(hctx);
  vm.runInContext(hs[0] + '\n;globalThis.__huyLoatAm = huyLoatAm;', hctx);
  const hkq = await hctx.__huyLoatAm({}, ['ida', 'idb', 'idc', 'ida']);
  assert.deepEqual(cancels, ['/actions/runs/1/cancel', '/actions/runs/3/cancel'], 'chỉ hủy run đang chờ/chạy');
  assert.deepEqual(hkq.huy.sort(), ['ida', 'idc']);
  assert.ok(/id=amloatDung/.test(html) && /async function dungLoat/.test(html), 'thiếu nút dừng tạo trong tab tạo loạt');
  assert.ok(/id=amloatDung/.test(html) && /async function dungLoat/.test(html), 'thiếu nút dừng tạo trong tab tạo loạt');
  assert.ok(/el\('button','loatDung','Dừng'\)/.test(html) && /async function dungMot\(k\)/.test(html), 'thiếu nút dừng riêng từng video');
  const stopSrc = html.slice(html.indexOf('let loatPhien=0'), html.indexOf("$('amloat').oninput"))
    + html.slice(html.indexOf('const nghiLoat='), html.indexOf("$('amtaoLoat')"));
  let pendingSend = null;
  const stopCalls = [];
  const stopDb = [
    { k: 'a', ten: 'Đã xong', id: 'ida', st: 'xong' },
    { k: 'b', ten: 'Đang dựng', id: 'idb', st: 'dang', tien: 40 },
    { k: 'c', ten: 'Chưa gửi', st: 'moi', script: 'TÊN: C\nKỂ: câu đủ dài để dựng phim.' },
  ];
  const sctx = {
    loatChay: 0, loatKetThuc: s => s === 'xong' || s === 'loi' || s === 'dung',
    docLoat: () => stopDb.map(x => ({ ...x })), luuLoat: ds => { stopDb.length = 0; stopDb.push(...ds.map(x => ({ ...x }))); },
    suaLoat: (k, f) => { const x = stopDb.find(y => y.k === k); if (x) f(x); },
    veLoat: () => {}, dsphim: () => {}, noi: () => {}, confirm: () => true, $: () => ({}),
    api: async (p, b) => {
      stopCalls.push([p, b]);
      if (p === '/api/am/loat') return pendingSend;
      if (p === '/api/am/dung') return { ok: true, huy: b.ids, loi: [] };
      return { state: 'xong' };
    },
  };
  vm.createContext(sctx);
  vm.runInContext(stopSrc + '\n;globalThis.__chayLoat = chayLoat; globalThis.__dungLoat = dungLoat; globalThis.__dungMot = dungMot;', sctx);
  // Dừng khi đang gửi loạt: run vừa được cấp id vẫn phải bị hủy.
  let traLoat;
  pendingSend = new Promise(r => { traLoat = r; });
  const chay = sctx.__chayLoat();
  await new Promise(r => setImmediate(r));
  await sctx.__dungLoat();
  traLoat({ ok: true, ds: [{ id: 'idc' }] });
  await chay;
  await new Promise(r => setImmediate(r));
  assert.deepEqual(stopDb.map(x => x.st), ['xong', 'dung', 'dung'], 'phải giữ phim xong và dừng các phim còn lại');
  assert.ok(!stopDb.some(x => x.script || x.tien), 'phải xóa kịch bản/tiến trình của phim đã dừng');
  const huy = stopCalls.filter(c => c[0] === '/api/am/dung').flatMap(c => (c[1].ids || []));
  assert.ok(huy.includes('idb') && huy.includes('idc'), 'phải báo máy chủ hủy cả run đã có id lẫn run vừa gửi xong');
  assert.ok(!stopCalls.some(c => c[0].startsWith('/api/am/trangthai/')), 'không được tiếp tục hỏi trạng thái sau khi dừng');
  // Dừng riêng một video: chỉ đánh dấu dừng đúng video đó và hủy đúng run của nó.
  stopDb.length = 0;
  stopDb.push(
    { k: 'b', ten: 'Đang dựng', id: 'idb', st: 'dang', tien: 40 },
    { k: 'c', ten: 'Đang chờ', id: 'idc', st: 'cho' },
  );
  stopCalls.length = 0;
  await sctx.__dungMot('b');
  assert.deepEqual(stopDb.map(x => x.st), ['dung', 'cho'], 'chỉ dừng đúng video được bấm');
  assert.ok(!stopDb[0].tien, 'xóa tiến trình của video đã dừng riêng');
  assert.deepEqual(stopCalls.filter(c => c[0] === '/api/am/dung').map(c => c[1].ids), [['idb']], 'chỉ hủy run của video được bấm');
  // Video chưa gửi xong mà bị dừng riêng thì run vừa được cấp id vẫn phải bị hủy.
  stopDb.length = 0;
  stopDb.push({ k: 'z', ten: 'Chưa gửi', st: 'moi', script: 'TÊN: Z\nKỂ: câu đủ dài để dựng phim.' });
  stopCalls.length = 0;
  let traLoat2;
  pendingSend = new Promise(r => { traLoat2 = r; });
  const chay2 = sctx.__chayLoat();
  await new Promise(r => setImmediate(r));
  await sctx.__dungMot('z');
  traLoat2({ ok: true, ds: [{ id: 'idz' }] });
  await chay2;
  await new Promise(r => setImmediate(r));
  assert.strictEqual(stopDb[0].st, 'dung');
  assert.ok(stopCalls.some(c => c[0] === '/api/am/dung' && (c[1].ids || []).includes('idz')), 'phải hủy run vừa gửi xong của video đã dừng riêng');
  assert.strictEqual(sctx.loatChay, 0, 'dừng riêng video cuối phải giải phóng hàng đợi để loạt mới chạy được');
  console.log('OK: tachLoat, gui loat mot luot, dung loat, dung tung video va cu phap script anime.html');
})().catch(e => { console.error(e); process.exit(1); });
