// src/app/(tabs)/index.tsx
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BukuOpenLibrary } from "../../../types/buku";
import BookCard from "../../components/BookCard";
import { ThemedText as Text } from "../../components/themed-text";
import { useThemePreference } from "../../contexts/theme-context";
import { cariBuku } from "../../services/openLibraryService";
import {
    ambilRiwayatBuku,
    hapusKueriBuku,
    hapusSemuaRiwayatBuku,
    simpanKueriBuku,
} from "../../services/riwayatBukuStorage";

export default function HalamanUtama() {
  const { colors } = useThemePreference();
  const [kueri, setKueri] = useState("");
  const [hasil, setHasil] = useState<BukuOpenLibrary[]>([]);
  const [sedangMemuat, setSedangMemuat] = useState(false);
  const [sudahMencari, setSudahMencari] = useState(false);
  const [pesanError, setPesanError] = useState<string | null>(null);
  const [riwayat, setRiwayat] = useState<string[]>([]);
  const requestIdRef = useRef(0);

  useEffect(() => {
    let masihAktif = true;
    ambilRiwayatBuku()
      .then((daftar) => {
        if (masihAktif) setRiwayat(daftar);
      })
      .catch(() => undefined);

    return () => {
      masihAktif = false;
    };
  }, []);

  async function cariBukuOpenLibrary(teks = kueri) {
    const kueriBersih = teks.trim();
    if (!kueriBersih) {
      setHasil([]);
      setSudahMencari(true);
      setPesanError("Masukkan judul buku atau nama penulis.");
      return;
    }

    const requestId = ++requestIdRef.current;
    try {
      setRiwayat(await simpanKueriBuku(kueriBersih));
    } catch {
      // Tetap jalankan pencarian walau riwayat tidak bisa disimpan.
    }
    setSedangMemuat(true);
    setSudahMencari(true);
    setPesanError(null);

    try {
      const buku = await cariBuku(kueriBersih);
      if (requestId === requestIdRef.current) setHasil(buku);
    } catch {
      if (requestId === requestIdRef.current) {
        setHasil([]);
        setPesanError(
          "Tidak dapat mengambil data dari Open Library. Periksa koneksi internet lalu coba lagi.",
        );
      }
    } finally {
      if (requestId === requestIdRef.current) setSedangMemuat(false);
    }
  }

  async function hapusDariRiwayat(kueriDihapus: string) {
    const riwayatSebelumnya = riwayat;
    setRiwayat((daftar) => daftar.filter((item) => item !== kueriDihapus));
    try {
      setRiwayat(await hapusKueriBuku(kueriDihapus));
    } catch {
      setRiwayat(riwayatSebelumnya);
    }
  }

  async function hapusSemuaRiwayat() {
    const riwayatSebelumnya = riwayat;
    setRiwayat([]);
    try {
      await hapusSemuaRiwayatBuku();
    } catch {
      setRiwayat(riwayatSebelumnya);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 22,
          paddingBottom: 28,
          gap: 18,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: 5 }}>
          <Text
            style={{ color: colors.accent, fontSize: 12, fontWeight: "700" }}
          >
            CARIBOOK
          </Text>
          <Text style={{ fontSize: 26, lineHeight: 32, fontWeight: "700" }}>
            Cari buku dan penulis
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
            Telusuri katalog Open Library.
          </Text>
        </View>

        <View style={{ gap: 10 }}>
          <View
            style={{
              minHeight: 54,
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 14,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.backgroundElement,
            }}
          >
            <Ionicons
              name="search-outline"
              size={19}
              color={colors.textSecondary}
            />
            <TextInput
              value={kueri}
              onChangeText={setKueri}
              onSubmitEditing={() => void cariBukuOpenLibrary()}
              placeholder="Judul buku atau nama penulis"
              accessibilityLabel="Cari judul buku atau nama penulis"
              placeholderTextColor={colors.textSecondary}
              selectionColor={colors.accent}
              returnKeyType="search"
              style={{
                flex: 1,
                minWidth: 0,
                height: 52,
                paddingHorizontal: 11,
                color: colors.text,
                fontSize: 15,
              }}
            />
          </View>
          {kueri.length === 0 && riwayat.length > 0 && (
            <View
              style={{
                overflow: "hidden",
                borderRadius: 10,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.backgroundElement,
              }}
            >
              <View
                style={{
                  minHeight: 44,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingHorizontal: 12,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: "700" }}>
                  Pencarian terakhir
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Hapus semua riwayat pencarian"
                  hitSlop={8}
                  onPress={() => void hapusSemuaRiwayat()}
                >
                  <Text style={{ color: colors.danger, fontSize: 12 }}>
                    Hapus Riwayat
                  </Text>
                </Pressable>
              </View>
              {riwayat.map((item, index) => (
                <View
                  key={item}
                  style={{
                    minHeight: 46,
                    flexDirection: "row",
                    alignItems: "center",
                    borderBottomWidth: index === riwayat.length - 1 ? 0 : 1,
                    borderBottomColor: colors.border,
                  }}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Cari lagi ${item}`}
                    onPress={() => {
                      setKueri(item);
                      void cariBukuOpenLibrary(item);
                    }}
                    style={({ pressed }) => ({
                      flex: 1,
                      minWidth: 0,
                      minHeight: 46,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      paddingHorizontal: 12,
                      opacity: pressed ? 0.65 : 1,
                    })}
                  >
                    <Ionicons
                      name="time-outline"
                      size={16}
                      color={colors.textSecondary}
                    />
                    <Text numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>
                      {item}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Hapus ${item} dari riwayat`}
                    hitSlop={8}
                    onPress={() => void hapusDariRiwayat(item)}
                    style={({ pressed }) => ({
                      width: 42,
                      height: 44,
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: pressed ? 0.6 : 1,
                    })}
                  >
                    <Ionicons
                      name="close"
                      size={18}
                      color={colors.textSecondary}
                    />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            disabled={sedangMemuat}
            onPress={() => void cariBukuOpenLibrary()}
            style={({ pressed }) => ({
              minHeight: 48,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              borderRadius: 10,
              backgroundColor: colors.accent,
              opacity: pressed || sedangMemuat ? 0.72 : 1,
            })}
          >
            {sedangMemuat ? (
              <ActivityIndicator color={colors.backgroundElement} />
            ) : (
              <Ionicons
                name="search-outline"
                size={17}
                color={colors.backgroundElement}
              />
            )}
            <Text
              style={{
                color: colors.backgroundElement,
                fontSize: 14,
                fontWeight: "700",
              }}
            >
              {sedangMemuat ? "Mencari..." : "Cari"}
            </Text>
          </Pressable>
        </View>

        {pesanError && (
          <Text style={{ color: colors.danger, fontSize: 14 }}>
            {pesanError}
          </Text>
        )}

        {hasil.length > 0 && (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 15, fontWeight: "700" }}>
              Hasil pencarian ({hasil.length})
            </Text>
            <View
              style={{
                overflow: "hidden",
                borderRadius: 10,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.backgroundElement,
              }}
            >
              {hasil.map((buku, index) => (
                <View
                  key={buku.key || `${buku.title}-${index}`}
                  style={{
                    minHeight: 134,
                    borderBottomWidth: index === hasil.length - 1 ? 0 : 1,
                    borderBottomColor: colors.border,
                  }}
                >
                  <BookCard book={buku} />
                </View>
              ))}
            </View>
          </View>
        )}

        {sudahMencari && !sedangMemuat && !pesanError && hasil.length === 0 && (
          <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
            Tidak ada buku yang cocok dengan pencarian ini.
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
