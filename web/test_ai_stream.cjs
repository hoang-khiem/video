// Kiểm tra bộ đọc SSE của trang /ai (trích thẳng từ web/src/ai.html).
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, 'src', 'ai.html'), 'utf8');
const animeHtml = fs.readFileSync(path.join(__dirname, 'src', 'anime.html'), 'utf8');
const body = html.match(/async function aiStream[\s\S]*?(?=\nfunction aiKhoa)/);
assert.ok(body, 'không tìm thấy aiStream trong ai.html');
const sb = { fetch: (...a) => globalThis.__fetch(...a), TextDecoder, TextEncoder, Response, ReadableStream, AbortController, DOMException, setTimeout, clearTimeout };
vm.createContext(sb);
vm.runInContext(body[0] + '\n;globalThis.__aiStream = aiStream;', sb);
const aiStream = sb.__aiStream, enc = new TextEncoder();
const chunks = (text, size) => {
  const b = enc.encode(text), out = [];
  for (let i = 0; i < b.length; i += size) out.push(b.subarray(i, i + size));
  return out;
};
const mockFetch = (make) => { globalThis.__fetch = async () => make(); };

(async () => {
  // 1. SSE bị chia nhỏ tuỳ ý, có \r\n, keepalive, reasoning_content, [DONE]
  const sse = ': giữ kết nối\r\n\r\n' +
    'data: {"choices":[{"delta":{"reasoning_content":"nghĩ"}}]}\r\n\r\n' +
    'data: {"choices":[{"delta":{"content":"Xin "}}]}\r\n\r\n' +
    'data: {"choices":[{"delta":{"content":"chào "}}]}\n\n' +
    'data: {"choices":[{"delta":{"content":"thế giới"}}]}\n\n' +
    'data: [DONE]\n\n';
  let got = '', empty = 0;
  for (const size of [1, 2, 3, 7]) {
    got = ''; empty = 0;
    mockFetch(() => new Response(new ReadableStream({ start(c) { for (const x of chunks(sse, size)) c.enqueue(x); c.close(); } }), { headers: { 'content-type': 'text/event-stream' } }));
    await aiStream({}, t => { if (t) got += t; else empty++; }, new AbortController().signal);
    assert.strictEqual(got, 'Xin chào thế giới', 'chia khối ' + size);
  }
  assert.ok(empty > 0, 'reasoning_content phải báo có hoạt động');

  // 2. Proxy bỏ dòng trống giữa các sự kiện
  mockFetch(() => new Response('data: {"choices":[{"delta":{"content":"A"}}]}\ndata: {"choices":[{"delta":{"content":"B"}}]}\ndata: [DONE]\n', { headers: { 'content-type': 'text/event-stream' } }));
  got = ''; await aiStream({}, t => got += t, new AbortController().signal);
  assert.strictEqual(got, 'AB');

  // 3. Máy chủ trả JSON thường thay vì SSE
  mockFetch(() => new Response(JSON.stringify({ choices: [{ message: { content: 'Một dòng' } }] }), { headers: { 'content-type': 'application/json' } }));
  got = ''; await aiStream({}, t => got += t, new AbortController().signal);
  assert.strictEqual(got, 'Một dòng');

  // 4. Lỗi giữa luồng và lỗi HTTP
  mockFetch(() => new Response('data: {"error":{"message":"hết lượt"}}\n\n', { headers: { 'content-type': 'text/event-stream' } }));
  await assert.rejects(() => aiStream({}, () => {}, new AbortController().signal), /hết lượt/);
  mockFetch(() => new Response(JSON.stringify({ error: 'Chưa cấu hình khóa AI' }), { status: 503, headers: { 'content-type': 'application/json' } }));
  await assert.rejects(() => aiStream({}, () => {}, new AbortController().signal), /Chưa cấu hình khóa AI/);

  // 5. Người dùng bấm hủy: request thật sự bị abort, giữ phần đã nhận
  const ac = new AbortController();
  mockFetch(() => new Response(new ReadableStream({
    start(c) {
      c.enqueue(enc.encode('data: {"choices":[{"delta":{"content":"Một"}}]}\n\n'));
      ac.signal.addEventListener('abort', () => c.error(new DOMException('Aborted', 'AbortError')));
    },
  }), { headers: { 'content-type': 'text/event-stream' } }));
  let phan = '';
  await assert.rejects(() => aiStream({}, t => { phan += t; ac.abort(); }, ac.signal), e => e.name === 'AbortError');
  assert.strictEqual(phan, 'Một');
  assert.ok(ac.signal.aborted);

  // 6. Nhịp giữ kết nối ':' báo có hoạt động để không bị timeout khi AI suy nghĩ lâu
  mockFetch(() => new Response(': bat dau\n\n: cho\n\n', { headers: { 'content-type': 'text/event-stream' } }));
  let nhip = 0; await aiStream({}, t => { if (!t) nhip++; }, new AbortController().signal);
  assert.ok(nhip >= 2, 'comment giữ kết nối phải báo hoạt động');

  // 7. Trang /ai có cài đặt API URL/token/model, mức suy luận và kiểu phim anime; Anime bỏ hẳn AI cũ, có mục AI dẫn tới /ai.
  const cdHtml = html.match(/<dialog id="cdDlg"[\s\S]*?<\/dialog>/);
  assert.ok(cdHtml && /id="aiTheLoai"/.test(cdHtml) && /id="aiDai"/.test(cdHtml) && /id="aiVai"/.test(cdHtml) && /id="aiPhong"/.test(cdHtml), 'kiểu phim anime chưa nằm trong hộp Cài đặt /ai');
  assert.ok(/id="aiReasoning"/.test(html) && /Mức suy luận/.test(html), 'trang /ai thiếu chọn mức suy luận');
  assert.ok(/id="cdDlg"/.test(html) && /id="aiUrl"/.test(html) && /id="aiToken"/.test(html) && /id="aiModel"/.test(html), 'thiếu hộp Cài đặt API URL/token/model');
  assert.ok(/reasoning: \$\('aiReasoning'\)\.value/.test(html), 'chưa gửi mức suy luận lên máy chủ');
  assert.ok(/url: aiCd\.url, token: aiCd\.token, model: aiCd\.model/.test(html), 'chưa gửi URL/token/model lên máy chủ');
  const nav = animeHtml.match(/<nav id=buoc[\s\S]*?<\/nav>/);
  assert.ok(nav && /<a href="\/ai"[\s\S]*?<\/b>AI<\/a>/.test(nav[0]), 'thanh bước Anime chưa có mục AI dẫn tới /ai');
  assert.ok(/<a id=ai class=nut href="\/ai"/.test(animeHtml), 'nút AI ở bước 2 chưa dẫn tới /ai');
  for (const marker of ['id=secAi', 'data-b=6', 'id=aiYtuong', 'id=cdDlg', 'id=cdNut', 'id=aiUrl', 'id=aiToken', 'id=aiModel', 'id=aiReasoning', 'id=aiTheLoai']) {
    assert.ok(!animeHtml.includes(marker), 'trang Anime vẫn còn AI cũ: ' + marker);
  }
  const worker = fs.readFileSync(path.join(__dirname, 'src', 'worker.js'), 'utf8');
  const authSrc = worker.match(/const aiUrlHopLe[\s\S]*?const aiAuth = \(b, env\) => \{[\s\S]*?\n\};/);
  assert.ok(authSrc, 'worker thiếu aiUrlHopLe/aiEndpoint/aiMuc/aiAuth');
  const wctx = { URL, MEOAI_BASE: 'https://api.meoai.top/v1', MEOAI_MODEL: 'deepseek/deepseek-v4.1-flash-1214' };
  vm.createContext(wctx);
  vm.runInContext(authSrc[0] + '\n;globalThis.__aiAuth = aiAuth;globalThis.__aiUrlHopLe = aiUrlHopLe;globalThis.__aiEndpoint = aiEndpoint;globalThis.__aiMuc = aiMuc;', wctx);
  assert.deepEqual(wctx.__aiAuth({}, { MEOAI_API_KEY: 'server', MEOAI_MODEL: 'env-model' }), { key: 'server', model: 'env-model', token: false, base: 'https://api.meoai.top/v1', url: '' });
  assert.deepEqual(wctx.__aiAuth({ url: ' https://example.com/v1 ', token: ' sk-abc\r\n', model: 'bad model!' }, { MEOAI_API_KEY: 'server', MEOAI_MODEL: 'env-model' }), { key: 'sk-abc', model: 'badmodel', token: true, base: 'https://example.com/v1', url: 'https://example.com/v1' });
  assert.ok(wctx.__aiUrlHopLe('https://api.example.com/v1') && wctx.__aiUrlHopLe('http://localhost:8000/v1'));
  assert.ok(!wctx.__aiUrlHopLe('ftp://x/v1') && !wctx.__aiUrlHopLe('https://user:pass@x/v1') && !wctx.__aiUrlHopLe('khong-phai-url'));
  assert.strictEqual(wctx.__aiEndpoint('https://api.example.com/v1/'), 'https://api.example.com/v1/chat/completions');
  assert.strictEqual(wctx.__aiEndpoint('https://api.example.com/v1/chat/completions/'), 'https://api.example.com/v1/chat/completions');
  assert.strictEqual(wctx.__aiMuc('high'), 'high');
  assert.strictEqual(wctx.__aiMuc('ultra'), '');
  assert.strictEqual(wctx.__aiMuc(null), '');
  assert.ok(worker.includes('fetch(aiEndpoint(base)'), 'worker chưa dùng URL API người dùng');
  assert.ok(worker.includes('aiUrlHopLe(urlNguoiDung)'), 'worker chưa chặn URL không hợp lệ');
  assert.ok(worker.includes('if (reasoning) goi.reasoning_effort = reasoning;'), 'worker chưa gửi mức suy luận');
  assert.ok(worker.includes("authorization: 'Bearer ' + key"), 'worker chưa dùng token đã chọn');
  assert.ok(!worker.includes("'Bearer ' + env.MEOAI_API_KEY"), 'worker còn dùng khóa máy chủ trực tiếp');

  // 8. Chat AI: gợi ý sửa nhanh, chat trực tiếp để sửa, stream tự giãn không khóa cuộn.
  assert.ok(/id="aiGoiY"/.test(html) && /data-ai-sua="/.test(html), 'trang /ai thiếu nút gợi ý sửa nhanh');
  assert.ok(/function aiGui\(\)/.test(html) && /chayAI\('revise', msg\)/.test(html), 'chưa chat trực tiếp để sửa kịch bản');
  assert.ok(/aiBamDay/.test(html) && /function aiCuonDay\(\)/.test(html) && /overflow-anchor:none/.test(html), 'chưa giữ vị trí cuộn khi người dùng kéo lên');
  assert.ok(/addEventListener\('touchmove'/.test(html) && /addEventListener\('wheel'/.test(html), 'thiếu nhận diện cuộn tay/chuột để ngừng bám đáy');
  assert.ok(/requestAnimationFrame\(veNgay\)/.test(html) && !/setTimeout\(veNgay/.test(html), 'stream chưa dùng khung hình mượt');
  assert.ok(/function aiVua\(reset\)/.test(html), 'thiếu aiVua');
  assert.ok(/ta\.value = full; aiVua\(\); aiCuonDay\(\)/.test(html) && !/ta\.scrollTop\s*=\s*ta\.scrollHeight/.test(html), 'stream còn tự cuộn textarea');
  assert.ok(/aiVuaO\(\)/.test(html), 'chưa tự giãn ô nhập');

  console.log('OK: SSE chia nhỏ, \\r\\n, [DONE], JSON thường, lỗi HTTP/luồng, hủy giữa luồng, nhịp giữ kết nối, tab AI + cài đặt URL/token/model/suy luận/anime, chat sửa trực tiếp');
})().catch(e => { console.error(e); process.exit(1); });
