import {
  createContext,
  PropsWithChildren,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { BukuFavorit, BukuOpenLibrary } from "../../types/buku";
import {
  ambilFavoritBuku,
  simpanFavoritBuku,
} from "../services/favoritBukuStorage";

interface FavoritBukuContextValue {
  bukuFavorit: BukuFavorit[];
  siap: boolean;
  toggleFavorit: (buku: BukuOpenLibrary) => Promise<void>;
}

const FavoritBukuContext = createContext<FavoritBukuContextValue | null>(null);

export function FavoritBukuProvider({
  children,
}: PropsWithChildren): React.JSX.Element {
  const [bukuFavorit, setBukuFavorit] = useState<BukuFavorit[]>([]);
  const [siap, setSiap] = useState(false);
  const favoritRef = useRef<BukuFavorit[]>([]);
  const antreanRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let masihAktif = true;
    ambilFavoritBuku()
      .then((buku) => {
        if (!masihAktif) return;
        favoritRef.current = buku;
        setBukuFavorit(buku);
      })
      .catch(() => undefined)
      .finally(() => {
        if (masihAktif) setSiap(true);
      });

    return () => {
      masihAktif = false;
    };
  }, []);

  function toggleFavorit(buku: BukuOpenLibrary): Promise<void> {
    const key = buku.key?.match(/^\/works\/([^/]+)$/)?.[0];
    if (!key || !siap) return Promise.resolve();

    const operasi = antreanRef.current.then(async () => {
      const sudahFavorit = favoritRef.current.some((item) => item.key === key);
      const daftarBerikutnya = sudahFavorit
        ? favoritRef.current.filter((item) => item.key !== key)
        : [...favoritRef.current, { ...buku, key }];

      await simpanFavoritBuku(daftarBerikutnya);
      favoritRef.current = daftarBerikutnya;
      setBukuFavorit(daftarBerikutnya);
    });

    antreanRef.current = operasi.catch(() => undefined);
    return operasi;
  }

  return (
    <FavoritBukuContext.Provider value={{ bukuFavorit, siap, toggleFavorit }}>
      {children}
    </FavoritBukuContext.Provider>
  );
}

export function useFavoritBuku(): FavoritBukuContextValue {
  const context = useContext(FavoritBukuContext);
  if (!context) {
    throw new Error("useFavoritBuku harus digunakan di dalam provider.");
  }
  return context;
}
