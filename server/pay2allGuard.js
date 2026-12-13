/**
 * Pay2All wallet-debit safety for Testnet 02 (server-only).
 *
 * Thin re-exports from pay2all.js so existing Testnet call sites keep working.
 * Plan Lookup stays Mainnet-only. LIVE wallet debit requires
 * PAY2ALL_ALLOW_LIVE_RECHARGE=true (do not set on Testnet).
 */

export {
  pay2allConfigured,
  pay2allLiveWalletDebitAllowed,
  pay2allMode,
  resolvePay2allRechargeMode,
  pay2allSubmitRecharge,
} from "./pay2all.js";
