// src/app/(tabs)/pengaturan.tsx
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ThemedText } from "../../components/themed-text";
import { ThemeMode, useThemePreference } from "../../contexts/theme-context";

const PILIHAN_TEMA: { mode: ThemeMode; label: string }[] = [
  { mode: "light", label: "Terang" },
  { mode: "dark", label: "Gelap" },
  { mode: "system", label: "Ikuti Sistem" },
];

export default function TabPengaturan() {
  const { colors, mode, setMode } = useThemePreference();
  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: colors.background,
      }}
    >
      <ScrollView
        contentContainerStyle={{ padding: 18, paddingBottom: 28, gap: 22 }}
      >
        <View style={{ gap: 5 }}>
          <ThemedText
            style={{
              color: colors.accentStrong,
              fontSize: 12,
              fontWeight: "700",
            }}
          >
            CARIBOOK
          </ThemedText>
          <ThemedText
            style={{ fontSize: 25, lineHeight: 31, fontWeight: "700" }}
          >
            Pengaturan
          </ThemedText>
          <ThemedText style={{ color: colors.textSecondary, fontSize: 14 }}>
            Atur tampilan aplikasi sesuai kenyamananmu.
          </ThemedText>
        </View>

        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name="contrast-outline" size={19} color={colors.accent} />
            <ThemedText style={{ fontSize: 15, fontWeight: "700" }}>
              Tampilan
            </ThemedText>
          </View>
          <View
            accessibilityRole="radiogroup"
            style={{
              flexDirection: "row",
              padding: 4,
              borderRadius: 12,
              backgroundColor: colors.backgroundElement,
              borderColor: colors.border,
              borderWidth: 1,
            }}
          >
            {PILIHAN_TEMA.map((pilihan) => {
              const dipilih = mode === pilihan.mode;
              return (
                <Pressable
                  key={pilihan.mode}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: dipilih }}
                  onPress={() => setMode(pilihan.mode)}
                  style={({ pressed }) => ({
                    flex: 1,
                    minHeight: 42,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 9,
                    backgroundColor: dipilih
                      ? colors.backgroundSelected
                      : "transparent",
                    opacity: pressed ? 0.72 : 1,
                  })}
                >
                  <ThemedText
                    style={{
                      color: dipilih ? colors.accent : colors.textSecondary,
                      fontWeight: dipilih ? "700" : "500",
                      fontSize: 13,
                    }}
                  >
                    {pilihan.label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            marginTop: 4,
            padding: 16,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.backgroundElement,
          }}
        >
          <Image
            source={require("../../../Logo_CariBook.png")}
            accessibilityLabel="Logo CariBook"
            contentFit="cover"
            style={{ width: 48, height: 48, borderRadius: 8 }}
          />
          <View style={{ flex: 1, gap: 3 }}>
            <ThemedText style={{ fontWeight: "700", fontSize: 15 }}>
              Koleksi bukumu
            </ThemedText>
            <ThemedText style={{ color: colors.textSecondary, fontSize: 12 }}>
              Favorit disimpan di perangkat ini.
            </ThemedText>
          </View>
          <Ionicons name="bookmarks-outline" size={20} color={colors.accent} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
