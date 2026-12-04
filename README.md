# ElektroMart

Aplikasi e-commerce gadget berbasis **Next.js 14 (App Router)** di frontend dan **Express + Prisma + MySQL** di backend (`server/`).

## Fitur utama

- **Buyer**: belanja, checkout, pembayaran Midtrans Sandbox, lacak pesanan, konfirmasi pesanan diterima.
- **Seller**: kelola produknya, proses pesanan, dan menandai pesanan `READY_TO_SHIP` yang memicu pembuatan tugas kurir.
- **Courier (kurir)**: klaim tugas pengiriman, mengubah status `PICKED_UP → ON_DELIVERY → DELIVERED/DELIVERY_FAILED`, mengunggah bukti pengiriman. Registrasi kurir menunggu aktivasi admin.
- **Admin**: kelola kategori & akun (termasuk kurir), melihat pesanan secara read-only, dan memantau keuangan platform.
- Status pengiriman dicatat sebagai `ShipmentEvent` sehingga riwayatnya dapat dilacak.
