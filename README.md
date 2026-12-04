# ElektroMart

Aplikasi e-commerce gadget berbasis **Next.js 14 (App Router)** di frontend dan **Express + Prisma + MySQL** di backend (`server/`).

## Fitur utama

- **Buyer**: belanja, checkout, pembayaran Midtrans Sandbox, lacak pesanan, konfirmasi pesanan diterima.
- **Seller**: kelola produknya, proses pesanan, dan menandai pesanan `READY_TO_SHIP` yang memicu pembuatan tugas kurir.
- **Courier (kurir)**: klaim tugas pengiriman, mengubah status `PICKED_UP → ON_DELIVERY → DELIVERED/DELIVERY_FAILED`, mengunggah bukti pengiriman. Registrasi kurir menunggu aktivasi admin.
- **Admin**: kelola kategori & akun (termasuk kurir), melihat pesanan secara read-only, dan memantau keuangan platform.
- Status pengiriman dicatat sebagai `ShipmentEvent` sehingga riwayatnya dapat dilacak.

## Struktur ringkas

```text
app/                    halaman Next.js (beranda, produk, checkout, pembayaran, profil, lacak)
  admin/                dashboard, kategori, akun, kurir, pesanan, keuangan
  seller/               produk, pesanan, keuangan, profil, flash sale
  courier/              daftar tugas & detail pengiriman
  register-kurir/       pendaftaran kurir (status awal: pending)
components/             komponen UI bersama (Navbar, Footer, kartu produk, dll.)
hooks/                  data live produk, flash sale
lib/                    API client, tipe data, i18n, utilitas pengiriman/lokasi
server/
  prisma/schema.prisma  model database MySQL (User, Profile, Order, Shipment, dll.)
  prisma/migrations/    migrasi Prisma, termasuk add_courier_role & add_midtrans_dual_account
  src/index.js          seluruh endpoint REST + logika pembayaran & pengiriman
  src/finance.js        perhitungan fee seller 2–5%, ledger, saldo, dashboard
  src/payment-policy.js kebijakan Snap, verifikasi signature, pecahan pembayaran dual-akun
  scripts/              seed, reset data uji, verifikasi kebijakan
```

## Menjalankan secara lokal

Butuh MySQL/MariaDB yang berjalan dengan database `db_elektromart` (mis. Laragon).

```bash
npm install
npm install --prefix server
npx prisma migrate dev --prefix server   # atau: npm run migrate --prefix server
npm run generate --prefix server
npm run dev                              # frontend :3000 + API :4000
```

Frontend membaca API dari `NEXT_PUBLIC_API_URL` (default `http://localhost:4000`).

### Konfigurasi environment

Root `.env` (frontend):

```env
DATABASE_URL="mysql://root:@localhost:3306/db_elektromart"
JWT_SECRET="rahasia-untuk-development"
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_SITE_URL=http://localhost:3000
CLIENT_ORIGIN=http://localhost:3000
```

`server/.env` (backend, tidak ikut ter-commit):

```env
DATABASE_URL="mysql://root:@localhost:3306/db_elektromart"
JWT_SECRET="rahasia-untuk-development"
PORT=4000
CLIENT_ORIGIN=http://localhost:3000
MIDTRANS_IS_PRODUCTION=false
MIDTRANS_SELLER_SERVER_KEY=<server-key-sandbox-akun-seller>
MIDTRANS_ADMIN_SERVER_KEY=<server-key-sandbox-akun-admin>
ALLOW_SIMULATED_PAYMENTS=false
CRON_SECRET=<rahasia-untuk-endpoint-rekonsiliasi>
```

Server key hanya digunakan di backend. Jangan menaruh server key di variabel `NEXT_PUBLIC_*` atau repository. Kedua akun Midtrans memakai server key masing-masing dan sandbox mode (`MIDTRANS_IS_PRODUCTION=false`).

## Pembayaran Midtrans dua akun

Saat halaman pembayaran dibuka, `POST /api/payments/create` membuat **dua transaksi Snap terpisah**:

| Akun Midtrans | Nominal yang ditagihkan |
| --- | --- |
| Seller | `subtotal − biaya admin` (`Σ item.seller_net`) |
| Admin | `biaya admin + ongkir + asuransi + packing` |

Jadi dana yang masuk ke akun Midtrans seller sudah dipotong biaya admin lebih dulu, sedangkan porsi admin masuk ke akun Midtrans admin. Kedua akun bisa dicek keuangannya masing-masing di dashboard Midtrans. Total kedua transaksi sama dengan total pesanan.

Status pembayaran tersimpan per porsi (`seller_payment_status`, `admin_payment_status`). Pesanan baru diproses (stok dikurangi, tracking dibuat, ledger dicatat) setelah kedua porsi lunas; jika baru satu yang lunas, statusnya `partial`.

Endpoint terkait:

- `POST /api/payments/create` — membuat/mengambil token & redirect URL Snap untuk kedua akun.
- `POST /api/payments/refresh` — menyamakan status lokal dengan Midtrans via Status API (dipakai halaman pembayaran & halaman sukses; penting karena webhook tidak bisa menjangkau `localhost`).
- `POST /api/midtrans-notification` dan `POST /api/payments/midtrans/notification` — webhook; signature diverifikasi dengan server key akun yang sesuai dan nominal dicocokkan dengan porsinya.
- `POST /api/cron/reconcile-midtrans` — rekonsiliasi berkala (header `Authorization: Bearer <CRON_SECRET>`).

Untuk pengujian tanpa Midtrans, aktifkan `ALLOW_SIMULATED_PAYMENTS=true` di `server/.env` hanya saat dibutuhkan; mode produksi tidak mengizinkan simulasi.

## Reset data uji

Skrip reset menghapus **transaksi & keuangan saja**: orders, order items, tracking, shipment, shipment event, ledger, withdrawal, payout, dan review. Stok produk yang pernah dikurangi dikembalikan dan total pengiriman kurir di-reset ke 0. Akun, peran, kategori, dan katalog produk tetap ada.

```bash
npm run reset:test-data --prefix server -- --dry-run
npm run reset:test-data --prefix server -- --execute --confirm-db=db_elektromart
```

Skrip menampilkan nama database aktif dan membuat cadangan data yang terdampak sebelum penghapusan. Untuk database remote tambahkan `--allow-remote` hanya setelah memastikan targetnya benar.

Akun demo lokal (password `12345678`): `esmodkeisya@gmail.com` (admin), `usergrafika02@gmail.com` (seller), `secretbaik010@gmail.com` (buyer), `wiechacahya@gmail.com` (kurir). Akun kurir contoh dibuat dengan `npm run seed:courier --prefix server`.

## Verifikasi & build

```bash
npm run verify:all --prefix server   # kebijakan keuangan, pembayaran, pelaporan
npx tsc --noEmit                     # cek tipe frontend
npm run build                        # build produksi Next.js
```
