"use strict";

const crypto = require("crypto");

const SNAP_LIVE = "https://app.midtrans.com/snap/v1/transactions";
const SNAP_SANDBOX = "https://app.sandbox.midtrans.com/snap/v1/transactions";
const STATUS_LIVE = "https://api.midtrans.com";
const STATUS_SANDBOX = "https://api.sandbox.midtrans.com";
const SNAP_QRIS_MAX_AMOUNT = 10_000_000;
const SIMULATION_DISABLED_MESSAGE =
  "Simulasi pembayaran dinonaktifkan. Konfigurasikan Midtrans atau aktifkan simulasi secara eksplisit.";
const REVERSED_PAYMENT_STATUSES = new Set([
  "refund",
  "refunded",
  "partial_refund",
  "chargeback",
  "partial_chargeback",
  "reversed",
]);

// DANA and OVO selections use Midtrans's QRIS channel, which they can scan from their apps.
const SNAP_PAYMENT_CHANNELS = new Map([
  ["bca virtual account", "bca_va"],
  ["bni virtual account", "bni_va"],
  ["bri virtual account", "bri_va"],
  ["mandiri virtual account", "echannel"],
  ["dana", "qris"],
  ["gopay", "gopay"],
  ["ovo", "qris"],
  ["qris", "qris"],
]);

function getSnapPaymentChannel(paymentMethod) {
  const key = String(paymentMethod || "").trim().toLowerCase();
  return SNAP_PAYMENT_CHANNELS.get(key) || null;
}

function getSnapPaymentLimitError(paymentMethod, amount) {
  if (getSnapPaymentChannel(paymentMethod) !== "qris" || Number(amount) <= SNAP_QRIS_MAX_AMOUNT) {
    return null;
  }
  return "QRIS, DANA, dan OVO tidak tersedia untuk transaksi di atas Rp10.000.000. Pilih metode transfer bank/VA.";
}

function isLivePayment(env = process.env) {
  return String(env.MIDTRANS_IS_PRODUCTION || "false").trim().toLowerCase() === "true";
}

/** Simulasi harus diaktifkan secara eksplisit dan tidak pernah tersedia di mode live. */
function allowSimulation(env = process.env) {
  return (
    !isLivePayment(env) &&
    String(env.ALLOW_SIMULATED_PAYMENTS || "false").trim().toLowerCase() === "true"
  );
}

function getSnapBase(env = process.env) {
  return isLivePayment(env) ? SNAP_LIVE : SNAP_SANDBOX;
}

function getStatusBase(env = process.env) {
  return isLivePayment(env) ? STATUS_LIVE : STATUS_SANDBOX;
}

function verifyMidtransSignature({ orderId, statusCode, grossAmount, signatureKey, serverKey }) {
  if (!serverKey || typeof serverKey !== "string") return false;
  if (typeof signatureKey !== "string" || !/^[a-f0-9]{128}$/i.test(signatureKey)) return false;

  const expected = crypto
    .createHash("sha512")
    .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
    .digest("hex");

  const received = Buffer.from(signatureKey, "hex");
  const calculated = Buffer.from(expected, "hex");
  return received.length === calculated.length && crypto.timingSafeEqual(received, calculated);
}

function amountsMatch(orderTotal, grossAmount) {
  if (grossAmount === null || grossAmount === undefined || grossAmount === "") return false;
  const total = Math.round(Number(orderTotal || 0));
  const gross = Math.round(Number(grossAmount));
  return Number.isFinite(total) && Number.isFinite(gross) && total === gross;
}

function isReversedPaymentStatus(status) {
  return REVERSED_PAYMENT_STATUSES.has(String(status || "").trim().toLowerCase());
}

function normalizeMidtransLegStatus({ transactionStatus, fraudStatus, currentStatus }) {
  const rawIncoming = String(transactionStatus || "").trim().toLowerCase();
  const incoming = rawIncoming === "refund" ? "refunded" : rawIncoming;
  const current = String(currentStatus || "pending").trim().toLowerCase();
  const reversalPriority = {
    reversed: 1,
    partial_refund: 2,
    refunded: 3,
    partial_chargeback: 4,
    chargeback: 5,
  };

  if (isReversedPaymentStatus(incoming)) {
    if (!isReversedPaymentStatus(current)) return incoming;
    return reversalPriority[current] >= reversalPriority[incoming] ? current : incoming;
  }
  if (isReversedPaymentStatus(current)) return current;

  if (["deny", "cancel"].includes(incoming) && ["capture", "settlement", "settled"].includes(current)) {
    return "reversed";
  }
  if (["capture", "settlement"].includes(incoming)) {
    return String(fraudStatus || "").trim().toLowerCase() === "deny" ? "failed" : "settlement";
  }
  if (
    ["capture", "settlement", "settled"].includes(current) &&
    ["pending", "authorize", "expire", "failure"].includes(incoming)
  ) {
    return "settlement";
  }
  if (["failed", "expired"].includes(current) && incoming === "pending") return current;

  if (incoming === "expire") return "expired";
  if (["cancel", "deny", "failure"].includes(incoming)) return "failed";
  if (["pending", "authorize"].includes(incoming)) return "pending";
  return null;
}

function combineDualPaymentStatus({ sellerStatus, adminStatus, sellerAmount, adminAmount }) {
  const legs = [
    { status: String(sellerStatus || "pending").toLowerCase(), amount: Number(sellerAmount || 0) },
    { status: String(adminStatus || "pending").toLowerCase(), amount: Number(adminAmount || 0) },
  ].filter((leg) => leg.amount > 0);
  if (legs.length === 0) return "pending";

  const statuses = legs.map((leg) => leg.status);
  if (statuses.includes("chargeback")) return "chargeback";
  if (statuses.includes("partial_chargeback")) return "partial_chargeback";
  if (statuses.includes("refunded") || statuses.includes("refund")) return "refunded";
  if (statuses.includes("partial_refund")) return "partial_refund";
  if (statuses.includes("reversed")) return "reversed";
  if (statuses.every((status) => ["settlement", "capture", "settled"].includes(status))) return "settlement";
  if (statuses.some((status) => ["settlement", "capture", "settled"].includes(status))) return "partial";
  if (statuses.includes("expired")) return "expired";
  if (statuses.includes("failed")) return "failed";
  return "pending";
}

function computeDualPaymentAmounts({ total, items = [] }) {
  const orderTotal = Math.max(0, Math.round(Number(total) || 0));
  const sellerAmount = Math.min(
    orderTotal,
    items.reduce((sum, item) => {
      const savedNet = Number(item?.seller_net);
      const fallbackNet = Number(item?.subtotal || 0) - Number(item?.seller_fee || 0);
      const net = item?.seller_net !== null && item?.seller_net !== undefined && Number.isFinite(savedNet)
        ? savedNet
        : fallbackNet;
      return sum + Math.max(0, Math.round(Number(net) || 0));
    }, 0)
  );
  return {
    total: orderTotal,
    sellerAmount,
    adminAmount: Math.max(0, orderTotal - sellerAmount),
  };
}

module.exports = {
  SNAP_LIVE,
  SNAP_SANDBOX,
  STATUS_LIVE,
  STATUS_SANDBOX,
  SIMULATION_DISABLED_MESSAGE,
  SNAP_QRIS_MAX_AMOUNT,
  getSnapPaymentChannel,
  getSnapPaymentLimitError,
  isLivePayment,
  allowSimulation,
  getSnapBase,
  getStatusBase,
  verifyMidtransSignature,
  amountsMatch,
  isReversedPaymentStatus,
  normalizeMidtransLegStatus,
  combineDualPaymentStatus,
  computeDualPaymentAmounts,
};
