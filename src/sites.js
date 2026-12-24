// 나라별 전통 구역 배치. 구역은 한 변 85m, 정문은 남쪽(+Z)이다. 좌표 u(동서)·v(남북)는 구역 북서 모서리에서 잰다.
import { weighted } from './data.js';

const PI = Math.PI, HS = 85, M = 2.5, SEG = 8;
function ctx(A, d, R, x0, z0, g) {
  const S = {
    R,
    p: (n, u, v, ry = 0, o) => A.prop(d, n, x0 + u, z0 + v, ry, o),
    b: (m, u, v, ry = 0, tint) => A.house(d, R, m, x0 + u, z0 + v, ry, tint),
    t: (type, u, v, w, dep, fl, fh, o) => A.tower(d, type, x0 + u, z0 + v, w, dep, fl, fh, o),
    gate: (type, u, v, w, dep, fl, fh, pier, piers, o) => A.gate(d, type, x0 + u, z0 + v, w, dep, fl, fh, pier, piers, o),
    q: (u0, v0, u1, v1, c, y = 0.07) => (g.quad(x0 + u0, z0 + v0, x0 + u1, z0 + v1, y, c), S),
    // 담장 두르기. skip에 변마다 비울 칸 번호를 적는다 (칸은 8m, 0~9번). 'all'이면 그 변을 통째로 비운다.
    walls(model, skip = {}) {
      const has = (side, k) => skip[side] === 'all' || (skip[side] || []).includes(k);
      for (let k = 0; k < 10; k++) {
        const c = M + SEG / 2 + k * SEG;
        if (!has('s', k)) S.b(model, c, HS - M, 0); if (!has('n', k)) S.b(model, c, M, PI);
        if (!has('w', k)) S.b(model, M, c, -PI / 2); if (!has('e', k)) S.b(model, HS - M, c, PI / 2);
      }
    },
    row: (n, u0, v0, u1, v1, k, ry = 0, o) => { for (let i = 0; i < k; i++) S.p(n, u0 + (u1 - u0) * (k > 1 ? i / (k - 1) : 0), v0 + (v1 - v0) * (k > 1 ? i / (k - 1) : 0), ry, o); },
    pair: (n, u, v, ry = 0) => { S.p(n, 42.5 - u, v, ry); S.p(n, 42.5 + u, v, ry ? -ry : 0); },
    pond: (u0, v0, u1, v1, c, rim = 0x9a968c) => S.q(u0 - 0.8, v0 - 0.8, u1 + 0.8, v1 + 0.8, rim, 0.07).q(u0, v0, u1, v1, c, 0.09),
  };
  return S;
}
const four = (a, b) => [[-b, -2.2], [-a, -2.2], [a, -2.2], [b, -2.2], [-b, 2.2], [-a, 2.2], [a, 2.2], [b, 2.2]];
const WATER = 0x5f9fc4, PATH = 0xb8b0a0;

const LAYOUT = {
  // 궁궐(문, 정전, 연못 누각)과 산사(일주문, 법당, 석탑, 종각), 북쪽에 한옥
  kr(S) {
    S.walls('h/kr-wall', { s: [4, 5], w: [6], n: [2] });
    S.q(39.5, 33, 45.5, 77, PATH).q(22, 52, 63, 55, PATH).q(27, 13, 58, 35, 0xa8a49a).q(28.5, 14.5, 56.5, 33.5, 0xbdb7aa, 0.085);
    S.gate('krtier', 42.5, 79.5, 17, 7.5, 2, 3.6, 'pier_stone', four(2.9, 7), { cap: 'krcap', taper: 0.1, plaque: '와장문', py: 1.3, pz: 0.84, pw: 4, label: '와장문', val: 5e8 });
    S.t('krtier', 42.5, 24, 24, 15, 2, 5, { cap: 'krcap', taper: 0.12, plaque: '철거전', py: 1.3, pz: 0.82, pw: 4.8, label: '철거전', val: 9e8, hpPer: 300, flam: 1 });
    S.t('krcap', 68, 38, 13, 7, 1, 3.4, { label: '행각', val: 1.5e8, hpPer: 200, flam: 1 });
    S.pond(56, 50, 80, 72, 0x6fa8c8); S.q(64, 57, 72, 65, 0xa8a49a, 0.1); S.p('pavilion', 68, 61); S.q(66.5, 65, 69.5, 73, 0x8a5a3c, 0.1);
    // 산사
    S.p('iljumun', 6, 54.5, PI / 2); S.t('krcap', 18, 42, 14, 9, 1, 4.2, { plaque: '대웅전', py: 0.5, pz: 0.93, pw: 3.6, label: '대웅전', val: 4e8, hpPer: 240, flam: 1 });
    S.p('stupa3', 18, 55); S.p('stonelantern', 13.5, 51); S.p('stonelantern', 22.5, 51); S.p('bellhouse', 9, 66); S.p('yeondeung', 18, 60); S.p('yeondeung', 18, 64.5); S.p('yeondeung', 26, 70, PI / 2);
    // 한옥과 장독대
    S.b('kr/hanok-0', 13, 12); S.b('kr/hanok-2', 71, 12); S.p('jangdok', 23, 15); S.p('jangdok', 61, 15); S.p('jangdok', 76, 22, PI / 2);
    S.row('chorong', 37.5, 37, 37.5, 73, 6, 0); S.row('chorong', 47.5, 37, 47.5, 73, 6, PI);
    for (const [u, v] of [[6, 6], [6, 28], [30, 8], [79, 30], [79, 6], [52, 8], [6, 78], [30, 78], [52, 78], [79, 78], [34, 44], [51, 44]]) S.p('pine', u, v, S.R() * 6);
    S.p('stonelion', 33.5, 84, 0); S.p('stonelion', 51.5, 84, 0); S.p('stonelantern', 34, 37); S.p('stonelantern', 51, 37);
  },
  // 신사(큰 도리이, 참배길, 배전·본전, 붉은 도리이 터널)와 성 천수각, 마른 정원
  jp(S) {
    S.walls('h/jp-wall', { s: [4, 5], e: [6], n: [2] });
    S.q(40, 33, 45, 81, 0xa8a49a).q(18.6, 40, 21.4, 68, 0xa8a49a).q(20, 66, 40, 68.4, 0xa8a49a);
    S.p('otorii', 42.5, 80.5); S.p('torii', 42.5, 58, 0, { solid: false });
    S.t('shrine', 42.5, 25, 17, 10, 1, 5.2, { plaque: '神社', py: 0.5, pz: 0.93, pw: 3.2, label: '배전', val: 6e8, hpPer: 280, flam: 1 }); S.t('shrine', 42.5, 11, 9, 6, 1, 4.2, { label: '본전', val: 3e8, hpPer: 220, flam: 1 });
    for (let k = 0; k < 11; k++) S.p('torii', 20, 43 + k * 2.3, 0, { solid: false });
    S.p('hokora', 20, 38.5); S.p('chozuya', 35, 62, PI / 2); S.p('emarack', 50, 44, -PI / 2); S.p('komodaru', 50, 51, -PI / 2);
    S.row('stonelantern', 38.4, 38, 38.4, 74, 6); S.row('stonelantern', 46.6, 38, 46.6, 74, 6);
    // 성: 해자, 돌다리, 5층 천수각
    S.pond(54, 6, 82, 44, 0x5f8fb0, 0x7d7d86); S.q(59, 11, 77, 39, 0x8a8a86, 0.11).q(66, 39, 70, 46.5, 0x8a5a3c, 0.12);
    S.t('jptier', 68, 25, 15, 15, 5, 4, { cap: 'jpcap', taper: 0.13, baseTint: 0x8f8f8a, plaque: '城', py: 1.3, pz: 0.78, pw: 3, label: '천수각', val: 8e8, hpPer: 260, flam: 1 });
    // 마른 정원
    S.q(6, 7, 34, 31, 0xe8e4d8); for (let k = 0; k < 9; k++) S.q(7, 9 + k * 2.5, 33, 9.25 + k * 2.5, 0xcfcabb, 0.085);
    for (const [u, v, r] of [[12, 13, 0], [25, 12, 2], [19, 21, 4], [29, 25, 1], [10, 26, 3]]) S.p('rocks', u, v, r);
    S.b('jp/machiya-2', 73, 60, -PI / 2); S.row('bamboo', 6, 36, 6, 78, 8); S.row('bamboo', 79, 70, 60, 79, 4);
    for (const [u, v] of [[28, 76], [57, 76], [30, 50], [56, 56], [12, 74], [34, 36], [51, 36], [72, 72]]) S.p('sakura', u, v, S.R() * 6);
  },
  // 붉은 담의 궁(문루, 가림벽, 정전), 둥근 삼층 전각, 북쪽을 막은 장성과 망루, 후퉁 마당
  cn(S) {
    S.walls('h/cn-wall', { s: [4, 5], w: [3], e: [8], n: 'all' });
    S.q(39.5, 36, 45.5, 76, PATH).q(25, 14, 60, 37, 0xeeece6).q(27, 16, 58, 35, 0xdcd8cc, 0.085);
    S.gate('cntier', 42.5, 79.5, 22, 8, 2, 3.6, 'pier_red', four(3.2, 8.6), { cap: 'cncap', taper: 0.1, label: '문루', val: 6e8 });
    S.b('h/cn-screen', 42.5, 67); S.p('ding', 35, 40); S.p('ding', 50, 40); S.p('stonelion', 34, 73, 0); S.p('stonelion', 51, 73, 0);
    S.t('cntier', 42.5, 25, 28, 15, 2, 5.2, { cap: 'cncap', taper: 0.12, plaque: '皇宮', py: 1.3, pz: 0.82, pw: 5, label: '정전', val: 1e9, hpPer: 300, flam: 1 });
    S.q(6, 42, 28, 64, 0xeeece6).q(9, 45, 25, 61, 0xdcd8cc, 0.085); S.t('heaven', 17, 53, 13, 13, 3, 4.2, { cap: 'heavencap', taper: 0.15, label: '둥근 전각', val: 6e8, hpPer: 240, flam: 1 });
    // 장성
    for (const u of [14.5, 22.5, 30.5, 46.5, 54.5, 62.5]) S.b('h/gw', u, 6); S.b('h/gw', 2.5 + 4, 6); S.b('h/gw', 78.5, 6);
    S.t('cnwatch', 38.5, 6, 7.4, 7.4, 2, 4, { cap: 'cnwatchcap', label: '망루', val: 2e8, hpPer: 260 }); S.t('cnwatch', 70.5, 6, 7.4, 7.4, 2, 4, { cap: 'cnwatchcap', label: '망루', val: 2e8, hpPer: 260 });
    // 후퉁 마당
    S.b('cn/hutong-0', 68, 47, 0); S.b('cn/hutong-1', 68, 66, PI); S.q(60, 51.5, 76, 61.5, 0x9a9a94); S.p('pot', 62, 56); S.p('pot', 74, 57); S.p('bamboo', 76, 53); S.p('baocart', 63, 60, 1);
    S.row('lanternpole', 37, 44, 37, 62, 3); S.row('lanternpole', 48, 44, 48, 62, 3);
    for (const [u, v] of [[7, 70], [20, 72], [8, 34], [30, 40], [56, 40], [78, 36], [57, 74], [78, 76]]) S.p('tree', u, v, S.R() * 6);
  },
  // 돔 의사당과 물 비친 연못, 뾰족 기념탑, 항구의 횃불 조각상, 서부 마을과 언덕 글자판
  us(S) {
    S.q(34, 38, 51, 74, 0xdcdad4).pond(36.5, 40.5, 48.5, 71.5, 0x6fa8c8, 0xeeece6).q(18, 29, 67, 36, 0xdcdad4);
    S.t('capblock', 42.5, 20, 16, 16, 2, 8, { cap: 'capdome', plaque: 'CAPITOL-ISH', py: 0.86, pz: 1.12, pw: 5.2, label: '의사당 비슷한 것', val: 1.2e9, hpPer: 320 });
    S.b('h/us-wing', 26.3, 21); S.b('h/us-wing', 58.7, 21);
    S.t('obel', 42.5, 79, 3.2, 3.2, 7, 3.8, { cap: 'obelcap', taper: 0.035, label: '뾰족 기념탑', val: 1.5e8, hpPer: 200 });
    S.row('tree2', 31, 42, 31, 70, 5); S.row('tree2', 54, 42, 54, 70, 5); S.row('bench', 33.6, 46, 33.6, 66, 3, -PI / 2); S.row('bench', 51.4, 46, 51.4, 66, 3, PI / 2); S.row('lamp', 34, 76, 51, 76, 2);
    // 항구
    S.q(3, 56, 24, 83, 0x5f8fb0).q(8, 64, 18, 74, 0x9a968c, 0.085); S.p('torchlady', 13, 69); S.p('bench', 22, 60, PI / 2); S.p('hydrant', 26, 80);
    // 서부 마을
    S.q(58, 44, 83, 83, 0xcfa868).q(60, 76, 81, 83, 0xb8905a, 0.085);
    S.b('us/saloon-0', 76, 50, -PI / 2); S.b('us/saloon-1', 76, 61, -PI / 2); S.b('h/us-sign', 70.5, 79.5);
    S.p('wagon', 64, 49, 0.5); S.p('windpump', 62, 68); for (const [u, v] of [[60, 58], [66, 72], [80, 70], [59, 46], [68, 55], [81, 44]]) S.p('cactus', u, v, S.R() * 6);
    S.p('drum', 70, 66); S.p('box', 71.4, 66.6); S.row('treepark', 6, 8, 6, 48, 4); S.row('treepark', 79, 8, 79, 38, 3); S.p('mailbox', 28, 84);
  },
  // 성문 누각, 벽돌 깃대탑, 정전, 연못 위 외기둥 사당, 비석 줄, 논과 볏짚, 등불 건 옛집
  vn(S) {
    S.walls('h/vn-wall', { s: [4, 5], w: [8], n: [6] });
    S.q(39.5, 33, 45.5, 76, 0xa8947a);
    S.gate('vntier', 42.5, 79.5, 20, 8, 2, 3.4, 'pier_brick', four(3.1, 7.8), { cap: 'vncap', taper: 0.1, plaque: 'HOÀNG THÀNH', py: 1.3, pz: 0.84, pw: 4.4, label: '성문', val: 5e8 });
    S.t('vntier', 42.5, 23, 24, 13, 2, 4.4, { cap: 'vncap', taper: 0.12, label: '정전', val: 7e8, hpPer: 280, flam: 1 });
    S.t('vnbrick', 70, 68, 10, 10, 4, 3.4, { cap: 'vnbrickcap', taper: 0.17, label: '깃대탑', val: 3e8, hpPer: 260 });
    S.pond(8, 40, 30, 62, 0x7fb0a0); for (const [u, v] of [[11, 44], [26, 45], [13, 58], [25, 57], [20, 43], [10, 51]]) S.q(u, v, u + 1.4, v + 1.1, 0x5f9f6a, 0.1).q(u + 0.4, v + 0.3, u + 0.9, v + 0.8, 0xf2a0c0, 0.11);
    S.p('onepillar', 19, 51); S.q(18, 55, 20, 63.5, 0x8a5a3c, 0.1); S.p('sampan', 26, 52, 0.4);
    for (let k = 0; k < 5; k++) { S.p('stele', 54 + k * 5.5, 38); S.p('stele', 54 + k * 5.5, 46); } S.q(52, 41, 78, 43, 0xa8947a);
    // 논
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) S.q(6 + i * 9.5, 7 + j * 12, 14.5 + i * 9.5, 18 + j * 12, (i + j) % 2 ? 0x7fb85a : 0x6aa84a);
    S.p('haystack', 9, 33); S.p('haystack', 30, 34); S.p('haystack', 33, 9);
    S.b('vn/nhaco-0', 64, 11); S.b('vn/nhaco-2', 74, 11); S.p('lanterns', 69, 18); S.p('lanterns', 37, 68, PI / 2); S.p('lanterns', 48, 68, PI / 2); S.p('stools', 66, 19); S.p('fruit', 76, 18);
    S.row('palm2', 6, 68, 30, 78, 4); S.row('bamboo', 79, 24, 79, 56, 6); S.row('palm2', 36, 38, 36, 60, 3); S.row('palm2', 49, 50, 49, 60, 2);
  },
  // 삼겹 지붕 법당, 옥수수 모양 탑과 작은 금빛 탑들, 정자, 수상시장 수로와 배
  th(S) {
    S.walls('h/th-wall', { s: [4, 5], w: [5], n: [3] });
    S.q(40, 47, 45, 81, 0xeeeadc).q(33, 16, 52, 47, 0xeeeadc);
    S.p('thgate', 42.5, 82.5); S.p('elephant', 36, 77, 0); S.p('elephant', 49, 77, 0);
    S.t('thhall', 42.5, 31, 14, 25, 1, 8, { plaque: 'วัด', py: 0.43, pz: 0.92, pw: 2.6, label: '법당', val: 9e8, hpPer: 420, flam: 1 });
    S.q(59, 19, 77, 37, 0xeeeadc); S.t('prang', 68, 28, 9, 9, 4, 4.2, { cap: 'prangcap', taper: 0.15, label: '새벽 탑', val: 6e8, hpPer: 240 });
    for (const [u, v] of [[60.5, 20.5], [75.5, 20.5], [60.5, 35.5], [75.5, 35.5]]) S.p('minichedi', u, v); S.row('minichedi', 56, 50, 78, 50, 5); S.row('minichedi', 56, 56, 78, 56, 5);
    S.p('sala', 17, 16); S.p('sala', 68, 68);
    // 수상시장
    S.pond(6, 48, 34, 79, 0x6a9a88, 0x8a6a48); S.q(6, 61, 22, 63.5, 0x8a6a48, 0.11);
    for (const [u, v, r] of [[11, 53, 0.3], [20, 55, 1.7], [28, 52, -0.5], [27, 68, 2.4], [12, 70, 1.2], [20, 75, -1.4]]) S.p('sampan', u, v, r);
    S.b('th/stilt-0', 14, 41); S.b('th/stilt-2', 27, 41); S.p('fruit', 20, 46.5); S.p('parasol', 8, 62.2); S.p('fruit', 14, 62.2);
    for (const [u, v] of [[6, 8], [30, 8], [6, 32], [54, 8], [79, 8], [79, 44], [54, 66], [79, 78], [54, 78], [30, 30]]) S.p(S.R() < 0.5 ? 'palm' : 'palm2', u, v, S.R() * 6);
    S.row('spirithouse', 37.5, 52, 37.5, 72, 3); S.row('spirithouse', 47.5, 52, 47.5, 72, 3); S.row('pot', 34, 18, 34, 44, 4); S.row('pot', 51, 18, 51, 44, 4);
  },
  // 성(성벽, 둥근 모서리 탑, 문루, 본채), 선돌 고리, 목골조 마을
  uk(S) {
    S.q(40, 49, 44, 85, 0xb8b0a0).q(16, 10, 68, 46, 0x8a9a6a);
    for (const u of [18, 26, 34, 50, 58, 66]) S.b('h/uk-wall', u, 48); for (let k = 0; k < 7; k++) S.b('h/uk-wall', 18 + k * 8, 8);
    for (let k = 0; k < 5; k++) { S.b('h/uk-wall', 14, 12 + k * 8, -PI / 2); S.b('h/uk-wall', 70, 12 + k * 8, PI / 2); }
    for (const [u, v] of [[14, 8], [70, 8], [14, 48], [70, 48]]) S.t('ukround', u, v, 8, 8, 3, 4, { cap: 'ukroundcap', label: '모서리 탑', val: 2e8, hpPer: 260 });
    S.gate('uktier', 42, 48, 12, 7, 2, 3.6, 'pier_keep', [[-4.8, -2.2], [4.8, -2.2], [-4.8, 2.2], [4.8, 2.2]], { cap: 'ukcap', label: '문루', val: 3e8 });
    S.t('uktier', 42, 24, 14, 14, 4, 4.4, { cap: 'ukcap', plaque: 'CASTLE', py: 0.62, pz: 1, pw: 3.6, label: '성 본채', val: 9e8, hpPer: 320 });
    for (const [u, r] of [[24, PI], [32, PI], [52, PI], [60, PI]]) S.p('cannon', u, 43, r); S.p('sentrybox', 34.5, 51.5); S.p('sentrybox', 49.5, 51.5);
    S.row('lamp', 37.5, 58, 37.5, 78, 3); S.row('lamp', 46.5, 58, 46.5, 78, 3);
    // 선돌 고리
    S.q(5, 56, 31, 82, 0x8fb070);
    for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 0.3; S.p('trilithon', 18 + Math.sin(a) * 9.5, 69 + Math.cos(a) * 9.5, a); }
    for (let k = 0; k < 6; k++) { const a = k * 1.0472; S.p('menhir', 18 + Math.sin(a) * 4.6, 69 + Math.cos(a) * 4.6, a); }
    // 마을
    S.b('uk/tudor-0', 74, 60, -PI / 2); S.b('uk/tudor-1', 74, 72, -PI / 2); S.b('uk/tudor-2', 58, 79, 0);
    S.p('redbox', 66, 66); S.p('pillarbox', 66, 68.4); S.p('bench', 62, 62, PI / 2); S.row('treepark', 54, 56, 66, 56, 3); S.row('treepark', 6, 8, 6, 50, 5); S.row('treepark', 79, 8, 79, 50, 5); S.row('planter', 66, 58, 66, 76, 3);
  },
  // 개선문, 뾰족 지붕 샤토와 정형 정원(분수, 다듬은 나무), 유리 피라미드, 붉은 풍차와 포도밭
  fr(S) {
    S.walls('h/fr-hedge', { s: [4, 5], w: [4], e: [4], n: [1, 8] });
    S.q(39, 30, 46, 74, 0xe8e0cc).q(22, 44.5, 63, 51.5, 0xe8e0cc);
    S.gate('arch', 42.5, 79, 15, 8, 1, 5, 'pier_arch', [[-5.5, -2], [5.5, -2], [-5.5, 2], [5.5, 2]], { label: '개선문 비슷한 것', val: 6e8, hpPer: 420, flam: 0 });
    S.t('chateau', 42.5, 19, 30, 13, 3, 4.6, { cap: 'chateaucap', plaque: 'CHÂTEAU', py: 0.92, pz: 1, pw: 4.4, label: '샤토', val: 1.1e9, hpPer: 300, flam: 1 });
    for (const u of [26, 59]) S.t('turret', u, 26.5, 6, 6, 4, 4.2, { cap: 'turretcap', label: '뾰족탑', val: 2e8, hpPer: 220 });
    for (const [a, b] of [[24, 34], [47, 34], [24, 53.5], [47, 53.5]]) { S.q(a, b, a + 14, b + 9, 0x6fa85a).q(a + 1, b + 1, a + 13, b + 8, 0x7fb86a, 0.085).q(a + 5, b + 3, a + 9, b + 6, [0xd8352a, 0xf2c230, 0xe86aa0, 0x7a4fb8][(a + b) % 4 | 0], 0.1); for (const [x, y] of [[0, 0], [14, 0], [0, 9], [14, 9]]) S.p('topiary', a + x, b + y); }
    S.p('fountain', 42.5, 48); S.row('urn', 37.5, 56, 37.5, 72, 3); S.row('urn', 47.5, 56, 47.5, 72, 3); S.row('lamp', 37.5, 34, 37.5, 42, 2); S.row('lamp', 47.5, 34, 47.5, 42, 2);
    S.q(63, 62, 79, 78, 0xdcd8cc); S.p('glasspyr', 71, 70); S.b('fr/maison-0', 74, 38, -PI / 2); S.p('cafetable', 67, 36); S.p('cafetable', 67, 40); S.p('bench', 66, 56, PI / 2);
    // 풍차와 포도밭
    S.p('moulin', 13, 72); S.q(5, 34, 20, 62, 0x9a8a5a); for (const u of [7.5, 12.5, 17.5]) for (let k = 0; k < 7; k++) S.p('vine', u, 37 + k * 3.7, PI / 2);
    S.row('treepark', 6, 8, 6, 30, 3); S.row('treepark', 79, 8, 79, 30, 3); S.row('planter', 26, 77, 34, 77, 2); S.row('planter', 51, 77, 59, 77, 2);
  },
  // 탑문과 오벨리스크, 작은 스핑크스 참배길, 연꽃 기둥 홀, 암벽 신전과 거상, 작은 피라미드, 나일 강가
  eg(S) {
    S.walls('h/eg-wall', { s: [3, 4, 5, 6], e: [7], w: 'all', n: [0, 1] });
    S.q(38.5, 20, 46.5, 76, 0xe8d4a4).q(27, 30, 58, 50, 0xe8d4a4);
    S.t('pylon', 31.5, 80, 13, 5, 2, 5.6, { taper: 0.1, label: '탑문', val: 3e8, hpPer: 320 }); S.t('pylon', 53.5, 80, 13, 5, 2, 5.6, { taper: 0.1, label: '탑문', val: 3e8, hpPer: 320 });
    S.p('obelisk', 37, 73.5); S.p('obelisk', 48, 73.5);
    for (let k = 0; k < 4; k++) { S.p('sphinxs', 35.6, 53.5 + k * 5.2, PI / 2); S.p('sphinxs', 49.4, 53.5 + k * 5.2, -PI / 2); }
    for (const u of [30, 36, 49, 55]) for (const v of [33, 40, 47]) S.p('lotuscol', u, v);
    S.b('h/eg-cliff', 42.5, 8.5); for (const u of [29, 36, 49, 56]) S.p('colossus', u, 16.5);
    S.t('pyramid', 70, 26, 13, 13, 5, 2.3, { cap: 'pyramidcap', taper: 0.19, label: '작은 피라미드', val: 2.5e8, hpPer: 260 }); S.t('pyramid', 73, 43, 10, 10, 5, 1.8, { cap: 'pyramidcap', taper: 0.19, label: '더 작은 피라미드', val: 1.5e8, hpPer: 220 });
    // 강가
    S.q(0.4, 20, 13, 84.6, WATER, 0.08).q(13, 20, 17, 84.6, 0x7fa85a, 0.08);
    S.p('felucca', 6.5, 32, 0.1); S.p('felucca', 7, 50, PI - 0.15); S.p('felucca', 6, 68, 0.2);
    S.row('palm', 16, 24, 16, 80, 7); S.p('tent', 24, 58, PI / 2); S.p('tent', 24, 68, PI / 2); S.p('pottery', 21, 63); S.p('pottery', 26, 74); S.p('bazaar', 66, 62, -PI / 2); S.p('bazaar', 66, 70, -PI / 2); S.row('palm', 79, 56, 79, 78, 3);
    S.p('column', 62, 54); S.p('column', 24, 44); S.p('pottery', 60, 73);
  },
};

export const SITES = {};
for (const id in LAYOUT) SITES[id] = (A, d, R, x0, z0, g) => {
  LAYOUT[id](ctx(A, d, R, x0, z0, g));
  for (let k = 0; k < 4; k++) if (R() < 0.6) A.car(d, weighted(d.c.cars, R()), x0 + 8 + k * 22, z0 + HS + 1.5, PI / 2 + (R() < 0.5 ? PI : 0));       // 정문 앞 길가 주차
};
