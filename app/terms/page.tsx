import type { Metadata } from 'next';
import Link from 'next/link';
import { APP_PUBLIC_INFO, PAGE_ROUTES, buildPublicMetadata } from '@/shared/config';

const TERMS_TITLE = `Ketentuan Layanan · ${APP_PUBLIC_INFO.APP_NAME}`;
const TERMS_DESCRIPTION = `Ketentuan Layanan yang mengatur penggunaan yang sah, persetujuan narasumber, integrasi arsip, dan batas tanggung jawab pada platform ${APP_PUBLIC_INFO.APP_NAME}.`;

export const metadata: Metadata = buildPublicMetadata({
  title: 'Ketentuan Layanan',
  socialTitle: TERMS_TITLE,
  description: TERMS_DESCRIPTION,
  canonicalPath: PAGE_ROUTES.TERMS,
  openGraphType: 'article',
  extraKeywords: ['ketentuan layanan', 'aturan penggunaan wawancara', 'persetujuan responden'],
});

export default function TermsOfServicePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-6 py-12 text-sm leading-relaxed text-foreground">
      <header className="space-y-2 border-b border-border/60 pb-5">
        <p className="font-mono text-xs break-all text-muted-foreground">
          {APP_PUBLIC_INFO.APP_NAME} · {APP_PUBLIC_INFO.CANONICAL_ORIGIN}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">
          Ketentuan Layanan: {APP_PUBLIC_INFO.APP_NAME}
        </h1>
        <p className="text-xs text-muted-foreground">
          Berlaku sejak: {APP_PUBLIC_INFO.LEGAL_EFFECTIVE_DATE} · Kontak:{' '}
          <a
            href={`mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`}
            className="underline underline-offset-4 hover:text-foreground"
          >
            {APP_PUBLIC_INFO.SUPPORT_EMAIL}
          </a>
        </p>
      </header>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">1. Penggunaan yang Diizinkan</h2>
        <p>
          <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> menyediakan sarana pengumpulan wawancara suara
          terstruktur tanpa tatap muka, pemutaran rekaman, peninjauan transkrip, serta alat arsip.
          Narasumber hanya boleh berpartisipasi melalui tautan sesi yang sah, dan penyelenggara
          bertanggung jawab memperoleh persetujuan peserta sesuai regulasi privasi yang berlaku.
        </p>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          2. Google Drive, Ketentuan Google APIs &amp; Penggunaan yang Dilarang
        </h2>
        <p>
          Menghubungkan Google Drive (melalui cakupan terbatas <code>drive.file</code>), Discord,
          Telegram, atau webhook HTTPS bersifat opsional. Penyelenggara wajib mematuhi Google APIs
          Terms of Service dan dilarang keras menggunakan{' '}
          <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> untuk pengawasan tanpa izin, perekaman
          tanpa persetujuan, maupun media sintetis berbahaya seperti Non-Consensual Intimate Imagery
          (NCII). Sebelum melakukan penghapusan permanen data atau objek penyimpanan, admin harus
          memastikan arsip ZIP, Excel, atau JSON sudah tersimpan aman.
        </p>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          3. Ketersediaan Layanan &amp; Batas Tanggung Jawab
        </h2>
        <p>
          <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> disediakan sebagaimana adanya tanpa jaminan
          ketersediaan bebas gangguan. Pengelola layanan tidak bertanggung jawab atas hilangnya data
          akibat kesalahan konfigurasi kredensial webhook eksternal, token pihak ketiga kedaluwarsa,
          maupun tindakan penghapusan manual oleh administrator organisasi.
        </p>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">4. Kontak</h2>
        <p>
          Pertanyaan terkait Ketentuan Layanan ini dapat dikirimkan melalui email ke{' '}
          <a
            href={`mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`}
            className="text-foreground underline underline-offset-4"
          >
            {APP_PUBLIC_INFO.SUPPORT_EMAIL}
          </a>
          .
        </p>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-5 text-xs text-muted-foreground">
        <Link href={PAGE_ROUTES.HOME} className="underline underline-offset-4 hover:text-foreground">
          Kembali ke Beranda {APP_PUBLIC_INFO.APP_NAME}
        </Link>
        <Link
          href={PAGE_ROUTES.PRIVACY}
          className="underline underline-offset-4 hover:text-foreground"
        >
          Kebijakan Privasi
        </Link>
      </footer>
    </main>
  );
}
