import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import BookCard from "../../components/BookCard";
import { ThemedText as Text } from "../../components/themed-text";
import { useFavoritBuku } from "../../contexts/favorit-buku-context";
import { useThemePreference } from "../../contexts/theme-context";

const BATAS_TAMPILAN_AWAL = 5;

export default function TabFavorit() {
  const { colors } = useThemePreference();
  const { bukuFavorit, siap } = useFavoritBuku();
  const [tampilkanSemua, setTampilkanSemua] = useState(false);
  const bukuDitampilkan = tampilkanSemua
    ? bukuFavorit
    : bukuFavorit.slice(0, BATAS_TAMPILAN_AWAL);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 18, paddingBottom: 28, gap: 18 }}
      >
        <View style={{ gap: 5 }}>
          <Text
            style={{
              color: colors.accentStrong,
              fontSize: 12,
              fontWeight: "700",
            }}
          >
            PERPUSTAKAAN PRIBADI
          </Text>
          <Text style={{ fontSize: 25, lineHeight: 31, fontWeight: "700" }}>
            Favorit
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
            Simpan buku yang ingin kamu baca atau temukan lagi.
          </Text>
        </View>

        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name="heart" size={18} color={colors.accent} />
            <Text style={{ fontSize: 15, fontWeight: "700" }}>
              Buku favorit
            </Text>
            <Text
              style={{
                color: colors.textSecondary,
                fontSize: 12,
                marginLeft: "auto",
              }}
            >
              {bukuFavorit.length} buku
            </Text>
          </View>
          <View
            style={{
              overflow: "hidden",
              borderRadius: 10,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.backgroundElement,
            }}
          >
            {!siap ? (
              <ActivityIndicator
                accessibilityLabel="Memuat buku favorit"
                color={colors.accent}
                style={{ padding: 22 }}
              />
            ) : bukuFavorit.length === 0 ? (
              <View style={{ padding: 16, gap: 5 }}>
                <View
                  style={{
                    width: 48,
                    height: 48,
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 8,
                    borderRadius: 12,
                    backgroundColor: colors.backgroundSelected,
                  }}
                >
                  <Ionicons
                    name="book-outline"
                    size={24}
                    color={colors.accent}
                  />
                </View>
                <Text style={{ fontSize: 16, fontWeight: "700" }}>
                  Rak bukumu masih kosong
                </Text>
                <Text
                  style={{
                    color: colors.textSecondary,
                    fontSize: 13,
                    lineHeight: 19,
                  }}
                >
                  Ketuk ikon hati pada buku untuk menambahkannya ke sini.
                </Text>
              </View>
            ) : (
              bukuDitampilkan.map((buku, index) => (
                <View
                  key={buku.key}
                  style={{
                    minHeight: 134,
                    borderBottomWidth:
                      index === bukuDitampilkan.length - 1 ? 0 : 1,
                    borderBottomColor: colors.border,
                  }}
                >
                  <BookCard book={buku} />
                </View>
              ))
            )}
          </View>
          {siap &&
            bukuFavorit.length > BATAS_TAMPILAN_AWAL &&
            (
              <Pressable
                accessibilityRole="button"
                onPress={() => setTampilkanSemua((value) => !value)}
                style={({ pressed }) => ({
                  minHeight: 46,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 7,
                  borderRadius: 9,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.backgroundElement,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Text style={{ color: colors.accent, fontWeight: "700" }}>
                  {tampilkanSemua ? "Tampilkan Lebih Sedikit" : "Lihat Semua"}
                </Text>
                <Ionicons
                  name={tampilkanSemua ? "chevron-up" : "chevron-down"}
                  size={16}
                  color={colors.accent}
                />
              </Pressable>
            )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
