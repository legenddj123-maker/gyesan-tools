import { useEffect, useRef, useState } from "react";
import { View, Text, ScrollView, Pressable, BackHandler, StyleSheet } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { RATES } from "./src/calc/rates";
import { C } from "./src/theme";
import YearEnd from "./src/screens/YearEnd";
import Salary from "./src/screens/Salary";
import Tips from "./src/screens/Tips";
import About from "./src/screens/About";

const SCREENS = {
  yearend: { title: `${RATES.yearEnd.incomeYear}년 연말정산 환급 계산`, desc: "카드·연금저축·월세·자녀까지 넣고 13월의 월급을 미리 봐요", C: YearEnd },
  salary: { title: `${RATES.year} 연봉 실수령액`, desc: "4대보험과 세금을 빼고 매달 받는 돈", C: Salary },
  tips: { title: "환급 늘리는 법", desc: "카드 25% 문턱, 연금저축·IRP, 월세 공제", C: Tips },
  about: { title: "출처와 기준일", desc: `법령 출처, 개인정보 안내 (확인일 ${RATES.checkedAt})`, C: About },
};

function Home({ go }) {
  return (
    <View>
      <Text style={st.brand}>계산해봄</Text>
      <Text style={st.lead}>연말정산 환급액과 실수령액을 바로 계산해요. 입력한 금액은 기기 밖으로 나가지 않아요.</Text>
      {Object.entries(SCREENS).map(([key, x], i) => (
        <Pressable key={key} testID={`go-${key}`} accessibilityRole="button" onPress={() => go(key)}
          style={({ pressed }) => [st.tile, i === 0 && st.tileMain, pressed && { opacity: 0.7 }]}>
          <Text style={[st.tileTitle, i === 0 && { color: C.white }]}>{x.title}</Text>
          <Text style={[st.tileDesc, i === 0 && { color: "#dbe7ff" }]}>{x.desc}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export default function App() {
  const [screen, setScreen] = useState(null);
  const scroll = useRef(null);
  const go = (k) => { setScreen(k); scroll.current?.scrollTo({ y: 0, animated: false }); };
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { if (screen) { go(null); return true; } return false; });
    return () => sub.remove();
  }, [screen]);
  const cur = screen && SCREENS[screen];
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.soft }} edges={["top", "left", "right"]}>
        <StatusBar style="dark" />
        {cur ? (
          <View style={st.bar}>
            <Pressable testID="back" accessibilityRole="button" accessibilityLabel="뒤로" onPress={() => go(null)} hitSlop={12} style={{ paddingRight: 12 }}>
              <Text style={{ fontSize: 26, color: C.accent }}>‹</Text>
            </Pressable>
            <Text style={st.barTitle} numberOfLines={1}>{cur.title}</Text>
          </View>
        ) : null}
        <ScrollView ref={scroll} contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
          {cur ? <cur.C /> : <Home go={go} />}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const st = StyleSheet.create({
  body: { padding: 16, paddingBottom: 48, maxWidth: 640, width: "100%", alignSelf: "center" },
  brand: { fontSize: 30, fontWeight: "800", color: C.text, marginTop: 12 },
  lead: { fontSize: 15, color: C.muted, lineHeight: 22, marginTop: 6, marginBottom: 18 },
  tile: { backgroundColor: C.white, borderRadius: 14, borderWidth: 1, borderColor: C.line, padding: 18, marginBottom: 12 },
  tileMain: { backgroundColor: C.accent, borderColor: C.accent, paddingVertical: 24 },
  tileTitle: { fontSize: 18, fontWeight: "700", color: C.text },
  tileDesc: { fontSize: 13.5, color: C.muted, marginTop: 4 },
  bar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 10, backgroundColor: C.white, borderBottomWidth: 1, borderBottomColor: C.line },
  barTitle: { fontSize: 17, fontWeight: "700", color: C.text, flex: 1 },
});
