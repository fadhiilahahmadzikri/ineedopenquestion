import type { Metadata } from 'next';
import Link from 'next/link';
import { APP_PUBLIC_INFO, PAGE_ROUTES, buildPublicMetadata } from '@/shared/config';

const PRIVACY_TITLE = `Kebijakan Privasi · ${APP_PUBLIC_INFO.APP_NAME}`;
const PRIVACY_DESCRIPTION = `Kebijakan Privasi lengkap, pengelolaan siklus data, kontrol keamanan, dan pengungkapan penggunaan Google API Services pada platform ${APP_PUBLIC_INFO.APP_NAME}.`;

export const metadata: Metadata = buildPublicMetadata({
  title: 'Kebijakan Privasi',
  socialTitle: PRIVACY_TITLE,
  description: PRIVACY_DESCRIPTION,
  canonicalPath: PAGE_ROUTES.PRIVACY,
  openGraphType: 'article',
  extraKeywords: ['kebijakan privasi', 'keamanan data wawancara', 'privasi rekaman suara'],
});

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-7 px-6 py-12 text-sm leading-relaxed text-foreground">
      <header className="space-y-2 border-b border-border/60 pb-5">
        <p className="font-mono text-xs break-all text-muted-foreground">
          {APP_PUBLIC_INFO.APP_NAME} · {APP_PUBLIC_INFO.CANONICAL_ORIGIN}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">
          Kebijakan Privasi: {APP_PUBLIC_INFO.APP_NAME}
        </h1>
        <p className="text-xs text-muted-foreground">
          Berlaku sejak: {APP_PUBLIC_INFO.LEGAL_EFFECTIVE_DATE} · Diperbarui:{' '}
          {APP_PUBLIC_INFO.LEGAL_EFFECTIVE_DATE} · Kontak:{' '}
          <a
            href={`mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`}
            className="underline underline-offset-4 hover:text-foreground"
          >
            {APP_PUBLIC_INFO.SUPPORT_EMAIL}
          </a>
        </p>
      </header>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          1. Ringkasan, Ruang Lingkup &amp; Pengelola Data
        </h2>
        <p>
          <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> (&ldquo;kami&rdquo; atau
          &ldquo;Layanan&rdquo;), yang dapat diakses di{' '}
          <code className="break-all">{APP_PUBLIC_INFO.CANONICAL_ORIGIN}</code>, adalah platform
          wawancara suara online dan pengarsipan respons terstruktur tanpa tatap muka. Kebijakan
          Privasi ini menjelaskan jenis data pribadi yang dikumpulkan dari narasumber dan
          penyelenggara, cara penyimpanan dan pengamanannya, mekanisme cadangan opsional Google
          Drive, serta hak penghapusan data Anda.
        </p>
        <p>
          Untuk seluruh pertanyaan privasi atau permintaan penghapusan data, hubungi pengelola
          aplikasi melalui email{' '}
          <a
            href={`mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`}
            className="text-foreground underline underline-offset-4"
          >
            {APP_PUBLIC_INFO.SUPPORT_EMAIL}
          </a>
          .
        </p>
      </section>

      <section className="space-y-2.5 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">2. Kategori Data yang Dikumpulkan</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Data Wawancara Atas Persetujuan Narasumber:</strong> Direkam secara ketat hanya
            setelah peserta membaca pemberitahuan wawancara dan memberikan persetujuan aktif. Data
            mencakup rekaman audio (<code>.webm</code>, <code>.mp4</code>, atau <code>.ogg</code>),
            transkrip suara, pilihan jawaban tombol, catatan pertanyaan yang dilewati, durasi dan
            ukuran berkas audio, nama tampilan opsional bila diaktifkan penyelenggara, serta swafoto
            opsional atau wajib di akhir sesi hanya jika dikonfigurasi untuk wawancara terkait
            (disimpan secara privat di penyimpanan objek seperti Cloudflare R2 atau Supabase
            Storage). Tidak ada perekaman video webcam terus-menerus.
          </li>
          <li>
            <strong>Cookie Sesi &amp; Kotak Keluar Luring Browser:</strong> Kami menyimpan cookie sesi
            bertanda tangan (<code>vi_session</code>) untuk melanjutkan sesi aktif secara andal,
            bersama penyimpanan lokal IndexedDB (<code>vi_outbox_*</code>) khusus untuk mengirim
            ulang unggahan yang tertunda bila koneksi terputus di tengah wawancara.
          </li>
          <li>
            <strong>Data Akun Penyelenggara &amp; Admin:</strong> Alamat email penyelenggara yang
            terautentikasi, keanggotaan organisasi workspace, serta cookie sesi login yang dikelola
            melalui Clerk untuk mengakses halaman terlindungi <code>/admin/*</code>.
          </li>
          <li>
            <strong>Telemetri Keamanan Teknis:</strong> Hash IP sementara untuk pembatasan laju
            permintaan (rate-limiting), informasi user-agent browser demi kompatibilitas codec
            audio, dan log kesalahan server berisi ID permintaan tanpa menyimpan audio mentah.
          </li>
          <li>
            <strong>Kredensial OAuth Google Opsional:</strong> Hanya ketika admin terautentikasi
            secara sukarela menghubungkan tujuan Google Drive, kami menyimpan refresh token Google
            OAuth terenkripsi beserta ID dan nama folder buatan aplikasi (misalnya{' '}
            <code>open-question-backup</code>) pada Google Drive akun admin tersebut.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          3. Tujuan Penggunaan Data yang Dikumpulkan
        </h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Menjalankan alur pertanyaan wawancara terpandu dan memulihkan sesi narasumber secara
            andal.
          </li>
          <li>
            Mengubah jawaban suara yang disetujui menjadi transkrip teks (melalui Web Speech API
            browser atau layanan transkripsi yang dikonfigurasi penyelenggara).
          </li>
          <li>
            Menyajikan pemutaran audio, pencarian terstruktur, serta laporan unduhan dalam format
            Excel (<code>.xlsx</code>), <code>.json</code>, dan paket arsip <code>.zip</code> bagi
            penyelenggara wawancara.
          </li>
          <li>
            Mengirimkan paket arsip ke tujuan penyimpanan pilihan penyelenggara (Discord Webhook,
            Telegram Bot, webhook HTTPS kustom, atau Google Drive).
          </li>
          <li>
            Menerapkan batas permintaan API, mencegah akses administratif tanpa izin, dan menjaga
            ketersediaan basis data.
          </li>
        </ul>
        <p>
          Kami <strong>tidak</strong> menjual atau menyewakan data pengguna, <strong>tidak</strong>{' '}
          menampilkan iklan pihak ketiga maupun pelacakan perilaku lintas situs, dan{' '}
          <strong>tidak</strong> menggunakan audio wawancara, transkrip, maupun data Google
          pengguna untuk melatih model AI pihak luar.
        </p>
      </section>

      <section className="space-y-2.5 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          4. Kepatuhan Google API Services User Data Policy &amp; Limited Use
        </h2>
        <p>
          Penggunaan dan pengiriman informasi yang diterima oleh{' '}
          <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> dari Google APIs ke aplikasi lain sepenuhnya
          mematuhi{' '}
          <a
            href="https://developers.google.com/terms/api-data-user-data-policy"
            target="_blank"
            rel="noreferrer noopener"
            className="text-foreground underline underline-offset-4"
          >
            Google API Services User Data Policy
          </a>
          , termasuk persyaratan Limited Use:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Ruang Lingkup Data Google yang Diakses:</strong> Kami hanya meminta cakupan
            terbatas <code className="break-all">https://www.googleapis.com/auth/drive.file</code>.
            Kami tidak meminta akses ke kontak, Gmail, Kalender, ataupun hak baca/tulis Google Drive
            secara luas.
          </li>
          <li>
            <strong>Cara Penggunaan Data Google:</strong> Token resmi digunakan secara eksklusif saat
            admin membuat atau memilih folder khusus aplikasi untuk mencadangkan paket ZIP wawancara
            atau snapshot basis data terenkripsi. <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> tidak
            dapat melihat, membaca, mengubah, atau menghapus berkas maupun folder lain di Google
            Drive yang tidak dibuat oleh aplikasi ini.
          </li>
          <li>
            <strong>Penyimpanan &amp; Keamanan Token:</strong> Refresh token OAuth dienkripsi sebelum
            disimpan ke basis data menggunakan enkripsi terautentikasi AES-256-GCM dengan pepper sisi
            server, dan cookie state OAuth memakai tanda tangan HMAC-SHA256 berumur 10 menit.
          </li>
          <li>
            <strong>Tanpa Pembagian Tidak Sah:</strong> Token Google Drive dan arsip cadangan tidak
            pernah dibagikan kepada broker data, pengiklan, atau pihak ketiga yang tidak relevan.
          </li>
        </ul>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          5. Penggunaan yang Diizinkan &amp; Larangan Konten Berbahaya (No AI NCII)
        </h2>
        <p>
          <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> memproses rekaman audio dan transkrip teks
          hanya untuk wawancara kualitatif, riset, maupun evaluasi yang sah. Platform ini tidak
          memiliki fitur sintesis gambar/video dan melarang keras pembuatan, pemrosesan, atau
          distribusi konten non-konsensual termasuk Non-Consensual Intimate Imagery (NCII),
          peniruan identitas, atau pengawasan ilegal sesuai ketentuan Google APIs Terms of Service.
        </p>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          6. Subprosesor Infrastruktur &amp; Kontrol Keamanan
        </h2>
        <p>
          Kami memanfaatkan penyedia infrastruktur terpercaya: <strong>Vercel</strong> (hosting dan
          API server), <strong>Clerk</strong> (autentikasi dan otorisasi organisasi),{' '}
          <strong>Cloudflare R2</strong> (penyimpanan privat audio dan swafoto), serta{' '}
          <strong>Supabase</strong> (basis data PostgreSQL dan penyimpanan objek alternatif). Seluruh
          komunikasi memakai enkripsi HTTPS/TLS, tabel basis data dilindungi PostgreSQL Row Level
          Security (RLS), dan kredensial sensitif dienkripsi dengan AES-256-GCM.
        </p>
      </section>

      <section className="space-y-2.5 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          7. Masa Retensi, Penghapusan Data &amp; Pencabutan Akses Google
        </h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Retensi Aktif:</strong> Berkas audio dan transkrip tersimpan hingga dihapus oleh
            penyelenggara, dibersihkan otomatis setelah jendela retensi wawancara berakhir, atau
            melalui permintaan penghapusan resmi.
          </li>
          <li>
            <strong>Kontrol Pembersihan di Aplikasi:</strong> Penyelenggara terautentikasi dapat
            menghapus objek media yang sudah dicadangkan dari Cloudflare R2 / Supabase Storage sambil
            mempertahankan transkrip, atau menghapus sesi secara permanen lewat konsol penyimpanan.
          </li>
          <li>
            <strong>Mencabut Akses Google Drive:</strong> Anda dapat mencabut izin{' '}
            <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> kapan saja melalui{' '}
            <a
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noreferrer noopener"
              className="text-foreground underline underline-offset-4"
            >
              Google Account Third-Party Permissions
            </a>{' '}
            atau menghapus kanal pada <code>/admin/connectors</code> untuk langsung menghapus token
            terenkripsi.
          </li>
          <li>
            <strong>Permintaan Penghapusan Manual:</strong> Kirimkan permohonan akses, koreksi, atau
            penghapusan data pribadi ke{' '}
            <a
              href={`mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`}
              className="text-foreground underline underline-offset-4"
            >
              {APP_PUBLIC_INFO.SUPPORT_EMAIL}
            </a>{' '}
            untuk diproses paling lambat dalam 7 hari kerja.
          </li>
        </ul>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          8. Privasi Anak &amp; Pembaruan Kebijakan
        </h2>
        <p>
          <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> ditujukan bagi responden dewasa dan
          administrator resmi, dan tidak secara sengaja mengumpulkan informasi anak di bawah batas
          usia izin yang berlaku tanpa persetujuan orang tua/wali sah yang dikelola penyelenggara.
          Pembaruan kebijakan akan diterbitkan di halaman ini beserta tanggal efektif terbaru.
        </p>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-5 text-xs text-muted-foreground">
        <Link href={PAGE_ROUTES.HOME} className="underline underline-offset-4 hover:text-foreground">
          Kembali ke Beranda {APP_PUBLIC_INFO.APP_NAME}
        </Link>
        <Link href={PAGE_ROUTES.TERMS} className="underline underline-offset-4 hover:text-foreground">
          Ketentuan Layanan
        </Link>
      </footer>
    </main>
  );
}
