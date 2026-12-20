import { useMemo, useState } from "react";
import { View, Text } from "react-native";
import { yearEndTax } from "../calc/yearend";
import { RATES } from "../calc/rates";
import { won } from "../format";
import { C } from "../theme";
import { Card, MoneyField, CountField, Toggle, Rows, Note, H2, s } from "../ui";

const Y = RATES.yearEnd.incomeYear;

export default function YearEnd() {
  const [v, setV] = useState({ gross: 45000000, prepaidTax: 1900000, dependents: 1, childrenForCredit: 0, childrenUnder20: 0, credit: 15000000, debit: 5000000, marketTransit: 1000000, pensionSavings: 0, irp: 0, rent: 0, insurance: 0, medical: 0, married: false });
  const set = (k) => (x) => setV((o) => ({ ...o, [k]: x }));
  const r = useMemo(() => yearEndTax({ ...v, prepaidTax: v.prepaidTax === null ? undefined : v.prepaidTax }), [v]);
  const hasRefund = r.refund !== undefined;
  const refundUp = hasRefund && r.refund >= 0;

  const list = [
    ["총급여", won(r.gross)], ["근로소득금액 (근로소득공제 후)", won(r.earnedIncome)],
    ["인적공제 (1명당 150만 원)", won(r.personal)], ["국민연금 보험료 공제 (총급여로 추정)", won(r.premiums.pension)],
  ];
  if (!r.usedStandardCredit) list.push(["건강·장기요양·고용보험료 공제 (추정)", won(r.specialDeduction)]);
  list.push([`신용카드 등 소득공제 (문턱 ${won(r.card.threshold)}, 한도 ${won(r.card.limit)})`, won(r.card.deduction)]);
  list.push(["과세표준", won(r.taxBase)], ["산출세액", won(r.calculated)], ["근로소득세액공제", won(r.earnedCredit)]);
  if (r.childCredit) list.push(["자녀세액공제", won(r.childCredit)]);
  if (r.pensionCredit) list.push(["연금계좌 세액공제", won(r.pensionCredit)]);
  if (r.marriageCredit) list.push(["혼인 세액공제", won(r.marriageCredit)]);
  if (r.usedStandardCredit) list.push(["표준세액공제", won(RATES.yearEnd.standardCredit)]);
  else {
    if (r.rentCredit) list.push(["월세 세액공제", won(r.rentCredit)]);
    if (r.insuranceCredit) list.push(["보험료 세액공제", won(r.insuranceCredit)]);
    if (r.medicalCredit) list.push(["의료비 세액공제", won(r.medicalCredit)]);
  }
  list.push(["결정세액 (소득세 + 지방소득세)", won(r.totalDetermined)]);
  if (hasRefund) {
    list.push(["이미 낸 세금 (소득세 + 지방소득세)", won(r.prepaidTax + r.prepaidLocal)]);
    list.push([refundUp ? "환급액" : "추가 납부액", won(Math.abs(r.refund)), true]);
  }

  return (
    <View>
      <Card style={{ backgroundColor: C.accentSoft, borderColor: C.accentSoft }}>
        <Text style={{ color: C.muted, fontSize: 14 }}>{hasRefund ? (refundUp ? "예상 환급액 (지방소득세 포함)" : "예상 추가 납부액 (지방소득세 포함)") : `${Y}년 결정세액 (지방소득세 포함)`}</Text>
        <Text testID="headline" style={{ fontSize: 34, fontWeight: "800", color: hasRefund ? (refundUp ? C.good : C.bad) : C.text, marginTop: 4 }}>
          {won(hasRefund ? Math.abs(r.refund) : r.totalDetermined)}
        </Text>
        <Text style={{ color: C.muted, fontSize: 12.5, marginTop: 4 }}>입력을 바꾸면 바로 다시 계산돼요</Text>
      </Card>

      <Card>
        <H2>급여와 이미 낸 세금</H2>
        <MoneyField testID="gross" title={`${Y}년 총급여 (비과세 제외)`} hint="원천징수영수증의 '총급여'. 모르면 연봉에서 식대 같은 비과세를 빼요" value={v.gross} onChange={set("gross")} />
        <MoneyField testID="prepaid" title="올해 이미 낸 소득세 (선택)" hint="급여명세서 '소득세' 12달 합계. 지방소득세는 빼요" value={v.prepaidTax} onChange={set("prepaidTax")} optional />
        <CountField title="기본공제 인원" hint="본인 포함" value={v.dependents} onChange={set("dependents")} min={1} max={15} />
        <CountField title={`${RATES.yearEnd.childCredit.birthYears} 자녀`} hint="자녀세액공제" value={v.childrenForCredit} onChange={set("childrenForCredit")} />
        <CountField title="20세 이하 자녀" hint="카드 공제 한도가 늘어요" value={v.childrenUnder20} onChange={set("childrenUnder20")} />
      </Card>

      <Card>
        <H2>카드 사용액</H2>
        <MoneyField title="신용카드" value={v.credit} onChange={set("credit")} />
        <MoneyField title="체크카드·현금영수증" value={v.debit} onChange={set("debit")} />
        <MoneyField title="전통시장·대중교통" hint="위 카드 금액에서 빼고 따로 넣어요" value={v.marketTransit} onChange={set("marketTransit")} />
      </Card>

      <Card>
        <H2>환급을 크게 바꾸는 항목</H2>
        <MoneyField title="연금저축 납입액" value={v.pensionSavings} onChange={set("pensionSavings")} />
        <MoneyField title="IRP 납입액" value={v.irp} onChange={set("irp")} />
        <MoneyField title="1년 월세 합계" hint="무주택 세대주 등, 총급여 8천만 원 이하" value={v.rent} onChange={set("rent")} />
        <MoneyField title="보장성 보험료" value={v.insurance} onChange={set("insurance")} />
        <MoneyField title="의료비" hint="본인·65세 이상·6세 이하 가족분" value={v.medical} onChange={set("medical")} />
        <Toggle title={`${Y}년에 혼인신고를 했어요`} hint="생애 1회 50만 원" value={v.married} onChange={set("married")} />
      </Card>

      <Card>
        <H2>계산 과정</H2>
        {r.usedStandardCredit ? <Note>공제받을 항목이 적어서 표준세액공제 13만 원이 더 유리해 그걸로 계산했어요.</Note> : null}
        {!hasRefund ? <Note>이미 낸 소득세를 넣으면 환급액이 나와요.</Note> : null}
        {hasRefund && !refundUp ? <Note kind="bad">결정세액이 이미 낸 세금보다 커서 더 낼 것으로 예상돼요. 보통 2월 급여에서 정산돼요.</Note> : null}
        <View style={{ marginTop: 6 }}><Rows rows={list} /></View>
        <Text style={[s.hint, { marginTop: 12 }]}>근로소득만 있는 직장인의 간이 추정이에요. 교육비·기부금·주택자금·경로우대 등은 빠져 있어서 실제로는 더 돌려받을 수 있어요. 최종 금액은 홈택스 연말정산 간소화와 회사 정산으로 확정돼요.</Text>
      </Card>
    </View>
  );
}
