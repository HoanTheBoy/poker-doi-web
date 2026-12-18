const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../src/poker.js');
const C = require('../src/coach.js');

const cat = cards => P.bestHand(cards).category;
const cmp = (a, b) => P.compareScores(P.bestHand(a).score, P.bestHand(b).score);

function seeded(seed) {
  let x = seed >>> 0;
  return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
}

test('nhận đúng từng nhóm tay bài', () => {
  assert.equal(cat(['As', 'Ks', 'Qs', 'Js', 'Ts']), 8);
  assert.equal(P.bestHand(['As', 'Ks', 'Qs', 'Js', 'Ts']).name, 'Thùng phá sảnh lớn');
  assert.equal(cat(['9h', '9d', '9s', '9c', '2h']), 7);
  assert.equal(cat(['9h', '9d', '9s', '2c', '2h']), 6);
  assert.equal(cat(['2h', '7h', '9h', 'Jh', 'Kh']), 5);
  assert.equal(cat(['5h', '6d', '7s', '8c', '9h']), 4);
  assert.equal(cat(['Ah', '2d', '3s', '4c', '5h']), 4);
  assert.equal(cat(['9h', '9d', '9s', 'Kc', '2h']), 3);
  assert.equal(cat(['9h', '9d', 'Ks', 'Kc', '2h']), 2);
  assert.equal(cat(['9h', '9d', '3s', 'Kc', '2h']), 1);
  assert.equal(cat(['9h', '7d', '3s', 'Kc', '2h']), 0);
});

test('sảnh A-2-3-4-5 nhỏ hơn sảnh 2-6, sảnh không vòng qua A', () => {
  assert.equal(cmp(['Ah', '2d', '3s', '4c', '5h'], ['2h', '3d', '4s', '5c', '6h']), -1);
  assert.equal(cat(['Qh', 'Kd', 'As', '2c', '3h']), 0);
  assert.equal(P.bestHand(['Ah', '2d', '3s', '4c', '5h']).name, 'Sảnh đến 5');
});

test('chọn 5 lá tốt nhất trong 7 lá', () => {
  const h = P.bestHand(['Ah', 'Kh', '2h', '7h', '9c', 'Qh', '9d']);
  assert.equal(h.category, 5);
  assert.equal(h.cards.filter(c => c[1] === 'h').length, 5);
  // Cù lũ từ hai bộ ba.
  assert.equal(cat(['8h', '8d', '8s', '4c', '4h', '4d', 'Ac']), 6);
  assert.match(P.bestHand(['8h', '8d', '8s', '4c', '4h', '4d', 'Ac']).name, /ba lá 8, đôi 4/);
});

test('so lá phụ (kicker) và chia pot khi hoà', () => {
  const board = ['Kd', '8s', '7c', '3h', '2d'];
  assert.equal(cmp(['Kh', 'Ac'].concat(board), ['Ks', 'Qc'].concat(board)), 1);
  // Cả hai chơi đúng 5 lá trên bàn: hoà.
  const b2 = ['As', 'Ks', 'Qd', 'Jc', 'Th'];
  assert.equal(cmp(['2h', '3h'].concat(b2), ['4d', '5d'].concat(b2)), 0);
  assert.equal(cmp(['9h', '9d', 'Ks', 'Kc', '2h'], ['9s', '9c', 'Kh', 'Kd', 'Ah']), -1);
});

test('mù và thứ tự đi trước flop: nhà cái đặt mù nhỏ và đi trước', () => {
  const s = P.startHand(P.newMatch({ stack: 1000 }), seeded(1));
  assert.equal(s.dealer, 0);
  assert.deepEqual(s.bets, [10, 20]);
  assert.deepEqual(s.stacks, [990, 980]);
  assert.equal(s.toAct, 0);
  assert.equal(s.hole[0].length, 2);
  assert.equal(s.deck.length, 48);
  const L = P.legalActions(s);
  assert.equal(L.toCall, 10);
  assert.equal(L.minTo, 40);
});

test('mù lớn còn quyền tố sau khi mù nhỏ chỉ theo; sau flop người không cầm cái đi trước', () => {
  let s = P.startHand(P.newMatch(), seeded(2));
  s = P.act(s, { type: 'call' });
  assert.equal(s.street, 'preflop');
  assert.equal(s.toAct, 1);
  assert.ok(P.legalActions(s).canCheck);
  s = P.act(s, { type: 'check' });
  assert.equal(s.street, 'flop');
  assert.equal(s.board.length, 3);
  assert.equal(s.toAct, 1);
  assert.equal(P.pot(s), 40);
  s = P.act(s, { type: 'check' });
  s = P.act(s, { type: 'check' });
  assert.equal(s.street, 'turn');
  s = P.act(s, { type: 'check' }); s = P.act(s, { type: 'check' });
  assert.equal(s.street, 'river');
  s = P.act(s, { type: 'check' }); s = P.act(s, { type: 'check' });
  assert.equal(s.street, 'done');
  assert.equal(s.result.type, 'showdown');
  assert.equal(s.stacks[0] + s.stacks[1], 2000);
});

test('bỏ bài: người còn lại ăn cả pot, tổng chip không đổi', () => {
  let s = P.startHand(P.newMatch(), seeded(3));
  s = P.act(s, { type: 'raise', to: 60 });
  assert.equal(s.toAct, 1);
  assert.equal(P.legalActions(s).minTo, 100); // tố lại tối thiểu bằng mức tố trước (40)
  s = P.act(s, { type: 'fold' });
  assert.equal(s.street, 'done');
  assert.deepEqual(s.result.winners, [0]);
  assert.deepEqual(s.stacks, [1020, 980]);
});

test('tất tay: chia hết 5 lá, trả lại phần dư không ai theo', () => {
  let m = P.newMatch({ stack: 1000 });
  m.stacks = [1000, 300];
  let s = P.startHand(m, seeded(4));
  const L = P.legalActions(s);
  assert.equal(L.maxTo, 300); // không tố quá số chip đối thủ có thể theo
  s = P.act(s, { type: 'raise', to: 5000 });
  assert.deepEqual(s.bets, [300, 20]);
  s = P.act(s, { type: 'call' });
  assert.equal(s.street, 'done');
  assert.equal(s.board.length, 5);
  assert.equal(s.stacks[0] + s.stacks[1], 1300);
});

test('mù nhỏ không đủ chip: tự chia bài đến cuối, phần dư của mù lớn được trả lại', () => {
  let m = P.newMatch();
  m.stacks = [5, 995];
  const s = P.startHand(m, seeded(5));
  assert.equal(s.street, 'done');
  assert.equal(s.board.length, 5);
  assert.equal(s.stacks[0] + s.stacks[1], 1000);
  assert.deepEqual(s.result.refund, [0, 15]);
});

test('hoà thì chia đôi pot', () => {
  let s = P.startHand(P.newMatch(), seeded(6));
  s.hole = [['2h', '3c'], ['4d', '2c']];
  s.deck = s.deck.filter(c => !['As', 'Ks', 'Qd', 'Jc', 'Th', '2h', '3c', '4d', '2c'].includes(c))
    .concat(['Th', 'x', 'Jc', 'x', 'Qd', 'Ks', 'As', 'x']);
  s = P.act(s, { type: 'call' }); s = P.act(s, { type: 'check' });
  assert.deepEqual(s.board, ['As', 'Ks', 'Qd']);
  for (let i = 0; i < 6; i++) s = P.act(s, { type: 'check' });
  assert.deepEqual(s.result.winners, [0, 1]);
  assert.deepEqual(s.stacks, [1000, 1000]);
});

test('không cho nước đi sai luật', () => {
  const s = P.startHand(P.newMatch(), seeded(7));
  assert.throws(() => P.act(s, { type: 'check' }));
  assert.throws(() => P.act(s, { type: 'dance' }));
});

test('hết chip thì kết thúc trận', () => {
  let m = P.newMatch(); m.stacks = [20, 1980];
  let s = P.startHand(m, seeded(8)); // người 0 cầm cái, mù nhỏ 10
  while (s.street !== 'done') s = P.act(s, P.legalActions(s).canCheck ? { type: 'check' } : { type: 'call' });
  if (s.stacks[0] === 0) assert.equal(s.winner, 1);
  assert.equal(s.stacks[0] + s.stacks[1], 2000);
});

test('ván ngẫu nhiên giữ đúng tổng chip', () => {
  const rng = seeded(42);
  let s = P.newMatch({ stack: 500 });
  for (let h = 0; h < 300 && s.winner === null; h++) {
    s = P.startHand(s, rng);
    let guard = 0;
    while (s.street !== 'done' && guard++ < 50) s = P.act(s, C.botMove(s, s.toAct, rng));
    assert.equal(s.street, 'done');
    assert.equal(s.stacks[0] + s.stacks[1], 1000);
    assert.ok(s.stacks.every(x => x >= 0));
  }
});

test('gợi ý: tính đúng tỉ lệ pot và mô tả tay bài', () => {
  assert.equal(C.describeHole(['Kh', 'Kd']), 'Đôi K');
  assert.equal(C.describeHole(['9s', 'As']), 'A và 9 đồng chất');
  const rng = seeded(9);
  let s = P.startHand(P.newMatch(), rng);
  s.hole[0] = ['As', 'Ah'];
  const a = C.advise(s, 0, { iters: 400, rng });
  assert.ok(a.equity > 0.75, 'đôi A trước flop phải trên 75%');
  assert.equal(a.action, 'raise');
  assert.ok(Math.abs(a.potOdds - 10 / 40) < 1e-9);
  s.hole[0] = ['7c', '2d'];
  s = P.act(s, { type: 'raise', to: 20 * 3 }); // người 0 tố, giờ người 1 cầm 7-2 thì sao
  s.hole[1] = ['7c', '2d'];
  s.hole[0] = ['As', 'Ah'];
  const b = C.advise(s, 1, { iters: 400, rng });
  assert.ok(b.equity < 0.45);
});

test('đếm lá chờ thùng', () => {
  const d = C.drawOuts(['Ah', '7h'], ['2h', '9h', 'Kc']);
  assert.equal(d.kind, 'thùng');
  assert.equal(d.outs, 9);
});

test('nạp chip: không giới hạn lần nạp, chỉ giữa hai ván, tính đúng thắng thua thật', () => {
  let m = P.newMatch({ stack: 1000 });
  m = P.topUp(m, 0); m = P.topUp(m, 0); m = P.topUp(m, 0);
  assert.equal(m.stacks[0], 4000);
  assert.deepEqual(m.added, [3000, 0]);
  assert.equal(P.net(m, 0), 0, 'nạp thêm không tính là thắng');
  const h = P.startHand(m);
  assert.throws(() => P.topUp(h, 0), /giữa hai ván/);
  // Hết chip: nạp rồi chơi tiếp được, không còn "thắng cả trận".
  const broke = { ...P.newMatch(), street: 'done', stacks: [0, 2000], winner: 1 };
  const again = P.topUp(broke, 0);
  assert.equal(again.winner, null);
  assert.equal(again.stacks[0], 1000);
  assert.equal(P.net(again, 0), -1000);
  assert.equal(P.net(again, 1), 1000);
  assert.doesNotThrow(() => P.startHand(again));
  // Ván cũ chưa có trường added vẫn nạp được.
  const old = P.newMatch(); delete old.added;
  assert.deepEqual(P.topUp(old, 1).added, [0, 1000]);
});
