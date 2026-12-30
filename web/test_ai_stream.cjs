// Kiểm tra bộ đọc SSE của nút "Viết kịch bản bằng AI" (trích thẳng từ web/src/anime.html).
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, 'src', 'anime.html'), 'utf8');
const body = html.match(/async function aiStream[\s\S]*?(?=\nfunction aiKhoa)/);
assert.ok(body, 'không tìm thấy aiStream trong anime.html');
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

  console.log('OK: SSE chia nhỏ, \\r\\n, [DONE], JSON thường, lỗi HTTP/luồng, hủy giữa luồng, nhịp giữ kết nối');
})().catch(e => { console.error(e); process.exit(1); });
