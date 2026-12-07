import Link from 'next/link';
import { PAGE_ROUTES } from '@/shared/config';

export const metadata = {
  title: 'Kebijakan Privasi | Platform Wawancara Suara',
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-5 px-6 py-12 text-sm leading-relaxed text-foreground">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Kebijakan Privasi</h1>
        <p className="text-xs text-muted-foreground">Platform Wawancara Suara · open-question</p>
      </div>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">1. Pengumpulan Data</h2>
        <p>
          Aplikasi ini mengumpulkan rekaman suara jawaban, transkrip teks, dan metadata sesi hanya
          dari narasumber yang memberikan persetujuan di awal sesi wawancara.
        </p>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">2. Penggunaan Izin Google Drive</h2>
        <p>
          Integrasi Google Drive hanya menggunakan cakupan izin terbatas (<code>drive.file</code>)
          untuk mengunggah arsip paket ZIP jawaban wawancara dan database atas perintah admin yang
          terautentikasi. Aplikasi tidak membaca, mengubah, maupun menghapus file pribadi lain di
          Google Drive Anda.
        </p>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">3. Penyimpanan &amp; Retensi</h2>
        <p>
          Admin pengelola dapat memindahkan arsip keluar dari penyimpanan utama maupun menghapus
          rekaman audio dan data sesi secara permanen kapan saja sesuai masa retensi wawancara.
        </p>
      </section>

      <div className="border-t border-border pt-4 text-xs text-muted-foreground">
        <Link href={PAGE_ROUTES.HOME} className="underline underline-offset-4 hover:text-foreground">
          Kembali ke Beranda
        </Link>
      </div>
    </main>
  );
}
