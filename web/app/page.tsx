import { readFileSync } from "node:fs";
import path from "node:path";
import Link from "next/link";
import { IconArrow } from "@/components/Icons";
import PersonStrips from "@/components/PersonStrips";
import RoomScene from "@/components/RoomScene";
import TrackTimeline from "@/components/TrackTimeline";
import type { Metadata } from "next";
import type { Result } from "@/lib/api";
import type { Sample } from "@/lib/samples";

// Sources of every number on this page (release-check step 5):
//   54% person-seconds        handoff.md section 4.5
//   5454 ms and 64 to 67 ms   handoff.md section 4.4, 720p with 16 people, RTX 5060 Ti
//   0.04 to 0.08 AUC          handoff.md section 6, item 4
//   24% recall under 48 px    handoff.md section 4.1
//   threshold 0.32, 2 s on, 3 s off, crop sizes   handoff.md sections 1, 3.1 and 7 (idea 4)

export const metadata: Metadata = { alternates: { canonical: "/" } };

type Pipeline = { sample: string; track: number; second: number; frame: string; pose: string; crops: { body: string; hands: string; head: string } };

const pub = (p: string) => path.join(process.cwd(), "public", p);
const readJson = <T,>(p: string): T => JSON.parse(readFileSync(pub(p), "utf-8")) as T;

export default function Beranda() {
  const samples = readJson<Sample[]>("samples/index.json");
  const pipe = readJson<Pipeline>("samples/pipeline.json");
  const sample = samples.find((s) => s.id === pipe.sample) ?? samples[0];
  const result = readJson<Result>(sample.result);
  const person = result.tracks.find((t) => t.id === pipe.track) ?? result.tracks[0];
  const flagged = result.tracks.filter((t) => t.calm_flagged_seconds > 0).length;

  return (
    <>
      <section className="wrap hero">
        <div>
          <h1>Asisten pengawas untuk video ruang ujian</h1>
          <p className="lead">
            SPOTTER membantu pengawas membaca video ruang ujian. Setiap orang di video diberi kotak, nomor, dan skor setiap detik, lalu SPOTTER
            menunjukkan siapa yang perlu dicek lebih dulu.
          </p>
          <div className="actions">
            <Link href="/monitoring" className="btn">Buka monitoring <IconArrow /></Link>
            <a href="#cara-kerja" className="btn btn-secondary">Lihat cara kerja</a>
          </div>
        </div>
        <RoomScene fallback={sample.poster} />
      </section>

      <section id="skor" className="section alt">
        <div className="wrap">
          <div className="section-head">
            <h2>Kapan setiap orang ditandai</h2>
            <p>
              Ini hasil asli SPOTTER pada rekaman ExamCheat V2 berdurasi {sample.seconds} detik yang memang berisi contekan. Cara membacanya: satu baris
              adalah satu orang. Merah berarti saat itu orang tersebut perlu dicek, karena skornya {result.hysteresis.on_s} detik berturut-turut di atas
              threshold {result.threshold.toFixed(2)}. Biru berarti normal. Model masih terlalu sering menandai orang di ruang yang belum pernah dilihatnya:{" "}
              {flagged} dari {result.tracks.length} orang di rekaman ini pernah ditandai. <a href="#batas">Lihat batasannya</a>.
            </p>
          </div>
          <div className="bridge">
            <Link href={`/monitoring?ruang=${sample.id}`} className="frame" aria-label={`Putar ${sample.name} di monitoring`}>
              <img src={pipe.frame} alt={`Satu frame ${sample.name} dengan kotak dan skor setiap peserta`} width={1280} height={720} loading="lazy" />
            </Link>
            <div className="stack">
              <PersonStrips result={result} />
              <div className="row" style={{ marginTop: 16 }}>
                <Link href={`/monitoring?ruang=${sample.id}`} className="btn btn-secondary">Putar rekaman ini <IconArrow /></Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="cara-kerja" className="section">
        <div className="wrap">
          <div className="section-head">
            <h2>Dari rekaman kelas ke skor per orang</h2>
            <p>
              Setiap detik video diproses dalam tiga langkah, dari kiri ke kanan. Contoh di bawah memakai orang #{person.id} pada detik{" "}
              {pipe.second}.
            </p>
          </div>
          <div className="pipeline">
            <div className="stage">
              <h3>Temukan setiap orang</h3>
              <div className="stage-visual">
                <img src={pipe.pose} alt={`Frame detik ${pipe.second} dengan kotak dan pose skeleton setiap orang dari YOLO26m-pose`} width={1280} height={720} loading="lazy" />
              </div>
              <p>Model pose YOLO26m-pose mencari setiap orang di 30 frame per detik. Tracker Hungarian lalu mencocokkan kotak dari frame ke frame, jadi nomor setiap orang tetap sama dari detik ke detik.</p>
            </div>
            <div className="stage">
              <h3>Ambil tiga crop per orang</h3>
              <div className="stage-visual crops">
                <img src={pipe.crops.body} alt={`Crop badan orang #${person.id}, 192 px`} width={192} height={192} loading="lazy" />
                <img src={pipe.crops.hands} alt={`Crop tangan orang #${person.id}, 256 px`} width={256} height={256} loading="lazy" />
                <img src={pipe.crops.head} alt={`Crop kepala orang #${person.id}, 192 px`} width={192} height={192} loading="lazy" />
              </div>
              <p>Dari setiap orang diambil crop badan (192 px), tangan (256 px), dan kepala (192 px). Orang lain yang ikut masuk ke crop diwarnai abu-abu, supaya skornya tidak tercampur dengan tetangga.</p>
            </div>
            <div className="stage">
              <h3>Hitung skor setiap detik</h3>
              <div className="stage-visual chart">
                <TrackTimeline track={person} seconds={result.video.seconds} thr={result.threshold} w={200} h={160} />
              </div>
              <p>
                Teacher model V-JEPA 2 ViT-L (8 blok teratasnya di-fine-tune) menilai ketiga crop, memilih satu dari 9 perilaku, dan memberi skor 0 sampai
                1. Orang ditandai setelah skornya 2 detik di atas threshold, dan kembali normal setelah 3 detik di bawahnya.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="batas" className="section alt">
        <div className="wrap limits">
          <div className="stack">
            <h2 className="section-title">Batasan yang perlu diketahui</h2>
            <p className="muted" style={{ fontSize: 16, maxWidth: "44ch" }}>
              Angka dari pengujian tim di GPU RTX 5060 Ti. Ingat batasan ini saat membaca hasil di halaman monitoring.
            </p>
          </div>
          <dl>
            <div>
              <dt>54%</dt>
              <dd>person-second di video kelas nyata ditandai oleh teacher model. Artinya, di ruang baru model <b>terlalu sering menandai orang</b>, dan threshold-nya perlu dikalibrasi ulang dengan label per orang.</dd>
            </div>
            <div>
              <dt className="num">0</dt>
              <dd>label per orang yang tersedia di video kelas publik. Jadi semua angka di video nyata baru mengukur <b>kemiripan dengan teacher model</b>, belum ketepatan yang sebenarnya.</dd>
            </div>
            <div>
              <dt className="num">5454 ms</dt>
              <dd>waktu GPU option 1 untuk satu detik video berisi 16 orang di 720p. Student YOWOv3 hanya butuh 64 sampai 67 ms, tetapi AUC-nya <b>lebih rendah 0.04 sampai 0.08</b> untuk orang yang terlihat besar.</dd>
            </div>
            <div>
              <dt className="num">24%</dt>
              <dd>recall pose untuk orang yang tingginya di bawah 48 px, diuji pada scene sintetis. Untuk kamera CCTV sungguhan yang orangnya kecil, hasilnya <b>belum diuji</b>.</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="closing">
        <div className="wrap close">
          <h2>Lihat {samples.length} ruang ujian yang sudah dianalisis</h2>
          <Link href="/monitoring" className="btn">Buka monitoring <IconArrow /></Link>
        </div>
      </section>
    </>
  );
}
