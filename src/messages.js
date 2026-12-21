// GenRank 응답의 code 로 한국어 문구를 고른다. 영어 원문(error)은 화면에 내지 않는다.

const MESSAGES = {
  WEEK_NOT_MEASURED: '그 주(에디션)에는 측정되지 않았습니다. 다른 에디션으로 다시 시도해 주세요.',
  NOT_FOUND: '찾는 분야나 이름을 GenRank.com 에서 찾지 못했습니다.',
  QUOTA_EXCEEDED: '오늘 조회 한도를 다 써서 자정(한국 시간) 뒤 다시 이용해 주세요.',
  GENERIC: 'GenRank.com 에서 값을 받지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
};

/** @param {string|undefined} code @param {{retryAfter?:number}} [opt] */
export function messageForCode(code, opt = {}) {
  if (code === 'RATE_LIMITED') {
    const n = Math.ceil(Number(opt.retryAfter));
    return Number.isFinite(n) && n > 0 ? `요청이 몰렸습니다. ${n}초 뒤 다시 시도해 주세요.` : '요청이 몰렸습니다. 잠시 뒤 다시 시도해 주세요.';
  }
  return MESSAGES[code] || MESSAGES.GENERIC;
}

/** BusyError.reason(내부 구분) -> 한국어 문구 */
export function messageForBusy(reason, opt = {}) {
  switch (reason) {
    case 'quota':
    case 'budget':
      return messageForCode('QUOTA_EXCEEDED');
    case 'rate':
      return messageForCode('RATE_LIMITED', opt);
    case 'nokey':
      return '서버 설정을 확인하는 중입니다. 잠시 뒤 다시 시도해 주세요.';
    default:
      return 'GenRank.com 이 잠시 응답하지 않습니다. 잠시 뒤 다시 시도해 주세요.';
  }
}
