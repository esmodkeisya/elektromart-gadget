require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const { prisma } = require("../src/prisma");
const { backupTables, rupiah } = require("./finance-migration-utils.cjs");

function optionValue(name) {
  const prefix = `--${name}=`;
  const arg = process.argv.find((value) => value.startsWith(prefix));
  return arg ? arg.slice(prefix.length) : "";
}

function isLocalDatabase() {
  const value = process.env.DATABASE_URL;
  if (!value) throw new Error("DATABASE_URL belum dikonfigurasi.");
  let hostname;
  try {
    hostname = new URL(value).hostname.toLowerCase();
  } catch {
    throw new Error("DATABASE_URL tidak valid; target database tidak dapat diverifikasi.");
  }
  return ["localhost", "127.0.0.1", "::1"].includes(hostname);
}

async function main() {
  const execute = process.argv.includes("--execute");
  const allowRemote = process.argv.includes("--allow-remote");
  const databases = await prisma.$queryRaw`SELECT DATABASE() AS name`;
  const databaseName = String(databases[0]?.name || "");
  if (!databaseName) throw new Error("Nama database aktif tidak dapat diverifikasi.");
  console.log(`Database aktif: ${databaseName}`);
  console.log(`Mode: ${execute ? "EKSEKUSI" : "DRY RUN (tidak ada perubahan)"}`);

  const [orders, items, tracking, shipments, shipmentEvents, ledger, withdrawals, payouts, reviews, products] =
    await Promise.all([
      prisma.order.findMany({ select: { id: true, order_number: true, stock_decremented: true } }),
      prisma.orderItem.findMany({ select: { order_id: true, product_id: true, qty: true, subtotal: true } }),
      prisma.orderTracking.count(),
      prisma.shipment.findMany({ select: { id: true } }),
      prisma.shipmentEvent.count(),
      prisma.platformLedger.findMany({ select: { amount: true, status: true } }),
      prisma.withdrawal.findMany({ select: { amount: true, status: true } }),
      prisma.platformPayout.findMany({ select: { amount: true, status: true } }),
      prisma.review.count(),
      prisma.product.findMany({ select: { id: true, stock: true, status: true } }),
    ]);

  const orderIds = orders.map((order) => order.id);
  const itemsByOrder = new Map();
  for (const item of items) {
    if (!itemsByOrder.has(item.order_id)) itemsByOrder.set(item.order_id, []);
    itemsByOrder.get(item.order_id).push(item);
  }
  const ordersWithStockChanges = orders.filter((order) => order.stock_decremented);
  const restockQty = ordersWithStockChanges.reduce(
    (sum, order) => sum + (itemsByOrder.get(order.id) || []).reduce((total, item) => total + Number(item.qty || 0), 0),
    0
  );
  const sumAmount = (rows) => rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);

  console.log(`Pesanan: ${orders.length}; item pesanan: ${items.length}; tracking: ${tracking}`);
  console.log(`Pengiriman: ${shipments.length}; event pengiriman: ${shipmentEvents}; ulasan: ${reviews}`);
  console.log(`Ledger pendapatan: ${ledger.length} (${rupiah(sumAmount(ledger))})`);
  console.log(`Permintaan penarikan seller: ${withdrawals.length} (${rupiah(sumAmount(withdrawals))})`);
  console.log(`Payout platform: ${payouts.length} (${rupiah(sumAmount(payouts))})`);
  console.log(`Pesanan yang stoknya akan dikembalikan: ${ordersWithStockChanges.length}; unit: ${restockQty}`);

  if (!execute) {
    console.log("Pratinjau selesai. Untuk menghapus, gunakan --execute --confirm-db=<nama-database>.");
    return;
  }

  if (optionValue("confirm-db") !== databaseName) {
    throw new Error("Nama database tidak cocok. Jalankan dry-run dan konfirmasi target yang benar.");
  }
  if (!isLocalDatabase() && !allowRemote) {
    throw new Error("Database remote ditolak tanpa --allow-remote setelah target dipastikan.");
  }

  await backupTables(
    prisma,
    [
      "order",
      "orderItem",
      "orderTracking",
      "shipment",
      "shipmentEvent",
      "platformLedger",
      "withdrawal",
      "platformPayout",
      "review",
      "product",
    ],
    "reset-test-transactions"
  );

  const productById = new Map(products.map((product) => [product.id, product]));
  await prisma.$transaction(async (tx) => {
    for (const order of ordersWithStockChanges) {
      for (const item of itemsByOrder.get(order.id) || []) {
        const product = item.product_id ? productById.get(item.product_id) : null;
        const qty = Math.max(0, Number(item.qty || 0));
        if (!product || !qty) continue;
        await tx.product.update({
          where: { id: product.id },
          data: {
            stock: { increment: qty },
            ...(product.status === "out_of_stock" ? { status: "active" } : {}),
            updated_at: new Date(),
          },
        });
      }
    }

    await tx.shipmentEvent.deleteMany({});
    await tx.shipment.deleteMany({});
    await tx.orderTracking.deleteMany({});
    await tx.review.deleteMany({});
    await tx.orderItem.deleteMany({});
    await tx.order.deleteMany({});
    await tx.platformLedger.deleteMany({});
    await tx.withdrawal.deleteMany({});
    await tx.platformPayout.deleteMany({});
    await tx.courierProfile.updateMany({ data: { total_deliveries: 0 } });
  });

  const [
    remainingOrders,
    remainingItems,
    remainingTracking,
    remainingShipments,
    remainingShipmentEvents,
    remainingLedger,
    remainingWithdrawals,
    remainingPayouts,
    remainingOrderReviews,
    remainingProducts,
  ] = await Promise.all([
      prisma.order.count(),
      prisma.orderItem.count(),
      prisma.orderTracking.count(),
      prisma.shipment.count(),
      prisma.shipmentEvent.count(),
      prisma.platformLedger.count(),
      prisma.withdrawal.count(),
      prisma.platformPayout.count(),
      prisma.review.count(),
      prisma.product.count(),
    ]);
  if (
    remainingOrders ||
    remainingItems ||
    remainingTracking ||
    remainingShipments ||
    remainingShipmentEvents ||
    remainingLedger ||
    remainingWithdrawals ||
    remainingPayouts ||
    remainingOrderReviews ||
    remainingProducts !== products.length
  ) {
    throw new Error("Verifikasi reset gagal: masih ada data transaksi atau keuangan.");
  }
  console.log(
    "Reset terverifikasi: pesanan, item, tracking, pengiriman, ledger, penarikan, dan payout 0; katalog tetap."
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
