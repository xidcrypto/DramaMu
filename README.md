<div align="center">

# DramaMu

**Nonton drama pendek, anime, dan baca komik dalam satu aplikasi.**

Antarmuka gelap yang responsif, player vertikal, dan progres tontonan yang tersimpan otomatis.

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)

[Instalasi](#instalasi) · [Konfigurasi](#konfigurasi) · [Production](#menjalankan-di-production) · [Troubleshooting](#troubleshooting)

</div>

---

## Sekilas

DramaMu dibangun dengan **Next.js App Router**, **TypeScript**, dan **SQLite**, menggunakan Sansekai API sebagai sumber katalog dan streaming. Database dibuat otomatis sehingga tidak perlu menyiapkan server database terpisah.

### Fitur utama

- **Katalog multi-provider** — jelajahi drama pendek, anime, dan komik.
- **Player vertikal** — geser antar-episode, tahan untuk kecepatan 2×, dan kontrol pemutaran dengan ikon Lucide.
- **Favorit dan riwayat** — simpan judul pilihan dan lanjutkan tontonan terakhir tanpa login pengguna.
- **Panel admin** — kelola konfigurasi API, katalog, dan cache melalui antarmuka web.
- **Responsif dan SEO** — tampilan mobile/desktop, metadata dinamis, sitemap, dan structured data.
- **Cache SQLite** — mengurangi permintaan berulang ke API sumber.

## Persyaratan

| Kebutuhan | Keterangan |
| --- | --- |
| Node.js | **24 LTS** direkomendasikan |
| npm dan Git | Untuk memasang dependensi dan mengambil repository |
| API key Sansekai | Diperlukan untuk endpoint streaming yang dilindungi |
| Penyimpanan lokal | Folder `data/` harus dapat ditulis dan tetap tersedia setelah restart |

> Ketersediaan katalog dan video mengikuti respons provider. Memasang API key tidak menjamin semua judul atau episode tersedia.

## Instalasi

### 1. Ambil repository

```bash
git clone https://github.com/xidcrypto/DramaMu.git
cd DramaMu
```

### 2. Pasang dependensi

```bash
npm ci
```

### 3. Siapkan konfigurasi

```bash
cp .env.example .env.local
```

Untuk Windows PowerShell, gunakan `Copy-Item .env.example .env.local`.

Edit `.env.local` sesuai tabel di bawah. API key dan kredensial admin diisi dengan milik Anda sendiri.

## Konfigurasi

| Variabel | Penggunaan |
| --- | --- |
| `SANSEKAI_BASE_URL` | Alamat API. Default: `https://api.sansekai.my.id/api` |
| `SANSEKAI_API_KEY` | API key untuk endpoint streaming yang memerlukannya |
| `NEXT_PUBLIC_SITE_URL` | URL aplikasi; gunakan `http://localhost:3000` saat pengembangan dan domain HTTPS saat production |
| `ADMIN_USERNAME` | Nama pengguna panel admin |
| `ADMIN_PASSWORD` | Password admin; ganti nilai contoh dengan password Anda |
| `ADMIN_SESSION_SECRET` | String acak untuk penandatanganan sesi admin |
| `REVALIDATE_SECRET` | String acak untuk endpoint refresh cache |
| `SANSEKAI_XFF` | Konfigurasi header tambahan; biarkan kosong untuk instalasi standar |

Buat secret dengan perintah berikut. Jalankan **dua kali** agar `ADMIN_SESSION_SECRET` dan `REVALIDATE_SECRET` memiliki nilai berbeda:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Dokumentasi API tersedia di [api.sansekai.my.id](https://api.sansekai.my.id). Informasi API key mengikuti petunjuk penyedia API.

> Konfigurasi API yang disimpan melalui panel admin dapat menggantikan nilai dari `.env.local`. Jika perubahan environment belum berlaku, periksa juga pengaturan di panel admin.

### 4. Jalankan aplikasi

```bash
npm run dev
```

| Halaman | Alamat lokal |
| --- | --- |
| Website | http://localhost:3000 |
| Panel admin | http://localhost:3000/admin |

Masuk ke panel admin menggunakan `ADMIN_USERNAME` dan `ADMIN_PASSWORD`. Restart aplikasi setelah mengubah `.env.local`.

## Menjalankan di production

Atur `NEXT_PUBLIC_SITE_URL` ke domain aplikasi **sebelum build**, kemudian jalankan:

```bash
npm run build
npm start
```

Untuk port berbeda, misalnya `8000`:

```bash
npm start -- -p 8000
```

Gunakan VPS atau hosting Node.js dengan **penyimpanan persisten**. Untuk penggunaan berkelanjutan, jalankan aplikasi dengan process manager seperti systemd dan arahkan domain HTTPS melalui reverse proxy atau fasilitas hosting Anda.

## Database dan pembaruan

SQLite dibuat otomatis pada pemakaian pertama di:

```text
data/sansekai.db
```

Database menyimpan cache API, katalog, pengaturan admin, favorit, dan riwayat. Tidak perlu menjalankan migrasi manual untuk instalasi awal.

Untuk memperbarui aplikasi:

```bash
git pull --ff-only
npm ci
npm run build
```

Setelah itu, restart proses aplikasi menggunakan process manager yang Anda gunakan.

**Backup:** hentikan aplikasi sebelum menyalin seluruh folder `data/` agar salinan database konsisten. Simpan `.env.local` secara terpisah di tempat aman. Kedua lokasi ini tidak disertakan dalam repository.

## Perintah yang tersedia

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan |
| `npm run build` | Membuat build production |
| `npm start` | Menjalankan hasil build |
| `npm run lint` | Memeriksa kode dengan ESLint |
| `npx tsc --noEmit` | Memeriksa tipe TypeScript |
| `node --test tests/*.test.mjs` | Menjalankan tes regresi dengan Node.js 24 |

## Troubleshooting

| Kendala | Yang perlu diperiksa |
| --- | --- |
| Streaming meminta API key | Isi `SANSEKAI_API_KEY` atau pengaturan API di panel admin. Pastikan key masih valid. |
| URL video tidak ditemukan | Coba ulang atau buka episode lain. Provider dapat mengembalikan metadata tanpa URL video. |
| Suara tidak langsung aktif | Browser dapat membatasi autoplay bersuara. Interaksi pertama dengan player mungkin tetap diperlukan. |
| Admin tidak bisa login | Pastikan username, password, dan `ADMIN_SESSION_SECRET` sudah diisi, lalu restart aplikasi. |
| Database tidak dapat dibuka | Pastikan folder aplikasi dapat ditulis dan volume `data/` tersedia. |
| Instalasi `better-sqlite3` gagal | Gunakan Node.js yang direkomendasikan. Jika perlu kompilasi native, pasang Python dan build tools sistem. |
| API mengembalikan 403 atau 429 | Periksa izin akses dan batas permintaan dari penyedia API; tunggu sebelum mencoba ulang. |

---

<div align="center">

**DramaMu** · Next.js + SQLite · Data dari Sansekai API

</div>
