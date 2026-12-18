/* Chạy thử giao diện bằng jsdom: chơi chung một máy, luyện với máy, và hai "điện thoại" dùng chung một bàn giả lập. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace('<script src="glass/glass.js"></script>', () => '<script>' + fs.readFileSync(path.join(root, 'glass/glass.js'), 'utf8') + '</script>')
  .replace('<link rel="stylesheet" href="glass/glass.css">', '')
  .replace('<script src="src/poker.js"></script>', () => '<script>' + fs.readFileSync(path.join(root, 'src/poker.js'), 'utf8') + '</script>')
  .replace('<script src="src/coach.js"></script>', () => '<script>' + fs.readFileSync(path.join(root, 'src/coach.js'), 'utf8') + '</script>')
  .replace('<script src="src/link.js"></script>', () => '<script>' + fs.readFileSync(path.join(root, 'src/link.js'), 'utf8') + '</script>')
  .replace(/<link[^>]+fonts[^>]+>/g, '');

const opened = [];
test.after(() => opened.forEach(w => w.close()));
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* Bàn chung giả lập: hai cửa sổ cùng đọc/ghi một tài liệu. */
function fakeServer() {
  const docs = {}, subs = {};
  const snap = p => ({ exists: p in docs, data: () => JSON.parse(JSON.stringify(docs[p])), metadata: { fromCache: false } });
  return {
    docs,
    claudeFor(uid, name) {
      return {
        use: async n => {
          if (n === 'db') return {
            doc: p => ({
              onSnapshot(fn) { (subs[p] = subs[p] || []).push(fn); setTimeout(() => fn(snap(p)), 5); return () => {}; },
              async set(d) { docs[p] = JSON.parse(JSON.stringify(d)); for (const f of subs[p] || []) setTimeout(() => f(snap(p)), 5); }
            })
          };
          if (n === 'user') return { id: async () => uid, profiles: async ids => Object.fromEntries(ids.map(i => [i, { name: i === 'u1' ? 'Lê Văn Một' : 'Trần Thị Hai' }])) };
          return null;
        }
      };
    }
  };
}

function open(claude, opts) {
  opts = opts || {};
  const errors = [];
  // Bảng kiểu của kính dùng cú pháp CSS mới mà jsdom không đọc được: bỏ qua đúng thông báo đó.
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', e => { if (!/Could not parse CSS stylesheet/.test(e.message)) errors.push(e.message); });
  const dom = new JSDOM(html, {
    virtualConsole, runScripts: 'dangerously', pretendToBeVisual: true, url: opts.url || 'https://example.test/',
    beforeParse(w) {
      if (claude) w.claude = claude;
      if (opts.rtc) {
        w.RTCPeerConnection = opts.rtc;
        for (const k of ['Blob', 'Response', 'CompressionStream', 'DecompressionStream', 'TextEncoder', 'TextDecoder']) w[k] = globalThis[k];
      }
      w.scrollTo = () => {};
      // jsdom không có những API trình duyệt này; các nút kính cần chúng (không có WebGL thì kính hiện kiểu CSS thường).
      w.performance.getEntriesByType = () => [];
      w.HTMLCanvasElement.prototype.getContext = () => null;
      w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
      w.Element.prototype.getAnimations = () => [];
      w.Element.prototype.scrollIntoView = () => {};
      w.matchMedia = q => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
      w.addEventListener('error', e => errors.push(e.message));
    }
  });
  const w = dom.window, d = w.document;
  opened.push(w);
  const btn = text => [...d.querySelectorAll('button')].find(b => !b.closest('.hide') && (b.getAttribute('aria-label') || b.textContent).trim().startsWith(text));
  const click = text => { const b = btn(text); assert.ok(b, 'không thấy nút ' + text); b.click(); };
  return { w, d, errors, btn, click, text: id => d.getElementById(id).textContent };
}

async function playOut(page, pick, tries) {
  for (let i = 0; i < (tries || 120); i++) {
    await sleep(60);
    if (!page.d.getElementById('result').classList.contains('hide')) return;
    const acts = [...page.d.querySelectorAll('#actions button')];
    if (!acts.length) continue;
    (pick ? pick(acts) : acts.find(b => /Xem bài|Theo/.test(b.textContent))).click();
  }
  throw new Error('ván không kết thúc: ' + page.text('msg') + ' | ' + [...page.d.querySelectorAll('#actions button')].map(b => b.textContent).join(',') + ' | errors ' + page.errors.join(';').slice(0, 300));
}

test('chơi chung một máy: che bài khi đổi lượt, đi hết một ván', async () => {
  const p = open(null);
  await sleep(30);
  p.click('Bắt đầu chơi chung');
  p.click('Chia bài');
  const cover = p.d.getElementById('cover');
  assert.ok(!cover.classList.contains('hide'), 'phải che bài trước khi xem');
  assert.match(cover.textContent, /Đưa máy cho Anh/);
  assert.equal(p.d.querySelectorAll('#me .card:not(.back):not(.slot)').length, 0);
  p.click('Tôi là Anh');
  assert.ok(cover.classList.contains('hide'));
  assert.equal(p.d.querySelectorAll('#me .card:not(.back)').length, 2, 'thấy 2 lá của mình');
  assert.equal(p.d.querySelectorAll('#opps .card.back').length, 2, 'bài đối thủ úp');
  await sleep(400);
  assert.equal(p.d.getElementById('coach'), null, 'gợi ý gọn trong nút, chưa mở');
  p.click('Gợi ý');
  await sleep(50);
  assert.match(p.text('coach'), /Bài của bạn: /);
  assert.match(p.text('coach'), /Gợi ý: /);
  assert.match(p.text('coach'), /Bỏ bài/, 'giải thích các nước đi nằm trong nút Gợi ý');
  p.click('Đóng');
  assert.ok(p.d.querySelector('#actions .suggest'), 'nút gợi ý được tô viền');
  p.click('Theo 10');
  assert.match(cover.textContent, /Đưa máy cho Em/);
  p.click('Tôi là Em');
  p.click('Xem bài');
  assert.equal(p.text('street'), 'Flop: 3 lá chung');
  assert.equal(p.d.querySelectorAll('#board .card:not(.slot)').length, 3);
  // Đi tiếp bằng xem bài cho tới hết.
  for (let i = 0; i < 6; i++) {
    if (!cover.classList.contains('hide')) cover.querySelector('button').click();
    p.click('Xem bài');
  }
  assert.ok(!p.d.getElementById('result').classList.contains('hide'));
  assert.match(p.text('result'), /thắng|Hoà/);
  assert.equal(p.d.querySelectorAll('#opps .card.back').length, 0, 'lật bài khi kết thúc');
  assert.deepEqual(p.errors, []);
});

test('luyện với máy: máy tự đi, chơi được nhiều ván', async () => {
  const p = open(null);
  await sleep(30);
  p.click('Luyện ngay');
  p.click('Chia bài');
  for (let h = 0; h < 3; h++) {
    await playOut(p, acts => acts.find(b => /Xem bài|Theo/.test(b.textContent)));
    const next = (p.btn('Chia ván tiếp') || (p.click('Nạp 1.000 chip'), p.btn('Chia ván tiếp')));
    next.click();
    await sleep(1100);
  }
  p.click('Diễn biến ván này');
  await sleep(50);
  assert.ok(p.d.getElementById('log').children.length >= 2);
  assert.deepEqual(p.errors, []);
});

test('nạp chip: bấm nạp giữa hai ván, chip tăng, thắng thua thật giữ nguyên', async () => {
  const p = open(null);
  await sleep(30);
  p.click('Luyện ngay');
  p.click('Chia bài');
  await playOut(p, acts => acts.find(b => /Xem bài|Theo/.test(b.textContent)));
  const chips = () => Number(p.d.querySelector('#me .who span').textContent.replace(/\D/g, ''));
  const before = chips(), net = p.text('net-0');
  p.click('Nạp 1.000 chip');
  p.click('Nạp 1.000 chip');
  assert.equal(chips(), before + 2000);
  assert.equal(p.text('net-0').split(' ·')[0], net.split(' ·')[0], 'thắng thua thật không đổi khi nạp');
  assert.match(p.text('net-0'), /nạp 2\.000/);
  assert.ok(p.btn('Chia ván tiếp'), 'nạp xong vẫn chia ván tiếp được');
  assert.deepEqual(p.errors, []);
});

test('mượt trên điện thoại: chỉ vẽ lại nút kính khi chúng đổi, vòng giờ do CSS chạy', async () => {
  const p = open(null);
  await sleep(30);
  p.click('Luyện ngay');
  p.click('Chia bài');
  p.w.__glassMounts = 0; p.w.__glassRenders = 0;
  for (let h = 0; h < 3; h++) {
    await playOut(p, acts => acts.find(b => /Xem bài|Theo/.test(b.textContent)));
    const next = (p.btn('Chia ván tiếp') || (p.click('Nạp 1.000 chip'), p.btn('Chia ván tiếp')));
    next.click();
    await sleep(400);
  }
  const asked = p.w.__glassMounts, drawn = p.w.__glassRenders;
  console.log('  nút kính: trang yêu cầu vẽ ' + asked + ' lần, thật sự vẽ ' + drawn + ' lần');
  assert.ok(asked > 0 && drawn < asked * 0.6, 'bớt được ít nhất 40% lần vẽ lại (' + drawn + '/' + asked + ')');
  // Vòng giờ là SVG có animation CSS, delay âm khi vẽ lại giữa lượt.
  const ring = p.d.querySelector('.ring circle');
  if (ring) {
    assert.match(ring.style.animationDuration, /ms$/);
    assert.match(ring.style.animationDelay, /^-?\d+ms$/);
  }
  // Bố cục: hàng nút nằm trong khung đáy màn hình, lá bài có chất ở góc.
  assert.ok(p.d.querySelector('.dock #actions') && p.d.querySelector('.dock #tools'));
  assert.ok(p.d.querySelector('#board .card[data-s], #me .card[data-s]'));
  assert.deepEqual(p.errors, []);
});

test('cửa sổ tố: thanh kéo, nút nhanh và xác nhận', async () => {
  const p = open(null);
  await sleep(30);
  p.click('Luyện ngay');
  p.click('Chia bài');
  await sleep(1200);
  const raise = p.btn('Tố') || p.btn('Cược');
  if (!raise) return; // máy có thể đã tất tay
  raise.click();
  await sleep(50);
  assert.ok(p.d.getElementById('raisebox'), 'cửa sổ tố mở ra từ nút Tố');
  // Kéo (ở đây bằng phím mũi tên) chỉ vẽ lại phần thanh kéo, không vẽ lại cả cửa sổ tố hay bàn.
  const thumb = p.d.querySelector('#raisebox input');
  assert.ok(thumb, 'có thanh kéo');
  const before = p.text('raise-val');
  p.w.__raiseRenders = 0;
  for (let i = 0; i < 12; i++) thumb.dispatchEvent(new p.w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  await sleep(30);
  assert.notEqual(p.text('raise-val'), before, 'số chip đổi khi kéo');
  assert.equal(p.w.__raiseRenders, 0, 'cửa sổ tố không vẽ lại khi kéo');
  p.click('Tất tay');
  await sleep(30);
  assert.match(p.text('raise-val'), /tất tay/);
  p.click('Xác nhận');
  await sleep(50);
  assert.equal(p.d.getElementById('raisebox'), null, 'cửa sổ tố đã đóng');
  assert.ok(!p.btn('Tố') || p.d.querySelector('#felt .bet span'), 'đã tố xong');
  assert.deepEqual(p.errors, []);
});

test('học luật: đi qua đủ các bước', async () => {
  const p = open(null);
  await sleep(30);
  p.click('Học luật');
  assert.match(p.text('step-title'), /Bước 1/);
  for (let i = 0; i < 5; i++) p.click('Tiếp');
  assert.match(p.text('step-title'), /Bước 6/);
  assert.equal(p.d.querySelectorAll('#ranks .rank').length, 9);
  p.click('Ra bàn chơi');
  assert.ok(!p.d.getElementById('lobby').classList.contains('hide'));
});

test('hai điện thoại: ngồi hai ghế, chung một ván, không thấy bài nhau', async () => {
  const srv = fakeServer();
  const A = open(srv.claudeFor('u1')), B = open(srv.claudeFor('u2'));
  await sleep(80);
  assert.match(A.text('online-status'), /Ngồi vào bàn/);
  A.click('Ngồi vào bàn');
  await sleep(80);
  assert.match(B.text('seat-list'), /Một/);
  B.click('Ngồi vào bàn');
  await sleep(80);
  assert.deepEqual(srv.docs['ban/chung'].seats, ['u1', 'u2']);
  assert.match(A.text('opps'), /Hai/);
  assert.ok(!B.d.getElementById('play').classList.contains('hide'), 'B đã vào bàn');
  A.click('Chia bài');
  await sleep(80);
  const g = JSON.parse(srv.docs['ban/chung'].g);
  const aCards = g.hole[0], bCards = g.hole[1];
  const shown = page => [...page.d.querySelectorAll('#play .card:not(.back):not(.slot)')].map(e => e.getAttribute('aria-label'));
  const label = c => (c[0] === 'T' ? '10' : c[0]) + ' ' + { s: 'bích', h: 'cơ', d: 'rô', c: 'chuồn' }[c[1]];
  for (const c of aCards) assert.ok(!shown(B).includes(label(c)), 'B không được thấy bài của A');
  for (const c of bCards) assert.ok(!shown(A).includes(label(c)), 'A không được thấy bài của B');
  assert.equal(A.d.querySelectorAll('#me .card:not(.back)').length, 2);
  // Đi hết ván, mỗi bên chỉ bấm khi tới lượt mình.
  for (let i = 0; i < 20; i++) {
    await sleep(60);
    const doc = JSON.parse(srv.docs['ban/chung'].g);
    if (doc.street === 'done') break;
    const page = doc.toAct === 0 ? A : B, otherPage = doc.toAct === 0 ? B : A;
    assert.equal(otherPage.d.querySelectorAll('#actions button').length, 0, 'người không tới lượt không có nút');
    const b = [...page.d.querySelectorAll('#actions button')].find(x => /Xem bài|Theo/.test(x.textContent));
    assert.ok(b, 'người tới lượt có nút');
    b.click();
  }
  await sleep(80);
  assert.equal(JSON.parse(srv.docs['ban/chung'].g).street, 'done');
  assert.equal(A.text('pot'), B.text('pot'));
  assert.ok(!A.d.getElementById('result').classList.contains('hide'));
  assert.ok(!B.d.getElementById('result').classList.contains('hide'));
  assert.deepEqual(A.errors, []); assert.deepEqual(B.errors, []);
});

test('không có Claude: chế độ hai điện thoại báo rõ, chế độ khác vẫn dùng được', async () => {
  const p = open(null);
  await sleep(50);
  assert.match(p.text('online-status'), /chỉ chạy khi mở trang trong Claude/);
});

test('bàn 4 người luyện với 3 máy: đủ 4 ghế, máy tự đi, chơi được nhiều ván', async () => {
  const p = open(null);
  await sleep(30);
  p.d.getElementById('bots').value = '3';
  p.click('Luyện ngay');
  p.click('Chia bài');
  await sleep(50);
  assert.equal(p.d.querySelectorAll('#opps .player').length, 3, 'ba đối thủ ở trên');
  assert.ok(p.d.getElementById('opps').classList.contains('many'));
  assert.match(p.text('opps'), /Máy 1[\s\S]*Máy 2[\s\S]*Máy 3/);
  for (let h = 0; h < 3; h++) {
    await playOut(p, acts => acts.find(b => /Xem bài|Theo/.test(b.textContent)), 500);
    const next = (p.btn('Chia ván tiếp') || (p.click('Nạp 1.000 chip'), p.btn('Chia ván tiếp')));
    next.click();
    await sleep(100);
  }
  const total = [...p.d.querySelectorAll('#play .who span:nth-child(2)')].reduce((a, e) => a + Number(e.textContent.replace(/\D/g, '')), 0);
  assert.ok(total > 0);
  assert.deepEqual(p.errors, []);
});

test('chung một máy 3 người: ô tên thứ ba hiện ra, che bài khi đổi người, đi hết một ván', async () => {
  const p = open(null);
  await sleep(30);
  const cnt = p.d.getElementById('count');
  cnt.value = '3'; cnt.dispatchEvent(new p.w.Event('change'));
  assert.ok(!p.d.getElementById('nbox2').classList.contains('hide'));
  assert.ok(p.d.getElementById('nbox3').classList.contains('hide'));
  p.d.getElementById('name2').value = 'Ba';
  p.click('Bắt đầu chơi chung');
  p.click('Chia bài');
  await sleep(50);
  assert.equal(p.d.querySelectorAll('#opps .player').length, 2);
  for (let i = 0; i < 80 && p.d.getElementById('result').classList.contains('hide'); i++) {
    const cover = p.d.getElementById('cover');
    if (!cover.classList.contains('hide')) { cover.querySelector('button').click(); await sleep(20); continue; }
    assert.equal(p.d.querySelectorAll('#opps .card:not(.back):not(.slot)').length, 0, 'không thấy bài người khác');
    const b = [...p.d.querySelectorAll('#actions button')].find(x => /Xem bài|Theo/.test(x.textContent));
    if (b) b.click();
    await sleep(30);
  }
  assert.ok(!p.d.getElementById('result').classList.contains('hide'), 'ván kết thúc');
  assert.deepEqual(p.errors, []);
});

test('nối ba máy (chủ bàn ở giữa): mời hai người, mỗi người chỉ thấy bài của mình', async () => {
  let rtc;
  try { rtc = require('node-datachannel/polyfill').RTCPeerConnection; } catch (e) { return; }
  const A = open(null, { rtc });
  await sleep(50);
  A.d.getElementById('p2p-name').value = 'Một';
  A.click('Tạo bàn mới');
  const join = async (name) => {
    for (let i = 0; i < 100 && !A.d.getElementById('invite').value; i++) await sleep(50);
    const invite = A.d.getElementById('invite').value;
    A.d.getElementById('invite').value = '';
    const G = open(null, { rtc, url: invite });
    for (let i = 0; i < 100 && !G.d.getElementById('answer-out').value; i++) await sleep(50);
    G.d.getElementById('p2p-name').value = name;
    A.d.getElementById('answer-in').value = G.d.getElementById('answer-out').value;
    A.click('Kết nối');
    for (let i = 0; i < 300 && G.d.getElementById('play').classList.contains('hide'); i++) await sleep(50);
    const want = A.w.eval('peerCount()') + 1;
    for (let i = 0; i < 100 && A.w.eval('peerCount()') < want; i++) await sleep(50);
    return G;
  };
  const B = await join('Hai');
  // Chủ bàn về sảnh, mời thêm người thứ ba.
  A.w.eval("show('lobby')");
  await sleep(50);
  A.click('Mời thêm người');
  const C = await join('Ba');
  await sleep(300);
  A.w.eval("show('play')");
  await sleep(50);
  assert.match(A.text('opps'), /Hai[\s\S]*Ba/);
  assert.match(C.text('opps'), /Một[\s\S]*Hai/);
  C.click('Chia bài');
  await sleep(300);
  for (const pg of [A, B, C]) {
    assert.equal(pg.d.querySelectorAll('#me .card:not(.back):not(.slot)').length, 2, 'thấy 2 lá của mình');
    assert.equal(pg.d.querySelectorAll('#opps .card:not(.back):not(.slot)').length, 0, 'không thấy bài người khác');
  }
  // Máy khách không hề nhận bài của người khác.
  const gB = B.w.currentGame();
  assert.equal(JSON.stringify(gB.hole[0]), '["?","?"]');
  assert.equal(JSON.stringify(gB.hole[2]), '["?","?"]');
  assert.ok(!JSON.stringify(gB.hole[1]).includes('?'), 'khách có bài của mình');
  let done = false;
  for (let i = 0; i < 80 && !done; i++) {
    await sleep(120);
    done = [A, B, C].every(pg => !pg.d.getElementById('result').classList.contains('hide'));
    if (done) break;
    for (const pg of [A, B, C]) {
      const b = [...pg.d.querySelectorAll('#actions button')].find(x => /Xem bài|Theo/.test(x.textContent));
      if (b) { b.click(); break; }
    }
  }
  assert.ok(done, 'ván kết thúc ở cả ba máy');
  assert.equal(A.text('pot'), C.text('pot'));
  const sum = pg => pg.w.currentGame().stacks.reduce((a, b) => a + b, 0);
  assert.equal(sum(A), 3000);
  assert.equal(sum(B), 3000);
  for (const pg of [A, B, C]) assert.deepEqual(pg.errors, []);
  for (const pg of [A, B, C]) pg.w.close();
});

test('nối thẳng hai máy (WebRTC thật qua máy giả lập): mời, trả lời, chơi hết ván, khách không nhận bài của chủ bàn', async () => {
  let rtc;
  try { rtc = require('node-datachannel/polyfill').RTCPeerConnection; } catch (e) { return; } // thiếu thư viện thì bỏ qua
  const A = open(null, { rtc });
  await sleep(50);
  A.d.getElementById('p2p-name').value = 'Một';
  A.click('Tạo bàn mới');
  for (let i = 0; i < 100 && !A.d.getElementById('invite').value; i++) await sleep(50);
  const invite = A.d.getElementById('invite').value;
  assert.match(invite, /#join=z/);
  const B = open(null, { rtc, url: invite });
  for (let i = 0; i < 100 && !B.d.getElementById('answer-out').value; i++) await sleep(50);
  B.d.getElementById('p2p-name').value = 'Hai';
  A.d.getElementById('answer-in').value = 'Mã của mình nè: ' + B.d.getElementById('answer-out').value;
  A.click('Kết nối');
  const inPlay = pg => !pg.d.getElementById('play').classList.contains('hide');
  for (let i = 0; i < 300 && !(inPlay(A) && inPlay(B)); i++) await sleep(50);
  assert.ok(!A.d.getElementById('play').classList.contains('hide'), 'chủ bàn vào bàn');
  assert.ok(!B.d.getElementById('play').classList.contains('hide'), 'khách vào bàn');
  await sleep(100);
  assert.match(A.text('opps'), /Hai/);
  assert.match(B.text('opps'), /Một/);
  B.click('Chia bài'); // khách nhờ chủ bàn chia
  await sleep(200);
  assert.equal(A.d.querySelectorAll('#me .card:not(.back):not(.slot)').length, 2);
  assert.equal(B.d.querySelectorAll('#me .card:not(.back):not(.slot)').length, 2);
  assert.equal(B.d.querySelectorAll('#opps .card.back').length, 2);
  const aCards = [...A.d.querySelectorAll('#me .card')].map(e => e.getAttribute('aria-label'));
  const seenByB = () => [...B.d.querySelectorAll('#play .card:not(.back):not(.slot)')].map(e => e.getAttribute('aria-label'));
  let done = false;
  for (let i = 0; i < 40 && !done; i++) {
    await sleep(120);
    done = !A.d.getElementById('result').classList.contains('hide') && !B.d.getElementById('result').classList.contains('hide');
    if (done) break;
    const showdownSoon = false;
    if (!showdownSoon) for (const c of aCards) assert.ok(!seenByB().includes(c) || !B.d.getElementById('result').classList.contains('hide'), 'khách không thấy bài chủ bàn trước khi lật');
    for (const page of [A, B]) {
      const b = [...page.d.querySelectorAll('#actions button')].find(x => /Xem bài|Theo/.test(x.textContent));
      if (b) { b.click(); break; }
    }
  }
  assert.ok(done, 'ván kết thúc ở cả hai máy');
  assert.equal(A.text('pot'), B.text('pot'));
  B.click('Biểu cảm');
  await sleep(50);
  B.click('Gửi biểu cảm 😂');
  await sleep(200);
  assert.equal(A.text('bub-1'), '😂');
  assert.deepEqual(A.errors, []); assert.deepEqual(B.errors, []);
  for (const p of [A, B]) p.w.close();
});

test('trong Claude: chế độ nối thẳng chỉ đường sang bản web', async () => {
  const srv = fakeServer();
  const p = open(srv.claudeFor('u1'));
  await sleep(50);
  assert.ok(!p.d.getElementById('p2p-off').classList.contains('hide'));
  assert.match(p.text('web-link'), /github\.io/);
  assert.ok(!p.d.getElementById('claude-panel').classList.contains('hide'));
});
