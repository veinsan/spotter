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
            SPOTTER memberi setiap peserta di video kelas sebuah kotak, nomor, dan skor curang untuk setiap detik, lalu menunjukkan siapa yang perlu
            dicek pengawas lebih dulu.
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
              Hasil asli SPOTTER pada rekaman ExamCheat V2 yang berlabel contekan, {sample.seconds} detik. Satu baris untuk satu orang. Bagian merah
              adalah detik saat orang itu perlu dicek, yaitu setelah skornya {result.hysteresis.on_s} detik berturut-turut di atas ambang{" "}
              {result.threshold.toFixed(2)}. Di ruang baru, teacher terlalu sering menandai orang: {flagged} dari {result.tracks.length} orang di
              rekaman ini pernah ditandai. <a href="#batas">Lihat batasnya</a>.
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
              Dari setiap detik video diambil 30 frame. Model pose menemukan orang, pelacak menjaga nomornya tetap sama, lalu teacher menilai tiga
              potongan gambar dari setiap orang. Contoh di bawah memakai orang #{person.id} pada detik {pipe.second}.
            </p>
          </div>
          <div className="pipeline">
            <div className="stage">
              <h3>Deteksi dan lacak orang</h3>
              <div className="stage-visual">
                <img src={pipe.pose} alt={`Frame detik ${pipe.second} dengan kotak dan kerangka pose setiap orang dari YOLO26m-pose`} width={1280} height={720} loading="lazy" />
              </div>
              <p>YOLO26m-pose berjalan di 30 frame per detik. Pelacak Hungarian mencocokkan kotak dari frame ke frame, sehingga nomor orang tetap sama dari detik ke detik.</p>
            </div>
            <div className="stage">
              <h3>Tiga potongan per orang</h3>
              <div className="stage-visual crops">
                <img src={pipe.crops.body} alt={`Potongan badan orang #${person.id}, 192 px`} width={192} height={192} loading="lazy" />
                <img src={pipe.crops.hands} alt={`Potongan tangan orang #${person.id}, 256 px`} width={256} height={256} loading="lazy" />
                <img src={pipe.crops.head} alt={`Potongan kepala orang #${person.id}, 192 px`} width={192} height={192} loading="lazy" />
              </div>
              <p>Badan 192 px, tangan 256 px, kepala 192 px. Orang lain yang ikut masuk ke potongan diwarnai abu-abu agar skornya tidak tercampur dengan tetangga.</p>
            </div>
            <div className="stage">
              <h3>Skor per detik dan tanda perlu dicek</h3>
              <div className="stage-visual chart">
                <TrackTimeline track={person} seconds={result.video.seconds} thr={result.threshold} w={200} h={160} />
              </div>
              <p>
                V-JEPA 2 ViT-L dengan 8 blok atas yang di-fine-tune memilih satu dari 9 perilaku. Orang ditandai setelah 2 detik di atas ambang dan
                kembali normal setelah 3 detik di bawahnya.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="batas" className="section alt">
        <div className="wrap limits">
          <div className="stack">
            <h2 className="section-title">Yang belum bisa dijamin</h2>
            <p className="muted" style={{ fontSize: 16, maxWidth: "44ch" }}>
              Angka dari pengujian tim di GPU RTX 5060 Ti. Baca hasil di monitoring bersama batas ini.
            </p>
          </div>
          <dl>
            <div>
              <dt>54%</dt>
              <dd>orang-detik di video kelas nyata ditandai teacher. Di ruang baru teacher <b>terlalu sering menuduh</b>; ambangnya perlu dikalibrasi dengan label per orang.</dd>
            </div>
            <div>
              <dt className="num">0</dt>
              <dd>label per orang di video kelas publik. Semua angka di video nyata baru mengukur <b>kemiripan dengan teacher</b>, belum kebenaran.</dd>
            </div>
            <div>
              <dt className="num">5454 ms</dt>
              <dd>waktu GPU opsi 1 per detik video untuk 16 orang di 720p. Student YOWOv3 hanya 64 sampai 67 ms, tetapi tertinggal <b>0.04 sampai 0.08 AUC</b> untuk orang besar.</dd>
            </div>
            <div>
              <dt className="num">24%</dt>
              <dd>orang di bawah 48 px yang ditemukan pose di adegan uji sintetis. Kamera CCTV sungguhan dengan orang kecil <b>belum teruji</b>.</dd>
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
