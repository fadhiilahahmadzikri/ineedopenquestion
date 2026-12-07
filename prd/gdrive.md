Saya pakai Vercel.

Checking where the deployment host's limits apply.

Choosing a backup route that suits Vercel's serverless limits.

Checking Vercel's function limits for the backup route.

Wants a simple backup of their database as a zip sent to their Google Drive; deploys on Vercel
Tools and platforms the user builds and deploys with (Vercel)

Menyusun jawaban dalam bahasa Indonesia.

Memilih layanan terjadwal untuk cadangan database.

Menyusun contoh alur kerja cadangan dengan penjadwalan dan unggahan.

Karena Anda pakai Vercel, cara yang tadi tidak bisa dipakai langsung. Vercel itu serverless, jadi tidak ada server tetap tempat menjalankan cron, rclone, atau zip. Database Anda juga biasanya ada di layanan lain (Neon, Supabase, dan sebagainya), bukan di Vercel.

Cara paling simpel adalah memakai GitHub Actions sebagai "server kecil" yang jalan terjadwal. Tugasnya: dump database, zip, lalu lempar ke Google Drive.

1. Siapkan rclone di laptop Anda

Jalankan rclone config, buat remote bernama gdrive bertipe drive, dan login ke Google. Lalu jalankan rclone config file untuk menemukan lokasi file rclone.conf.

2. Simpan rahasia di GitHub

Buka repo Anda, lalu Settings → Secrets and variables → Actions. Tambahkan dua secret: DATABASE_URL (connection string database) dan RCLONE_CONF (isi lengkap file rclone.conf).

3. Buat file .github/workflows/backup.yml

Contoh ini untuk PostgreSQL. Kalau database Anda lain, cukup ganti baris pg_dump.

yaml
name: backup-db
on:
  schedule:
    - cron: "0 19 * * *"   # UTC, = 02:00 WIB
  workflow_dispatch:        # tombol untuk tes manual

jobs:
  backup:
    runs-on: ubuntu-latest
    steps:
      - name: Dump dan zip
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
        run: |
          pg_dump "$DATABASE_URL" > backup.sql
          zip backup_$(date +%F).zip backup.sql

      - name: Upload ke Google Drive
        env:
          RCLONE_CONF: ${{ secrets.RCLONE_CONF }}
        run: |
          curl https://rclone.org/install.sh | sudo bash
          mkdir -p ~/.config/rclone
          echo "$RCLONE_CONF" > ~/.config/rclone/rclone.conf
          rclone copy backup_*.zip gdrive:backup-db
          rclone delete gdrive:backup-db --min-age 30d

Setelah di-commit, buka tab Actions dan klik "Run workflow" untuk mengetes sekali. Kalau pg_dump error soal versi, versi client di runner lebih lama dari versi database Anda, jadi pasang postgresql-client yang sesuai di langkah pertama. Baris terakhir menghapus backup yang lebih dari 30 hari supaya kuota 15 GB Drive tidak penuh.

Kenapa tidak lewat Vercel Cron saja? Bisa, tapi lebih ribet. Akun Hobby hanya boleh menjalankan cron sekali sehari, dan waktunya bisa meleset hingga satu jam dari jadwal, dengan batas durasi fungsi 300 detik. Di dalam fungsi Vercel juga tidak ada pg_dump, jadi Anda harus menulis kode untuk mengambil data lalu mengunggahnya lewat Google Drive API. Untuk backup, GitHub Actions lebih sederhana dan lebih andal. 
vercel
encore

Satu catatan: kalau datanya sensitif, pakai repo private. Secret GitHub memang terenkripsi, tapi zip di Drive sebaiknya tetap dienkripsi kalau isinya data pribadi.

Database Anda sebenarnya apa, Postgres, MySQL, atau MongoDB? Dengan itu saya bisa pastikan perintah dump-nya tepat.

Database saya Supabase, gratisan.

Supabase itu Postgres, jadi pendekatan GitHub Actions yang tadi tetap cocok, dengan tiga penyesuaian.

Kenapa backup ini penting di free plan. Project Supabase gratisan tidak punya backup terkelola, dan backup di free plan tidak bisa diunduh. Jadi kalau ada yang rusak atau terhapus, tidak ada salinan yang bisa Anda ambil sendiri. 
dev
supabase

Gunakan connection string Session pooler. Ini jebakan utama. Runner GitHub hanya mendukung IPv4, sedangkan koneksi langsung (db.<ref>.supabase.co) memakai IPv6 kecuali project Anda punya add-on IPv4. Transaction pooler (port 6543) juga tidak cocok, karena pg_dump tidak bisa berjalan lewat pooler mode transaction. Yang benar adalah Session pooler di port 5432. Ambil dari tombol Connect di dashboard Supabase, ganti [YOUR-PASSWORD] dengan password database Anda, lalu simpan sebagai secret SUPABASE_DB_URL di GitHub. Pastikan tidak ada spasi atau baris baru saat menempel. 
supabase
dev

Langkah rclone dan secret RCLONE_CONF sama seperti sebelumnya. Workflow-nya jadi begini:

yaml
name: backup-supabase
on:
  schedule:
    - cron: "0 19 * * *"   # UTC, = 02:00 WIB
  workflow_dispatch:

jobs:
  backup:
    runs-on: ubuntu-latest
    steps:
      - name: Pasang pg_dump versi baru
        run: |
          sudo apt-get update
          sudo apt-get install -y postgresql-common
          sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
          sudo apt-get install -y postgresql-client-17

      - name: Dump dan zip
        env:
          SUPABASE_DB_URL: ${{ secrets.SUPABASE_DB_URL }}
        run: |
          /usr/lib/postgresql/17/bin/pg_dump "$SUPABASE_DB_URL" -Fc -f backup.dump
          zip backup_$(date +%F).zip backup.dump

      - name: Upload ke Google Drive
        env:
          RCLONE_CONF: ${{ secrets.RCLONE_CONF }}
        run: |
          curl https://rclone.org/install.sh | sudo bash
          mkdir -p ~/.config/rclone
          echo "$RCLONE_CONF" > ~/.config/rclone/rclone.conf
          rclone copy backup_*.zip gdrive:backup-supabase
          rclone delete gdrive:backup-supabase --min-age 30d

Langkah pertama memasang pg_dump versi 17 karena pg_dump yang lebih baru bisa mendump server yang lebih lama, tapi tidak sebaliknya. Kalau nanti Supabase menaikkan versi Postgres project Anda ke atas 17, ganti angka 17 di workflow.

Dua catatan lain:

File di Supabase Storage tidak ikut ter-dump. Dump hanya berisi isi database. Kalau Anda menyimpan file atau gambar di bucket Storage, itu perlu dibackup terpisah.
Backup ini memakai kuota egress Supabase. Setiap dump dihitung sebagai egress, dan free plan punya jatah 5 GB per bulan. Untuk database yang masih kecil, backup harian aman. 
supabase

Setelah di-commit, jalankan sekali lewat tab Actions → Run workflow, lalu cek apakah zip-nya muncul di folder backup-supabase di Drive. Kalau mau, saya bisa jelaskan juga cara restore dari zip itu.

Ya udah pakai GitHub Action sajalah. Buatkan ininya apa? Workflow-nya. Pokoknya arsitekturnya gimana, apa yang harus disediakan gitu. Saya punya dashboard juga sih, dashboard untuk pemantauan apa yang harusnya ada di situ. Silakan dibuat ya. Pakai bahasa Inggris saja. Berikan setidaknya 2 markdown full lengkap, full stack terkait dengan backup saja.