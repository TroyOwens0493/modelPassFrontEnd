import { getApiPath } from "../api";

export type BillingSummary = {
  balance: { availableUsd: string; holdUsd: string; frozen: boolean };
  activeHolds: Array<{ id: string; amountUsd: string; createdAt: string }>;
  deposit: { minimumUsd: string; maximumUsd: string; currency: "USD"; fundingFeeNonrefundable: boolean };
  checkoutEnabled: boolean;
};
export type DepositQuote = { depositUsd: string; fundingFeeUsd: string; subtotalUsd: string; tax: string };
export type DepositCents = number & { readonly __depositCents: unique symbol };
export function toDepositCents(value: number | undefined): DepositCents | null {
  if (value === undefined || !Number.isFinite(value)) return null;
  const cents = Math.round(value * 100);
  return cents >= 500 && cents <= 50_000 && Math.abs(value * 100 - cents) < 1e-9 ? cents as DepositCents : null;
}
const depositUsd = (cents: DepositCents) => (cents / 100).toFixed(2);

export class BillingApiError extends Error { constructor(message: string, readonly status: number, readonly code?: string) { super(message); } }
async function parseResponse<T>(response: Response): Promise<T> { const body = await response.json().catch(() => ({})); if (!response.ok) throw new BillingApiError(body.error ?? "The billing request failed", response.status, body.code); return body as T; }
export async function getBillingSummary() { return parseResponse<BillingSummary>(await fetch(getApiPath("/api/billing"), { credentials: "include" })); }
export async function getDepositQuote(cents: DepositCents) { return parseResponse<DepositQuote>(await fetch(getApiPath("/api/billing/quote"), { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ depositUsd: depositUsd(cents) }) })); }
export async function createCheckoutSession(cents: DepositCents) { return parseResponse<{ checkoutUrl: string }>(await fetch(getApiPath("/api/billing/checkout"), { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ depositUsd: depositUsd(cents) }) })); }
export async function getCheckoutStatus(checkoutId: string) { return parseResponse<{ status: string; balanceUpdated: boolean }>(await fetch(getApiPath(`/api/billing/checkout/${encodeURIComponent(checkoutId)}`), { credentials: "include" })); }
