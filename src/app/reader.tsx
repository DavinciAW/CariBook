import Ionicons from "@expo/vector-icons/Ionicons";
import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Linking,
    Pressable,
    ScrollView,
    Switch,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ThemedText as Text } from "../components/themed-text";
import { Colors } from "../constants/theme";
import { useThemePreference } from "../contexts/theme-context";
import { ambilPreviewTeks } from "../services/openLibraryDetailService";

function nilaiParam(value?: string | string[]): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function ReaderScreen() {
  const { resolvedTheme } = useThemePreference();
  const params = useLocalSearchParams<{
    title?: string | string[];
    workId?: string | string[];
    editionId?: string | string[];
    archiveIdentifier?: string | string[];
  }>();
  const title = nilaiParam(params.title) ?? "Reader";
  const workId = nilaiParam(params.workId);
  const editionId = nilaiParam(params.editionId);
  const archiveIdentifier = nilaiParam(params.archiveIdentifier);
  const [modeGelap, setModeGelap] = useState(resolvedTheme === "dark");
  const [ukuranFont, setUkuranFont] = useState(14);
  const [teks, setTeks] = useState("");
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [pesanError, setPesanError] = useState<string | null>(null);
  const colors = Colors[modeGelap ? "dark" : "light"];

  useEffect(() => {
    let masihAktif = true;
    if (!archiveIdentifier) return;
    ambilPreviewTeks(archiveIdentifier)
      .then((preview) => {
        if (masihAktif) setTeks(preview);
      })
      .catch(() => {
        if (masihAktif) {
          setPesanError("Preview teks tidak tersedia untuk item ini.");
        }
      })
      .finally(() => {
        if (masihAktif) setSedangMemuat(false);
      });

    return () => {
      masihAktif = false;
    };
  }, [archiveIdentifier]);

  const kata = teks.match(/\S+/g) ?? [];
  const teksPreview = `${kata.slice(0, 500).join(" ")}${kata.length > 500 ? " ..." : ""}`;
  const pesanPreview = archiveIdentifier
    ? pesanError
    : "Preview teks tidak tersedia untuk item ini.";
  const urlOpenLibrary =
    editionId && /^OL[A-Za-z0-9]+M$/.test(editionId)
      ? `https://openlibrary.org/books/${editionId}`
      : workId && /^[A-Za-z0-9_-]+$/.test(workId)
        ? `https://openlibrary.org/works/${workId}`
        : undefined;

  function lanjutBaca() {
    if (urlOpenLibrary)
      void Linking.openURL(urlOpenLibrary).catch(() => undefined);
  }

  return (
    <>
      <Stack.Screen options={{ title }} />
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <ScrollView
          contentContainerStyle={{
            width: "100%",
            maxWidth: 800,
            alignSelf: "center",
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: 36,
            gap: 24,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingBottom: 16,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            }}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <Ionicons
                name={modeGelap ? "moon-outline" : "sunny-outline"}
                size={19}
                color={colors.accent}
              />
              <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
                Mode gelap
              </Text>
              <Switch
                accessibilityLabel="Mode gelap reader"
                value={modeGelap}
                onValueChange={setModeGelap}
                trackColor={{ false: colors.border, true: colors.accent }}
                thumbColor={colors.backgroundElement}
              />
            </View>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Perkecil ukuran teks"
                disabled={ukuranFont <= 12}
                onPress={() =>
                  setUkuranFont((nilai) => Math.max(12, nilai - 2))
                }
                style={({ pressed }) => ({
                  width: 40,
                  height: 40,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: colors.border,
                  opacity: ukuranFont <= 12 ? 0.4 : pressed ? 0.65 : 1,
                })}
              >
                <Ionicons name="remove" size={19} color={colors.text} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Perbesar ukuran teks"
                disabled={ukuranFont >= 24}
                onPress={() =>
                  setUkuranFont((nilai) => Math.min(24, nilai + 2))
                }
                style={({ pressed }) => ({
                  width: 40,
                  height: 40,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: colors.border,
                  opacity: ukuranFont >= 24 ? 0.4 : pressed ? 0.65 : 1,
                })}
              >
                <Ionicons name="add" size={19} color={colors.text} />
              </Pressable>
            </View>
          </View>

          <View style={{ gap: 18 }}>
            <Text style={{ fontSize: 24, lineHeight: 31, fontWeight: "700" }}>
              {title}
            </Text>
            {archiveIdentifier && sedangMemuat ? (
              <View
                style={{
                  minHeight: 180,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 12,
                }}
              >
                <ActivityIndicator color={colors.accent} />
                <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
                  Memuat preview teks...
                </Text>
              </View>
            ) : pesanPreview ? (
              <Text
                accessibilityRole="alert"
                style={{
                  color: colors.textSecondary,
                  fontSize: 15,
                  lineHeight: 23,
                }}
              >
                {pesanPreview}
              </Text>
            ) : (
              <Text
                testID="reader-preview"
                style={{
                  color: colors.text,
                  fontSize: ukuranFont,
                  lineHeight: Math.round(ukuranFont * 1.75),
                }}
              >
                {teksPreview}
              </Text>
            )}
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={!urlOpenLibrary}
            onPress={lanjutBaca}
            style={({ pressed }) => ({
              minHeight: 50,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 9,
              borderRadius: 8,
              backgroundColor: colors.accent,
              opacity: !urlOpenLibrary ? 0.45 : pressed ? 0.75 : 1,
            })}
          >
            <Ionicons
              name="open-outline"
              size={18}
              color={colors.backgroundElement}
            />
            <Text
              style={{
                color: colors.backgroundElement,
                fontSize: 14,
                fontWeight: "700",
              }}
            >
              Lanjut Baca di OpenLibrary
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}
