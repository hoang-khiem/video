// Kiểm tra trang chat AI riêng /ai: cú pháp JS, SSE, check lỗi, ngữ cảnh và route worker.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, 'src', 'ai.html'), 'utf8');
const worker = fs.readFileSync(path.join(__dirname, 'src', 'worker.js'), 'utf8');
const anime = fs.readFileSync(path.join(__dirname, 'src', 'anime.html'), 'utf8');

const sm = html.match(/<script>\s*([\s\S]*?)<\/script>/);
assert.ok(sm, 'ai.html thiếu script');
const js = sm[1];
new vm.Script(js); // cú pháp JS hợp lệ
for (const marker of ['BODY_MARKER', 'SCRIPT_MARKER', 'PART2_MARKER', 'PART3_MARKER', 'PART4_MARKER']) assert.ok(!html.includes(marker), 'còn marker ' + marker);

// Cấu trúc giao diện + tính năng
for (const id of [
  'side', 'moiChat', 'recents', 'moCaiDat', 'aiChat', 'aiEmpty', 'aiUserMsg', 'aiUserText', 'aiKq', 'aiText', 'aiLoi',
  'aiGoiY', 'aiSuaHop', 'aiSuaYc', 'aiDung', 'aiChep', 'aiTiep', 'aiSua', 'aiLai', 'aiHuy', 'aiTao', 'aiYtuong',
  'composer', 'ctxChip', 'modelNut', 'aiReasoning', 'aiMic', 'right', 'tabCtx', 'tabCheck', 'paneCtx', 'paneCheck',
  'tabCheckDem', 'ckTomTat', 'ctxDs', 'ctxVe', 'ctxTong', 'ckStat', 'ckBao', 'cdDlg', 'aiUrl', 'aiToken', 'aiModel',
  'aiTheLoai', 'aiDai', 'aiVai', 'aiPhong', 'aiKieu', 'cdLuu', 'aiCdXoa',
]) assert.ok(new RegExp(`id="${id}"`).test(html), 'thiếu #' + id);
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
const trung = ids.filter((x, i) => ids.indexOf(x) !== i);
assert.deepStrictEqual(trung, [], 'id bị trùng: ' + trung.join(', '));
assert.ok(/aria-label="Ngữ cảnh"/.test(html) && /aria-label="Check lỗi"/.test(html), 'nút bảng phải thiếu nhãn');
assert.ok(/aria-controls="right"/.test(html) && /role="tablist"/.test(html), 'thiếu aria bảng phải');
assert.ok(/function aiCtx\(\)/.test(js) && /Object\.values\(KHO\)/.test(js) && /HUONG_VE/.test(js) && /MAU_NGUOI/.test(js), 'thiếu dữ liệu ngữ cảnh');
assert.ok(/docKB\(s, \{ kieu: che, giongKe: null \}\)/.test(js), 'check lỗi chưa dùng docKB');
assert.ok(/function aiCheckTinh\(s, k\)/.test(js) && /Khai báo mới/.test(js) && /HÀNH ĐỘNG MỚI/.test(js), 'thiếu logic check lỗi');
assert.ok(/fill\('ai-loi'|them\('ai-loi'|ai-thieu|ai-moi|ai-ok/.test(js), 'thiếu phân loại lỗi');
assert.ok(/fetch\('\/api\/am\/ai'/.test(js), 'chưa gọi /api/am/ai');
assert.ok(/chayAI\('revise', msg\)/.test(js) && /async function chayAI\(mode/.test(js), 'thiếu chat sửa trực tiếp');
assert.ok(/aiBamDay/.test(js) && /overflow-anchor:none/.test(html) && /requestAnimationFrame\(veNgay\)/.test(js), 'thiếu giữ vị trí cuộn khi stream');
assert.ok(/addEventListener\('wheel'/.test(js) && /addEventListener\('touchmove'/.test(js), 'thiếu nhận diện cuộn tay/chuột');
assert.ok(/function aiVua\(reset\)/.test(js) && /ta\.value = full; aiVua\(\); aiCuonDay\(\)/.test(js), 'thiếu stream mượt');
assert.ok(!/ta\.scrollTop = ta\.scrollHeight|ta\.scrollTop=ta\.scrollHeight/.test(js), 'không được tự cuộn textarea');
assert.ok(/nho\('amai'/.test(js) && /nho\('amly'/.test(js) && /docAmWeb\(\)/.test(js), 'thiếu lưu cài đặt dùng chung');
assert.ok(/nho\('amchuyen'/.test(js) && /location\.href = '\/anime'/.test(js), 'thiếu chuyển kịch bản sang trang Anime');
assert.ok(/SpeechRecognition/.test(js), 'thiếu nhập giọng nói');
assert.ok(/@media\(max-width:980px\)/.test(html) && /@media\(max-width:1119px\)/.test(html), 'thiếu responsive');

// Worker: route /ai trả thẳng trang riêng (không bọc trang() để khỏi chèn sidebar chung)
assert.ok(/import AI_PAGE from '\.\/ai\.html'/.test(worker), 'worker chưa import ai.html');
const route = worker.match(/if \(p === '\/ai' \|\| p === '\/ai\/'\) \{[\s\S]*?\n    \}/);
assert.ok(route && /new Response\(AI_PAGE/.test(route[0]) && !/trang\(/.test(route[0]), 'route /ai chưa trả trang riêng');
assert.ok(route.index < worker.indexOf('if (!await authed(req, env))'), 'route /ai phải nằm trước bước kiểm tra đăng nhập như /anime');
const nav = anime.match(/<nav id=buoc[\s\S]*?<\/nav>/);
assert.ok(nav && /<a href="\/ai"[\s\S]*?<\/b>AI<\/a>/.test(nav[0]), 'thanh bước trang Anime chưa có mục AI dẫn tới /ai');
assert.ok(/<a id=ai class=nut href="\/ai"/.test(anime), 'nút viết kịch bản bằng AI ở bước 2 chưa dẫn tới /ai');
for (const marker of ['data-b=6', 'id=secAi', 'id=aiYtuong', 'id=cdDlg', 'id=aiUrl', 'id=aiToken', 'id=aiModel', 'id=aiReasoning', 'id=aiTheLoai']) {
  assert.ok(!anime.includes(marker), 'trang Anime vẫn còn AI cũ: ' + marker);
}
assert.ok(/s=JSON\.parse\(nho\('amweb'\)/.test(anime), 'trang Anime ghi đè mất cài đặt /ai trong amweb');

// Chạy thử aiSach và aiCheckTinh trích từ ai.html
const sb = { };
vm.createContext(sb);
const sachSrc = js.match(/const aiSach =[\s\S]*?(?=\nfunction aiVua)/)[0];
const tinhSrc = js.match(/function aiCheckTinh\(s, k\)[\s\S]*?(?=\nfunction aiCheck\(t\))/)[0];
vm.runInContext(sachSrc + '\n' + tinhSrc + '\n;globalThis.__sach=aiSach;globalThis.__tinh=aiCheckTinh;', sb);
const sach = sb.__sach, tinh = sb.__tinh;

assert.strictEqual(sach('```\nTÊN: A\nCẢNH: nhà\n```'), 'TÊN: A\nCẢNH: nhà');
assert.strictEqual(sach('**TÊN: B**\nK: xin chào'), 'TÊN: B\nK: xin chào');
assert.strictEqual(sach('Lời dẫn\nTÊN: C\nK: ổn'), 'TÊN: C\nK: ổn');

const clean = tinh('TÊN: A\nCẢNH: nhà | Lan\nK?: Lan (vui) chào.', { kieu: 'ke', loi: [{ loi: 'Lan chào' }], canh: [{}], bao: [], thieu: [], tuVe: [] });
assert.strictEqual(clean.msgs.map(x => x.cls).join(','), 'ai-ok');
assert.strictEqual(clean.msgs.map(x => x.chu).join(',').includes('Không thấy lỗi'), true);
assert.strictEqual(clean.tomTat.lop, 'ok');
assert.ok(clean.chips[0].startsWith('2 chữ') && clean.chips[1] === '1 cảnh' && clean.chips[2] === '≈ 0:00' && clean.chips[3] === '1 câu');

const miss = tinh('x', {
  kieu: 'ke', loi: [{ loi: 'một hai ba' }, { loi: 'bốn năm' }], canh: [], bao: ['chưa có cảnh "abc"', 'lỗi khác'],
  thieu: [{ loai: 'canh', ten: 'abc' }], tuVe: [], });
assert.ok(!miss.msgs.some(x => /chưa có cảnh/i.test(x.chu)), 'phải lọc thông báo nhiễu khi đã có thiếu tài nguyên');
assert.ok(miss.msgs.some(x => x.cls === 'ai-thieu' && /bối cảnh.*abc/.test(x.chu)));
assert.ok(miss.msgs.some(x => x.cls === 'ai-loi' && x.chu === 'lỗi khác'));
assert.strictEqual(miss.tomTat.lop, 'bad');
assert.ok(miss.tomTat.nLoi >= 2);

const warn = tinh('# HÀNH ĐỘNG MỚI: nhảy qua tường\nx', {
  kieu: 'ke', loi: [{ loi: 'x' }], canh: [{}], bao: [], thieu: [], tuVe: [{ loai: 'do', ten: 'kính' }], });
assert.strictEqual(warn.tomTat.lop, 'warn');
assert.ok(warn.msgs.some(x => x.cls === 'ai-moi' && /Khai báo mới/.test(x.chu) && /kính/.test(x.chu)));
assert.ok(warn.msgs.some(x => x.cls === 'ai-moi' && /Hành động mới/.test(x.chu) && /nhảy qua tường/.test(x.chu)));

const empty = tinh('', { kieu: 'ke', loi: [], canh: [], bao: [], thieu: [], tuVe: [] });
assert.ok(empty.msgs.some(x => x.cls === 'ai-loi' && /Chưa thấy câu nào/.test(x.chu)));
assert.strictEqual(empty.tomTat.lop, 'bad');

// Chạy thử aiStream của trang /ai với SSE chia nhỏ + [DONE] + JSON thường + lỗi HTTP
const streamSrc = js.match(/async function aiStream\([\s\S]*?(?=\nfunction aiKhoa)/)[0];
const sb2 = { fetch: (...a) => globalThis.__fetch(...a), TextDecoder, TextEncoder, Response, ReadableStream, AbortController, DOMException, setTimeout, clearTimeout };
vm.createContext(sb2);
vm.runInContext(streamSrc + '\n;globalThis.__aiStream = aiStream;', sb2);
const aiStream = sb2.__aiStream, enc = new TextEncoder();
const chunks = (text, size) => { const b = enc.encode(text), out = []; for (let i = 0; i < b.length; i += size) out.push(b.subarray(i, i + size)); return out; };
(async () => {
  const sse = ': giữ kết nối\r\n\r\n' + 'data: {"choices":[{"delta":{"content":"Xin "}}]}\r\n\r\n' + 'data: {"choices":[{"delta":{"content":"chào"}}]}\n\n' + 'data: [DONE]\n\n';
  let got = '';
  globalThis.__fetch = async () => new Response(new ReadableStream({ start(c) { for (const x of chunks(sse, 1)) c.enqueue(x); c.close(); } }), { headers: { 'content-type': 'text/event-stream' } });
  await aiStream({}, t => { got += t; }, new AbortController().signal);
  assert.strictEqual(got, 'Xin chào');
  globalThis.__fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: 'Một dòng' } }] }), { headers: { 'content-type': 'application/json' } });
  got = ''; await aiStream({}, t => { got += t; }, new AbortController().signal);
  assert.strictEqual(got, 'Một dòng');
  globalThis.__fetch = async () => new Response(JSON.stringify({ error: 'Chưa cấu hình khóa AI' }), { status: 503, headers: { 'content-type': 'application/json' } });
  await assert.rejects(() => aiStream({}, () => {}, new AbortController().signal), /Chưa cấu hình khóa AI/);
  console.log('OK: trang /ai (route riêng, giao diện, ngữ cảnh, check lỗi, stream SSE, cài đặt, responsive)');
})().catch(e => { console.error(e); process.exit(1); });
