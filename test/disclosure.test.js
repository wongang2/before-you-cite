import test from 'node:test';
import assert from 'node:assert/strict';
import { kindOf, findDisclosure, readableUrl, textLines } from '../src/disclosure.js';

// 2026-12-23 실제로 읽은 글에서 옮긴 문장(주인과 상표 이름은 뺐다)
const YES = [
  ['이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.', 'commission'],
  ['이 포스팅은 네이버 쇼핑 커넥트 활동의 일환으로, 판매 발생 시 수수료를 제공받습니다.', 'commission'],
  ['이 글에는 쇼핑 커넥트 상품이 포함되어 있으며, 상품 판매 시 크리에이터는 수수료를 받습니다.', 'commission'],
  ['제휴링크를 통한 구매 시 일정 수수료를 받지만, 추천 제품 선정과는 무관합니다.', 'commission'],
  ['※ 내돈내산이지만, 제휴 링크를 통해 구매하실 경우 수수료를 제공받습니다.', 'commission'],
  ['제휴 링크 구매에 대해 제휴사로부터 일정액의 수수료를 제공받습니다.', 'commission'],
  ['이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정 수수료를 지원받을 수 있습니다.', 'commission'],
  ['*본 포스팅은 ○○코리아로부터 제품 및 소정의 원고료를 지원받았습니다.', 'sponsored'],
  ['본 포스팅은 업체로부터 제품과 원고료를 받아 체험한 후 주관적으로 작성되었습니다.', 'sponsored'],
  ['이 글은 리뷰노트를 통해 제품을 제공받아 작성한 솔직 후기입니다.', 'sponsored'],
  ['본 포스팅은 유료광고를 포함하고 있습니다.', 'sponsored'],
  ['소정의 원고료를 제공받아 작성하였습니다', 'sponsored'],
];
const NO = [
  '이 글은 협찬받은 글이 아닙니다.',
  '단순 개인적인 추천이며, 아직 블로그 영향력이 없어서 협찬이나, 지원받은건 없스입니다...ㅠㅠ',
  '수집 및 이용목적 : 체험단 선정 및 체험단 활동내역 확인',
  '*해당 체험단 신청 시 신청폼을 필히 작성해 주세요.',
  '에어프라이어 유료 광고에 지친 당신을 위해 직접 사서 비교했습니다',
  '본 글은 일반적인 반려동물 정보 제공을 목적으로 하며, 수의학적 진단을 대신할 수 없습니다.',
  '나비잠은 처음에 협찬받았었는데 좋아서 재구매해서 사용했어요.',
  '은행 이체 수수료를 받지 않는 통장',
  '환불 시 왕복 배송비와 수수료가 발생합니다.',
  '광고나 협찬 없이 직접 구매해 작성한 후기입니다.',
  '이 카드는 해외 이용 수수료를 지원받을 수 있습니다.',
  '업체로부터 제품을 제공받지 않고 직접 구매해 작성했습니다.',
];
for (const [l, k] of YES) test(`표시로 봄: ${l.slice(0, 30)}`, () => assert.equal(kindOf(l), k));
for (const l of NO) test(`표시가 아님: ${l.slice(0, 30)}`, () => assert.equal(kindOf(l), null));

test('HTML 에서 문구를 원문 그대로 옮기고 스크립트 속 글은 보지 않는다', () => {
  const html = '<html><script>var a="이 포스팅은 쿠팡 파트너스 활동의 일환으로 수수료를 제공받습니다.";</script><p>공기청정기 비교</p><p>&quot;이 포스팅은 <b>쿠팡 파트너스</b> 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.&quot;</p></html>';
  assert.deepEqual(findDisclosure(html), { kind: 'commission', quote: '이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.' });
  assert.equal(findDisclosure('<script>이 포스팅은 쿠팡 파트너스 활동의 일환으로 수수료를 제공받습니다.</script><p>본문</p>'), null);
});
test('긴 줄은 표시 부분만 자른다', () => {
  const d = findDisclosure(`<p>${'가'.repeat(150)} 이 포스팅은 쿠팡 파트너스 활동의 일환으로 수수료를 제공받습니다</p>`);
  assert.ok(d.quote.length <= 92 && d.quote.startsWith('…') && d.quote.includes('파트너스'));
});
test('빈 글과 깨진 값', () => {
  for (const x of [null, undefined, '', '<p></p>', 12]) assert.equal(findDisclosure(x), null);
  assert.deepEqual(textLines('<p>가&#54620;&nbsp;나</p>'), ['가한 나']);
});
test('여는 주소와 열지 않는 주소', () => {
  assert.equal(readableUrl('https://blog.naver.com/abc/224001'), 'https://m.blog.naver.com/abc/224001');
  assert.equal(readableUrl('https://blog.naver.com/PostView.naver?blogId=abc&logNo=22'), 'https://m.blog.naver.com/abc/22');
  assert.equal(readableUrl('https://example.co.kr/a#b'), 'https://example.co.kr/a');
  for (const x of ['https://search.shopping.naver.com/x', 'https://www.youtube.com/watch?v=1', 'https://www.coupang.com/vp/1', 'ftp://a.kr/', 'http://127.0.0.1/', 'http://localhost/a', 'https://a.kr:8443/', 'blog', 'https://blog.naver.com/abc']) assert.equal(readableUrl(x), null, x);
});
