// 나라별 동네 설정. 건물은 같은 모델을 색조와 간판, 길거리 소품으로 나라 티를 낸다.
const AN = 'abcdefghijklmn', SK = 'abcde', SU = 'abcdefghijklmnopqrstu';
const com = l => [...l].map(c => 'com/building-' + c);
const sub = l => [...l].map(c => 'sub/building-type-' + c);
const sky = l => [...l].map(c => 'com/building-skyscraper-' + c);
// 코드로 지은 건물 n종을 rep번씩 넣는다 (많이 넣을수록 자주 나온다)
const own = (name, n, rep = 1) => Array.from({ length: n * rep }, (_, i) => name + '-' + (i % n));

export const COUNTRIES = [
  {
    id: 'kr', name: '한국', hood: '야근동', cur: '₩', rate: 1, pave: 0xb7b0a8, yard: 0x9a968f, line: 0xf2c230, kr: true,
    blds: [...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => 'kr/sangga-' + i), ...[0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5].map(i => 'kr/villa-' + i), ...own('kr/officetel', 4), ...sky('abc')], trad: own('kr/hanok', 4), hg: 0xd8d0bc,
    tprops: [['pottery', 5], ['pine', 4], ['ktree', 3], ['bench', 1], ['chorong', 4], ['jangdok', 3], ['stonelantern', 1]], tints: [0xffffff, 0xf6f1ea, 0xe9eef2, 0xf3e8dc, 0xffffff],
    signs: ['김밥', '치킨', '노래방', 'PC방', '부동산', '약국', '편의점', '삼겹살', '당구장', '학원', '미용실', '호프', '국밥', '세탁소', '떡볶이', '카페', '찜질방', '분식', '태권도', '피아노', '수학학원', '영어학원', '교회', '모텔', '철물점', '정육점', '반찬가게', '순대국', '감자탕', '곱창', '족발 보쌈', '닭갈비', '설렁탕', '냉면', '칼국수', '중화요리', '횟집', '포차', '빵집', '꽃집', '안경', '치과', '내과', '한의원', '정형외과', '피부과', '동물병원', '헬스', '필라테스', '네일', '휴대폰', '복권', '열쇠 도장', '고시원', '독서실', '스터디카페', '코인노래방', '코인빨래방', '인형뽑기', '마라탕', '탕후루', '임대', '임대 문의', '점포 정리', '무인 아이스크림', '24시 해장국', '대리운전', '공인중개사', '수선', '사진관', '문구', '방앗간', '노인정', '기원'], blade: true, nBoards: 56, nBlades: 110,
    signBg: ['#fffdf6', '#e0322b', '#1f5fd0', '#f2c230', '#1f9d55', '#fffdf6', '#222230', '#f08030', '#fffdf6', '#7a2fb0', '#0f8f8f'],
    props: [['pojangmacha', 2], ['plastictable', 2], ['sojucrates', 3], ['phonebooth', 1], ['vending', 2], ['claw', 2], ['ginkgo', 6], ['ktree', 3], ['cone', 2], ['drum', 1], ['box', 2], ['bench', 1], ['kmailbox', 1], ['trashbags', 4], ['bollard', 3], ['banner', 2], ['bike', 2], ['lamp', 2]],
    cars: [['sedan', 4], ['taxi', 3], ['suv', 3], ['van', 1], ['hagwon', 1], ['delivery', 1], ['scooter', 5], ['porter', 4], ['kbus', 1], ['kbusg', 1], ['police', 1], ['hatchback-sports', 1]], carRate: 0.26,
  },
  {
    id: 'jp', name: '일본', hood: '라멘 골목', cur: '¥', rate: 9, pave: 0xb6b3ac, yard: 0x9aa58f, line: 0xffffff,
    blds: [...own('jp/zakkyo', 6, 3), ...own('jp/konbini', 3), ...own('jp/machiya', 4), ...sub('adhk'), ...com('ce')], trad: own('jp/machiya', 4), hg: 0xcfc9b8,
    tprops: [['stonelantern', 4], ['sakura', 5], ['bamboo', 4], ['planter', 2], ['vending', 2], ['bench', 1], ['rocks', 2]], tints: [0xffffff, 0xf4efe6, 0xe9e2d6, 0xffffff],
    signs: ['ラーメン', 'コンビニ', '居酒屋', 'カラオケ', '薬局', '寿司', 'たこ焼き', '銭湯', '本屋', 'うどん', '焼肉', '喫茶店', 'パチンコ', '弁当', '交番', '古着'], blade: true,
    signBg: ['#fffdf6', '#c9302c', '#1d3f8f', '#f2c230', '#222230', '#f08fb0'],
    props: [['vending', 6], ['gacha', 3], ['stonelantern', 2], ['sakura', 4], ['lamp2', 4], ['claw', 2], ['slot', 1], ['bamboo', 2], ['cone', 1], ['planter', 2], ['bench', 1]],
    cars: [['keitruck', 5], ['hatchback-sports', 3], ['taxi', 3], ['sedan', 2], ['van', 2], ['police', 1], ['scooter', 2]], carRate: 0.2,
  },
  {
    id: 'cn', name: '중국', hood: '훠궈 거리', cur: '元', rate: 190, pave: 0xa88f84, yard: 0x9c8678, line: 0xffffff,
    blds: [...own('cn/lou', 6, 3), ...com('bdfgkm'), ...sky('cde')], trad: own('cn/hutong', 4), hg: 0xc9c2b4,
    tprops: [['lanternpole', 5], ['stonelion', 2], ['bamboo', 3], ['pot', 3], ['baocart', 2], ['tree', 2]], tints: [0xffffff, 0xf2d6cc, 0xf0e0c8, 0xffffff],
    signs: ['火锅', '超市', '茶馆', '药店', '面馆', '饺子', '烧烤', '酒店', '银行', '网吧', '理发', '奶茶', '小吃', '包子', '麻将', '手机'], blade: true,
    signBg: ['#d21f1f', '#f2c230', '#b01818', '#fffdf6', '#1f7a4d', '#222230'],
    props: [['lanternpole', 6], ['stonelion', 2], ['baocart', 3], ['bamboo', 3], ['lamp', 3], ['box', 2], ['boxL', 2], ['drum', 1], ['tree', 2], ['pot', 2]],
    cars: [['sedan', 4], ['taxi', 3], ['van', 3], ['scooter', 5], ['delivery', 2], ['truck', 2], ['suv', 2]], carRate: 0.22,
  },
  {
    id: 'us', name: '미국', hood: '도넛 애비뉴', cur: '$', rate: 1400, pave: 0xb9b9b4, yard: 0x6fa85a, line: 0xf2c230,
    blds: [...own('us/brown', 5, 3), ...own('us/brick', 5, 2), ...sub('abcdefgh'), ...com('aeln'), ...sky('abd')], trad: [...own('us/saloon', 4, 2), ...sub('ijklmnop')], hg: 0x6fa85a,
    tprops: [['cactus', 5], ['drum', 2], ['box', 2], ['wagon', 1], ['tree2', 2], ['bench', 1], ['mailbox', 1]], tints: [0xffffff, 0xf0d8c8, 0xe0c8b8, 0xd8e0e8, 0xf4ead8],
    signs: ['DINER', 'DONUTS', 'PAWN SHOP', 'GAS', 'BURGERS', 'PIZZA', 'LIQUOR', 'GUNS & AMMO', 'MOTEL', 'TACOS', 'BAIL BONDS', 'COFFEE', 'LAUNDROMAT', 'BBQ', 'BANK', 'GYM'], blade: false,
    signBg: ['#c9302c', '#1d3f8f', '#fffdf6', '#f2c230', '#222230', '#1f7a4d'],
    props: [['hydrant', 5], ['mailbox', 4], ['hotdogcart', 2], ['newsbox', 3], ['hoop', 1], ['stop', 3], ['tree2', 4], ['treepark', 2], ['dumpster', 2], ['bench', 2], ['lamp', 4], ['cone', 1], ['drum', 1]],
    cars: [['truck', 4], ['suv', 4], ['sedan', 3], ['police', 2], ['schoolbus', 1], ['sedan-sports', 2], ['garbage-truck', 1], ['firetruck', 1], ['taxi', 2]], carRate: 0.22,
  },
  {
    id: 'vn', name: '베트남', hood: '쌀국수 로', cur: '₫', rate: 0.055, pave: 0xc2b08a, yard: 0xb09a72, line: 0xffffff,
    blds: [...own('vn/tube', 6, 4), ...com('dfgh'), ...own('vn/nhaco', 4)], trad: own('vn/nhaco', 4), hg: 0xb8a878,
    tprops: [['lanterns', 4], ['palm2', 4], ['bamboo', 3], ['stools', 3], ['fruit', 2], ['pot', 3], ['haystack', 1]], tints: [0xffffff, 0xf7e3a0, 0xe8f0d0, 0xffffff],
    signs: ['PHỞ', 'BÁNH MÌ', 'CÀ PHÊ', 'TẠP HÓA', 'SỬA XE', 'BÚN CHẢ', 'CƠM TẤM', 'NHÀ THUỐC', 'KARAOKE', 'TRÀ SỮA', 'HỚT TÓC', 'BIA HƠI', 'CHÈ', 'XE MÁY', 'KHÁCH SẠN', 'GIẶT ỦI'], blade: false,
    signBg: ['#f2c230', '#d21f1f', '#1d6fd0', '#fffdf6', '#1f9d55', '#f08030'],
    props: [['phocart', 4], ['stools', 6], ['wirepole', 4], ['fruit', 3], ['palm2', 3], ['box', 2], ['parasol', 3], ['bread', 1], ['pot', 2], ['plastictable', 2]],
    cars: [['scooter', 16], ['taxi', 2], ['van', 1], ['truck', 1], ['sedan', 1]], carRate: 0.45,
  },
  {
    id: 'th', name: '태국', hood: '팟타이 소이', cur: '฿', rate: 40, pave: 0xc9a58a, yard: 0x8fb070, line: 0xf2c230,
    blds: [...own('th/shop', 6, 3), ...sub('acfj'), ...com('ahk'), ...sky('a')], trad: own('th/stilt', 4), hg: 0xd8c8a0,
    tprops: [['spirithouse', 4], ['palm', 4], ['palm2', 3], ['pot', 3], ['fruit', 2], ['minichedi', 2], ['elephant', 1]], tints: [0xffffff, 0xfff2d8, 0xf0e8d0, 0xffffff],
    signs: ['ผัดไทย', 'นวดไทย', 'ก๋วยเตี๋ยว', 'กาแฟ', 'ตลาด', 'ร้านยา', 'ส้มตำ', 'ข้าวมันไก่', 'ซักรีด', 'มวยไทย', 'ชานม', 'ร้านทอง', 'โรงแรม', 'ตัดผม', 'ข้าวผัด', 'ผลไม้'], blade: false,
    signBg: ['#f2c230', '#d21f1f', '#1d3f8f', '#fffdf6', '#e9b320', '#7a2fb0'],
    props: [['spirithouse', 4], ['palm', 5], ['palm2', 3], ['fruit', 4], ['parasol', 3], ['elephant', 1], ['wirepole', 2], ['stools', 3], ['pot', 3], ['lamp2', 2], ['bread', 1]],
    cars: [['tuktuk', 8], ['scooter', 6], ['taxi', 3], ['truck', 2], ['van', 1], ['sedan', 1]], carRate: 0.32,
  },
  {
    id: 'uk', name: '영국', hood: '피시앤칩스 로', cur: '£', rate: 1800, pave: 0xa9a9a6, yard: 0x7fa06a, line: 0xffffff, asph: 0x383a42,
    blds: [...own('uk/terrace', 6, 3), ...own('uk/tudor', 4), ...com('abcdefgh'), ...sky('ce')], trad: own('uk/tudor', 4), hg: 0x7fa06a,
    tprops: [['treepark', 4], ['bench', 2], ['redbox', 1], ['pillarbox', 1], ['planter', 3], ['lamp', 2], ['menhir', 1]], tints: [0xffffff, 0xd8c8b8, 0xe8e0d4, 0xffffff, 0xd0d4d8],
    signs: ['PUB', 'FISH & CHIPS', 'TEA ROOM', 'BOOKS', 'CHEMIST', 'OFF LICENCE', 'BETTING', 'CURRY HOUSE', 'TAILOR', 'UNDERGROUND', 'NEWSAGENT', 'PIE & MASH', 'KEBAB', 'CHARITY SHOP', 'BARBER', 'LAUNDERETTE'], blade: false,
    signBg: ['#1d2a44', '#7a1f1f', '#1f4d3a', '#fffdf6', '#222230', '#c9302c'],
    props: [['redbox', 4], ['pillarbox', 3], ['lamp', 5], ['bench', 3], ['treepark', 3], ['tree2', 2], ['planter', 3], ['cone', 2], ['dumpster', 1], ['box', 1], ['stop', 1]],
    cars: [['cab', 5], ['ukbus', 2], ['hatchback-sports', 3], ['sedan', 3], ['van', 2], ['police', 1], ['delivery', 1], ['scooter', 1]], carRate: 0.22,
  },
  {
    id: 'fr', name: '프랑스', hood: '바게트 거리', cur: '€', rate: 1500, pave: 0xc2b8a8, yard: 0x8fae7a, line: 0xffffff, asph: 0x3d3d44,
    blds: [...own('fr/hauss', 6, 3), ...own('fr/maison', 4), ...com('acegik')], trad: own('fr/maison', 4), hg: 0xd9cfb8,
    tprops: [['topiary', 4], ['cafetable', 3], ['treepark', 3], ['planter', 3], ['lamp', 2], ['bench', 2], ['vine', 2], ['urn', 2]], tints: [0xffffff, 0xf2e8d8, 0xf6f0e4, 0xffffff],
    signs: ['BOULANGERIE', 'CAFÉ', 'FROMAGERIE', 'TABAC', 'PHARMACIE', 'BISTRO', 'CRÊPERIE', 'FLEURISTE', 'MÉTRO', 'PÂTISSERIE', 'LIBRAIRIE', 'BRASSERIE', 'CHOCOLATIER', 'COIFFEUR', 'ÉPICERIE', 'VINS'], blade: false,
    signBg: ['#1f4d3a', '#7a1f2f', '#fffdf6', '#1d3f8f', '#222230', '#f2c230'],
    props: [['cafetable', 6], ['kiosk', 2], ['baguettes', 3], ['lamp', 5], ['treepark', 4], ['planter', 4], ['bench', 2], ['parasol', 2], ['bike', 2], ['box', 1]],
    cars: [['hatchback-sports', 4], ['sedan', 3], ['scooter', 4], ['van', 2], ['delivery', 2], ['taxi', 2], ['police', 1]], carRate: 0.22,
  },
  {
    id: 'eg', name: '이집트', hood: '모래바람 시장', cur: 'E£', rate: 28, pave: 0xd9c08c, yard: 0xcfae72, line: 0xf2e6c0, asph: 0x6b5f52,
    blds: [...own('eg/block', 6, 3), ...own('eg/mud', 4), ...com('abcd')], trad: own('eg/mud', 4), hg: 0xdcc08a,
    tprops: [['palm', 5], ['pottery', 5], ['tent', 2], ['bazaar', 3], ['column', 1], ['box', 2]], tints: [0xffffff, 0xf0dcae, 0xf4e6c4, 0xffffff],
    signs: ['سوق', 'مقهى', 'صيدلية', 'مطعم', 'شاي', 'فندق', 'مخبز', 'عصير', 'ذهب', 'بازار', 'PAPYRUS', 'KOSHARY', 'BAZAAR', 'SHISHA', 'SPICES', 'CAMEL TOURS'], blade: false,
    signBg: ['#1f7a4d', '#c9302c', '#fffdf6', '#f2c230', '#1d3f8f', '#222230'],
    props: [['palm', 5], ['pottery', 5], ['bazaar', 4], ['column', 2], ['obelisk', 1], ['drum', 1], ['box', 2], ['fruit', 2], ['stools', 2], ['cone', 1]],
    cars: [['tuktuk', 4], ['keitruck', 3], ['taxi', 3], ['truck', 2], ['scooter', 4], ['sedan', 2], ['van', 1]], carRate: 0.2,
  },
];

export function weighted(list, r) {
  let t = 0; for (const [, w] of list) t += w; let x = r * t;
  for (const [v, w] of list) { x -= w; if (x <= 0) return v; }
  return list[list.length - 1][0];
}
