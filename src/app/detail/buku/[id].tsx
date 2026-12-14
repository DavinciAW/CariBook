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
import { DetailBukuOpenLibrary } from "../../../../types/detailBuku";
import KonfirmasiHapusFavorit from "../../../components/KonfirmasiHapusFavorit";
import { ThemedText as Text } from "../../../components/themed-text";
import { useFavoritBuku } from "../../../contexts/favorit-buku-context";
import { useThemePreference } from "../../../contexts/theme-context";
import {
    ambilDetailBuku,
    BukuTidakDitemukanError,
} from "../../../services/openLibraryDetailService";
import {
    ambilRatingWork,
    RatingWork,
} from "../../../services/openLibraryRatingService";

function nilaiParam(value?: string | string[]): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function tahunParam(value?: string | string[]): number | undefined {
  const parsed = Number(nilaiParam(value));
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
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
  const [hasilDetail, setHasilDetail] = useState<{
    id: string;
    percobaan: number;
    detail?: DetailBukuOpenLibrary;
    error?: string;
  } | null>(null);
  const [hasilRating, setHasilRating] = useState<{
    id: string;
    percobaan: number;
    rating?: RatingWork | null;
    gagal?: boolean;
  } | null>(null);
  const [percobaan, setPercobaan] = useState(0);
  const [percobaanRating, setPercobaanRating] = useState(0);
  const [dialogHapusTerbuka, setDialogHapusTerbuka] = useState(false);
  const [sedangMengubahFavorit, setSedangMengubahFavorit] = useState(false);
  const requestIdRef = useRef(0);
  const requestRatingIdRef = useRef(0);

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    if (!id) return;

    ambilDetailBuku(id, {
      title: titleFallback,
      authorNames: authorFallback,
      firstPublishYear: yearFallback,
      coverId: coverFallback,
    })
      .then((detail) => {
        if (requestId !== requestIdRef.current) return;
        setHasilDetail({ id, percobaan, detail });
      })
      .catch((error: unknown) => {
        if (requestId !== requestIdRef.current) return;
        setHasilDetail({
          id,
          percobaan,
          error:
            error instanceof BukuTidakDitemukanError
              ? "Buku tidak ditemukan di Open Library."
              : "Tidak dapat memuat detail buku. Periksa koneksi internet lalu coba lagi.",
        });
      });

    return () => {
      requestIdRef.current += 1;
    };
  }, [
    id,
    titleFallback,
    authorFallback?.join(","),
    yearFallback,
    coverFallback,
    percobaan,
  ]);

  useEffect(() => {
    const requestId = ++requestRatingIdRef.current;
    if (!id) return;

    ambilRatingWork(id)
      .then((rating) => {
        if (requestId !== requestRatingIdRef.current) return;
        setHasilRating({ id, percobaan: percobaanRating, rating });
      })
      .catch(() => {
        if (requestId !== requestRatingIdRef.current) return;
        setHasilRating({ id, percobaan: percobaanRating, gagal: true });
      });

    return () => {
      requestRatingIdRef.current += 1;
    };
  }, [id, percobaanRating]);

  const hasilSaatIni =
    hasilDetail && hasilDetail.id === id && hasilDetail.percobaan === percobaan
      ? hasilDetail
      : null;
  const detail = hasilSaatIni?.detail ?? null;
  const ratingSaatIni =
    hasilRating &&
    hasilRating.id === id &&
    hasilRating.percobaan === percobaanRating
      ? hasilRating
      : null;
  const pageTitle = detail?.title ?? titleFallback ?? "Detail Buku";
  const tampilSedangMemuat = Boolean(id) && !hasilSaatIni;
  const pesanTampilan = id
    ? (hasilSaatIni?.error ?? null)
    : "Buku tidak ditemukan.";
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

  function bukaOpenLibrary() {
    if (!id) return;
    void Linking.openURL(
      `https://openlibrary.org/works/${encodeURIComponent(id)}`,
    ).catch(() => undefined);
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

          {tampilSedangMemuat && (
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

          {!tampilSedangMemuat && pesanTampilan && (
            <View style={{ gap: 14, paddingVertical: 28 }}>
              <Text style={{ color: colors.danger, fontSize: 15 }}>
                {pesanTampilan}
              </Text>
              {pesanTampilan.includes("Tidak dapat") && (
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

          {!tampilSedangMemuat && id && detail && (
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
                  {!ratingSaatIni ? (
                    <View
                      accessibilityRole="progressbar"
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 7,
                        paddingTop: 2,
                      }}
                    >
                      <ActivityIndicator size="small" color="#B8860B" />
                      <Text
                        style={{ color: colors.textSecondary, fontSize: 13 }}
                      >
                        Memuat rating...
                      </Text>
                    </View>
                  ) : ratingSaatIni.gagal ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        setPercobaanRating((current) => current + 1)
                      }
                      style={({ pressed }) => ({
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                        opacity: pressed ? 0.65 : 1,
                      })}
                    >
                      <Ionicons
                        name="refresh-outline"
                        size={15}
                        color={colors.textSecondary}
                      />
                      <Text
                        style={{ color: colors.textSecondary, fontSize: 13 }}
                      >
                        Rating tidak dapat dimuat. Coba lagi
                      </Text>
                    </Pressable>
                  ) : ratingSaatIni.rating ? (
                    <View
                      accessibilityLabel={`Rating ${ratingSaatIni.rating.average.toFixed(1).replace(".", ",")} dari 5 dari ${ratingSaatIni.rating.count} rating`}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                      }}
                    >
                      <Ionicons name="star" size={16} color="#B8860B" />
                      <Text
                        style={{ color: colors.textSecondary, fontSize: 13 }}
                      >
                        {ratingSaatIni.rating.average
                          .toFixed(1)
                          .replace(".", ",")}
                        /5 ({ratingSaatIni.rating.count} rating)
                      </Text>
                    </View>
                  ) : null}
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

              <Pressable
                accessibilityRole="link"
                onPress={bukaOpenLibrary}
                style={({ pressed }) => ({
                  minHeight: 48,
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
                  name="open-outline"
                  size={18}
                  color={colors.backgroundElement}
                />
                <Text
                  style={{
                    color: colors.backgroundElement,
                    fontWeight: "700",
                  }}
                >
                  Lihat di OpenLibrary
                </Text>
              </Pressable>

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
