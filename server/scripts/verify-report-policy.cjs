const assert = require("assert");
const finance = require("../src/finance");
const { prisma } = require("../src/prisma");

let passed = 0;
function check(code, label, run) {
  run();
  passed += 1;
  console.log(`PASS  ${code}  ${label}`);
}

async function main() {
  const policy = finance.REPORT_POLICY;

  check("K1", "Kebijakan pelaporan terkunci", () => {
    assert.strictEqual(policy.timezone, "Asia/Jakarta");
    assert.strictEqual(policy.period.preset, "today");
    assert.deepStrictEqual([...policy.deductions], ["seller_fee_snapshot"]);
    assert.deepStrictEqual([...policy.platformPayout.statuses], ["completed"]);
    assert.strictEqual(policy.activeSeller.rule, "has_active_product");
    assert.strictEqual(policy.cancellation.mode, "preserve_historical");
    assert.strictEqual(policy.cancellation.fee, "none");
    assert.ok(Object.isFrozen(policy));
  });

  check("K2", "Hari dan jam memakai WIB (UTC+7)", () => {
    const parts = finance.wibParts("2026-11-22T17:30:00Z");
    assert.strictEqual(parts.date, "2026-11-23");
    assert.strictEqual(parts.time, "00:30");
  });

  const snapshot = await finance.buildPlatformFinance();
  const s = snapshot.summary;

  check("K3", "Satu-satunya potongan ialah snapshot fee", () => {
    assert.strictEqual(s.net, s.gross - s.fee);
  });

  check("K4", "Pencairan Platform memakai payout completed", () => {
    const expected = snapshot.payouts
      .filter((row) => policy.platformPayout.statuses.includes(row.status))
      .reduce((total, row) => total + Number(row.amount || 0), 0);
    assert.strictEqual(s.platformPayouts, expected);
  });

  const dashboard = await finance.buildAdminDashboard(snapshot);

  check("K5", "Seller aktif = minimal satu produk aktif", () => {
    const expected = snapshot.profiles.filter(
      (profile) =>
        profile.role === "seller" &&
        snapshot.products.some((product) => product.seller_id === profile.id && product.status === "active")
    ).length;
    assert.strictEqual(dashboard.stats.activeSellers, expected);
  });

  check("K6", "Pesanan batal tetap dihitung sebagai historis", () => {
    const ordersInRevenueLifecycle = snapshot.orders.filter((row) =>
      finance.VALID_ORDER_STATUSES.includes(row.status)
    ).length;
    assert.strictEqual(
      s.validOrders + s.simulationOrders + s.reversedPaymentOrders,
      ordersInRevenueLifecycle
    );
    assert.strictEqual(s.fee, s.settledFee + s.heldFee);
  });

  const simulatedOrders = await prisma.order.findMany({
    where: { payment_mode: "simulation" },
    select: { id: true, status: true },
  });
  check("K7", "Pesanan simulasi tidak masuk ke pendapatan atau ledger fee", () => {
    const simulatedIds = new Set(simulatedOrders.map((order) => order.id));
    const simulatedValidCount = simulatedOrders.filter((order) => finance.VALID_ORDER_STATUSES.includes(order.status)).length;
    assert.strictEqual(s.simulationOrders, simulatedValidCount);
    assert.strictEqual(snapshot.orders.filter((order) => simulatedIds.has(order.id) && order.valid).length, 0);
    assert.strictEqual(snapshot.transactions.some((row) => simulatedIds.has(row.order_id)), false);
    assert.strictEqual(snapshot.ledger.some((row) => simulatedIds.has(row.order_id)), false);
  });

  console.log(`\n${passed}/${passed} pemeriksaan kebijakan laporan lulus.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
