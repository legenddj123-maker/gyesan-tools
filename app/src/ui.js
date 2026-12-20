import { View, Text, TextInput, Pressable, Switch, StyleSheet } from "react-native";
import { C } from "./theme";
import { withCommas, digits, manwon } from "./format";

export function Card({ children, style }) { return <View style={[s.card, style]}>{children}</View>; }

export function Label({ title, hint }) {
  return (<View style={{ marginBottom: 6 }}><Text style={s.label}>{title}</Text>{hint ? <Text style={s.hint}>{hint}</Text> : null}</View>);
}

export function MoneyField({ title, hint, value, onChange, optional, testID }) {
  return (
    <View style={s.field}>
      <Label title={title} hint={hint} />
      <View style={s.inputRow}>
        <TextInput testID={testID} style={s.input} keyboardType="number-pad" inputMode="numeric" value={value === null ? "" : withCommas(value)}
          placeholder={optional ? "비워 두면 결정세액만 보여요" : "0"} placeholderTextColor={C.muted}
          onChangeText={(t) => onChange(optional && t.trim() === "" ? null : digits(t))} accessibilityLabel={title} />
        <Text style={s.unit}>원</Text>
      </View>
      {value ? <Text style={s.readout}>{manwon(value)}</Text> : null}
    </View>
  );
}

export function CountField({ title, hint, value, onChange, min = 0, max = 10 }) {
  const btn = (d, label) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title} ${label}`} onPress={() => onChange(Math.min(max, Math.max(min, value + d)))} style={({ pressed }) => [s.step, pressed && { opacity: 0.6 }]}>
      <Text style={s.stepText}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={[s.field, s.rowBetween]}>
      <View style={{ flex: 1, paddingRight: 8 }}><Label title={title} hint={hint} /></View>
      <View style={s.stepper}>{btn(-1, "−")}<Text style={s.count}>{value}</Text>{btn(1, "+")}</View>
    </View>
  );
}

export function Toggle({ title, hint, value, onChange }) {
  return (
    <View style={[s.field, s.rowBetween]}>
      <View style={{ flex: 1, paddingRight: 8 }}><Label title={title} hint={hint} /></View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.accent }} accessibilityLabel={title} />
    </View>
  );
}

export function Rows({ rows }) {
  return rows.map(([k, v, total], i) => (
    <View key={i} style={[s.rowBetween, s.row, total && s.totalRow]}>
      <Text style={[s.rowKey, total && s.bold]}>{k}</Text><Text style={[s.rowVal, total && s.bold]}>{v}</Text>
    </View>
  ));
}

export function Note({ kind = "notice", children }) {
  const bg = { good: "#dafbe1", bad: "#ffebe9", notice: C.accentSoft, warn: C.warnSoft }[kind];
  return <View style={[s.note, { backgroundColor: bg }]}><Text style={s.noteText}>{children}</Text></View>;
}

export function H2({ children }) { return <Text style={s.h2}>{children}</Text>; }
export function P({ children }) { return <Text style={s.p}>{children}</Text>; }

export const s = StyleSheet.create({
  card: { backgroundColor: C.white, borderRadius: 14, borderWidth: 1, borderColor: C.line, padding: 16, marginBottom: 14 },
  field: { marginBottom: 14 },
  label: { fontSize: 15, fontWeight: "600", color: C.text },
  hint: { fontSize: 12.5, color: C.muted, marginTop: 2, lineHeight: 18 },
  inputRow: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 12, backgroundColor: C.white },
  input: { flex: 1, fontSize: 18, paddingVertical: 10, color: C.text, textAlign: "right" },
  unit: { fontSize: 16, color: C.muted, marginLeft: 6 },
  readout: { fontSize: 12.5, color: C.accent, marginTop: 4, textAlign: "right" },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  stepper: { flexDirection: "row", alignItems: "center" },
  step: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", backgroundColor: C.soft },
  stepText: { fontSize: 20, color: C.text },
  count: { width: 34, textAlign: "center", fontSize: 18, fontWeight: "600", color: C.text },
  row: { paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  totalRow: { borderBottomWidth: 0, borderTopWidth: 1, borderTopColor: C.text, marginTop: 4 },
  rowKey: { flex: 1, fontSize: 13.5, color: C.muted, paddingRight: 8 },
  rowVal: { fontSize: 14, color: C.text },
  bold: { fontWeight: "700", color: C.text, fontSize: 15 },
  note: { borderRadius: 10, padding: 12, marginTop: 10 },
  noteText: { fontSize: 13.5, color: C.text, lineHeight: 20 },
  h2: { fontSize: 17, fontWeight: "700", color: C.text, marginTop: 8, marginBottom: 8 },
  p: { fontSize: 14.5, color: C.text, lineHeight: 23, marginBottom: 10 },
});
