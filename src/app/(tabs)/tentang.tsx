// app/(tabs)/tentang.tsx
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ThemedText as Text } from "../../components/themed-text";
import { spacing, typeScale } from "../../constants/styles";
import { useThemePreference } from "../../contexts/theme-context";

export default function TabTentang() {
  const { colors } = useThemePreference();
  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: colors.background,
      }}
    >
      <View style={{ padding: spacing.sedang, gap: spacing.sedang }}>
        <View style={{ gap: 4 }}>
          <Text
            style={{
              color: colors.accentStrong,
              fontSize: 12,
              fontWeight: "700",
            }}
          >
            CARIBOOK
          </Text>
          <Text
            accessibilityLabel="Judul halaman Tentang Aplikasi"
            style={{ fontSize: typeScale.judul, fontWeight: "700" }}
          >
            Tentang Aplikasi
          </Text>
        </View>

        <View
          style={{
            padding: 20,
            alignItems: "center",
            gap: 14,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.backgroundElement,
          }}
        >
          <Image
            source={require("../../../Logo_CariBook.png")}
            accessibilityLabel="Logo CariBook, buku terbuka dengan kaca pembesar"
            contentFit="cover"
            style={{ width: 128, height: 128, borderRadius: 14 }}
          />
          <View style={{ alignItems: "center", gap: 6 }}>
            <Text style={{ fontSize: 24, fontWeight: "700" }}>CariBook</Text>
            <Text
              style={{
                color: colors.textSecondary,
                fontSize: typeScale.isi,
                lineHeight: 21,
                textAlign: "center",
              }}
            >
              Temukan bacaan berikutnya, jelajahi karya penulis, dan simpan
              buku yang ingin kamu baca dari katalog Open Library.
            </Text>
          </View>
          <View
            style={{
              width: "100%",
              height: 1,
              backgroundColor: colors.border,
            }}
          />
          <View
            style={{
              width: "100%",
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
            }}
          >
            <Ionicons name="library-outline" size={18} color={colors.accent} />
            <Text style={{ color: colors.textSecondary, fontSize: 13, flex: 1 }}>
              Katalog buku
            </Text>
            <Text style={{ fontSize: 13, fontWeight: "600" }}>
              Open Library
            </Text>
          </View>
          <View
            style={{
              width: "100%",
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <Ionicons name="person-outline" size={18} color={colors.accent} />
            <Text style={{ color: colors.textSecondary, fontSize: 13, flex: 1 }}>
              Dibuat oleh
            </Text>
            <Text style={{ fontSize: 13, fontWeight: "600", textAlign: "right" }}>
              Davin Aurellio W
            </Text>
          </View>
          <View
            style={{
              width: "100%",
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
            }}
          >
            <Ionicons name="pricetag-outline" size={18} color={colors.accent} />
            <Text style={{ color: colors.textSecondary, fontSize: 13, flex: 1 }}>
              Versi
            </Text>
            <Text style={{ fontSize: 13, fontWeight: "600" }}>1.0.0</Text>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}
