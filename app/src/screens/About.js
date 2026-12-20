import { View, Text, Linking, Pressable } from "react-native";
import { RATES } from "../calc/rates";
import { C } from "../theme";
import { Card, H2, P, s } from "../ui";

export const SITE = "https://legenddj123-maker.github.io/gyesan-tools/";

export default function About() {
  const item = (title, r) => (
    <View key={title} style={{ marginBottom: 12 }}>
      <Text style={s.label}>{title} <Text style={{ color: r.status === "확정" ? C.good : C.warn, fontSize: 12.5 }}>({r.status})</Text></Text>
      <Text style={s.hint}>{r.source}</Text>
    </View>
  );
  return (
    <View>
      <Card>
        <H2>출처와 기준일</H2>
        <P>{`요율 마지막 확인일: ${RATES.checkedAt}`}</P>
        {item(`연말정산 (${RATES.yearEnd.incomeYear}년 귀속)`, RATES.yearEnd)}
        {item("소득세 (간이세액표)", RATES.incomeTax)}
        {item("국민연금", RATES.pension)}
        {item("건강보험", RATES.health)}
        {item("장기요양보험", RATES.longTermCare)}
        {item("고용보험", RATES.employment)}
      </Card>
      <Card>
        <H2>개인정보</H2>
        <P>입력한 금액은 이 기기 안에서만 계산하고 어디에도 보내거나 저장하지 않아요. 회원가입도 없어요.</P>
      </Card>
      <Card>
        <H2>안내</H2>
        <P>이 앱의 결과는 참고용 추정치이고 세무 상담이 아니에요. 최종 금액은 국세청 홈택스와 회사 정산으로 확정돼요.</P>
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(SITE)}>
          <Text style={{ color: C.accent, fontSize: 14.5 }}>계산해봄 웹사이트에서 다른 계산기 보기</Text>
        </Pressable>
      </Card>
    </View>
  );
}
