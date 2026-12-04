const assert = require("assert");
const crypto = require("crypto");
const policy = require("../src/payment-policy");

let passed = 0;
function check(code, label, run) {
  run();
  passed += 1;
  console.log(`PASS  ${code}  ${label}`);
}

const sandboxEnv = { MIDTRANS_IS_PRODUCTION: "false" };
const simulationEnv = { ...sandboxEnv, ALLOW_SIMULATED_PAYMENTS: "true" };
const liveEnv = { MIDTRANS_IS_PRODUCTION: "true" };
const serverKey = "sandbox-server-key";
const orderId = "EM-TEST-1";
const statusCode = "200";
const grossAmount = "150000";
const correctSignature = crypto
  .createHash("sha512")
  .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
  .digest("hex");

check("P1", "Default tetap sandbox tetapi simulasi nonaktif tanpa persetujuan eksplisit", () => {
  assert.strictEqual(policy.isLivePayment({}), false);
  assert.strictEqual(policy.getSnapBase({}), policy.SNAP_SANDBOX);
  assert.strictEqual(policy.allowSimulation(sandboxEnv), false);
  assert.strictEqual(policy.allowSimulation(simulationEnv), true);
});

check("P2", "Flag produksi mengunci Snap live dan mematikan simulasi", () => {
  assert.strictEqual(policy.isLivePayment(liveEnv), true);
  assert.strictEqual(policy.getSnapBase(liveEnv), policy.SNAP_LIVE);
  assert.strictEqual(policy.allowSimulation(liveEnv), false);
  assert.ok(policy.SIMULATION_DISABLED_MESSAGE.length > 0);
});

check("P3", "Signature Midtrans yang benar diterima", () => {
  assert.strictEqual(
    policy.verifyMidtransSignature({
      orderId,
      statusCode,
      grossAmount,
      signatureKey: correctSignature,
      serverKey,
    }),
    true
  );
});

check("P4", "Signature kosong, salah, malformed, atau tanpa key ditolak", () => {
  const base = { orderId, statusCode, grossAmount, serverKey };
  assert.strictEqual(policy.verifyMidtransSignature({ ...base, signatureKey: "" }), false);
  assert.strictEqual(policy.verifyMidtransSignature({ ...base, signatureKey: "abc" }), false);
  assert.strictEqual(policy.verifyMidtransSignature({ ...base, signatureKey: "0".repeat(128) }), false);
  assert.strictEqual(policy.verifyMidtransSignature({ ...base, serverKey: "" }), false);
});

check("P5", "Nominal notifikasi harus sama dengan total pesanan", () => {
  assert.strictEqual(policy.amountsMatch(150000, grossAmount), true);
  assert.strictEqual(policy.amountsMatch(150000.4, grossAmount), true);
  assert.strictEqual(policy.amountsMatch(150000, "149999"), false);
  assert.strictEqual(policy.amountsMatch(150000, undefined), false);
  assert.strictEqual(policy.amountsMatch(150000, "abc"), false);
});

check("P6", "Pembayaran seller bersih dan porsi admin menjumlah ke total order", () => {
  assert.deepStrictEqual(
    policy.computeDualPaymentAmounts({
      total: 115000,
      items: [
        { subtotal: 100000, seller_fee: 5000, seller_net: 95000 },
      ],
    }),
    { total: 115000, sellerAmount: 95000, adminAmount: 20000 }
  );
});

check("P7", "Nominal seller dibatasi total order dan fee lama memakai fallback", () => {
  assert.deepStrictEqual(
    policy.computeDualPaymentAmounts({
      total: 10000,
      items: [{ subtotal: 12000, seller_fee: 1000 }],
    }),
    { total: 10000, sellerAmount: 10000, adminAmount: 0 }
  );
});

check("P8", "Refund dan chargeback dikenali sebagai pembalikan dana", () => {
  for (const status of ["refund", "refunded", "partial_refund", "chargeback", "partial_chargeback", "reversed"]) {
    assert.strictEqual(policy.isReversedPaymentStatus(status), true);
  }
  assert.strictEqual(
    policy.normalizeMidtransLegStatus({ transactionStatus: "refund" }),
    "refunded"
  );
  assert.strictEqual(policy.isReversedPaymentStatus("settlement"), false);
  assert.strictEqual(
    policy.combineDualPaymentStatus({
      sellerStatus: "settlement",
      adminStatus: "partial_refund",
      sellerAmount: 95000,
      adminAmount: 20000,
    }),
    "partial_refund"
  );
});

check("P9", "Notifikasi pending terlambat tidak menurunkan settlement atau refund", () => {
  assert.strictEqual(
    policy.normalizeMidtransLegStatus({
      transactionStatus: "pending",
      currentStatus: "settlement",
    }),
    "settlement"
  );
  assert.strictEqual(
    policy.normalizeMidtransLegStatus({
      transactionStatus: "authorize",
      currentStatus: "settlement",
    }),
    "settlement"
  );
  assert.strictEqual(
    policy.normalizeMidtransLegStatus({
      transactionStatus: "settlement",
      currentStatus: "partial_refund",
    }),
    "partial_refund"
  );
  assert.strictEqual(
    policy.normalizeMidtransLegStatus({
      transactionStatus: "deny",
      currentStatus: "settlement",
    }),
    "reversed"
  );
});

check("P10", "Metode checkout membatasi Snap ke channel yang sesuai", () => {
  assert.strictEqual(policy.getSnapPaymentChannel("GoPay"), "gopay");
  assert.strictEqual(policy.getSnapPaymentChannel("BCA Virtual Account"), "bca_va");
  assert.strictEqual(policy.getSnapPaymentChannel("Mandiri Virtual Account"), "echannel");
  assert.strictEqual(policy.getSnapPaymentChannel("DANA"), "qris");
  assert.strictEqual(policy.getSnapPaymentChannel("OVO"), "qris");
  assert.strictEqual(policy.getSnapPaymentChannel("Unknown"), null);
});

check("P11", "QRIS dan metode yang memakai QRIS dibatasi maksimal Rp10.000.000", () => {
  assert.strictEqual(policy.getSnapPaymentLimitError("QRIS", 10_000_000), null);
  const qrisError = policy.getSnapPaymentLimitError("QRIS", 10_000_001);
  assert.ok(qrisError);
  assert.strictEqual(policy.getSnapPaymentLimitError("DANA", 10_000_001), qrisError);
  assert.strictEqual(policy.getSnapPaymentLimitError("OVO", 10_000_001), qrisError);
  assert.strictEqual(policy.getSnapPaymentLimitError("GoPay", 20_017_000), null);
});

console.log(`\n${passed}/${passed} pemeriksaan kebijakan pembayaran lulus.`);
