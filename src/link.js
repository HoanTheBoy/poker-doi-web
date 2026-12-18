/* Nối thẳng hai máy bằng WebRTC, không cần máy chủ trung gian.
   Hai người tự trao mã kết nối cho nhau (qua tin nhắn). Chỉ dùng máy STUN công cộng
   của Google để mỗi máy biết địa chỉ mạng của mình; nội dung ván bài đi thẳng giữa hai máy. */
(function (root) {
  'use strict';
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }];

  function b64u(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64u(str) {
    const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  /* Nén mô tả kết nối cho mã ngắn hơn (z = đã nén, r = không nén). */
  async function pack(text) {
    if (typeof CompressionStream !== 'undefined') {
      const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      return 'z' + b64u(new Uint8Array(await new Response(stream).arrayBuffer()));
    }
    return 'r' + b64u(new TextEncoder().encode(text));
  }
  async function unpack(code) {
    code = cleanCode(code);
    const kind = code[0], bytes = unb64u(code.slice(1));
    if (kind === 'z') {
      if (typeof DecompressionStream === 'undefined') throw new Error('Trình duyệt này quá cũ để đọc mã');
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return await new Response(stream).text();
    }
    if (kind === 'r') return new TextDecoder().decode(bytes);
    throw new Error('Mã không đúng');
  }
  /* Nhận cả link mời lẫn mã trần, bỏ khoảng trắng và chữ thừa. */
  function cleanCode(input) {
    let s = String(input || '').trim();
    const i = s.indexOf('#join=');
    if (i >= 0) s = s.slice(i + 6);
    s = s.replace(/\s+/g, '');
    const m = s.match(/[zr][A-Za-z0-9_-]{20,}/);
    if (!m) throw new Error('Mã không đúng, hãy dán lại toàn bộ mã');
    return m[0];
  }

  function waitIce(pc, ms) {
    return new Promise(resolve => {
      if (pc.iceGatheringState === 'complete') return resolve();
      const done = () => { clearTimeout(t); resolve(); };
      const t = setTimeout(done, ms || 4000);
      pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') done(); });
    });
  }

  function RTC() {
    const C = root.RTCPeerConnection || globalThis.RTCPeerConnection;
    if (!C) throw new Error('Trình duyệt này không hỗ trợ nối thẳng hai máy');
    return new C({ iceServers: ICE });
  }

  /* Người tạo bàn: tạo mã mời, sau đó nhận mã trả lời. */
  async function host() {
    const pc = RTC();
    const channel = pc.createDataChannel('poker', { ordered: true });
    await pc.setLocalDescription(await pc.createOffer());
    await waitIce(pc);
    const code = await pack(pc.localDescription.sdp);
    return {
      pc, channel, code,
      async accept(answer) { await pc.setRemoteDescription({ type: 'answer', sdp: await unpack(answer) }); }
    };
  }

  /* Người được mời: đọc mã mời, tạo mã trả lời. */
  async function join(invite) {
    const pc = RTC();
    const channel = new Promise(resolve => { pc.ondatachannel = e => resolve(e.channel); });
    await pc.setRemoteDescription({ type: 'offer', sdp: await unpack(invite) });
    await pc.setLocalDescription(await pc.createAnswer());
    await waitIce(pc);
    return { pc, channel, code: await pack(pc.localDescription.sdp) };
  }

  /* Ván bài người kia được thấy: không có bộ bài, bài của mình bị úp trừ khi lật bài. */
  function viewFor(g, seat) {
    if (!g) return null;
    const c = JSON.parse(JSON.stringify(g));
    c.deck = [];
    // Chỉ thấy bài của chính mình; bài người khác chỉ hiện khi họ lật bài cuối ván.
    const shown = p => p === seat || (c.street === 'done' && c.result && c.result.type === 'showdown' && c.result.hands && c.result.hands[p]);
    c.hole = c.hole.map((h, p) => shown(p) ? h : h.map(() => '?'));
    return c;
  }

  const API = { pack, unpack, cleanCode, host, join, viewFor, ICE };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.Link = API;
})(typeof self !== 'undefined' ? self : this);
