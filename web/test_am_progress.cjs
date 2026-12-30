// Kiểm tra cách tính % tiến trình, thời gian ước tính và định dạng thời gian của trang Anime.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const worker = fs.readFileSync(path.join(__dirname, 'src', 'worker.js'), 'utf8');
const fn = worker.match(/function tinhTienAm\([\s\S]*?\n\}/);
assert.ok(fn, 'không tìm thấy tinhTienAm trong worker.js');
const sb = {};
vm.createContext(sb);
vm.runInContext(fn[0] + '\n;globalThis.__tinhTienAm = tinhTienAm;', sb);
const tinh = sb.__tinhTienAm;

const bayGio = Date.parse('2026-12-30T10:00:00Z');
const luc = giay => new Date(bayGio - giay * 1000).toISOString();
const job = (name, status, steps = [], giayTruoc = 0) => ({ name, status, started_at: luc(giayTruoc), steps });

// 1. Bước đọc lời đang chạy 60 giây: dưới ngưỡng ước tính thời gian.
let r = tinh([job('giong', 'in_progress', [{ name: 'Doc loi', status: 'in_progress', started_at: luc(60) }], 70)], 70, bayGio);
assert.strictEqual(r.tien, 6);
assert.strictEqual(r.con_lai, null);
assert.strictEqual(r.da, 70);
assert.strictEqual(r.viec, 'Đang tạo giọng và nghe lại');

// 1b. Báo tiến trình từ máy dựng: giọng i/n, nghe lại i/n, trộn tiếng.
for (const [ma, chu] of [
  ['chuanbi', 'Đang chuẩn bị đọc lời'],
  ['giong 3/12', 'Đang tạo giọng 3/12'],
  ['nghe 4/12', 'Đang nghe lại giọng 4/12'],
  ['tron', 'Đang trộn tiếng và làm ảnh bìa'],
]) {
  r = tinh([job('giong', 'in_progress', [{ name: 'Doc loi', status: 'in_progress', started_at: luc(30) }], 40)], 40, bayGio, ma);
  assert.strictEqual(r.viec, chu);
}
r = tinh([job('giong', 'in_progress', [{ name: 'Cai ffmpeg, phong chu, bo ve', status: 'in_progress', started_at: luc(30) }], 40)], 40, bayGio);
assert.strictEqual(r.viec, 'Đang chuẩn bị đọc giọng');

// 2. Bước đọc lời đang chạy 100 giây: đã có ước tính thời gian còn lại.
r = tinh([job('giong', 'in_progress', [{ name: 'Doc loi', status: 'in_progress', started_at: luc(100) }], 110)], 110, bayGio);
assert.strictEqual(r.tien, 9);
assert.ok(r.con_lai > 0);

// 3. Đọc lời xong, 4 khúc hình đang chờ máy.
r = tinh([job('giong', 'completed'), ...Array.from({ length: 4 }, (_, k) => job(`hinh (${k})`, 'queued'))], 180, bayGio);
assert.strictEqual(r.tien, 12);
assert.strictEqual(r.con_lai, 1320);
assert.strictEqual(r.viec, 'Đang chờ máy vẽ hình');

// 4. 2 khúc hình xong, 2 khúc đang vẽ được 45 giây.
r = tinh([
  job('giong', 'completed'),
  job('hinh (0)', 'completed'), job('hinh (1)', 'completed'),
  job('hinh (2)', 'in_progress', [{ name: 'Ve hinh', status: 'in_progress', started_at: luc(45) }]),
  job('hinh (3)', 'in_progress', [{ name: 'Ve hinh', status: 'in_progress', started_at: luc(45) }]),
  job('ghep', 'queued'),
], 300, bayGio);
assert.strictEqual(r.tien, 74);
assert.ok(r.con_lai > 0);
assert.strictEqual(r.viec, 'Đang tạo hình 2/4 khúc');

// 5. Hình xong, đang ghép phim; không bao giờ quá 99% khi chưa có release.
r = tinh([
  job('giong', 'completed'),
  ...Array.from({ length: 4 }, (_, k) => job(`hinh (${k})`, 'completed')),
  job('ghep', 'in_progress', [{ name: 'Ghep phim', status: 'in_progress', started_at: luc(15) }]),
], 300, bayGio);
assert.strictEqual(r.tien, 97);
assert.strictEqual(r.con_lai, 15);
assert.strictEqual(r.viec, 'Đang ghép 4 khúc hình (bước 2/3)');
r = tinh([
  job('giong', 'completed'),
  ...Array.from({ length: 4 }, (_, k) => job(`hinh (${k})`, 'completed')),
  job('ghep', 'in_progress', [{ name: 'Ghep phim', status: 'completed' }, { name: 'Dua phim len', status: 'in_progress', started_at: luc(5) }]),
], 300, bayGio);
assert.strictEqual(r.viec, 'Đang đưa phim lên (bước 3/3)');
r = tinh([
  job('giong', 'completed'),
  ...Array.from({ length: 4 }, (_, k) => job(`hinh (${k})`, 'completed')),
  job('ghep', 'completed'),
], 300, bayGio);
assert.strictEqual(r.tien, 99);
assert.strictEqual(r.viec, 'Đang hoàn tất');

// 6. Không có danh sách bước (API thiếu) vẫn tăng dần, không lỗi.
r = tinh([job('giong', 'completed'), job('hinh (0)', 'in_progress', [], 30)], 60, bayGio);
assert.ok(r.tien >= 12 && r.tien <= 99);

// 7. Định dạng thời gian trên trang Anime.
const html = fs.readFileSync(path.join(__dirname, 'src', 'anime.html'), 'utf8');
const tgSrc = html.match(/function tg\(x\)\{[^\n]*\}/);
assert.ok(tgSrc, 'không tìm thấy tg trong anime.html');
vm.runInContext(tgSrc[0] + '\n;globalThis.__tg = tg;', sb);
assert.strictEqual(sb.__tg(30), 'dưới 1 phút');
assert.strictEqual(sb.__tg(600), '10 phút');
assert.strictEqual(sb.__tg(3900), '1 giờ 5 phút');

console.log('OK: % tiến trình, thời gian ước tính và định dạng thời gian Anime');
