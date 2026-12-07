import type { InterviewDefinition } from '@/entities/interview';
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
      optional: false,
      maxAnswerSeconds: 60,
      next: 'p2',
    },
    {
      id: 'p2',
      type: 'binary',
      prompt: 'Apakah Anda pernah menemui kendala penting saat memakainya?',
      helper: '',
      positiveLabel: 'Pernah',
      positiveKeywords: 'pernah, ada, sering, iya, ya',
      positiveNext: 'p3_kendala',
      negativeLabel: 'Belum pernah',
      negativeKeywords: 'belum, tidak pernah, tidak ada, aman',
      negativeNext: 'p4_saran',
    },
    {
      id: 'p3_kendala',
      type: 'open',
      prompt: 'Bagian mana yang paling membuat Anda terhambat saat itu?',
      helper: '',
      optional: false,
      maxAnswerSeconds: 90,
      next: 'p4_saran',
    },
    {
      id: 'p4_saran',
      type: 'open',
      prompt: 'Satu perubahan apa yang paling ingin Anda lihat ke depannya?',
      helper: '',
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
- \`title\`: 1 sampai 120 karakter.
- \`description\`: opsional, maksimal 300 karakter.
- \`locale\`: wajib \`"id-ID"\` (Bahasa Indonesia) atau \`"en-US"\` (English).
- \`estimatedMinutes\`: OPSIONAL. Sebaiknya **dihapus/dikosongkan** agar sistem menghitung perkiraan durasi otomatis berdasarkan panjang alur pertanyaan.
- \`settings\`:
  - \`review.perAnswerConfirm\`: boolean (\`true\` disarankan agar narasumber dapat meninjau ulang tiap jawaban).
  - \`review.finalReview\`: boolean (\`true\` disarankan untuk ringkasan akhir).
  - \`collectRespondentName\`: boolean opsional (\`true\` jika ingin menampilkan kolom nama panggilan opsional di layar pembuka).
  - \`maxAnswerSeconds\`: bilangan bulat antara \`10\` sampai \`300\` (bawaan \`90\`).
  - \`retentionDays\`: bilangan bulat \`1\` sampai \`3650\` (bawaan \`365\`).
  - \`consent\`: \`{ "version": "v1", "title": "...", "body": "..." }\` (teks layar persetujuan perekaman).
- \`start\`: ID pertanyaan pertama (wajib ada di dalam daftar \`questions\`).
- \`questions\`: array minimal 2 item, dan setiap \`id\` wajib berpola \`^[a-z][a-z0-9_]*$\` (huruf kecil, angka, underscore; diawali huruf kecil, tanpa spasi atau tanda hubung).

## 2. Jenis Node \`questions\` & Percabangan
1. **Pertanyaan Terbuka (\`"type": "open"\`):**
   - Wajib: \`id\`, \`type: "open"\`, \`prompt\` (1..300 karakter), \`next\` (ID node tujuan).
   - Opsional: \`helper\` (maks 200 karakter), \`optional\` (boolean), \`maxAnswerSeconds\` (10..300).
2. **Pertanyaan Ya/Tidak Bercabang (\`"type": "binary"\`):**
   - Wajib: \`id\`, \`type: "binary"\`, \`prompt\`, \`positive\`, \`negative\`.
   - Format \`positive\` / \`negative\`: \`{ "label": "...", "keywords": ["kata1", "kata2"], "next": "id_tujuan" }\`.
   - **Penting:** Kata kunci di \`positive.keywords\` TIDAK BOLEH ada yang sama dengan \`negative.keywords\`.
3. **Layar Penutup (\`"type": "end"\`):**
   - Wajib ada minimal 1 node penutup: \`{ "id": "selesai", "type": "end", "title": "...", "message": "..." }\`.

## 3. Aturan Graf Alur (DAG)
- Semua ID tujuan pada \`start\`, \`next\`, \`positive.next\`, dan \`negative.next\` harus ada di daftar \`questions\`.
- **Dilarang ada siklus / loop** (pertanyaan tidak boleh mengarah kembali ke dirinya sendiri atau pertanyaan sebelumnya).
- Setiap node di \`questions\` harus dapat dicapai dari \`start\`.
- Setiap jalur cabang wajib berakhir di node bertipe \`"end"\`.

## 4. Praktik Penulisan Pertanyaan Lisan
- Tulis pertanyaan pendek dan alami untuk didengar/diucapkan (1 sampai 2 kalimat per pertanyaan).
- Ajukan satu gagasan saja per pertanyaan; gunakan \`helper\` hanya jika perlu memperjelas contoh jawaban.
- Isi \`keywords\` secara natural dengan variasi ucapan lisan sehari-hari (mis. \`["pernah", "iya", "ya", "sudah"]\` vs \`["belum", "tidak", "nggak"]\`).

---

## Contoh Template JSON Valid

\`\`\`json
${exampleJson}
\`\`\`
`;
}
