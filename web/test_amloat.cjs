// Kiểm tra bộ tách nhiều kịch bản và cú pháp script của trang Anime.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, 'src', 'anime.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.ok(scripts.length >= 1, 'không tìm thấy script trong anime.html');
new vm.Script(scripts[scripts.length - 1][1], { filename: 'anime-inline.js' });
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

console.log('OK: tachLoat và cú pháp script anime.html');
