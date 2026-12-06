// Bentuk data cerita kartun 3D dari NEO AI STUDIO (dibuat otomatis oleh tools/production/kartun.py dari pekerjaan produksi).
// Salinan tipe yang sama ada di aplikasi: src/pm/production/kartun.ts – ubah keduanya bersamaan.
export type PlaceId =
  | "es-basis" | "es-kapal" | "es-dinding" | "es-padang" | "es-hijau"
  | "desa-rumah" | "desa-sawah" | "desa-pasar" | "desa-hutan"
  | "kota-jalan" | "kota-gedung" | "kota-taman" | "pantai";
export type CamId = "lebar" | "sedang" | "dekat" | "udara" | "orbit" | "geser" | "naik";
export type Role = "penjelajah" | "pelaut" | "perwira" | "ilmuwan" | "warga" | "wanita" | "anak" | "tentara" | "penguin";
export type Act = "diam" | "jalan" | "lambai" | "kaget" | "duduk";
export type Mood = "netral" | "senang" | "tertawa" | "kaget" | "serius" | "cemas" | "sedih" | "bingung";
export type TagColor = "merah" | "kuning" | "hijau" | "hitam";
export interface CastMember { who: Role; mood: Mood; act: Act }
export interface K3dScene {
  place: PlaceId;
  cam: CamId;
  light: "day" | "golden";
  cast: CastMember[];
  tag?: { text: string; color: TagColor } | null;
  snow?: boolean;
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
