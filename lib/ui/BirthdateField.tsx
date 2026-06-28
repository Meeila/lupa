import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useMemo, useState } from "react";
import { Modal, Platform, Pressable, Text, TouchableOpacity, View } from "react-native";

type Props = {
  value: string | null | undefined;
  onChange: (yyyy_mm_dd: string) => void;
  placeholder?: string;
};

function formatISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatHuman(d: Date): string {
  return d.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

const DEFAULT_PUPPY_AGE = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 2);
  return d;
};

export function BirthdateField({ value, onChange, placeholder = "Pick a date" }: Props) {
  const initialDate = useMemo(() => {
    if (!value) return DEFAULT_PUPPY_AGE();
    const parts = value.split("-");
    if (parts.length !== 3) return DEFAULT_PUPPY_AGE();
    const [y, m, d] = parts.map((s) => parseInt(s, 10));
    if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return DEFAULT_PUPPY_AGE();
    return new Date(y, m - 1, d);
  }, [value]);

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(initialDate);

  const maximumDate = new Date();
  const minimumDate = new Date();
  minimumDate.setFullYear(minimumDate.getFullYear() - 25);

  const openPicker = () => {
    setDraft(initialDate);
    setOpen(true);
  };

  const confirm = () => {
    onChange(formatISO(draft));
    setOpen(false);
  };

  const cancel = () => setOpen(false);

  const handleChange = (_: DateTimePickerEvent, picked?: Date) => {
    if (picked) setDraft(picked);
  };

  return (
    <>
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={openPicker}
        className="h-12 flex-row items-center justify-between rounded-2xl border border-border bg-card px-4"
      >
        <Text className={value ? "text-base text-ink" : "text-base text-muted"}>
          {value ? formatHuman(initialDate) : placeholder}
        </Text>
        <Text className="text-muted">›</Text>
      </TouchableOpacity>

      <Modal visible={open} animationType="slide" transparent onRequestClose={cancel}>
        <Pressable onPress={cancel} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)" }}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              marginTop: "auto",
              backgroundColor: "#ffffff",
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingBottom: 16,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                paddingHorizontal: 16,
                paddingVertical: 12,
                borderBottomWidth: 1,
                borderBottomColor: "#e5e5e5",
              }}
            >
              <TouchableOpacity activeOpacity={0.7} onPress={cancel}>
                <Text style={{ fontSize: 16, color: "#737373" }}>Cancel</Text>
              </TouchableOpacity>
              <Text style={{ fontSize: 16, fontWeight: "600", color: "#171717" }}>
                Birthdate
              </Text>
              <TouchableOpacity activeOpacity={0.7} onPress={confirm}>
                <Text style={{ fontSize: 16, fontWeight: "600", color: "#7c3aed" }}>Done</Text>
              </TouchableOpacity>
            </View>
            <DateTimePicker
              value={draft}
              mode="date"
              display={Platform.OS === "ios" ? "spinner" : "spinner"}
              onChange={handleChange}
              maximumDate={maximumDate}
              minimumDate={minimumDate}
              style={{ alignSelf: "stretch" }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
