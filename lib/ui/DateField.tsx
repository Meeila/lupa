import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useMemo, useState } from "react";
import { Modal, Pressable, Text, TouchableOpacity, View } from "react-native";
import colors from "./colors";
import { useTranslation } from "react-i18next";
import { formatDate } from "../i18n/dates";

type Props = {
  value: string | null | undefined;
  onChange: (yyyy_mm_dd: string) => void;
  placeholder?: string;
  /** Modal header — name the thing being picked. */
  title?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  /** Where the spinner starts when no value is set yet. */
  defaultDate?: Date;
};

function formatISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatHuman(d: Date): string {
  // Not toLocaleDateString: that follows the device, which can differ from the
  // language the user picked in the app.
  return formatDate(d, "longDate");
}

const TWO_YEARS_AGO = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 2);
  return d;
};

const TWENTY_FIVE_YEARS_AGO = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 25);
  return d;
};

export function DateField({
  value,
  onChange,
  placeholder,
  title,
  minimumDate,
  maximumDate,
  defaultDate,
}: Props) {
  const { t, i18n } = useTranslation();
  // Defaults live here rather than in the signature so they can be translated.
  const placeholderText = placeholder ?? t("fields.pickDate");
  const titleText = title ?? t("fields.birthdate");
  const fallbackDate = defaultDate ?? TWO_YEARS_AGO();
  const initialDate = useMemo(() => {
    if (!value) return fallbackDate;
    const parts = value.split("-");
    if (parts.length !== 3) return fallbackDate;
    const [y, m, d] = parts.map((s) => parseInt(s, 10));
    if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return fallbackDate;
    return new Date(y, m - 1, d);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(initialDate);

  const max = maximumDate ?? new Date();
  const min = minimumDate ?? TWENTY_FIVE_YEARS_AGO();

  const openPicker = () => {
    // A stored value can sit outside the allowed range (e.g. a start day set
    // before the plan moved to future-only dates) — open on the nearest legal day.
    const clamped = initialDate < min ? min : initialDate > max ? max : initialDate;
    setDraft(clamped);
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
          {value ? formatHuman(initialDate) : placeholderText}
        </Text>
        <Text className="text-muted">›</Text>
      </TouchableOpacity>

      <Modal visible={open} animationType="slide" transparent onRequestClose={cancel}>
        <Pressable onPress={cancel} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)" }}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              marginTop: "auto",
              backgroundColor: colors.card,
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
                borderBottomColor: colors.border,
              }}
            >
              <TouchableOpacity activeOpacity={0.7} onPress={cancel}>
                <Text style={{ fontSize: 16, color: colors.muted }}>{t("common.cancel")}</Text>
              </TouchableOpacity>
              <Text style={{ fontSize: 16, fontWeight: "600", color: colors.ink }}>{titleText}</Text>
              <TouchableOpacity activeOpacity={0.7} onPress={confirm}>
                <Text style={{ fontSize: 16, fontWeight: "600", color: colors.brand }}>{t("common.done")}</Text>
              </TouchableOpacity>
            </View>
            <DateTimePicker
              locale={i18n.language}
              value={draft}
              mode="date"
              display="spinner"
              // The sheet is always light; without these the spinner follows
              // the phone's dark mode and draws white text on white.
              themeVariant="light"
              textColor={colors.ink}
              onChange={handleChange}
              maximumDate={max}
              minimumDate={min}
              style={{ alignSelf: "stretch" }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
