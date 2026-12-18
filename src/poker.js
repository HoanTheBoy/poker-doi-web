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
    return {
      v: 0, handNo: 0, sb: opts.sb || 10, bb: opts.bb || 20,
      stacks: [start, start], startStack: start, dealer: 1,
      street: 'idle', deck: [], hole: [[], []], board: [],
      bets: [0, 0], committed: [0, 0], acted: [false, false],
      lastRaise: 0, toAct: null, folded: null, result: null, log: [], winner: null, added: [0, 0]
    };
  }

  /* Nạp thêm chip ảo cho một ghế, chỉ giữa hai ván. Không giới hạn số lần.
     added giữ tổng đã nạp để biết ai đang thắng thật. */
  const TOPUP = 1000;
  function topUp(m, seat, amount) {
    if (seat !== 0 && seat !== 1) throw new Error('Ghế không hợp lệ');
    if (m.street !== 'idle' && m.street !== 'done') throw new Error('Chỉ nạp chip giữa hai ván');
    const a = Math.floor(amount || TOPUP);
    if (!(a > 0) || a > 1e6) throw new Error('Số chip nạp không hợp lệ');
    const s = clone(m);
    s.added = s.added ? s.added.slice() : [0, 0];
    s.stacks[seat] += a; s.added[seat] += a;
    s.v = (s.v || 0) + 1;
    if (s.stacks[0] > 0 && s.stacks[1] > 0) s.winner = null;
    return s;
  }
  /* Thắng thua thật của một ghế: chip đang có và đang cược, trừ chip ban đầu và chip đã nạp. */
  function net(m, seat) {
    return m.stacks[seat] + (m.street === 'done' ? 0 : m.committed[seat]) - m.startStack - ((m.added || [0, 0])[seat]);
  }

  const clone = o => JSON.parse(JSON.stringify(o));
  const other = p => 1 - p;
  const pot = s => s.committed[0] + s.committed[1];
  const maxBet = s => Math.max(s.bets[0], s.bets[1]);

  function put(s, p, amt) {
    const a = Math.min(amt, s.stacks[p]);
    s.stacks[p] -= a; s.bets[p] += a; s.committed[p] += a;
    return a;
  }

  function needsAction(s, p) {
    if (s.folded !== null || s.stacks[p] === 0) return false;
    const o = other(p);
    if (s.stacks[o] === 0 && s.bets[p] >= s.bets[o]) return false;
    return !s.acted[p] || s.bets[p] < maxBet(s);
  }

  function startHand(m, rng) {
    if (m.stacks[0] <= 0 || m.stacks[1] <= 0) throw new Error('Trận đã kết thúc');
    const s = clone(m);
    s.handNo += 1;
    s.dealer = other(s.dealer);
    s.deck = shuffle(newDeck(), rng);
    s.hole = [[], []];
    const d = s.dealer, b = other(d);
    // Chia lần lượt, người không cầm cái nhận trước.
    for (let i = 0; i < 2; i++) { s.hole[b].push(s.deck.pop()); s.hole[d].push(s.deck.pop()); }
    s.board = []; s.bets = [0, 0]; s.committed = [0, 0]; s.acted = [false, false];
    s.folded = null; s.result = null; s.log = []; s.winner = null;
    s.street = 'preflop';
    // Hai người: nhà cái đặt mù nhỏ, người kia đặt mù lớn.
    const sbPaid = put(s, d, s.sb), bbPaid = put(s, b, s.bb);
    s.log.push({ seat: d, text: 'đặt mù nhỏ ' + sbPaid });
    s.log.push({ seat: b, text: 'đặt mù lớn ' + bbPaid });
    s.lastRaise = s.bb;
    s.toAct = d;
    s.v = (m.v || 0) + 1;
    return progress(s, d, rng);
  }

  function legalActions(s) {
    if (s.toAct === null || s.street === 'done') return null;
    const p = s.toAct, o = other(p);
    const top = maxBet(s);
    const toCall = top - s.bets[p];
    const callAmt = Math.min(toCall, s.stacks[p]);
    const myMax = s.bets[p] + s.stacks[p];
    const cap = Math.min(myMax, s.bets[o] + s.stacks[o]);
    let canRaise = s.stacks[o] > 0 && cap > top;
    let minTo = top === 0 ? s.bb : top + s.lastRaise;
    let maxTo = cap;
    if (canRaise && minTo > maxTo) minTo = maxTo; // chỉ còn tất tay
    return {
      seat: p, toCall, callAmt, canCheck: toCall === 0, canCall: toCall > 0,
      canRaise, minTo, maxTo, isBet: top === 0, pot: pot(s)
    };
  }

  function act(m, action, rng) {
    const s = clone(m);
    const L = legalActions(s);
    if (!L) throw new Error('Không có ai cần đi');
    const p = L.seat, o = other(p);
    const t = action.type;
    if (t === 'fold') {
      s.folded = p;
      s.log.push({ seat: p, text: 'bỏ bài' });
      return finish(s);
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
      s.acted[p] = true;
      s.acted[o] = false;
      const allIn = s.stacks[p] === 0;
      s.log.push({ seat: p, text: (L.isBet ? 'cược ' : 'tố lên ') + to + (allIn ? ' (tất tay)' : '') });
    } else {
      throw new Error('Nước đi không hợp lệ');
    }
    s.v = (m.v || 0) + 1;
    return progress(s, o, rng);
  }

  const STREET_NEXT = { preflop: 'flop', flop: 'turn', turn: 'river' };

  function dealStreet(s) {
    const n = s.street === 'preflop' ? 3 : 1;
    s.deck.pop(); // đốt một lá như ngoài đời
    for (let i = 0; i < n; i++) s.board.push(s.deck.pop());
    s.street = STREET_NEXT[s.street];
  }

  function progress(s, next) {
    if (needsAction(s, next)) { s.toAct = next; return s; }
    if (needsAction(s, other(next))) { s.toAct = other(next); return s; }
    // Vòng cược xong.
    const allIn = s.stacks[0] === 0 || s.stacks[1] === 0;
    if (allIn) {
      while (s.board.length < 5) dealStreet(s);
      return finish(s);
    }
    if (s.street === 'river') return finish(s);
    dealStreet(s);
    s.bets = [0, 0]; s.acted = [false, false]; s.lastRaise = s.bb;
    const first = other(s.dealer); // sau flop người không cầm cái đi trước
    s.toAct = first;
    return s;
  }

  function finish(s) {
    s.toAct = null;
    const total = pot(s);
    const won = [0, 0];
    if (s.folded !== null) {
      const w = other(s.folded);
      won[w] = total;
      s.result = { type: 'fold', winners: [w], won, pot: total };
    } else {
      // Trả lại phần cược không ai theo.
      const m = Math.min(s.committed[0], s.committed[1]);
      const refund = [s.committed[0] - m, s.committed[1] - m];
      const contested = 2 * m;
      const hands = [0, 1].map(p => bestHand(s.hole[p].concat(s.board)));
      const c = compareScores(hands[0].score, hands[1].score);
      const winners = c > 0 ? [0] : c < 0 ? [1] : [0, 1];
      if (winners.length === 1) won[winners[0]] = contested;
      else {
        const half = Math.floor(contested / 2);
        won[0] = half; won[1] = half;
        won[other(s.dealer)] += contested - 2 * half; // chip lẻ cho người không cầm cái
      }
      won[0] += refund[0]; won[1] += refund[1];
      s.result = { type: 'showdown', winners, won, pot: total, refund,
        hands: hands.map(h => ({ name: h.name, cards: h.cards, category: h.category })) };
    }
    s.stacks[0] += won[0]; s.stacks[1] += won[1];
    s.bets = [0, 0];
    s.street = 'done';
    if (s.stacks[0] === 0) s.winner = 1;
    else if (s.stacks[1] === 0) s.winner = 0;
    return s;
  }

  const API = {
    RANKS, SUITS, CATEGORY, RANK_NAME, newDeck, shuffle, eval5, compareScores, bestHand,
    describeScore, newMatch, topUp, net, TOPUP, startHand, legalActions, act, pot, maxBet, rankValue, defaultRng
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.Poker = API;
})(typeof self !== 'undefined' ? self : this);
