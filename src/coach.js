/* Phần hỗ trợ người mới: đọc tay bài, ước tính khả năng thắng, gợi ý nước đi. */
(function (root) {
  'use strict';
  const P = (typeof module !== 'undefined' && module.exports) ? require('./poker.js') : root.Poker;

  const NAME = P.RANK_NAME;

  /* Mô tả 2 lá trước flop, ví dụ "Đôi K" hoặc "A và K đồng chất". */
  function describeHole(hole) {
    const [a, b] = hole.map(P.rankValue).sort((x, y) => y - x);
    if (a === b) return 'Đôi ' + NAME[a];
    const suited = hole[0][1] === hole[1][1];
    return NAME[a] + ' và ' + NAME[b] + (suited ? ' đồng chất' : ' khác chất');
  }

  /* Ước tính khả năng thắng trước một tay bài ngẫu nhiên (hoà tính một nửa). */
  /* Khả năng thắng trước opps đối thủ bài ngẫu nhiên (hoà chia đều). */
  function equity(hole, board, iters, rng, opps) {
    iters = iters || 1200;
    opps = Math.max(1, Math.min(3, opps || 1));
    rng = rng || Math.random;
    const used = new Set(hole.concat(board));
    const rest = P.newDeck().filter(c => !used.has(c));
    let score = 0;
    for (let i = 0; i < iters; i++) {
      // Rút ngẫu nhiên không lặp bằng hoán vị một phần.
      const need = 2 * opps + (5 - board.length);
      const deck = rest.slice();
      for (let k = 0; k < need; k++) {
        const j = k + Math.floor(rng() * (deck.length - k));
        const t = deck[k]; deck[k] = deck[j]; deck[j] = t;
      }
      const full = board.concat(deck.slice(2 * opps, need));
      const mine = P.bestHand(hole.concat(full)).score;
      let lose = false, ties = 0;
      for (let o = 0; o < opps && !lose; o++) {
        const c = P.compareScores(mine, P.bestHand(deck.slice(2 * o, 2 * o + 2).concat(full)).score);
        if (c < 0) lose = true; else if (c === 0) ties++;
      }
      score += lose ? 0 : 1 / (1 + ties);
    }
    return score / iters;
  }

  /* Đếm lá còn lại giúp thành sảnh hoặc thùng (khi đang có sảnh/thùng "chờ"). */
  function drawOuts(hole, board) {
    if (board.length < 3 || board.length > 4) return { outs: 0, kind: '' };
    const now = P.bestHand(hole.concat(board)).category;
    if (now >= 4) return { outs: 0, kind: '' };
    const used = new Set(hole.concat(board));
    let flush = 0, straight = 0;
    for (const c of P.newDeck()) {
      if (used.has(c)) continue;
      const cat = P.bestHand(hole.concat(board, [c])).category;
      if (cat === 5 || cat === 8) flush++;
      else if (cat === 4) straight++;
    }
    const outs = flush + straight;
    const kind = flush && straight ? 'sảnh hoặc thùng' : flush ? 'thùng' : straight ? 'sảnh' : '';
    return { outs, kind };
  }

  function pct(x) { return Math.round(x * 100) + '%'; }

  /* Gợi ý cho người đang tới lượt. */
  function advise(state, seat, opts) {
    opts = opts || {};
    const L = P.legalActions(state);
    const hole = state.hole[seat], board = state.board;
    const handText = board.length ? P.bestHand(hole.concat(board)).name : describeHole(hole);
    const opps = Math.max(1, state.hole.filter((h, p) => p !== seat && h.length && !(Array.isArray(state.folded) ? state.folded[p] : state.folded === p)).length);
    const eq = equity(hole, board, opts.iters || (opps > 1 ? 600 : 1200), opts.rng, opps);
    const draw = drawOuts(hole, board);
    const out = { handText, equity: eq, draw, action: null, raiseTo: null, reason: '', potOdds: null };
    if (!L || L.seat !== seat) return out;

    const pot = L.pot;
    const strong = board.length ? 0.66 : 0.6;
    const veryStrong = board.length ? 0.78 : 0.68;
    const size = frac => Math.max(L.minTo, Math.min(L.maxTo, Math.round(P.maxBet(state) + frac * (pot + L.toCall))));

    if (L.canCheck) {
      if (eq >= strong && L.canRaise) {
        out.action = 'raise';
        out.raiseTo = board.length ? size(0.66) : Math.max(L.minTo, Math.min(L.maxTo, state.bb * 3));
        out.reason = 'Bài của bạn khá mạnh (' + pct(eq) + '). Cược để đối thủ phải trả tiền nếu muốn xem tiếp.';
      } else {
        out.action = 'check';
        out.reason = 'Chưa ai cược nên xem bài là miễn phí. Bài chưa đủ mạnh để cược.';
      }
      return out;
    }

    const odds = L.callAmt / (pot + L.callAmt);
    out.potOdds = odds;
    const math = 'Bạn bỏ ' + L.callAmt + ' để có cơ hội ăn ' + (pot + L.callAmt) +
      ', nên chỉ cần thắng hơn ' + pct(odds) + ' số lần là có lời.';
    if (eq >= veryStrong && L.canRaise) {
      out.action = 'raise';
      out.raiseTo = size(0.75);
      out.reason = 'Bài rất mạnh (' + pct(eq) + '). Tố thêm để ăn nhiều chip hơn.';
    } else if (eq >= odds) {
      out.action = 'call';
      out.reason = 'Khả năng thắng khoảng ' + pct(eq) + '. ' + math + ' Theo là hợp lý.';
    } else {
      out.action = 'fold';
      out.reason = 'Khả năng thắng chỉ khoảng ' + pct(eq) + '. ' + math + ' Bỏ bài để giữ chip.';
    }
    return out;
  }

  /* Máy chơi: theo gợi ý, thỉnh thoảng đổi ý cho khó đoán. */
  function botMove(state, seat, rng) {
    rng = rng || Math.random;
    const L = P.legalActions(state);
    const a = advise(state, seat, { iters: 500, rng });
    const r = rng();
    if (a.action === 'check' && L.canRaise && r < 0.15) {
      return { type: 'raise', to: Math.max(L.minTo, Math.min(L.maxTo, Math.round(L.pot * 0.5 + P.maxBet(state)))) };
    }
    if (a.action === 'fold' && a.potOdds !== null && a.equity > a.potOdds - 0.08 && r < 0.3) return { type: 'call' };
    if (a.action === 'raise') return { type: 'raise', to: a.raiseTo };
    return { type: a.action };
  }

  const API = { describeHole, equity, drawOuts, advise, botMove, pct };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.Coach = API;
})(typeof self !== 'undefined' ? self : this);
