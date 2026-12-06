// Contoh cerita untuk uji cepat (tanpa audio).
import type { NeoStoryProps } from "./types";
const S = (a: number, b: number, k: NeoStoryProps["scenes"][number]["k"]) => ({ a, b, k });
export const SAMPLE: NeoStoryProps = {
  frames: 30 * 24, title: "Contoh Antartika", subtitles: true, audio: null,
  hook: { topic: "MISTERI ANTARTIKA", a: "ADA DUNIA LAIN", b: "DI BALIK ES?" },
  scenes: [
    S(0, 4, { place: "es-dinding", cam: "lebar", light: "day", cast: [{ who: "penjelajah", mood: "kaget", act: "kaget" }], snow: true }),
    S(4, 7, { place: "es-hijau", cam: "naik", light: "day", cast: [], tag: { text: "DUNIA LAIN?", color: "merah" } }),
    S(7, 11, { place: "es-kapal", cam: "lebar", light: "day", cast: [], tag: { text: "TAHUN 1946", color: "kuning" } }),
    S(11, 14, { place: "es-basis", cam: "sedang", light: "day", cast: [{ who: "pelaut", mood: "serius", act: "diam" }, { who: "pelaut", mood: "netral", act: "diam" }, { who: "perwira", mood: "serius", act: "diam" }] }),
    S(14, 17, { place: "es-basis", cam: "dekat", light: "day", cast: [{ who: "perwira", mood: "cemas", act: "diam" }], tag: { text: "RUMOR", color: "merah" } }),
    S(17, 20, { place: "es-padang", cam: "orbit", light: "golden", cast: [{ who: "penguin", mood: "netral", act: "jalan" }, { who: "ilmuwan", mood: "bingung", act: "diam" }], tag: { text: "TANAH HIJAU?", color: "hijau" } }),
    S(20, 24, { place: "kota-jalan", cam: "geser", light: "golden", cast: [{ who: "warga", mood: "senang", act: "jalan" }, { who: "wanita", mood: "tertawa", act: "lambai" }] }),
  ],
  cues: [
    { a: 0.3, b: 2.0, text: "Di ujung selatan" }, { a: 2.0, b: 3.9, text: "ada dinding es raksasa." },
    { a: 4.2, b: 6.8, text: "Dunia lain?" }, { a: 7.2, b: 10.8, text: "Tahun 1946," }, { a: 11.2, b: 13.8, text: "hampir lima ribu pelaut" },
    { a: 14.2, b: 16.8, text: "Sejak itu muncul rumor" }, { a: 17.2, b: 19.8, text: "tanah hijau di balik kutub." }, { a: 20.2, b: 23.8, text: "Benarkah?" },
  ],
};
