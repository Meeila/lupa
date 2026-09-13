import { FontAwesome6 } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { PetWithProfile } from "../../../lib/db/queries/pets";
import { listActivePets } from "../../../lib/db/queries/pets";
import { getSettings, updateSettings } from "../../../lib/db/queries/settings";
import { calculateBarf, parseCompositionOverride } from "../../../lib/domain/barf";
import { recomputeAllPets } from "../../../lib/domain/stock";
import { usePets } from "../../../lib/hooks/usePets";
import { Button } from "../../../lib/ui/Button";
import { Card } from "../../../lib/ui/Card";
import { Field, Input } from "../../../lib/ui/Field";
import { PhotoAvatar } from "../../../lib/ui/PhotoAvatar";
import { SegmentedControl } from "../../../lib/ui/SegmentedControl";
import {
  clearApiKey,
  clearOcrKey,
  getApiKey,
  getOcrKey,
  maskKey,
  setApiKey,
  setOcrKey,
} from "../../../lib/ai/apiKey";
import { isCompareMode, setCompareMode } from "../../../lib/ai/scanPurchase";
import { SCAN_ENABLED } from "../../../lib/ai/featureFlag";
import { TimeField } from "../../../lib/ui/TimeField";
import colors from "../../../lib/ui/colors";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { formatDate } from "../../../lib/i18n/dates";
import { LANGUAGES, resolveLanguage, type Language } from "../../../lib/i18n";

const INK = colors.ink;
const MUTED = colors.muted;
const ACCENT = colors.brand;

export default function Profile() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const pets = usePets();
  const settings = useQuery({ queryKey: ["settings"], queryFn: getSettings });
  const language = resolveLanguage(settings.data?.language ?? null);

  const saveSettings = async (patch: Parameters<typeof updateSettings>[0]) => {
    await updateSettings(patch);
    const activePets = await listActivePets();
    if (activePets.length) await recomputeAllPets(activePets.map((p) => p.id));
    void qc.invalidateQueries();
  };

  if (pets.isLoading || settings.isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <ScrollView
      className="bg-bg"
      contentContainerStyle={{
        paddingTop: insets.top + 16,
        paddingHorizontal: 20,
        paddingBottom: 120,
        gap: 16,
      }}
    >
      <SectionTitle label={t("profile.yourPets")} />
      {(pets.data ?? []).map((pet) => (
        <PetRow key={pet.id} pet={pet} />
      ))}
      {(pets.data ?? []).length === 0 && (
        <Card>
          <Text className="text-sm text-muted">{t("profile.noPets")}</Text>
        </Card>
      )}

      <SectionTitle label={t("profile.settings")} />
      {/* Pounds are an English-market concern; a Polish user has no use for
          the choice, so it isn't offered. */}
      {language === "en" && (
        <Card className="gap-3">
          <Text style={{ fontSize: 13, fontWeight: "600", color: INK }}>
            {t("profile.defaultWeightUnit")}
          </Text>
          <SegmentedControl
            value={settings.data?.weightUnitDefault ?? "kg"}
            onChange={(unit) => void saveSettings({ weightUnitDefault: unit })}
            options={[
              { label: t("profile.kilograms"), value: "kg" },
              { label: t("profile.pounds"), value: "lb" },
            ]}
          />
        </Card>
      )}

      <Card className="gap-3">
        <Text style={{ fontSize: 13, fontWeight: "600", color: INK }}>{t("profile.language")}</Text>
        <SegmentedControl
          value={language}
          onChange={(v) => void saveSettings({ language: v })}
          // Endonyms: someone stranded in the wrong language still recognises
          // their own, which is the whole point of this control. The device
          // language still decides the default — it just isn't a third button.
          options={LANGUAGES.map((l) => ({ label: LANGUAGE_NAMES[l], value: l }))}
        />
      </Card>

      {SCAN_ENABLED && (
        <>
          <SectionTitle label="Photo logging" />
          <ApiKeyCard />
          <OcrKeyCard />
          <CompareModeCard />
        </>
      )}

      <SectionTitle label={t("profile.reminders")} />
      <ReminderCard
        leadDays={settings.data?.notifLeadDays ?? 3}
        hour={settings.data?.notifHour ?? 9}
        onSave={(leadDays, hour) => void saveSettings({ notifLeadDays: leadDays, notifHour: hour })}
      />

      <View className="mt-6 items-center">
        <Text className="text-xs text-muted text-center">
          {SCAN_ENABLED ? t("profile.footerScanning") : t("profile.footerOffline")}
        </Text>
        <Text className="mt-2 text-xs text-muted text-center">
          {t("profile.disclaimer")}
        </Text>
      </View>
    </ScrollView>
  );
}

/**
 * Bring-your-own-key access to label scanning.
 *
 * Laid out so a "Subscribe" option can sit alongside "use my own key" later
 * without redesigning the card.
 */
function ApiKeyCard() {
  const [stored, setStored] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      setStored(await getApiKey());
      setLoading(false);
    })();
  }, []);

  const save = async () => {
    const value = draft.trim();
    if (!value) return;
    await setApiKey(value);
    setStored(value);
    setDraft("");
    setEditing(false);
  };

  const remove = () => {
    Alert.alert("Remove API key?", "Label scanning will stop working until you add one again.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await clearApiKey();
          setStored(null);
        },
      },
    ]);
  };

  if (loading) return null;

  return (
    <Card className="gap-3">
      <Text style={{ fontSize: 13, fontWeight: "600", color: INK }}>Anthropic API key</Text>
      <Text style={{ fontSize: 12, color: MUTED }}>
        Lets you photograph a label instead of picking the product by hand. The photo is sent to
        Anthropic when you tap Scan, and each scan costs a cent or two on your key.
      </Text>

      {stored && !editing ? (
        <View className="flex-row items-center justify-between">
          <Text style={{ fontSize: 13, color: INK }}>{maskKey(stored)}</Text>
          <View className="flex-row gap-3">
            <TouchableOpacity onPress={() => setEditing(true)} hitSlop={8}>
              <Text style={{ fontSize: 14, fontWeight: "600", color: ACCENT }}>Replace</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={remove} hitSlop={8}>
              <Text style={{ fontSize: 14, fontWeight: "600", color: colors.danger }}>Remove</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View className="gap-2">
          <Input
            value={draft}
            onChangeText={setDraft}
            placeholder="sk-ant-…"
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
          />
          <View className="flex-row gap-2">
            <Button label="Save key" onPress={save} className="flex-1" />
            {stored && (
              <Button
                label="Cancel"
                variant="ghost"
                onPress={() => {
                  setDraft("");
                  setEditing(false);
                }}
                className="flex-1"
              />
            )}
          </View>
        </View>
      )}
    </Card>
  );
}

/** OCR.space key — the free-tier alternative reader in the comparison. */
function OcrKeyCard() {
  const [stored, setStored] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      setStored(await getOcrKey());
      setLoading(false);
    })();
  }, []);

  if (loading) return null;

  return (
    <Card className="gap-3">
      <Text style={{ fontSize: 13, fontWeight: "600", color: INK }}>OCR.space API key</Text>
      <Text style={{ fontSize: 12, color: MUTED }}>
        Free for 25,000 scans a month. Reads the label text, then matches it against the product
        list on this device — no model, no per-scan cost. Register at ocr.space.
      </Text>
      {stored ? (
        <View className="flex-row items-center justify-between">
          <Text style={{ fontSize: 13, color: INK }}>{maskKey(stored)}</Text>
          <TouchableOpacity
            hitSlop={8}
            onPress={async () => {
              await clearOcrKey();
              setStored(null);
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: "600", color: colors.danger }}>Remove</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View className="gap-2">
          <Input
            value={draft}
            onChangeText={setDraft}
            placeholder="OCR.space key"
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
          />
          <Button
            label="Save key"
            onPress={async () => {
              const value = draft.trim();
              if (!value) return;
              await setOcrKey(value);
              setStored(value);
              setDraft("");
            }}
          />
        </View>
      )}
    </Card>
  );
}

/** While on, one photo runs every reader and you pick the winner. */
function CompareModeCard() {
  const [on, setOn] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      setOn(await isCompareMode());
      setLoading(false);
    })();
  }, []);

  if (loading) return null;

  return (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          <Text style={{ fontSize: 13, fontWeight: "600", color: INK }}>Compare scan methods</Text>
          <Text style={{ fontSize: 12, color: MUTED }}>
            Runs every reader on the same photo and asks which got it right. Costs a scan on each
            paid method, so turn it off once you have an answer.
          </Text>
        </View>
        <Switch
          value={on}
          onValueChange={async (next) => {
            setOn(next);
            await setCompareMode(next);
          }}
          trackColor={{ true: ACCENT, false: colors.border }}
        />
      </View>
    </Card>
  );
}

const LANGUAGE_NAMES: Record<Language, string> = {
  pl: "Polski",
  en: "English",
};

function SectionTitle({ label }: { label: string }) {
  return <Text style={{ fontSize: 20, fontWeight: "700", color: INK }}>{label}</Text>;
}

function PetRow({ pet }: { pet: PetWithProfile }) {
  const { t } = useTranslation();
  const calc = useMemo(
    () =>
      calculateBarf({
        species: pet.species,
        weightG: pet.weightG,
        birthdate: pet.birthdate,
        activityLevel: pet.activityLevel,
        feedsBones: pet.profile.feedsBones,
        hasVeggies: pet.profile.hasVeggies,
        override: pet.profile.dailyGramsOverride,
        percentOverride: pet.profile.percentOverride,
        compositionOverride: parseCompositionOverride(pet.profile.compositionOverride),
      }),
    [pet],
  );

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={() => router.push(`/(tabs)/pets/${pet.id}` as any)}
    >
      <Card className="flex-row items-center justify-between py-6">
        <View className="flex-row items-center gap-2 flex-1">
          <PhotoAvatar uri={pet.photoUri} species={pet.species} size={40} shape="square" />
          <View className="flex-1">
            <Text style={{ fontSize: 17, fontWeight: "600", color: INK }}>{pet.name}</Text>
            <Text style={{ fontSize: 12, color: MUTED }}>
              {t("profile.dailyPortion", { grams: calc.dailyGrams })}
            </Text>
          </View>
        </View>
        <FontAwesome6 name="chevron-right" size={14} color={ACCENT} />
      </Card>
    </TouchableOpacity>
  );
}

function formatReminder(t: TFunction, leadDays: number, hour: number): string {
  const at = new Date();
  at.setHours(hour, 0, 0, 0);
  const when =
    leadDays === 0
      ? t("profile.reminderOnRunout")
      : t("profile.reminderDaysBefore", { count: leadDays });
  // "p" is date-fns' locale-aware short time: 9:00 AM in English, 09:00 in Polish.
  return t("profile.reminderAt", { when, time: formatDate(at, "time") });
}

function ReminderCard({
  leadDays,
  hour,
  onSave,
}: {
  leadDays: number;
  hour: number;
  onSave: (leadDays: number, hour: number) => void;
}) {
  const { t } = useTranslation();
  const enabled = leadDays >= 0;
  const [editing, setEditing] = useState(false);
  const [leadText, setLeadText] = useState(String(enabled ? leadDays : 2));
  const [hourDraft, setHourDraft] = useState(hour);

  const save = () => {
    const lead = parseInt(leadText, 10);
    if (!Number.isFinite(lead) || lead < 0 || lead > 14) {
      Alert.alert(t("profile.leadDaysError"));
      return;
    }
    onSave(lead, hourDraft);
    setEditing(false);
  };

  return (
    <Card className="gap-1">
      {enabled && (
        <View
          // The rule only earns its place when the edit form sits below it.
          className={`flex-row items-center justify-between ${editing ? "border-b border-border" : ""}`}
          style={{ paddingTop: 4, paddingBottom: editing ? 12 : 4 }}
        >
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => {
              setLeadText(String(leadDays));
              setHourDraft(hour);
              setEditing(true);
            }}
            className="flex-row items-center gap-2 flex-1"
          >
            <FontAwesome6 name="bell" solid size={16} color={INK} />
            <Text style={{ fontSize: 13, fontWeight: "600", color: INK }}>
              {formatReminder(t, leadDays, hour)}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityLabel={t("profile.removeReminder")}
            hitSlop={8}
            onPress={() => onSave(-1, hour)}
          >
            <FontAwesome6 name="xmark" size={16} color={INK} />
          </TouchableOpacity>
        </View>
      )}

      {editing ? (
        <View className="gap-3 pt-2">
          <Field label={t("profile.daysBeforeRunout")} hint={t("profile.daysBeforeHint")}>
            <Input value={leadText} onChangeText={setLeadText} keyboardType="number-pad" />
          </Field>
          <Field label={t("profile.timeOfDay")} hint={t("profile.timeOfDayHint")}>
            <TimeField hour={hourDraft} onChange={setHourDraft} />
          </Field>
          <View className="flex-row gap-2">
            <Button label={t("common.save")} onPress={save} className="flex-1" />
            <Button label={t("common.cancel")} variant="ghost" onPress={() => setEditing(false)} className="flex-1" />
          </View>
        </View>
      ) : (
        !enabled && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setEditing(true)}
            className="flex-row items-center gap-2"
            style={{ paddingVertical: 8 }}
          >
            <FontAwesome6 name="plus" size={14} color={ACCENT} />
            <Text style={{ fontSize: 13, fontWeight: "600", color: ACCENT }}>{t("profile.addReminder")}</Text>
          </TouchableOpacity>
        )
      )}
    </Card>
  );
}
