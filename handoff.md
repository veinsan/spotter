# Demo deteksi kecurangan ujian untuk banyak orang: ringkasan dan lanjutan

Dokumen ini berdiri sendiri. Semua yang perlu diketahui untuk melanjutkan ada di sini: masalahnya, apa yang sudah dibangun, cara kerjanya, angka yang sudah didapat, batasnya, dan ide lanjutan yang bisa langsung dikerjakan.

## 1. Latar belakang

Model awal (disebut **teacher**) adalah klasifier video kecurangan ujian yang dilatih pada video **satu orang**: satu peserta duduk di meja, kamera dari depan atau samping. Per detik video, model memberi skor curang 0 sampai 1.

Ada 8 perilaku plus satu kelas netral, jadi 9 kelas:
- **Normal:** menulis jawaban, berpikir, melihat sekitar, mengecek jam tangan, netral.
- **Curang:** melihat ke bawah meja, membaca contekan, mengintip berulang, memakai jam pintar.

Skor curang dihitung sebagai `logsumexp(logit kelas curang) - logsumexp(logit kelas normal)`, lalu dilewatkan sigmoid. Ambang keputusan 0,32 (dipilih dari data validasi, bukan data uji).

Teacher:
- **Encoder:** V-JEPA 2 ViT-L (checkpoint HF `facebook/vjepa2-vitl-fpc16-256-ssv2`). 16 blok bawah dibekukan; 8 blok atas, layernorm, attentive pooler, dan `Linear(3 x 1024, 9)` di-fine-tune.
- **Masukan per detik:** 10 frame (frame 0, 3, ..., 27 dari 30 frame).
- **Tiga crop dari pose YOLO** (YOLO26m-pose, 17 keypoint COCO):
  - **Badan:** persegi dari gabungan kotak orang selama 1 detik, sisi = sisi terpanjang kotak x 1,3. Diubah ke 192 px.
  - **Tangan:** persegi di median pergelangan (keypoint 9, 10, skor > 0,3), sisi = max(2 x sebaran x 1,3; 0,55 x sisi badan). Diubah ke 256 px.
  - **Kepala:** persegi di median keypoint 0-4, sisi = max(2 x sebaran x 1,6; 0,4 x sisi badan). Diubah ke 192 px.
  - Sisi minimum 64 px, persegi digeser agar tetap di dalam frame. Bila keypoint tidak ada, tangan memakai titik 70% tinggi badan dan kepala 25%.
- **Kinerja pada peserta yang tidak dilihat saat latih:** AUC 0,95, F1-macro sekitar 0,88.

**Masalahnya:** ruang ujian sungguhan berisi 6 sampai 17 orang dalam satu kamera, sering kecil (di bawah 100 px). Pertanyaan demo:
1. Bisakah skor curang diberikan **per orang** di video kelas nyata?
2. Bisakah biayanya **hampir tetap** walaupun jumlah orang bertambah? Teacher per orang biayanya naik lurus dengan jumlah orang.

Unit penilaian di semua angka di bawah: **satu orang x satu detik** (orang-detik).

## 2. Data yang dipakai

1. **Video satu orang berlabel** (data asli teacher, privat): 416 video, label per detik, 26 peserta dibagi 5 fold per peserta. Fold 0 (6 peserta) disisihkan sebagai uji, tidak pernah dipakai latih atau memilih apa pun.
2. **Adegan sintetis banyak orang:** klip 1 detik dari beberapa video satu orang ditempel ke satu kanvas, sehingga labelnya tetap diketahui per orang.
   - Ukuran kanvas: 640x360 sampai 1920x1080. Jumlah orang: 1, 2, 4, 6, 9, 12, 16. Tinggi orang: 24 sampai 400 px.
   - Posisi mengikuti perspektif baris (belakang lebih kecil). Latar = potongan ruangan tanpa orang.
   - Ada degradasi ala CCTV per adegan: blur, noise, kompresi, kontras.
   - Kotak dan keypoint orang ikut ditransformasi, jadi kebenaran kotak tersedia.
   - Peserta latih dan uji dipisah: adegan uji hanya berisi peserta fold 0.
3. **Video kelas nyata banyak orang:** dataset publik Kaggle `rimmajeed/examcheating-multiv-video-based-dataset` (ExamCheat-MultiV, CC BY-SA 4.0, 25,8 GB).
   - Bagian yang berguna: V5 (176 video, median 15 orang per frame, kamera tripod depan atas, 1080p 60 fps) dan V2 (30 video, median 6 orang).
   - **Tidak ada label per orang.** Label hanya dari nama berkas di 4 rekaman V2 (`gesture_`, `mobile_` dua buah, `notes_`), dan tidak menyebut siapa yang curang. V3 sampai V5 tanpa label sama sekali.
   - Orangnya besar: tinggi median 170 sampai 240 px. Hampir tidak ada orang di bawah 48 px.
   - Pembagian: 30 video disisihkan untuk uji (4 rekaman V2 berlabel + 26 video V5 acak, seed 42), 180 untuk latih.

## 3. Tiga pendekatan yang sudah dibangun

### 3.1 Opsi 1: deteksi pose lalu teacher per orang (baseline)

Alur per detik video:
1. Decode, ambil 30 frame setara per detik (fps apa pun dikonversi ke frame terdekat). Terapkan rotasi metadata MOV.
2. YOLO26m-pose (conf 0,25, kelas orang) di 30 frame. Untuk orang kecil, masukan pose bisa diperbesar atau dipecah menjadi ubin yang bertumpang 20%.
3. Lacak orang antar frame dan antar detik: Hungarian pada IoU kotak (>= 0,3), cadangan jarak pusat untuk orang kecil. Jejak hilang lebih dari 2 detik dihapus. Detik dengan kurang dari 10 frame terdeteksi dilewati.
4. Per orang per detik: hitung tiga crop dengan aturan teacher, lalu jalankan teacher.
5. **Mitigasi orang lain di dalam crop:** kotak orang lain di dalam crop diwarnai abu-abu. Alasannya: di video nyata, orang lain menutup rata-rata 20 sampai 28% crop badan. Di adegan sintetis rapat, cara ini menaikkan AUC dari 0,902 ke 0,931 (selisih +0,028, interval 95%: 0,009 sampai 0,052).

Hasil opsi 1 di seluruh video nyata (210 video, 3.470 detik, 41.756 orang-detik) dipakai juga sebagai **pseudo-label** untuk melatih student.

### 3.2 Student A: V-JEPA 2 sekali jalan di kanvas penuh

- **Backbone:** sama dengan teacher, dijalankan **sekali** di seluruh frame (bukan per orang).
  - RoPE 3D diganti dengan posisi (waktu, baris, kolom) eksplisit agar grid persegi panjang bisa dipakai.
  - Atensi berjendela 12 x 12 token: lebih baik daripada atensi global di kanvas besar, dan lebih murah.
- **Per orang:** RoIAlign tiga sub-ROI (badan, tangan, kepala) dari peta token. Hasilnya masuk pooler dan classifier teacher.
- **Kotak orang tetap dari luar** (kotak kebenaran di adegan sintetis, atau detektor di pemakaian nyata).
- **Latih** dengan distilasi dari teacher:
  - kosinus embedding per crop;
  - KL logit 9 kelas;
  - BCE label untuk orang berlabel.
- 3.000 langkah, sekitar 4 jam di RTX 5060 Ti 16 GB.

### 3.3 Student YOWOv3-M: satu tahap, kotak dan skor sekaligus

- **Model:** YOWOv3-M (repo GitHub `AakiraOtok/YOWOv3`, bobot awal AVA v2.2 dari HF `manh6054/YOWOv3`, berkas `M23/ema_epoch_9.pth`).
  - YOLOv8-m 2D di frame kunci + ShuffleNetV2-3D di 16 frame, fusi CFAM, head DFL. 44 juta parameter.
  - Hanya konvolusi kelas terakhir diganti: 1 kelas orang + 9 logit perilaku.
  - BatchNorm dibekukan.
- **Masukan:** 16 frame merata dari 1 detik, frame kunci = frame terakhir, resolusi asli dipad ke kelipatan 32.
- **Loss:**
  - deteksi orang gaya YOLOv8 (assigner task-aligned top-k 10; CIoU + DFL);
  - KL logit 9 kelas teacher (suhu 2), hanya di anchor positif;
  - BCE label curang untuk orang berlabel.
  - Orang di video nyata yang jejaknya tidak andal dijadikan kotak "abaikan" (tidak dihitung latar).
  - Catatan: assigner bawaan repo salah menghitung pusat kotak, jadi ditulis ulang.
- **Data latih:** 70% adegan sintetis, 30% video nyata dengan pseudo-label teacher. Sequence tak berlabel ikut dengan loss distilasi saja.
- **Run y1:** 5.500 langkah x 8 klip, sekitar 4 jam.
- **Run y2:** lanjutan y1 selama 2.000 langkah, dengan satu perubahan: video nyata latih diperkecil acak 1 sampai 4 kali, agar belajar orang kecil.

## 4. Hasil

### 4.1 Adegan sintetis uji

7.260 orang-detik, peserta yang tidak pernah dilihat.

| Model | AUC | Keterangan |
|---|---|---|
| Teacher pada video satu orang asli | 0,954 | batas atas |
| Opsi 1, kotak kebenaran | 0,900 | pembanding adil untuk student A |
| Student A, kotak kebenaran | 0,876 | F1 0,777 |
| YOWOv3 y1 | 0,867 | menemukan 100% orang, F1 0,764 |
| YOWOv3 y2 | 0,855 | masih dalam ketidakpastian y1 |
| Opsi 1, pose otomatis | 0,709 | detektor gagal di orang kecil (recall 24% untuk < 48 px) |
| Student A, pose otomatis | 0,699 | hambatannya detektor, bukan student |

AUC per tinggi orang:

| Tinggi orang | YOWOv3 y1 | Opsi 1, pose otomatis | Opsi 1, kotak kebenaran |
|---|---|---|---|
| < 48 px | 0,827 | 0,521 | 0,815 |
| 48-96 px | 0,876 | 0,772 | 0,908 |
| 96-192 px | 0,903 | 0,944 | 0,951 |
| >= 192 px | 0,877 | 0,956 | 0,953 |

Kesimpulan: YOWO unggul untuk orang kecil karena tidak ada orang yang gagal dideteksi. Untuk orang besar ia kalah, karena klasifikasi dari peta fitur kasar (stride 8 sampai 32) kalah dari crop teacher.

### 4.2 Video kelas nyata yang disisihkan

439 detik, 4.206 orang. Tanpa label per orang, jadi yang diukur hanya **kesamaan dengan teacher**.

| Model | Korelasi skor dengan teacher | Keputusan sama dengan teacher |
|---|---|---|
| Student A | 0,836 | 83,2% |
| YOWOv3 y1 | 0,705 | 77,1% |
| YOWOv3 y2 | 0,708 | 77,4% |

### 4.3 Orang kecil di video nyata

Seluruh frame diperkecil, lalu orang yang ditemukan dihitung terhadap orang yang dilacak teacher di resolusi penuh.

| Perkecilan | YOWO y2, semua | YOWO y1, semua | YOWO y2, < 48 px | YOWO y1, < 48 px | YOLO26m-pose, < 48 px |
|---|---|---|---|---|---|
| 2 kali | 98% | 97% | 98% | 80% | 86% |
| 3 kali | 98% | 83% | 99,7% | 59% | 37% |
| 4 kali | 98% | 63% | 99% | 31% | 37% |

- Deteksi orang kecil membaik jauh di y2.
- Skor perilakunya masih lemah: korelasi dengan teacher untuk orang < 48 px 0,62 (3 kali) dan 0,44 (4 kali).
- Deteksi tak berpasangan naik ke 1,9 per detik pada perkecilan 4 kali.

### 4.4 Biaya

Milidetik GPU per detik video, RTX 5060 Ti, tanpa decode.

| | 720p, 16 orang | 1080p, 16 orang |
|---|---|---|
| Opsi 1 (pose + teacher per orang) | 5.454 | 6.043 |
| Student A + pose | 1.220 | 2.474 |
| YOWOv3 (hampir tetap terhadap jumlah orang) | 64 sampai 67 | 120 |

YOWOv3 50 sampai 80 kali lebih murah daripada opsi 1 pada 16 orang.

### 4.5 Temuan di video nyata

- Teacher menandai **54% orang-detik** sebagai curang (skor >= 0,32). Di V5 angkanya 49%, padahal V5 tidak berlabel curang. Teacher terlalu sering menuduh di domain baru.
- Rekaman berlabel curang memang lebih tinggi:
  - "mobile" 80 sampai 84%;
  - "notes" 73%;
  - "gesture" 58%.
- Label "notes" cocok dengan kelas baca contekan (2,1 kali lebih sering daripada di V5).
- "Mobile" dan "gesture" tidak terpetakan baik ke 9 kelas teacher. Kelas baca contekan menjadi kelas curang umum di domain ini.

## 5. Aturan yang wajib dijaga

- Peserta uji tidak boleh masuk latih, validasi, atau pemilihan konfigurasi apa pun. Evaluasi uji hanya sekali di akhir.
- Ambang diambil dari data di luar uji.
- Validasi dalam yang memakai peserta yang pernah dilihat teacher hasilnya terlalu optimistis. Jangan memakainya untuk memilih ambang.
- Student yang memakai kotak kebenaran hanya adil dibandingkan dengan opsi 1 yang juga memakai kotak kebenaran.
- Video sintetis berisi peserta uji jangan sampai ikut menjadi data latih.
- Seed tetap (42), satu run per varian. Laporkan interval ketidakpastian (bootstrap per peserta).

## 6. Batas yang sudah diketahui

1. **Video nyata tanpa label per orang.** Semua angka di video nyata hanya mengukur kemiripan dengan teacher, dan teacher sendiri menuduh sekitar separuh orang.
2. **Adegan sintetis terlalu mudah untuk deteksi.** Orang ditempel di atas latar, jadi tepi tempelan menjadi petunjuk. Recall 100% di sintetis turun ke 31 sampai 60% untuk orang kecil di video nyata (y1).
3. **Video uji nyata berasal dari ruang dan sesi yang sama dengan video latih**, jadi perbaikan y2 belum terbukti di ruang lain.
4. **YOWO lemah untuk orang besar**, tertinggal 0,04 sampai 0,08 AUC.
5. **Orang di ExamCheat besar.** Kondisi CCTV sungguhan (orang < 96 px) hampir tidak terwakili.
6. Satu fold, satu seed, hanya 6 peserta uji, jadi interval ketidakpastian kasar.

## 7. Ide lanjutan

### Ide 1 (paling disarankan): label per orang untuk video kelas nyata

Tanpa label ini, semua perbaikan model hanya mengejar kemiripan dengan teacher, bukan kebenaran.

- **Yang dilabeli:** tiap orang (jejak pelacakan) per detik, curang atau normal, plus jenis perilaku: lihat bawah meja, baca contekan, intip, jam pintar, ponsel, lainnya.
  - Kotak dan nomor jejak sudah bisa dibuat otomatis dengan alur opsi 1 (bagian 3.1).
  - Pelabel tidak menggambar kotak; cukup memilih jejak lalu menandai rentang detik.
- **Alat sederhana:**
  - video diputar dengan kotak dan nomor jejak tercetak;
  - pelabel memilih nomor jejak, menandai detik mulai dan selesai aksi, memilih jenis perilaku;
  - simpan sebagai tabel `video, jejak, detik, label, perilaku, pelabel`.
  - Bisa dibuat sebagai halaman web kecil atau memakai CVAT/Label Studio dengan mode pelacakan.
- **Cakupan minimal:** 4 rekaman V2 berlabel (sekitar 4,5 menit) + 5 sampai 10 video V5.
- **Aturan label:** "lihat bawah meja" dihitung sejak kepala mulai menunduk sebagai bagian dari gerakan itu. Tangan di bawah meja tanpa aktivitas menyontek bukan curang.
- **Mutu:** dua pelabel pada 20% data yang sama, hitung kappa Cohen.
- **Evaluasi:**
  - pasangkan keluaran model dengan label per (video, jejak, detik); untuk model yang mendeteksi sendiri, cocokkan kotak dengan Hungarian IoU >= 0,5;
  - laporkan F1-macro, AUC, dan alarm palsu per orang per menit.

### Ide 2: perbaiki skor YOWO untuk orang besar

- **Varian A, kepala RoIAlign:**
  - ambil fitur di kotak hasil YOWO dari peta stride 8 (atau gabungan semua skala) dengan RoIAlign;
  - klasifikasi 9 kelas per orang memakai kepala kecil yang didistilasi dari logit teacher.
  - Biaya tetap kecil karena backbone hanya sekali jalan.
- **Varian B, rute hibrid:**
  - kotak dari YOWO (recall orang kecil sudah tinggi);
  - orang >= 96 px dikirim ke teacher per orang;
  - orang kecil memakai skor YOWO.
  - Biaya bertambah sebanding jumlah orang besar saja.
- **Varian C:** frame kunci resolusi lebih tinggi atau backbone 3D lebih besar. Paling mahal.
- **Ukuran berhasil:** AUC per kelompok tinggi orang di adegan uji sintetis (dievaluasi sekali), lalu F1 di video nyata setelah Ide 1 ada.

### Ide 3: kalibrasi ke ruang kelas nyata

- Teacher dan student menuduh sekitar separuh orang di V5.
- Setelah label tersedia, tetapkan ambang (atau Platt scaling) dari sebagian video berlabel, lalu uji di video lain.

### Ide 4: tampilan demo yang lebih tenang

- Skor per detik berkedip.
- Pakai rata-rata bergerak atau histeresis per jejak: status menjadi "curang" setelah 2 detik di atas ambang, kembali normal setelah 3 detik di bawah ambang.
- Ini hanya mengubah tampilan. Dampaknya ke F1 baru bisa diukur setelah Ide 1.

### Ide 5: uji di ruang lain

- ExamCheat V3 dan V4 berisi ruang lain (8 sampai 10 orang, tripod).
- Jalankan opsi 1 dan YOWO y2 di sana untuk melihat apakah deteksi orang kecil dan skor tetap bertahan di ruang yang tidak dipakai latih.

## 8. Perkiraan sumber daya

- GPU 16 GB cukup untuk semua langkah:
  - latih YOWO puncak 6,9 GB;
  - student A 9,6 GB;
  - teacher per orang 2,5 GB.
- Waktu:
  - opsi 1 di 210 video nyata sekitar 4,5 jam;
  - latih student A atau YOWO sekitar 4 jam per run;
  - lanjutan y2 sekitar 1,5 jam.
- Lingkungan: Python 3.11, PyTorch dengan CUDA, transformers 5 (V-JEPA 2), ultralytics (YOLO26m-pose), OpenCV dan ffmpeg untuk decode video.
