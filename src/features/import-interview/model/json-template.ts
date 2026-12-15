import { INTERVIEW_FIELD_LIMITS, type InterviewDefinition } from '@/entities/interview';
import { builderDraftToDefinition, createEmptyBuilderDraft, END_NODE_ID } from './builder';

export function buildStarterJsonTemplate(): InterviewDefinition {
  const baseDraft = createEmptyBuilderDraft();
  baseDraft.title = 'Contoh Survei Pengalaman Pengguna';
  baseDraft.slug = 'contoh-survei-pengalaman';
  baseDraft.description = 'Wawancara singkat mengenai pengalaman memakai produk atau layanan.';
  baseDraft.questions = [
    {
      id: 'p1',
      type: 'open',
      prompt: 'Boleh ceritakan secara singkat latar belakang Anda menggunakan layanan ini?',
      helper: 'Jawab santai dalam satu atau dua kalimat.',
      promptAudioUrl: '',
      optional: false,
      maxAnswerSeconds: 60,
      next: 'p2',
    },
    {
      id: 'p2',
      type: 'binary',
      prompt: 'Apakah Anda pernah menemui kendala penting saat memakainya?',
      helper: '',
      promptAudioUrl: '',
      positiveLabel: 'Sudah pernah',
      positiveNext: 'p3_kendala',
      negativeLabel: 'Belum pernah',
      negativeNext: 'p4_saran',
    },
    {
      id: 'p3_kendala',
      type: 'open',
      prompt: 'Bagian mana yang paling membuat Anda terhambat saat itu?',
      helper: '',
      promptAudioUrl: '',
      optional: false,
      maxAnswerSeconds: 90,
      next: 'p4_saran',
    },
    {
      id: 'p4_saran',
      type: 'open',
      prompt: 'Satu perubahan apa yang paling ingin Anda lihat ke depannya?',
      helper: '',
      promptAudioUrl: '',
      optional: true,
      maxAnswerSeconds: 90,
      next: END_NODE_ID,
    },
  ];

  return builderDraftToDefinition(baseDraft);
}

export function buildFormatGuideMarkdown(): string {
  const exampleJson = JSON.stringify(buildStarterJsonTemplate(), null, 2);

  return `# Panduan Format & Skema JSON Wawancara

Gunakan panduan skema dan aturan di bawah ini saat menyusun definisi wawancara dalam format JSON (baik secara manual, lewat skrip, maupun alat bantu penulisan lainnya). Pastikan hasil akhir berupa **1 objek JSON murni yang valid** tanpa komentar tambahan.

---

## 1. Aturan Skema Wajib (Jika Dilanggar Sistem Akan Menolak)
- \`schemaVersion\`: wajib angka \`1\`.
- \`slug\`: huruf kecil, angka, dan tanda hubung saja (pola \`^[a-z0-9]+(-[a-z0-9]+)*$\`, contoh: \`riset-produk-2026\`).
- \`title\`: ${INTERVIEW_FIELD_LIMITS.TITLE_MIN} sampai ${INTERVIEW_FIELD_LIMITS.TITLE_MAX} karakter.
- \`description\`: opsional, maksimal ${INTERVIEW_FIELD_LIMITS.DESCRIPTION_MAX} karakter.
- \`locale\`: wajib \`"id-ID"\` (Bahasa Indonesia) atau \`"en-US"\` (English).
- \`estimatedMinutes\`: OPSIONAL (${INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MIN}..${INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MAX} menit). Sebaiknya **dihapus/dikosongkan** agar sistem menghitung perkiraan durasi otomatis berdasarkan panjang alur pertanyaan.
- \`settings\`:
  - \`review.perAnswerConfirm\`: boolean (\`true\` disarankan agar narasumber dapat meninjau ulang tiap jawaban).
  - \`review.finalReview\`: boolean (\`true\` disarankan untuk ringkasan akhir).
  - \`review.openInputMode\`: opsional \`"voice_only" | "text_only" | "per_question"\` (bawaan \`"voice_only"\`).
  - \`collectRespondentName\`: boolean opsional (\`true\` jika ingin menampilkan kolom nama panggilan opsional di layar pembuka).
  - \`intentTransition\`: boolean opsional (\`true\` untuk mengaktifkan animasi transisi biru saat narasumber berpindah langkah atau halaman).
  - \`selfie\`: opsional \`{ "mode": "disabled" | "optional" | "required", "aspectRatio": "1:1" | "4:3" | "16:9" | "custom", "customAspectWidth"?: number, "customAspectHeight"?: number }\` untuk konfigurasi dokumentasi selfie akhir.
  - \`maxAnswerSeconds\`: bilangan bulat antara \`${INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN}\` sampai \`${INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX}\` (bawaan \`${INTERVIEW_FIELD_LIMITS.DEFAULT_MAX_ANSWER_SECONDS}\`).
  - \`retentionDays\`: bilangan bulat \`${INTERVIEW_FIELD_LIMITS.RETENTION_DAYS_MIN}\` sampai \`${INTERVIEW_FIELD_LIMITS.RETENTION_DAYS_MAX}\` (bawaan \`${INTERVIEW_FIELD_LIMITS.DEFAULT_RETENTION_DAYS}\`).
  - \`consent\`: \`{ "version": "v1", "title": "...", "body": "..." }\` (teks layar persetujuan perekaman).
- \`start\`: ID pertanyaan pertama (wajib ada di dalam daftar \`questions\`).
- \`questions\`: array minimal ${INTERVIEW_FIELD_LIMITS.QUESTIONS_MIN} item, dan setiap \`id\` wajib berpola \`^[a-z][a-z0-9_]*$\` (huruf kecil, angka, underscore; diawali huruf kecil, tanpa spasi atau tanda hubung).

## 2. Jenis Node \`questions\` & Percabangan
1. **Pertanyaan Terbuka Suara (\`"type": "open"\`):**
   - Wajib: \`id\`, \`type: "open"\`, \`prompt\` (${INTERVIEW_FIELD_LIMITS.PROMPT_MIN}..${INTERVIEW_FIELD_LIMITS.PROMPT_MAX} karakter), \`next\` (ID node tujuan).
   - Opsional: \`helper\` (maks ${INTERVIEW_FIELD_LIMITS.HELPER_MAX} karakter), \`promptAudioUrl\` (URL Google Drive publik atau URL audio HTTPS langsung), \`optional\` (boolean), \`maxAnswerSeconds\` (${INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN}..${INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX}).
2. **Pertanyaan Pilihan Keputusan / Bercabang (\`"type": "binary"\`):**
   - Responden memilih langsung salah satu dari dua tombol pilihan di Drawer (tanpa merekam suara dan tanpa deteksi kata kunci).
   - Wajib: \`id\`, \`type: "binary"\`, \`prompt\`, \`positive\`, \`negative\`.
   - Opsional: \`helper\`, \`promptAudioUrl\`, \`promptMedia\`.
   - Format \`positive\` / \`negative\`: \`{ "label": "...", "next": "id_tujuan" }\`. Label dapat diisi bebas (mis. \`Ya\`/\`Tidak\`, \`Setuju\`/\`Tidak Setuju\`, \`Sudah pernah\`/\`Belum pernah\`).
3. **Media Pendamping Pertanyaan (\`promptMedia\`, opsional di \`open\` & \`binary\`):**
   - \`{ "url": "https://drive.google.com/file/d/.../view", "kind"?: "auto" | "video" | "image" | "embed", "orientation"?: "landscape" | "auto" | "portrait", "autoRotate"?: true, "autoPlayAfterAudio"?: true, "postMediaAudioUrl"?: "https://...", "revealQuestionAfterMedia"?: true }\`.
   - Ditampilkan fullscreen otomatis (mendukung auto-rotate landscape) setelah suara pengantar selesai, lalu diikuti audio penutup (\`postMediaAudioUrl\`) bila diisi sebelum pertanyaan & laci jawaban muncul.
4. **Layar Penutup (\`"type": "end"\`):**
   - Wajib ada minimal 1 node penutup: \`{ "id": "selesai", "type": "end", "title": "...", "message": "..." }\`.

## 3. Aturan Graf Alur (DAG)
- Semua ID tujuan pada \`start\`, \`next\`, \`positive.next\`, dan \`negative.next\` harus ada di daftar \`questions\`.
- **Dilarang ada siklus / loop** (pertanyaan tidak boleh mengarah kembali ke dirinya sendiri atau pertanyaan sebelumnya).
- Setiap node di \`questions\` harus dapat dicapai dari \`start\`.
- Setiap jalur cabang wajib berakhir di node bertipe \`"end"\`.

## 4. Praktik Penulisan Pertanyaan & Audio Pendukung
- Tulis pertanyaan pendek dan alami untuk didengar/diucapkan (1 sampai 2 kalimat per pertanyaan).
- Ajukan satu gagasan saja per pertanyaan; gunakan \`helper\` hanya jika perlu memperjelas contoh jawaban.
- Jika menyertakan \`promptAudioUrl\` dari Google Drive, pastikan izin file sudah diatur ke **"Siapa saja yang memiliki link -> Pelihat"** agar browser narasumber dapat memutarnya langsung.

---

## 5. Contoh JSON Starter Siap Pakai

\`\`\`json
${exampleJson}
\`\`\`
`;
}

export function buildAudioPatchTemplate() {
  return {
    patchVersion: 1 as const,
    questions: [
      {
        id: 'p1',
        promptAudioUrl: 'https://drive.google.com/file/d/CONTOH_FILE_ID_AUDIO/view',
      },
      {
        id: 'p2',
        promptAudioUrl: 'https://drive.google.com/file/d/CONTOH_FILE_ID_AUDIO_2/view',
      },
    ],
  };
}

export function buildMediaPatchTemplate() {
  return {
    patchVersion: 1 as const,
    questions: [
      {
        id: 'p1',
        promptMedia: {
          url: 'https://drive.google.com/file/d/CONTOH_FILE_ID_VIDEO/view',
          kind: 'auto' as const,
          orientation: 'landscape' as const,
          autoRotate: true,
          autoPlayAfterAudio: true,
        },
      },
    ],
  };
}

export function buildTextPatchTemplate() {
  return {
    patchVersion: 1 as const,
    interview: {
      title: 'Judul Baru Wawancara',
    },
    questions: [
      {
        id: 'p1',
        prompt: 'Tulis ulang teks pertanyaan pertama di sini.',
        helper: 'Petunjuk singkat opsional.',
      },
    ],
  };
}
