/* Poker Đôi: luật Texas Hold'em hai người (heads-up), chip ảo.
   Chạy được cả trong trình duyệt (window.Poker) lẫn Node (require). */
(function (root) {
  'use strict';

  const RANKS = '23456789TJQKA';
  const SUITS = 'shdc';
  const CATEGORY = ['Mậu thầu', 'Một đôi', 'Hai đôi (thú)', 'Bộ ba (sám)', 'Sảnh',
    'Thùng', 'Cù lũ', 'Tứ quý', 'Thùng phá sảnh'];
  const RANK_NAME = { 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
    11: 'J', 12: 'Q', 13: 'K', 14: 'A' };

  function defaultRng() {
    const c = (typeof globalThis !== 'undefined') && globalThis.crypto;
    if (c && c.getRandomValues) {
      const a = new Uint32Array(1);
      c.getRandomValues(a);
      return a[0] / 4294967296;
    }
    return Math.random();
  }

  function newDeck() {
    const d = [];
    for (const s of SUITS) for (const r of RANKS) d.push(r + s);
    return d;
  }

  function shuffle(deck, rng) {
    rng = rng || defaultRng;
    const a = deck.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  const rankValue = c => RANKS.indexOf(c[0]) + 2;

  /* Chấm 5 lá: trả về mảng điểm [nhóm, các lá quyết định...] để so từ trái sang phải. */
  function eval5(cards) {
    const vals = cards.map(rankValue).sort((a, b) => b - a);
    const flush = cards.every(c => c[1] === cards[0][1]);
    const uniq = [...new Set(vals)];
    let straightHigh = 0;
    if (uniq.length === 5) {
      if (vals[0] - vals[4] === 4) straightHigh = vals[0];
      else if (vals[0] === 14 && vals[1] === 5) straightHigh = 5; // A-2-3-4-5
    }
    const counts = {};
    vals.forEach(v => { counts[v] = (counts[v] || 0) + 1; });
    const g = Object.keys(counts).map(v => [counts[v], +v])
      .sort((a, b) => b[0] - a[0] || b[1] - a[1]);
    if (straightHigh && flush) return [8, straightHigh];
    if (g[0][0] === 4) return [7, g[0][1], g[1][1]];
    if (g[0][0] === 3 && g[1][0] === 2) return [6, g[0][1], g[1][1]];
    if (flush) return [5].concat(vals);
    if (straightHigh) return [4, straightHigh];
    if (g[0][0] === 3) return [3, g[0][1]].concat(g.slice(1).map(x => x[1]));
    if (g[0][0] === 2 && g[1][0] === 2) return [2, g[0][1], g[1][1], g[2][1]];
    if (g[0][0] === 2) return [1, g[0][1]].concat(g.slice(1).map(x => x[1]));
    return [0].concat(vals);
  }

  function compareScores(a, b) {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const d = (a[i] || 0) - (b[i] || 0);
      if (d) return d > 0 ? 1 : -1;
    }
    return 0;
  }

  function combos(arr, k) {
    const out = [];
    (function rec(start, pick) {
      if (pick.length === k) { out.push(pick.slice()); return; }
      for (let i = start; i < arr.length; i++) { pick.push(arr[i]); rec(i + 1, pick); pick.pop(); }
    })(0, []);
    return out;
  }

  const COMBO_CACHE = {};
  /* Tay bài tốt nhất từ 5 đến 7 lá. */
  function bestHand(cards) {
    let best = null;
    const idx = COMBO_CACHE[cards.length] || (COMBO_CACHE[cards.length] = combos(cards.map((_, i) => i), 5));
    for (const pick of idx) {
      const five = pick.map(i => cards[i]);
      const score = eval5(five);
      if (!best || compareScores(score, best.score) > 0) best = { score, cards: five };
    }
    best.name = describeScore(best.score);
    best.category = best.score[0];
    return best;
  }

  function describeScore(s) {
    const n = v => RANK_NAME[v];
    switch (s[0]) {
      case 8: return s[1] === 14 ? 'Thùng phá sảnh lớn' : 'Thùng phá sảnh đến ' + n(s[1]);
      case 7: return 'Tứ quý ' + n(s[1]);
      case 6: return 'Cù lũ (ba lá ' + n(s[1]) + ', đôi ' + n(s[2]) + ')';
      case 5: return 'Thùng, cao nhất ' + n(s[1]);
      case 4: return 'Sảnh đến ' + n(s[1]);
      case 3: return 'Bộ ba (sám) ' + n(s[1]);
      case 2: return 'Hai đôi (thú) ' + n(s[1]) + ' và ' + n(s[2]);
      case 1: return 'Một đôi ' + n(s[1]);
      default: return 'Mậu thầu, cao nhất ' + n(s[1]);
    }
  }

  /* ---------- Ván bài ---------- */

  function newMatch(opts) {
    opts = opts || {};
    const start = opts.stack || 1000;
    const n = Math.max(2, Math.min(4, opts.seats || 2));
    const arr = v => Array.from({ length: n }, () => v);
    return {
      v: 0, handNo: 0, sb: opts.sb || 10, bb: opts.bb || 20, n,
      stacks: arr(start), startStack: start, dealer: n - 1,
      street: 'idle', deck: [], hole: arr(null).map(() => []), board: [],
      bets: arr(0), committed: arr(0), acted: arr(false), folded: arr(false), inHand: arr(false),
      lastRaise: 0, toAct: null, result: null, log: [], winner: null, added: arr(0)
    };
  }

  /* Nạp thêm chip ảo cho một ghế, chỉ giữa hai ván. Không giới hạn số lần.
     added giữ tổng đã nạp để biết ai đang thắng thật. */
  const TOPUP = 1000;
  function topUp(m, seat, amount) {
    if (!(seat >= 0 && seat < seats(m))) throw new Error('Ghế không hợp lệ');
    if (m.street !== 'idle' && m.street !== 'done') throw new Error('Chỉ nạp chip giữa hai ván');
    const a = Math.floor(amount || TOPUP);
    if (!(a > 0) || a > 1e6) throw new Error('Số chip nạp không hợp lệ');
    const s = clone(m);
    s.added = s.added ? s.added.slice() : s.stacks.map(() => 0);
    s.stacks[seat] += a; s.added[seat] += a;
    s.v = (s.v || 0) + 1;
    s.winner = matchWinner(s);
    return s;
  }
  /* Thêm một ghế mới (người vào sau), chỉ giữa hai ván. Chip của những người đang chơi giữ nguyên. */
  function addSeat(m) {
    if (m.street !== 'idle' && m.street !== 'done') throw new Error('Chỉ thêm người giữa hai ván');
    if (seats(m) >= 4) throw new Error('Bàn tối đa 4 người');
    const s = clone(m);
    s.n = seats(m) + 1;
    s.stacks.push(s.startStack); s.added = (s.added || s.stacks.slice(0, -1).map(() => 0)).concat(0);
    s.hole.push([]); s.bets.push(0); s.committed.push(0); s.acted.push(false);
    s.folded = (Array.isArray(s.folded) ? s.folded : s.stacks.slice(0, -1).map(() => false)).concat(false);
    s.inHand = (s.inHand || s.stacks.slice(0, -1).map(() => false)).concat(false);
    s.v = (s.v || 0) + 1;
    s.winner = matchWinner(s);
    return s;
  }
  /* Thắng thua thật của một ghế: chip đang có và đang cược, trừ chip ban đầu và chip đã nạp. */
  function net(m, seat) {
    return m.stacks[seat] + (m.street === 'done' ? 0 : m.committed[seat]) - m.startStack - ((m.added || [])[seat] || 0);
  }

  const clone = o => JSON.parse(JSON.stringify(o));
  const seats = s => s.n || s.stacks.length;
  const pot = s => s.committed.reduce((a, b) => a + b, 0);
  const maxBet = s => Math.max(...s.bets);
  /* Ghế kế tiếp theo chiều kim đồng hồ thoả điều kiện. */
  function nextSeat(s, from, ok) {
    const n = seats(s);
    for (let k = 1; k <= n; k++) { const p = (from + k) % n; if (ok(p)) return p; }
    return null;
  }
  const live = (s, p) => s.inHand[p] && !s.folded[p];          // còn trong ván
  const canMove = (s, p) => live(s, p) && s.stacks[p] > 0;     // còn trong ván và chưa tất tay
  const liveCount = s => s.stacks.filter((_, p) => live(s, p)).length;
  /* Người duy nhất còn chip thì "thắng cả trận" cho tới khi có người nạp thêm. */
  function matchWinner(s) {
    const rich = s.stacks.map((c, p) => c > 0 ? p : -1).filter(p => p >= 0);
    return rich.length === 1 ? rich[0] : null;
  }

  function put(s, p, amt) {
    const a = Math.min(amt, s.stacks[p]);
    s.stacks[p] -= a; s.bets[p] += a; s.committed[p] += a;
    return a;
  }

  function needsAction(s, p) {
    if (!canMove(s, p)) return false;
    const top = maxBet(s);
    // Mọi người khác đều đã tất tay hoặc bỏ bài và mình đã đủ cược: không cần đi nữa.
    const others = s.stacks.some((_, q) => q !== p && canMove(s, q));
    if (!others && s.bets[p] >= top) return false;
    return !s.acted[p] || s.bets[p] < top;
  }

  function startHand(m, rng) {
    if (matchWinner(m) !== null || m.stacks.every(c => c <= 0)) throw new Error('Cần ít nhất hai người còn chip');
    const s = clone(m);
    const n = seats(s);
    if (!s.n) s.n = n;
    const arr = v => Array.from({ length: n }, () => v);
    s.handNo += 1;
    s.inHand = s.stacks.map(c => c > 0);
    s.folded = arr(false);
    s.dealer = nextSeat(s, s.dealer, p => s.inHand[p]);
    s.deck = shuffle(newDeck(), rng);
    s.hole = arr(null).map(() => []);
    const players = s.inHand.filter(Boolean).length;
    // Hai người: nhà cái đặt mù nhỏ. Từ ba người: hai ghế sau nhà cái đặt mù nhỏ và mù lớn.
    const sbSeat = players === 2 ? s.dealer : nextSeat(s, s.dealer, p => s.inHand[p]);
    const bbSeat = nextSeat(s, sbSeat, p => s.inHand[p]);
    // Chia lần lượt từ ghế sau nhà cái.
    for (let i = 0; i < 2; i++) {
      let p = s.dealer;
      for (let k = 0; k < players; k++) { p = nextSeat(s, p, q => s.inHand[q]); s.hole[p].push(s.deck.pop()); }
    }
    s.board = []; s.bets = arr(0); s.committed = arr(0); s.acted = arr(false);
    s.result = null; s.log = []; s.winner = null;
    s.street = 'preflop';
    s.sbSeat = sbSeat; s.bbSeat = bbSeat;
    const sbPaid = put(s, sbSeat, s.sb), bbPaid = put(s, bbSeat, s.bb);
    s.log.push({ seat: sbSeat, text: 'đặt mù nhỏ ' + sbPaid });
    s.log.push({ seat: bbSeat, text: 'đặt mù lớn ' + bbPaid });
    s.lastRaise = s.bb;
    s.v = (m.v || 0) + 1;
    return progress(s, bbSeat);
  }

  function legalActions(s) {
    if (s.toAct === null || s.street === 'done') return null;
    const p = s.toAct;
    const top = maxBet(s);
    const toCall = top - s.bets[p];
    const callAmt = Math.min(toCall, s.stacks[p]);
    const myMax = s.bets[p] + s.stacks[p];
    // Tố tối đa bằng toàn bộ chip mình đang có, không chặn ở 1.000.
    // Phần không ai theo nổi được trả lại khi hết ván.
    let othersCanAct = false;
    s.stacks.forEach((c, q) => { if (q !== p && live(s, q) && c > 0) othersCanAct = true; });
    const cap = myMax;
    const canRaise = othersCanAct && cap > top;
    let minTo = top === 0 ? s.bb : top + s.lastRaise;
    const maxTo = cap;
    if (canRaise && minTo > maxTo) minTo = maxTo; // chỉ còn tất tay
    return {
      seat: p, toCall, callAmt, canCheck: toCall === 0, canCall: toCall > 0,
      canRaise, minTo, maxTo, isBet: top === 0, pot: pot(s), opponents: liveCount(s) - 1
    };
  }

  function act(m, action, rng) {
    const s = clone(m);
    if (!s.inHand) s.inHand = s.stacks.map(() => true);
    if (!Array.isArray(s.folded)) s.folded = s.stacks.map(() => false);
    const L = legalActions(s);
    if (!L) throw new Error('Không có ai cần đi');
    const p = L.seat;
    const t = action.type;
    if (t === 'fold') {
      s.folded[p] = true;
      s.acted[p] = true;
      s.log.push({ seat: p, text: 'bỏ bài' });
      s.v = (m.v || 0) + 1;
      if (liveCount(s) === 1) return finish(s);
      return progress(s, p);
    }
    if (t === 'check') {
      if (!L.canCheck) throw new Error('Không thể xem bài khi đang có cược');
      s.acted[p] = true;
      s.log.push({ seat: p, text: 'xem bài (check)' });
    } else if (t === 'call') {
      if (!L.canCall) throw new Error('Không có gì để theo');
      const a = put(s, p, L.callAmt);
      s.acted[p] = true;
      s.log.push({ seat: p, text: s.stacks[p] === 0 ? 'theo ' + a + ' (tất tay)' : 'theo ' + a });
    } else if (t === 'raise') {
      if (!L.canRaise) throw new Error('Không thể tố lúc này');
      let to = Math.round(Number(action.to));
      if (!isFinite(to)) to = L.minTo;
      to = Math.max(L.minTo, Math.min(L.maxTo, to));
      const top = maxBet(s);
      put(s, p, to - s.bets[p]);
      if (to - top >= s.lastRaise) s.lastRaise = to - top;
      // Ai còn đi được thì phải trả lời lần tố này.
      s.acted = s.acted.map((a, q) => q === p);
      const allIn = s.stacks[p] === 0;
      s.log.push({ seat: p, text: (L.isBet ? 'cược ' : 'tố lên ') + to + (allIn ? ' (tất tay)' : '') });
    } else {
      throw new Error('Nước đi không hợp lệ');
    }
    s.v = (m.v || 0) + 1;
    return progress(s, p);
  }

  const STREET_NEXT = { preflop: 'flop', flop: 'turn', turn: 'river' };

  function dealStreet(s) {
    const n = s.street === 'preflop' ? 3 : 1;
    s.deck.pop(); // đốt một lá như ngoài đời
    for (let i = 0; i < n; i++) s.board.push(s.deck.pop());
    s.street = STREET_NEXT[s.street];
  }

  /* Sau nước đi của ghế from: tìm người đi tiếp, hoặc sang vòng mới. */
  function progress(s, from) {
    const next = nextSeat(s, from, p => needsAction(s, p));
    if (next !== null) { s.toAct = next; return s; }
    // Vòng cược xong. Không còn quá một người đi được: lật hết bài.
    const movers = s.stacks.filter((_, p) => canMove(s, p)).length;
    if (movers <= 1) {
      while (s.board.length < 5) dealStreet(s);
      return finish(s);
    }
    if (s.street === 'river') return finish(s);
    dealStreet(s);
    const n = seats(s);
    s.bets = Array.from({ length: n }, () => 0);
    s.acted = Array.from({ length: n }, () => false);
    s.lastRaise = s.bb;
    // Sau flop người ngồi sau nhà cái đi trước.
    s.toAct = nextSeat(s, s.dealer, p => needsAction(s, p));
    return s;
  }

  /* Chia pot thành pot chính và các pot phụ theo số chip từng người đã bỏ vào. */
  function buildPots(s) {
    const n = seats(s);
    const levels = [...new Set(s.committed.filter(c => c > 0))].sort((a, b) => a - b);
    const pots = [];
    let prev = 0;
    for (const lv of levels) {
      let amount = 0;
      for (let p = 0; p < n; p++) amount += Math.max(0, Math.min(s.committed[p], lv) - prev);
      const eligible = [];
      for (let p = 0; p < n; p++) if (live(s, p) && s.committed[p] >= lv) eligible.push(p);
      prev = lv;
      if (!amount) continue;
      const last = pots[pots.length - 1];
      if (last && last.eligible.join() === eligible.join()) last.amount += amount;
      else if (!eligible.length && last) last.amount += amount;
      else pots.push({ amount, eligible });
    }
    return pots;
  }

  function finish(s) {
    s.toAct = null;
    const n = seats(s);
    const total = pot(s);
    const won = Array.from({ length: n }, () => 0);
    const order = [];
    for (let k = 1; k <= n; k++) order.push((s.dealer + k) % n); // chip lẻ cho người gần nhà cái nhất
    const showdown = liveCount(s) > 1;
    const hands = s.hole.map((h, p) => showdown && live(s, p) ? bestHand(h.concat(s.board)) : null);
    const pots = buildPots(s).map(pt => {
      let winners;
      if (pt.eligible.length === 1) winners = pt.eligible.slice();
      else {
        let best = null;
        winners = [];
        for (const p of pt.eligible) {
          const c = best === null ? 1 : compareScores(hands[p].score, hands[best].score);
          if (c > 0) { best = p; winners = [p]; } else if (c === 0) winners.push(p);
        }
      }
      const share = Math.floor(pt.amount / winners.length);
      winners.forEach(w => { won[w] += share; });
      let odd = pt.amount - share * winners.length;
      for (const p of order) if (odd > 0 && winners.includes(p)) { won[p] += 1; odd -= 1; }
      return { amount: pt.amount, eligible: pt.eligible, winners };
    });
    // Phần cược không ai theo (pot chỉ một người tham gia) được trả lại.
    const refund = Array.from({ length: n }, () => 0);
    pots.forEach(pt => { if (pt.eligible.length === 1) refund[pt.eligible[0]] += pt.amount; });
    const contested = pots.filter(pt => pt.eligible.length > 1);
    const winners = [...new Set((contested.length ? contested : pots).flatMap(pt => pt.winners))].sort((a, b) => a - b);
    if (!showdown) {
      const w = s.stacks.findIndex((_, p) => live(s, p));
      s.result = { type: 'fold', winners: [w], won, pot: total, refund, pots };
    } else {
      s.result = { type: 'showdown', winners, won, pot: total, refund, pots,
        hands: hands.map(h => h ? { name: h.name, cards: h.cards, category: h.category } : null) };
    }
    for (let p = 0; p < n; p++) s.stacks[p] += won[p];
    s.bets = Array.from({ length: n }, () => 0);
    s.street = 'done';
    s.winner = matchWinner(s);
    return s;
  }

  const API = {
    RANKS, SUITS, CATEGORY, RANK_NAME, newDeck, shuffle, eval5, compareScores, bestHand,
    describeScore, newMatch, addSeat, topUp, net, TOPUP, startHand, legalActions, act, pot, maxBet, buildPots, nextSeat, rankValue, defaultRng
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.Poker = API;
})(typeof self !== 'undefined' ? self : this);
