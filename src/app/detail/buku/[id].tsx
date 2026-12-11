import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Linking,
    Pressable,
    ScrollView,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BukuOpenLibrary } from "../../../../types/buku";
import {
    DetailBukuOpenLibrary,
    StatusBacaBuku,
} from "../../../../types/detailBuku";
import KonfirmasiHapusFavorit from "../../../components/KonfirmasiHapusFavorit";
import { ThemedText as Text } from "../../../components/themed-text";
import { useFavoritBuku } from "../../../contexts/favorit-buku-context";
import { useThemePreference } from "../../../contexts/theme-context";
import {
    ambilDetailBuku,
    ambilStatusBaca,
    BukuTidakDitemukanError,
    HasilStatusBaca,
} from "../../../services/openLibraryDetailService";

function nilaiParam(value?: string | string[]): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function tahunParam(value?: string | string[]): number | undefined {
  const parsed = Number(nilaiParam(value));
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

function labelStatusBaca(status: StatusBacaBuku): string {
  const labels: Record<StatusBacaBuku, string> = {
    fullAccess: "Full Access — dapat dibaca tanpa peminjaman",
    lendable: "Lendable — tersedia untuk dipinjam",
    checkedOut: "Checked Out — sedang dipinjam",
    unavailable: "Unavailable — akses baca tidak tersedia",
    unknown: "Status baca tidak diketahui",
  };
  return labels[status];
}

function formatDurasiStatusBaca(durasiDetik: number): string {
  const menit = Math.floor(durasiDetik / 60);
  const detik = durasiDetik % 60;
  return menit > 0 ? `${menit} m ${detik} dtk` : `${detik} dtk`;
}

function sampulParam(value?: string | string[]): number | undefined {
  const parsed = Number(nilaiParam(value));
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

function SampulDetail({
  coverId,
  title,
  colors,
}: {
  coverId?: number;
  title: string;
  colors: ReturnType<typeof useThemePreference>["colors"];
}) {
  const [failed, setFailed] = useState(false);
  const uri = coverId
    ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`
    : undefined;

  if (!uri || failed) {
    return (
      <View
        accessibilityLabel="Sampul tidak tersedia"
        style={{
          width: 156,
          height: 224,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 6,
          backgroundColor: colors.backgroundSelected,
        }}
      >
        <Ionicons name="book-outline" size={44} color={colors.accent} />
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      accessibilityLabel={`Sampul ${title}`}
      contentFit="cover"
      onError={() => setFailed(true)}
      style={{ width: 156, height: 224, borderRadius: 6 }}
    />
  );
}

function DetailRow({
  label,
  value,
  unavailable,
  colors,
}: {
  label: string;
  value?: string;
  unavailable: string;
  colors: ReturnType<typeof useThemePreference>["colors"];
}) {
  return (
    <View
      style={{
        gap: 4,
        paddingVertical: 11,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
      }}
    >
      <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{label}</Text>
      <Text style={{ fontSize: 14, lineHeight: 20 }}>
        {value?.trim() || unavailable}
      </Text>
    </View>
  );
}

export default function DetailBukuScreen() {
  const { colors } = useThemePreference();
  const { bukuFavorit, siap, toggleFavorit } = useFavoritBuku();
  const params = useLocalSearchParams<{
    id?: string | string[];
    title?: string | string[];
    author?: string | string[];
    year?: string | string[];
    cover?: string | string[];
  }>();
  const id = nilaiParam(params.id);
  const titleFallback = nilaiParam(params.title);
  const authorParam = nilaiParam(params.author);
  let authorFallback: string[] | undefined;
  try {
    const parsedAuthors: unknown = authorParam
      ? JSON.parse(authorParam)
      : undefined;
    if (Array.isArray(parsedAuthors)) {
      authorFallback = parsedAuthors.filter(
        (author): author is string =>
          typeof author === "string" && Boolean(author.trim()),
      );
    }
  } catch {
    authorFallback = authorParam ? [authorParam] : undefined;
  }
  const yearFallback = tahunParam(params.year);
  const coverFallback = sampulParam(params.cover);
  const [detail, setDetail] = useState<DetailBukuOpenLibrary | null>(null);
  const [aksesBaca, setAksesBaca] = useState<HasilStatusBaca>({
    status: "unknown",
  });
  const [sedangMemeriksaStatusBaca, setSedangMemeriksaStatusBaca] =
    useState(false);
  const [durasiStatusBaca, setDurasiStatusBaca] = useState(0);
  const [durasiPemeriksaanSelesai, setDurasiPemeriksaanSelesai] = useState<
    number | null
  >(null);
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [pesanError, setPesanError] = useState<string | null>(null);
  const [percobaan, setPercobaan] = useState(0);
  const [dialogHapusTerbuka, setDialogHapusTerbuka] = useState(false);
  const [sedangMengubahFavorit, setSedangMengubahFavorit] = useState(false);
  const requestIdRef = useRef(0);
  const timerStatusBacaRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    if (!id) {
      setDetail(null);
      setPesanError("Buku tidak ditemukan.");
      setSedangMemuat(false);
      return;
    }

    setSedangMemuat(true);
    setPesanError(null);
    ambilDetailBuku(id, {
      title: titleFallback,
      authorNames: authorFallback,
      firstPublishYear: yearFallback,
      coverId: coverFallback,
    })
      .then((hasil) => {
        if (requestId !== requestIdRef.current) return;
        setDetail(hasil.detail);
        setAksesBaca({ status: "unknown" });
        setDurasiStatusBaca(0);
        setDurasiPemeriksaanSelesai(null);
        if (hasil.sumberStatusBaca) {
          setSedangMemeriksaStatusBaca(true);
          const mulaiPemeriksaan = Date.now();
          const timer = setInterval(() => {
            if (requestId === requestIdRef.current) {
              setDurasiStatusBaca(
                Math.floor((Date.now() - mulaiPemeriksaan) / 1000),
              );
            }
          }, 1000);
          timerStatusBacaRef.current = timer;
          void ambilStatusBaca(hasil.sumberStatusBaca)
            .then((status) => {
              if (requestId === requestIdRef.current) setAksesBaca(status);
            })
            .finally(() => {
              clearInterval(timer);
              if (timerStatusBacaRef.current === timer) {
                timerStatusBacaRef.current = null;
              }
              if (requestId === requestIdRef.current) {
                const durasiSelesai = Math.floor(
                  (Date.now() - mulaiPemeriksaan) / 1000,
                );
                setDurasiStatusBaca(durasiSelesai);
                if (durasiSelesai >= 10) {
                  setDurasiPemeriksaanSelesai(durasiSelesai);
                }
                setSedangMemeriksaStatusBaca(false);
              }
            });
        } else {
          setSedangMemeriksaStatusBaca(false);
        }
      })
      .catch((error: unknown) => {
        if (requestId !== requestIdRef.current) return;
        setDetail(null);
        setAksesBaca({ status: "unknown" });
        setSedangMemeriksaStatusBaca(false);
        setDurasiStatusBaca(0);
        setDurasiPemeriksaanSelesai(null);
        setPesanError(
          error instanceof BukuTidakDitemukanError
            ? "Buku tidak ditemukan di Open Library."
            : "Tidak dapat memuat detail buku. Periksa koneksi internet lalu coba lagi.",
        );
      })
      .finally(() => {
        if (requestId === requestIdRef.current) setSedangMemuat(false);
      });

    return () => {
      requestIdRef.current += 1;
      if (timerStatusBacaRef.current) {
        clearInterval(timerStatusBacaRef.current);
        timerStatusBacaRef.current = null;
      }
    };
  }, [
    id,
    titleFallback,
    authorFallback?.join(","),
    yearFallback,
    coverFallback,
    percobaan,
  ]);

  const pageTitle = detail?.title ?? titleFallback ?? "Detail Buku";
  const keyBuku = id ? `/works/${id}` : undefined;
  const isFavorit = bukuFavorit.some((buku) => buku.key === keyBuku);
  const bukuUntukFavorit: BukuOpenLibrary | null =
    keyBuku && detail
      ? {
          key: keyBuku,
          title: detail.title,
          author_name: detail.authorNames,
          first_publish_year: detail.firstPublishYear,
          cover_i: detail.coverId,
        }
      : null;

  async function ubahFavorit() {
    if (!bukuUntukFavorit || sedangMengubahFavorit) return;
    setSedangMengubahFavorit(true);
    try {
      await toggleFavorit(bukuUntukFavorit);
      setDialogHapusTerbuka(false);
    } finally {
      setSedangMengubahFavorit(false);
    }
  }

  function bukaReader() {
    if (!id || aksesBaca.status !== "fullAccess") return;
    router.push({
      pathname: "/reader",
      params: {
        title: pageTitle,
        workId: id,
        editionId: aksesBaca.editionId ?? "",
        archiveIdentifier: aksesBaca.archiveIdentifier ?? "",
      },
    });
  }

  function bukaOpenLibrary() {
    if (!id) return;
    const url = aksesBaca.editionId
      ? `https://openlibrary.org/books/${aksesBaca.editionId}`
      : `https://openlibrary.org/works/${id}`;
    void Linking.openURL(url).catch(() => undefined);
  }

  return (
    <>
      <Stack.Screen options={{ title: pageTitle }} />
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
              Kembali ke hasil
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
                Memuat detail buku...
              </Text>
            </View>
          )}

          {!sedangMemuat && pesanError && (
            <View style={{ gap: 14, paddingVertical: 28 }}>
              <Text style={{ color: colors.danger, fontSize: 15 }}>
                {pesanError}
              </Text>
              {pesanError.includes("Tidak dapat") && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setPercobaan((current) => current + 1)}
                  style={({ pressed }) => ({
                    minHeight: 46,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    borderRadius: 8,
                    backgroundColor: colors.accent,
                    opacity: pressed ? 0.75 : 1,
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

          {!sedangMemuat && detail && (
            <View style={{ gap: 22 }}>
              <View style={{ alignItems: "center", gap: 18 }}>
                <SampulDetail
                  coverId={detail.coverId}
                  title={detail.title}
                  colors={colors}
                />
                <View style={{ width: "100%", gap: 8 }}>
                  <Text
                    style={{
                      fontSize: 25,
                      lineHeight: 32,
                      fontWeight: "700",
                      textAlign: "center",
                    }}
                  >
                    {detail.title}
                  </Text>
                  {detail.authorProfiles.length > 0 ? (
                    <View style={{ alignItems: "center", gap: 8 }}>
                      {detail.authorProfiles.map((author) => (
                        <View
                          key={author.id}
                          style={{
                            flexDirection: "row",
                            flexWrap: "wrap",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 8,
                          }}
                        >
                          <Pressable
                            accessibilityRole="link"
                            accessibilityLabel={`Buka profil ${author.name}`}
                            onPress={() =>
                              router.push({
                                pathname: "/detail/author/[id]",
                                params: { id: author.id, name: author.name },
                              })
                            }
                          >
                            <Text
                              style={{
                                color: colors.accent,
                                fontSize: 15,
                                lineHeight: 22,
                                textAlign: "center",
                                textDecorationLine: "underline",
                              }}
                            >
                              {author.name}
                            </Text>
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Profil Author: ${author.name}`}
                            onPress={() =>
                              router.push({
                                pathname: "/detail/author/[id]",
                                params: { id: author.id, name: author.name },
                              })
                            }
                            style={({ pressed }) => ({
                              minHeight: 32,
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 5,
                              paddingHorizontal: 9,
                              borderRadius: 7,
                              borderWidth: 1,
                              borderColor: colors.border,
                              opacity: pressed ? 0.65 : 1,
                            })}
                          >
                            <Ionicons
                              name="person-outline"
                              size={14}
                              color={colors.accent}
                            />
                            <Text
                              style={{
                                color: colors.accent,
                                fontSize: 12,
                                fontWeight: "600",
                              }}
                            >
                              Profil Author
                            </Text>
                          </Pressable>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text
                      style={{
                        color: colors.textSecondary,
                        fontSize: 15,
                        lineHeight: 22,
                        textAlign: "center",
                      }}
                    >
                      {detail.authorNames.join(", ") ||
                        "Penulis tidak tersedia"}
                    </Text>
                  )}
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  isFavorit ? "Hapus dari Favorit" : "Favorit"
                }
                accessibilityState={{ checked: isFavorit, disabled: !siap }}
                disabled={!siap || !bukuUntukFavorit || sedangMengubahFavorit}
                onPress={() => {
                  if (isFavorit) {
                    setDialogHapusTerbuka(true);
                  } else {
                    void ubahFavorit();
                  }
                }}
                style={({ pressed }) => ({
                  minHeight: 48,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  borderRadius: 9,
                  backgroundColor: isFavorit
                    ? colors.backgroundElement
                    : colors.accent,
                  borderWidth: isFavorit ? 1 : 0,
                  borderColor: colors.border,
                  opacity: pressed || !siap || sedangMengubahFavorit ? 0.7 : 1,
                })}
              >
                {sedangMengubahFavorit ? (
                  <ActivityIndicator
                    color={isFavorit ? colors.danger : colors.backgroundElement}
                  />
                ) : (
                  <Ionicons
                    name={isFavorit ? "heart" : "heart-outline"}
                    size={18}
                    color={isFavorit ? colors.danger : colors.backgroundElement}
                  />
                )}
                <Text
                  style={{
                    color: isFavorit ? colors.danger : colors.backgroundElement,
                    fontWeight: "700",
                  }}
                >
                  {isFavorit ? "Hapus dari Favorit" : "Favorit"}
                </Text>
              </Pressable>

              <View
                style={{
                  paddingHorizontal: 14,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.backgroundElement,
                }}
              >
                <DetailRow
                  label="Tahun terbit pertama"
                  value={detail.firstPublishYear?.toString()}
                  unavailable="Tahun terbit pertama tidak tersedia"
                  colors={colors}
                />
              </View>

              <View
                style={{
                  paddingHorizontal: 14,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.backgroundElement,
                }}
              >
                <DetailRow
                  label="Status baca"
                  value={
                    sedangMemeriksaStatusBaca
                      ? "Memeriksa status baca..."
                      : labelStatusBaca(aksesBaca.status)
                  }
                  unavailable="Status baca tidak diketahui"
                  colors={colors}
                />
                {sedangMemeriksaStatusBaca && durasiStatusBaca >= 10 && (
                  <Text
                    style={{
                      paddingBottom: 10,
                      color: colors.textSecondary,
                      fontSize: 12,
                    }}
                  >
                    Proses ini bisa memakan waktu sangat lama ·{" "}
                    {formatDurasiStatusBaca(durasiStatusBaca)}
                  </Text>
                )}
                {!sedangMemeriksaStatusBaca &&
                  durasiPemeriksaanSelesai !== null && (
                    <Text
                      style={{
                        paddingBottom: 10,
                        color: colors.textSecondary,
                        fontSize: 12,
                      }}
                    >
                      Waktu pemeriksaan:{" "}
                      {formatDurasiStatusBaca(durasiPemeriksaanSelesai)}
                    </Text>
                  )}
                {aksesBaca.status === "fullAccess" && (
                  <Text
                    style={{
                      paddingVertical: 10,
                      color: colors.textSecondary,
                      fontSize: 12,
                      lineHeight: 18,
                    }}
                  >
                    Preview menampilkan paling banyak 500 kata sebelum dibuka di
                    Open Library.
                  </Text>
                )}
                {!sedangMemeriksaStatusBaca &&
                  aksesBaca.status === "fullAccess" && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={bukaReader}
                      style={({ pressed }) => ({
                        minHeight: 46,
                        marginBottom: 12,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 8,
                        borderRadius: 9,
                        backgroundColor: colors.accent,
                        opacity: pressed ? 0.75 : 1,
                      })}
                    >
                      <Ionicons
                        name="book-outline"
                        size={18}
                        color={colors.backgroundElement}
                      />
                      <Text
                        style={{
                          color: colors.backgroundElement,
                          fontWeight: "700",
                        }}
                      >
                        Baca
                      </Text>
                    </Pressable>
                  )}
                {!sedangMemeriksaStatusBaca &&
                  aksesBaca.status === "lendable" && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={bukaOpenLibrary}
                      style={({ pressed }) => ({
                        minHeight: 46,
                        marginBottom: 12,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 8,
                        borderRadius: 9,
                        backgroundColor: colors.accent,
                        opacity: pressed ? 0.75 : 1,
                      })}
                    >
                      <Ionicons
                        name="library-outline"
                        size={18}
                        color={colors.backgroundElement}
                      />
                      <Text
                        style={{
                          color: colors.backgroundElement,
                          fontWeight: "700",
                        }}
                      >
                        Pinjam
                      </Text>
                    </Pressable>
                  )}
              </View>

              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 17, fontWeight: "700" }}>
                  Sinopsis
                </Text>
                <Text
                  style={{
                    color: colors.textSecondary,
                    fontSize: 14,
                    lineHeight: 22,
                  }}
                >
                  {detail.description || "Tulisan tidak tersedia"}
                </Text>
              </View>

              <View style={{ gap: 2 }}>
                <Text
                  style={{ fontSize: 17, fontWeight: "700", marginBottom: 4 }}
                >
                  Data edisi teratas
                </Text>
                <DetailRow
                  label="Penerbit"
                  value={detail.publishers.join(", ")}
                  unavailable="Penerbit tidak tersedia"
                  colors={colors}
                />
                <DetailRow
                  label="Jumlah halaman"
                  value={
                    detail.pageCount ? `${detail.pageCount} halaman` : undefined
                  }
                  unavailable="Jumlah halaman tidak tersedia"
                  colors={colors}
                />
                <DetailRow
                  label="ISBN"
                  value={detail.isbns.join(", ")}
                  unavailable="ISBN tidak tersedia"
                  colors={colors}
                />
                <DetailRow
                  label="Bahasa"
                  value={detail.languages.join(", ")}
                  unavailable="Bahasa tidak tersedia"
                  colors={colors}
                />
                <DetailRow
                  label="Subjek / kategori"
                  value={detail.subjects.join(", ")}
                  unavailable="Subjek tidak tersedia"
                  colors={colors}
                />
              </View>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
      <KonfirmasiHapusFavorit
        visible={dialogHapusTerbuka}
        judulBuku={detail?.title ?? titleFallback ?? "buku ini"}
        sedangMengubahFavorit={sedangMengubahFavorit}
        onBatal={() => setDialogHapusTerbuka(false)}
        onKonfirmasi={() => void ubahFavorit()}
      />
    </>
  );
}
