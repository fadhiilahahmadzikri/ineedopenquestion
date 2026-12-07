Ini limit Supabase Free plan (per halaman pricing resmi mereka, bisa berubah sewaktu-waktu):

Proyek dan pause

Maksimal 2 project aktif. Project yang di-pause nggak dihitung.
Project otomatis di-pause kalau 1 minggu nggak ada aktivitas. Bisa di-unpause manual dari dashboard.
Nggak ada automatic backup dan nggak ada PITR.

Database

500 MB per project (shared CPU, 500 MB RAM).
Egress 5 GB per bulan.
API request unlimited.

Auth

50.000 MAU, total user unlimited.
Audit log cuma 24 jam.
Nggak ada leaked password protection, dan email auth masih bawa branding Supabase.
Custom SMTP tersedia, jadi bisa pakai SMTP sendiri.

Storage

1 GB total, cached egress 5 GB.
Ukuran file upload maksimal 50 MB.
Nggak ada image transformation.

Edge Functions dan Realtime

Edge Functions: 500.000 invocations per bulan.
Realtime: 200 koneksi bersamaan, 2 juta pesan per bulan, ukuran pesan maksimal 256 KB.

Lainnya

Log retention 1 hari.
Support cuma komunitas, tanpa email support.
Nggak ada custom domain.

Yang paling sering kena di praktik adalah auto-pause 1 minggu dan batas 500 MB database. Kalau project dipakai klien dan harus selalu hidup, Free plan nggak cocok. Pro mulai $25 per bulan, dengan 8 GB disk, 100 GB storage, tanpa pause, dan backup harian 7 hari.

Sources:

Supabase Pricing
Supabase Billing FAQ

buat blueprint untuk mitigasi biar tidak di pause pakai github actioon

Gue cek dulu apa yang dihitung Supabase sebagai "aktivitas" dan aturan scheduled workflow GitHub terbaru, biar blueprint-nya akurat.

Blueprint-nya sudah jadi, 3 file markdown dalam bahasa Inggris biar bisa langsung dikasih ke agen:

01-supabase-pause-facts.md: aturan pause Supabase dan aturan scheduled workflow GitHub, hasil verifikasi hari ini, plus bagian yang belum terkonfirmasi.
02-keepalive-strategy.md: keputusan desain beserta alasannya, opsi yang ditolak, dan risiko yang tersisa.
03-implementation.md: SQL, workflow YAML, setup secrets, dan checklist verifikasi.

Desainnya, GitHub Actions jalan tiap hari dan manggil fungsi keepalive_ping() lewat REST API. Fungsi itu cuma nge-update satu baris tabel, jadi yang masuk ke Supabase adalah write beneran, bukan sekadar GET. Pakai publishable/anon key, bukan service_role. Kalau gagal, job-nya merah dan bisa kirim alert ke webhook.

Ada beberapa hal yang perlu lo tahu:

Pakai repo private. GitHub otomatis mematikan scheduled workflow di repo public yang 60 hari nggak ada aktivitas. Di blueprint ada fallback buat repo public, tapi gue tandai belum terverifikasi.
Ini mitigasi, bukan jaminan. Supabase sendiri nggak mendefinisikan secara persis apa yang dihitung sebagai aktivitas, jadi gue desain pakai write nyata supaya paling aman.
YAML dan script sudah gue cek sintaksnya, tapi belum dijalankan ke project Supabase beneran. Checklist di langkah 4 file ketiga yang nentuin itu jalan atau nggak.
Kalau project dipakai klien secara produksi, Pro ($25/bulan) tetap solusi yang bener. Free plan juga nggak punya backup otomatis, jadi keepalive nggak melindungi datanya.