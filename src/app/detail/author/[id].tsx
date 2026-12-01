import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  HalamanKaryaAuthor,
  ProfilAuthorOpenLibrary,
} from "../../../../types/author";
import BookCard from "../../../components/BookCard";
import { ThemedText as Text } from "../../../components/themed-text";
import { useThemePreference } from "../../../contexts/theme-context";
import {
  ambilKaryaAuthor,
  ambilProfilAuthor,
  AuthorTidakDitemukanError,
  JUMLAH_KARYA_PER_HALAMAN,
} from "../../../services/openLibraryAuthorService";

function parameterTunggal(value?: string | string[]): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function potretAuthor(
  profil: ProfilAuthorOpenLibrary,
  gagal: boolean,
  setGagal: (gagal: boolean) => void,
  warna: ReturnType<typeof useThemePreference>["colors"],
) {
  if (!profil.photoId || gagal) {
    return (
      <View
        accessibilityLabel="Foto author tidak tersedia"
        style={{
          width: 124,
          height: 124,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 62,
          backgroundColor: warna.backgroundSelected,
        }}
      >
        <Ionicons name="person-outline" size={52} color={warna.accent} />
      </View>
    );
  }

  return (
    <Image
      source={{
        uri: `https://covers.openlibrary.org/a/id/${profil.photoId}-M.jpg`,
      }}
      accessibilityLabel={`Foto ${profil.name ?? "author"}`}
      contentFit="cover"
      onError={() => setGagal(true)}
      style={{ width: 124, height: 124, borderRadius: 62 }}
    />
  );
}

export default function ProfilAuthorScreen() {
  const { colors } = useThemePreference();
  const params = useLocalSearchParams<{
    id?: string | string[];
    name?: string | string[];
  }>();
  const id = parameterTunggal(params.id);
  const fallbackName = parameterTunggal(params.name);
  const [profil, setProfil] = useState<ProfilAuthorOpenLibrary | null>(null);
  const [buku, setBuku] = useState<HalamanKaryaAuthor["books"]>([]);
  const [jumlahKarya, setJumlahKarya] = useState(0);
  const [halaman, setHalaman] = useState(1);
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [memuatKarya, setMemuatKarya] = useState(false);
  const [fotoGagal, setFotoGagal] = useState(false);
  const [pesanError, setPesanError] = useState<string | null>(null);
  const [pesanKaryaError, setPesanKaryaError] = useState<string | null>(null);
  const [percobaan, setPercobaan] = useState(0);
  const requestIdRef = useRef(0);
  const jumlahHalaman = Math.ceil(jumlahKarya / JUMLAH_KARYA_PER_HALAMAN);
  const namaAuthor = profil?.name ?? fallbackName ?? "Author";

  useEffect(() => {
    let masihAktif = true;
    const requestId = ++requestIdRef.current;

    async function muatProfil() {
      if (!id) {
        setProfil(null);
        setPesanError("Data author tidak tersedia.");
        setSedangMemuat(false);
        return;
      }

      try {
        const dataProfil = await ambilProfilAuthor(id);
        if (!masihAktif) return;
        setProfil(dataProfil);
        setFotoGagal(false);
        setPesanError(null);

        try {
          const dataKarya = await ambilKaryaAuthor(id, 1, dataProfil.name);
          if (!masihAktif) return;
          setBuku(dataKarya.books);
          setJumlahKarya(dataKarya.total);
          setHalaman(1);
          setPesanKaryaError(null);
        } catch {
          if (masihAktif) {
            setBuku([]);
            setJumlahKarya(0);
            setPesanKaryaError("Daftar karya belum dapat dimuat.");
          }
        }
      } catch (error: unknown) {
        if (!masihAktif || requestId !== requestIdRef.current) return;
        setProfil(null);
        setPesanError(
          error instanceof AuthorTidakDitemukanError
            ? "Data author tidak tersedia."
            : "Tidak dapat memuat profil author. Periksa koneksi internet lalu coba lagi.",
        );
      } finally {
        if (masihAktif) setSedangMemuat(false);
      }
    }

    void muatProfil();
    return () => {
      masihAktif = false;
      requestIdRef.current += 1;
    };
  }, [id, percobaan]);

  async function bukaHalaman(target: number) {
    if (
      !id ||
      !profil ||
      target < 1 ||
      target > jumlahHalaman ||
      target === halaman
    ) {
      return;
    }
    setMemuatKarya(true);
    setPesanKaryaError(null);
    try {
      const data = await ambilKaryaAuthor(id, target, profil.name);
      setBuku(data.books);
      setJumlahKarya(data.total);
      setHalaman(target);
    } catch {
      setPesanKaryaError("Tidak dapat memuat halaman karya ini. Coba lagi.");
    } finally {
      setMemuatKarya(false);
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: namaAuthor }} />
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 18,
            paddingTop: 16,
            paddingBottom: 32,
            gap: 20,
          }}
        >
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/")
            }
            style={({ pressed }) => ({
              alignSelf: "flex-start",
              minHeight: 40,
              flexDirection: "row",
              alignItems: "center",
              gap: 7,
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <Ionicons name="arrow-back" size={18} color={colors.accent} />
            <Text style={{ color: colors.accent, fontWeight: "600" }}>
              Kembali
            </Text>
          </Pressable>

          {sedangMemuat && (
            <View
              accessibilityRole="progressbar"
              style={{
                minHeight: 240,
                alignItems: "center",
                justifyContent: "center",
                gap: 12,
              }}
            >
              <ActivityIndicator size="large" color={colors.accent} />
              <Text style={{ color: colors.textSecondary }}>
                Memuat profil author...
              </Text>
            </View>
          )}

          {!sedangMemuat && pesanError && (
            <View
              style={{ alignItems: "center", gap: 12, paddingVertical: 28 }}
            >
              <Ionicons
                name="person-circle-outline"
                size={64}
                color={colors.textSecondary}
              />
              <Text
                style={{
                  color: colors.danger,
                  fontSize: 15,
                  textAlign: "center",
                }}
              >
                {pesanError}
              </Text>
              {pesanError.includes("Tidak dapat") && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setSedangMemuat(true);
                    setPercobaan((nilai) => nilai + 1);
                  }}
                  style={({ pressed }) => ({
                    minHeight: 44,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    paddingHorizontal: 14,
                    borderRadius: 8,
                    backgroundColor: colors.accent,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Ionicons
                    name="refresh-outline"
                    size={17}
                    color={colors.backgroundElement}
                  />
                  <Text
                    style={{
                      color: colors.backgroundElement,
                      fontWeight: "700",
                    }}
                  >
                    Coba lagi
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {!sedangMemuat && profil && (
            <View style={{ gap: 24 }}>
              <View style={{ alignItems: "center", gap: 14 }}>
                {potretAuthor(profil, fotoGagal, setFotoGagal, colors)}
                <Text
                  style={{
                    fontSize: 24,
                    lineHeight: 31,
                    fontWeight: "700",
                    textAlign: "center",
                  }}
                >
                  {profil.name || "Tidak tersedia"}
                </Text>
              </View>

              <View
                style={{
                  paddingHorizontal: 14,
                  borderRadius: 9,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.backgroundElement,
                }}
              >
                <View
                  style={{
                    gap: 4,
                    paddingVertical: 11,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border,
                  }}
                >
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    Tahun lahir
                  </Text>
                  <Text style={{ fontSize: 14 }}>
                    {profil.birthDate || "Tidak tersedia"}
                  </Text>
                </View>
                <View style={{ gap: 4, paddingVertical: 11 }}>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    Tahun meninggal
                  </Text>
                  <Text style={{ fontSize: 14 }}>
                    {profil.deathDate || "Tidak tersedia"}
                  </Text>
                </View>
              </View>

              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 17, fontWeight: "700" }}>
                  Biografi
                </Text>
                <Text
                  numberOfLines={8}
                  style={{
                    color: colors.textSecondary,
                    fontSize: 14,
                    lineHeight: 22,
                  }}
                >
                  {profil.biography || "Tidak tersedia"}
                </Text>
              </View>

              <View style={{ gap: 10 }}>
                <Text style={{ fontSize: 17, fontWeight: "700" }}>
                  Buku karya {namaAuthor}
                </Text>
                {pesanKaryaError ? (
                  <Text style={{ color: colors.danger, fontSize: 14 }}>
                    {pesanKaryaError}
                  </Text>
                ) : jumlahKarya === 0 ? (
                  <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
                    Daftar buku author belum tersedia.
                  </Text>
                ) : (
                  <>
                    {memuatKarya ? (
                      <View
                        style={{
                          minHeight: 100,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <ActivityIndicator color={colors.accent} />
                      </View>
                    ) : (
                      <View
                        style={{
                          overflow: "hidden",
                          borderRadius: 9,
                          borderWidth: 1,
                          borderColor: colors.border,
                          backgroundColor: colors.backgroundElement,
                        }}
                      >
                        {buku.map((item, index) => (
                          <View
                            key={item.key || `${item.title}-${index}`}
                            style={{
                              minHeight: 134,
                              borderBottomWidth:
                                index === buku.length - 1 ? 0 : 1,
                              borderBottomColor: colors.border,
                            }}
                          >
                            <BookCard book={item} />
                          </View>
                        ))}
                      </View>
                    )}

                    {jumlahHalaman > 1 && (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ alignItems: "center", gap: 6 }}
                      >
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Halaman sebelumnya"
                          accessibilityState={{
                            disabled: halaman === 1 || memuatKarya,
                          }}
                          disabled={halaman === 1 || memuatKarya}
                          onPress={() => void bukaHalaman(halaman - 1)}
                          style={{
                            width: 36,
                            height: 36,
                            alignItems: "center",
                            justifyContent: "center",
                            opacity: halaman === 1 ? 0.4 : 1,
                          }}
                        >
                          <Ionicons
                            name="chevron-back"
                            size={18}
                            color={colors.accent}
                          />
                        </Pressable>
                        {Array.from(
                          { length: jumlahHalaman },
                          (_, index) => index + 1,
                        ).map((nomor) => {
                          const aktif = nomor === halaman;
                          return (
                            <Pressable
                              key={nomor}
                              accessibilityRole="button"
                              accessibilityLabel={`Halaman ${nomor}`}
                              accessibilityState={{
                                selected: aktif,
                                disabled: memuatKarya,
                              }}
                              disabled={memuatKarya}
                              onPress={() => void bukaHalaman(nomor)}
                              style={({ pressed }) => ({
                                width: 36,
                                height: 36,
                                alignItems: "center",
                                justifyContent: "center",
                                borderRadius: 7,
                                backgroundColor: aktif
                                  ? colors.accent
                                  : "transparent",
                                opacity: pressed || memuatKarya ? 0.65 : 1,
                              })}
                            >
                              <Text
                                style={{
                                  color: aktif
                                    ? colors.backgroundElement
                                    : colors.text,
                                  fontSize: 13,
                                  fontWeight: aktif ? "700" : "500",
                                }}
                              >
                                {nomor}
                              </Text>
                            </Pressable>
                          );
                        })}
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Halaman berikutnya"
                          accessibilityState={{
                            disabled: halaman === jumlahHalaman || memuatKarya,
                          }}
                          disabled={halaman === jumlahHalaman || memuatKarya}
                          onPress={() => void bukaHalaman(halaman + 1)}
                          style={{
                            width: 36,
                            height: 36,
                            alignItems: "center",
                            justifyContent: "center",
                            opacity: halaman === jumlahHalaman ? 0.4 : 1,
                          }}
                        >
                          <Ionicons
                            name="chevron-forward"
                            size={18}
                            color={colors.accent}
                          />
                        </Pressable>
                      </ScrollView>
                    )}
                    <Text
                      style={{
                        color: colors.textSecondary,
                        fontSize: 12,
                        textAlign: "center",
                      }}
                    >
                      Halaman {halaman} dari {jumlahHalaman}
                    </Text>
                  </>
                )}
              </View>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </>
  );
}
