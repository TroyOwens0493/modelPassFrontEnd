<script lang="ts">
  // PROTOTYPE — the selected customer wallet direction on /credits/prototype.
  let { goto }: { goto?: (path: string) => void } = $props();
  let deposit = $state<number | undefined>(25);
  let showDeposit = $state(false);
  let returnedFromCheckout = $state(false);
  let depositIsValid = $derived(
    typeof deposit === "number" &&
      Number.isFinite(deposit) &&
      deposit >= 5 &&
      deposit <= 500 &&
      Math.abs(deposit * 100 - Math.round(deposit * 100)) < 1e-9,
  );

  const params = new URLSearchParams(window.location.search);
  const hasHold = params.get("hold") !== "none";
  const lowBalance = params.get("balance") === "low";
</script>

<svelte:head><title>Wallet prototype | Model Pass</title></svelte:head>

<section class="prototype-shell">
  <div class="prototype-flag">Throwaway wallet prototype · no real payments</div>
  <main class="wallet">
    <header>
      <a href="/chat" onclick={(event) => { event.preventDefault(); goto?.("/chat"); }}>← Chat</a>
      <span>Model Pass</span>
    </header>

    {#if returnedFromCheckout}
      <div class="notice" role="status">
        <b>Payment received. Confirming your Deposit…</b>
        <span>If your balance doesn't update in a few minutes, please refresh the page.</span>
      </div>
    {/if}

    <p class="kicker">Available Balance</p>
    <h1>{lowBalance ? "$0.03" : "$18.42"}</h1>
    {#if hasHold}<p class="held">$0.37 temporarily held for one response</p>{/if}

    {#if lowBalance}
      <div class="low-notice" role="status">
        <b>This Balance cannot cover the selected model's minimum response.</b>
        <span>Add funds, or choose a less expensive model.</span>
      </div>
    {/if}

    <button class="primary" aria-expanded={showDeposit} aria-controls="deposit-form" onclick={() => showDeposit = !showDeposit}>
      {showDeposit ? "Close" : "Add funds"}
    </button>

    {#if showDeposit}
      <section id="deposit-form" class="deposit-panel">
        <h2>Add to your Balance</h2>
        <p>Choose any amount from $5.00 to $500.00.</p>
        <label>Deposit <span>$</span><input type="number" min="5" max="500" step="0.01" bind:value={deposit} /></label>
        <div class="receipt">
          <span>Deposit</span><b>{depositIsValid ? `$${deposit?.toFixed(2)}` : "—"}</b>
          <span>Funding fee</span><b>{depositIsValid ? `$${(((deposit ?? 0) * 0.05 + 0.5) / 0.95).toFixed(2)}` : "—"}</b>
          <span>Tax</span><b>Calculated by Polar</b>
        </div>
        <button
          class="primary wide"
          disabled={!depositIsValid}
          onclick={() => {
            if (!depositIsValid) return;
            returnedFromCheckout = true;
            showDeposit = false;
          }}
        >Continue to Polar checkout</button>
        <small>The Deposit becomes spendable Balance after Model Pass confirms payment. Funding fee and tax are not added to Balance.</small>
      </section>
    {/if}
  </main>
</section>

<style>
  :global(body) { background: #171411; }
  .prototype-shell { min-height: 100vh; width: 100%; padding: 34px 28px 80px; color: #f5eee6; }
  .prototype-flag { position: fixed; top: 12px; right: 14px; padding: 7px 10px; border: 1px dashed #dd9d50; border-radius: 8px; background: #251e18; color: #ddae76; font-size: 11px; }
  .wallet { width: min(100%, 700px); margin: 30px auto 0; text-align: center; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
  header a { color: #bfb4a7; text-decoration: none; }
  h1, h2, p { margin-top: 0; }
  h1 { margin: 70px 0 3px; font-size: clamp(62px, 11vw, 108px); font-weight: 500; letter-spacing: -.045em; }
  .kicker { margin: 70px 0 -64px; color: #dc9b4d; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
  .held { color: #94887b; }
  .notice { display: grid; gap: 4px; margin: 24px 0; padding: 13px 16px; border: 1px solid #4f7b63; border-radius: 10px; background: #1c3025; color: #cde5d6; text-align: left; }
  .notice span { color: #a9cbb7; }
  .low-notice { display: grid; gap: 5px; max-width: 520px; margin: 24px auto; padding: 14px 16px; border: 1px solid #8e673a; border-radius: 10px; background: #2d2117; color: #f0d2ad; text-align: left; }
  .low-notice span { color: #bda589; }
  .primary { border: 0; border-radius: 10px; padding: 12px 18px; background: #e8a04d; color: #19130e; font-weight: 700; }
  .wide { width: 100%; }
  .deposit-panel { margin-top: 70px; padding: 28px; border: 1px solid #3a322b; border-radius: 18px; background: #201c18; text-align: left; }
  label { display: grid; gap: 8px; color: #b9aea2; font-size: 13px; }
  label span { color: #e8a04d; }
  input { width: 100%; padding: 13px; border: 1px solid #4a4037; border-radius: 9px; background: #181411; color: white; font-size: 18px; }
  .receipt { display: grid; grid-template-columns: 1fr auto; gap: 9px 18px; margin: 20px 0; color: #978b7f; font-size: 13px; }
  .receipt b { color: #ded5cb; text-align: right; }
  small { display: block; margin-top: 13px; color: #887d72; line-height: 1.5; }
  @media (max-width: 600px) { .prototype-shell { padding-inline: 18px; } .prototype-flag { position: static; display: inline-block; } }
</style>
