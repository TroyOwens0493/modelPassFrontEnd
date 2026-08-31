<script lang="ts">
  import { onMount } from "svelte";
  import { BillingApiError, createCheckoutSession, getCheckoutStatus, getDepositQuote, toDepositCents, type DepositQuote } from "./api";
  import { billingStore, refreshBilling } from "../stores/billing";

  let summary = $derived($billingStore.summary);
  let loading = $derived($billingStore.loading);
  let errorMessage = $derived($billingStore.error ?? "");
  let deposit = $state<number | undefined>(25);
  let quote = $state<DepositQuote | null>(null);
  let showDeposit = $state(false);
  let checkoutError = $state("");
  let openingCheckout = $state(false);
  const checkoutStatus = new URLSearchParams(window.location.search).get("checkout");
  const checkoutId = new URLSearchParams(window.location.search).get("checkout_id");
  let confirmingDeposit = $state(checkoutStatus === "success");
  let depositCents = $derived(toDepositCents(deposit));
  let depositIsValid = $derived(depositCents !== null);

  $effect(() => {
    const cents = depositCents;
    if (!cents) { quote = null; return; }
    const timer = window.setTimeout(async () => { try { quote = await getDepositQuote(cents); } catch { quote = null; } }, 150);
    return () => window.clearTimeout(timer);
  });

  async function checkout() {
    if (!depositCents || openingCheckout) return;
    openingCheckout = true; checkoutError = "";
    try { const result = await createCheckoutSession(depositCents); window.location.assign(result.checkoutUrl); }
    catch (error) { checkoutError = error instanceof BillingApiError ? error.message : "We could not start checkout. Please try again."; openingCheckout = false; }
  }

  onMount(() => {
    void refreshBilling();
    if (checkoutStatus !== "success") return;
    let attempts = 0, cancelled = false, timeout: number;
    const poll = async () => { await refreshBilling(); if (checkoutId) { try { confirmingDeposit = !(await getCheckoutStatus(checkoutId)).balanceUpdated; } catch { /* keep confirmation visible while provider/local evidence catches up */ } } if (cancelled || attempts >= 7 || !confirmingDeposit) return; timeout = window.setTimeout(poll, Math.min(1000 * 2 ** attempts++, 8000)); };
    timeout = window.setTimeout(poll, 1000);
    return () => { cancelled = true; window.clearTimeout(timeout); };
  });
</script>

<svelte:head><title>Balance | Model Pass</title></svelte:head>
<section class="wallet">
  <header><a href="/chat">← Chat</a><span>Model Pass</span></header>
  {#if confirmingDeposit}<div class="notice" role="status"><b>Payment received. Confirming your Deposit…</b><span>If your balance doesn't update in a few minutes, please refresh the page.</span></div>{/if}
  {#if loading && !summary}<p class="state" aria-live="polite">Loading Balance…</p>
  {:else if errorMessage}<div class="state" role="alert"><b>Balance is temporarily unavailable</b><button onclick={() => refreshBilling()}>Try again</button></div>
  {:else if summary}
    <p class="kicker">Available Balance</p>
    <h1>${summary.balance.availableUsd}</h1>
    {#if Number(summary.balance.holdUsd) > 0}<p class="held">${summary.balance.holdUsd} temporarily held for {summary.activeHolds.length === 1 ? "one response" : `${summary.activeHolds.length} responses`}</p>{/if}
    {#if summary.balance.frozen}<div class="warning" role="alert">New billing activity is paused while we reconcile your Balance. Your posted Balance remains available to view.</div>{/if}
    <button class="primary" aria-expanded={showDeposit} aria-controls="deposit-form" onclick={() => showDeposit = !showDeposit}>{showDeposit ? "Close" : "Add funds"}</button>
    {#if showDeposit}
      <section id="deposit-form" class="deposit-panel">
        <h2>Add to your Balance</h2><p>Choose any amount from $5.00 to $500.00.</p>
        <label>Deposit <span>$</span><input aria-label="Deposit" type="number" min="5" max="500" step="0.01" bind:value={deposit} /></label>
        <div class="receipt"><span>Deposit</span><b>{quote ? `$${quote.depositUsd}` : "—"}</b><span>Funding Fee</span><b>{quote ? `$${quote.fundingFeeUsd}` : "—"}</b><span>Tax</span><b>Calculated by Polar</b></div>
        <button class="primary wide" disabled={!depositIsValid || !quote || !summary.checkoutEnabled || openingCheckout} onclick={checkout}>{openingCheckout ? "Opening Polar…" : "Continue to Polar checkout"}</button>
        {#if checkoutError}<p class="error" role="alert">{checkoutError}</p>{/if}
        <small>Only the Deposit becomes spendable Balance after Model Pass validates payment. The Funding Fee and tax are not added to Balance. The Funding Fee is nonrefundable except for a Model Pass-caused failure or where law requires otherwise.</small>
      </section>
    {/if}
  {/if}
</section>

<style>
  .wallet { width: min(100%, 700px); margin: 0 auto; color: #f5eee6; text-align: center; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 20px; } header a { color: #bfb4a7; text-decoration: none; }
  h1, h2, p { margin-top: 0; } h1 { margin: 70px 0 3px; font-size: clamp(62px, 11vw, 108px); font-weight: 500; letter-spacing: -.045em; }
  .kicker { margin: 70px 0 -64px; color: #dc9b4d; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; } .held { color: #94887b; }
  .notice, .warning { display: grid; gap: 4px; margin: 24px 0; padding: 13px 16px; border: 1px solid #4f7b63; border-radius: 10px; background: #1c3025; color: #cde5d6; text-align: left; } .warning { border-color: #8e673a; background: #2d2117; color: #f0d2ad; }
  .primary { border: 0; border-radius: 10px; padding: 12px 18px; background: #e8a04d; color: #19130e; font-weight: 700; } .primary:disabled { opacity: .45; } .wide { width: 100%; }
  .deposit-panel { margin-top: 70px; padding: 28px; border: 1px solid #3a322b; border-radius: 18px; background: #201c18; text-align: left; }
  label { display: grid; gap: 8px; color: #b9aea2; font-size: 13px; } label span { color: #e8a04d; } input { width: 100%; box-sizing: border-box; padding: 13px; border: 1px solid #4a4037; border-radius: 9px; background: #181411; color: white; font-size: 18px; }
  .receipt { display: grid; grid-template-columns: 1fr auto; gap: 9px 18px; margin: 20px 0; color: #978b7f; font-size: 13px; } .receipt b { color: #ded5cb; text-align: right; } small { display: block; margin-top: 13px; color: #887d72; line-height: 1.5; } .error { color: #f1a69b; } .state { margin: 80px auto; }
</style>
