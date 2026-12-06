// Bentuk data cerita kartun 3D dari NEO AI STUDIO (dibuat otomatis oleh tools/production/kartun.py dari pekerjaan produksi).
// Salinan tipe yang sama ada di aplikasi: src/pm/production/kartun.ts – ubah keduanya bersamaan.
export type PlaceId =
  | "es-basis" | "es-kapal" | "es-dinding" | "es-padang" | "es-hijau"
  | "desa-rumah" | "desa-sawah" | "desa-pasar" | "desa-hutan"
  | "kota-jalan" | "kota-gedung" | "kota-taman" | "pantai"
  | "laut" | "pantai-karang" | "istana"
  | "gunung" | "kota-kuno" | "ruang" | "balairung" | "medan-perang" | "pelabuhan" | "candi" | "menara";
export type CamId = "lebar" | "sedang" | "dekat" | "udara" | "orbit" | "geser" | "naik"
  | "ekstrim" | "rendah" | "tinggi" | "ikut" | "dolly-in" | "dolly-out" | "pan" | "tilt" | "bahu";
export type Role = "penjelajah" | "pelaut" | "perwira" | "ilmuwan" | "warga" | "wanita" | "anak" | "tentara" | "penguin" | "raja" | "ratu" | "pengawal";
export type Act = "diam" | "jalan" | "lambai" | "kaget" | "duduk" | "lari" | "bicara" | "tunjuk" | "menoleh" | "obor" | "serang" | "berlutut";
export type Mood = "netral" | "senang" | "tertawa" | "kaget" | "serius" | "cemas" | "sedih" | "bingung" | "marah" | "takut";
export type TagColor = "merah" | "kuning" | "hijau" | "hitam";
/** objek cerita yang muncul di adegan (sesuai naskah) */
export type PropId = "kapal" | "perahu" | "batu-orang" | "peti" | "kuda" | "kuda-putih" | "api" | "pasukan" | "obor" | "bendera" | "tenda";
/** suasana: malam, hujan, badai (petir) atau kabut */
export type Fx = "malam" | "hujan" | "badai" | "kabut";
/** transisi MASUK ke adegan */
export type Trans = "potong" | "gelap" | "putih" | "geser" | "larut" | "waktu";
/** name = identitas tokoh (tokoh dengan nama sama selalu tampil sama di semua adegan) */
export interface CastMember { who: Role; mood: Mood; act: Act; name?: string }
export interface K3dScene {
  place: PlaceId;
  cam: CamId;
  light: "day" | "golden";
  cast: CastMember[];
  tag?: { text: string; color: TagColor } | null;
  snow?: boolean;
  props?: PropId[];
  fx?: Fx | null;
  trans?: Trans;
}
export interface NeoStoryProps {
  frames: number;
  title: string;
  hook: { topic: string; a: string; b: string } | null;
  scenes: { a: number; b: number; k: K3dScene }[];
  cues: { a: number; b: number; text: string }[];
  /** path staticFile ke audio campuran (VO + musik), atau null */
  audio: string | null;
  subtitles: boolean;
}
