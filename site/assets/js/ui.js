// 공통 UI 도우미: 금액 입력에 콤마 넣기, 숫자 읽기, 결과 표시
export const won = (n) => `${Math.round(n).toLocaleString("ko-KR")}원`;

export function readNumber(el) {
  const v = String(el.value || "").replace(/[^0-9.\-]/g, "");
  return v === "" ? 0 : Number(v);
}

// 만원 단위 한글 읽기 (예: 36000000 -> 3,600만 원)
export function manwon(n) {
  if (!n) return "";
  const eok = Math.floor(n / 100000000);
  const man = Math.floor((n % 100000000) / 10000);
  const parts = [];
  if (eok) parts.push(`${eok.toLocaleString()}억`);
  if (man) parts.push(`${man.toLocaleString()}만`);
  return parts.length ? parts.join(" ") + " 원" : `${n.toLocaleString()}원`;
}

export function moneyInputs(root = document) {
  root.querySelectorAll("input[data-money]").forEach((el) => {
    const hint = el.parentElement.querySelector(".readout");
    const fmt = () => {
      const n = readNumber(el);
      el.value = n ? n.toLocaleString("ko-KR") : "";
      if (hint) hint.textContent = manwon(n);
    };
    el.addEventListener("input", fmt);
    fmt();
  });
}

export function rows(tbody, list) {
  tbody.innerHTML = list
    .map(([k, v, cls]) => `<tr class="${cls || ""}"><td>${k}</td><td>${v}</td></tr>`)
    .join("");
}

export function show(el) {
  el.classList.add("show");
  el.scrollIntoView({ behavior: "smooth", block: "nearest" });
}
