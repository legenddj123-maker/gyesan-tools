export const won = (n) => `${Math.round(n || 0).toLocaleString("ko-KR")}원`;
export const digits = (s) => Number(String(s || "").replace(/[^0-9]/g, "")) || 0;
export const withCommas = (n) => (n ? Math.round(n).toLocaleString("ko-KR") : "");
// 1,234,5678원 → "1,234만 5,678원" 같은 읽기 쉬운 표기
export function manwon(n) {
  n = Math.round(n || 0);
  if (n < 10000) return won(n);
  const eok = Math.floor(n / 1e8), man = Math.floor((n % 1e8) / 1e4), rest = n % 1e4;
  return [eok ? `${eok.toLocaleString("ko-KR")}억` : "", man ? `${man.toLocaleString("ko-KR")}만` : "", rest ? rest.toLocaleString("ko-KR") : ""].filter(Boolean).join(" ") + "원";
}
