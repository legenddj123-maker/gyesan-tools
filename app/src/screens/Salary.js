import { useMemo, useState } from "react";
import { View, Text } from "react-native";
import { netSalary } from "../calc/salary";
import { RATES } from "../calc/rates";
import { won } from "../format";
import { C } from "../theme";
import { Card, MoneyField, CountField, Rows, H2, s } from "../ui";

export default function Salary() {
  const [v, setV] = useState({ annualSalary: 40000000, nonTaxableMonthly: 200000, family: 1, children: 0 });
  const set = (k) => (x) => setV((o) => ({ ...o, [k]: x }));
  const r = useMemo(() => netSalary(v), [v]);
  return (
    <View>
      <Card style={{ backgroundColor: C.accentSoft, borderColor: C.accentSoft }}>
        <Text style={{ color: C.muted, fontSize: 14 }}>{RATES.year}년 월 실수령액</Text>
        <Text testID="headline" style={{ fontSize: 34, fontWeight: "800", color: C.text, marginTop: 4 }}>{won(r.net)}</Text>
        <Text style={{ color: C.muted, fontSize: 12.5, marginTop: 4 }}>연 실수령 {won(r.annualNet)}</Text>
      </Card>
      <Card>
        <MoneyField testID="salary" title="연봉 (세전, 퇴직금 제외)" value={v.annualSalary} onChange={set("annualSalary")} />
        <MoneyField title="월 비과세액" hint="식대는 월 20만 원까지 비과세예요" value={v.nonTaxableMonthly} onChange={set("nonTaxableMonthly")} />
        <CountField title="부양가족 수" hint="본인 포함" value={v.family} onChange={set("family")} min={1} max={11} />
        <CountField title="8~20세 자녀 수" value={v.children} onChange={set("children")} />
      </Card>
      <Card>
        <H2>매달 빠지는 돈</H2>
        <Rows rows={[
          ["월 급여 (세전)", won(r.monthlyGross)], ["국민연금", won(r.pension)], ["건강보험", won(r.health)], ["장기요양보험", won(r.care)],
          ["고용보험", won(r.employment)], ["소득세 (간이세액표)", won(r.incomeTax)], ["지방소득세", won(r.localTax)],
          ["공제 합계", won(r.deductions)], ["월 실수령액", won(r.net), true],
        ]} />
        <Text style={[s.hint, { marginTop: 12 }]}>간이세액표 산출 방법으로 계산한 추정치예요. 회사의 원천징수 비율 선택(80·100·120%)이나 수당 구성에 따라 달라질 수 있어요.</Text>
      </Card>
    </View>
  );
}
