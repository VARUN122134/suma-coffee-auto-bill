const ONES = ['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN',
  'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN', 'NINETEEN'];
const TENS = ['', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY'];

function two(n) {
  if (n < 20) return ONES[n];
  return (TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '')).trim();
}

export function numberToWordsIndian(num) {
  const n = Math.floor(Number(num) || 0);
  if (n === 0) return 'ZERO';
  let x = n;
  let out = '';
  const crore = Math.floor(x / 10000000); x %= 10000000;
  const lakh = Math.floor(x / 100000); x %= 100000;
  const thousand = Math.floor(x / 1000); x %= 1000;
  const hundred = Math.floor(x / 100); x %= 100;
  if (crore) out += two(crore) + ' CRORE ';
  if (lakh) out += two(lakh) + ' LAKH ';
  if (thousand) out += two(thousand) + ' THOUSAND ';
  if (hundred) out += two(hundred) + ' HUNDRED ';
  if (x) out += (out ? 'AND ' : '') + two(x);
  return out.trim() + ' RUPEES ONLY';
}
