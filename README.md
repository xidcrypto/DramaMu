# DramaMu

Website streaming berbasis Next.js dan SQLite.

## Instalasi

**Persyaratan:** Node.js 24 LTS, npm, dan Git.

```bash
git clone https://github.com/xidcrypto/DramaMu.git
cd DramaMu
npm ci
cp .env.example .env.local
```

Edit `.env.local` dan isi:

- `SANSEKAI_API_KEY`: API key streaming Anda.
- `NEXT_PUBLIC_SITE_URL`: URL aplikasi, misalnya `http://localhost:3000`.
- `ADMIN_USERNAME` dan `ADMIN_PASSWORD`: akun admin.
- `ADMIN_SESSION_SECRET` dan `REVALIDATE_SECRET`: masing-masing string acak yang berbeda. Buat dengan `openssl rand -hex 32`.

## Jalankan

Untuk pengembangan:

```bash
npm run dev
```

Untuk production:

```bash
npm run build
npm start
```

Buka **http://localhost:3000**. Panel admin tersedia di **/admin**.

SQLite dibuat otomatis di `data/sansekai.db`. Gunakan server dengan penyimpanan persisten dan akses tulis ke folder `data/`; cadangkan folder tersebut sebelum memindahkan aplikasi.
