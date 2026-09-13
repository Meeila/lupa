import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useTranslation } from "react-i18next";
import { useMemo, useState } from "react";
import { Modal, Platform, Pressable, Text, TouchableOpacity, View } from "react-native";

type Props = {
  /** Hour of day, 0–23. */
  hour: number;
  onChange: (hour: number) => void;
};

function dateForHour(hour: number): Date {
  const d = new Date();
  d.setHours(hour, 0, 0, 0);
  return d;
}

function formatHour(hour: number): string {
  const d = dateForHour(hour);
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function TimeField({ hour, onChange }: Props) {
  const { t, i18n } = useTranslation();
  const initialDate = useMemo(() => dateForHour(hour), [hour]);

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(initialDate);

  const openPicker = () => {
    setDraft(initialDate);
    setOpen(true);
  };

  const confirm = () => {
    onChange(draft.getHours());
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
        <Text className="text-base text-ink">{formatHour(hour)}</Text>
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
                <Text style={{ fontSize: 16, color: "#737373" }}>{t("common.cancel")}</Text>
              </TouchableOpacity>
              <Text style={{ fontSize: 16, fontWeight: "600", color: "#171717" }}>
                Reminder time
              </Text>
              <TouchableOpacity activeOpacity={0.7} onPress={confirm}>
                <Text style={{ fontSize: 16, fontWeight: "600", color: "#7c3aed" }}>{t("common.done")}</Text>
              </TouchableOpacity>
            </View>
            <DateTimePicker
              locale={i18n.language}
              value={draft}
              mode="time"
              minuteInterval={30}
              display={Platform.OS === "ios" ? "spinner" : "spinner"}
              onChange={handleChange}
              style={{ alignSelf: "stretch" }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
