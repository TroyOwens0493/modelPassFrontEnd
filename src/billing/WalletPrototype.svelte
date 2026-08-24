<script lang="ts">
  import { onMount } from "svelte";

  // PROTOTYPE — three wallet experiences, switchable via ?variant=, on /credits/prototype.
  const variants = ["A", "B", "C"] as const;
  type Variant = (typeof variants)[number];

  let variant = $state<Variant>(readVariant());
  let deposit = $state(25);
  let checkoutState = $state<"idle" | "returned">("idle");
  let showDeposit = $state(false);

  const labels: Record<Variant, string> = {
    A: "Quiet balance",
    B: "Deposit first",
    C: "Status dashboard",
  };

  function readVariant(): Variant {
    const value = new URLSearchParams(window.location.search).get("variant");
    return variants.includes(value as Variant) ? (value as Variant) : "A";
  }

  function setVariant(next: Variant) {
    variant = next;
    const url = new URL(window.location.href);
    url.searchParams.set("variant", next);
    history.replaceState(null, "", url);
  }

  function cycle(direction: -1 | 1) {
    const index = variants.indexOf(variant);
    setVariant(variants[(index + direction + variants.length) % variants.length]);
  }

  function simulateCheckout() {
    checkoutState = "returned";
  }

  onMount(() => {
    const handleKeydown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.matches("input, textarea, [contenteditable]")) return;
      if (event.key === "ArrowLeft") cycle(-1);
      if (event.key === "ArrowRight") cycle(1);
    };
    window.addEventListener("keydown", handleKeydown);
    return () => window.removeEventListener("keydown", handleKeydown);
  });
</script>

<svelte:head><title>Wallet prototype | Model Pass</title></svelte:head>

<section class="prototype-shell">
  <div class="prototype-flag">Throwaway wallet prototype · no real payments</div>

  {#if variant === "A"}
    <main class="wallet quiet">
      <header><a href="/chat">← Chat</a><span>Model Pass</span></header>
      {#if checkoutState === "returned"}
        <div class="notice">Payment received. Your Balance will update after confirmation.</div>
      {/if}
      <p class="kicker">Available Balance</p>
      <h1>$18.42</h1>
      <p class="held">$0.37 temporarily held for one response</p>
      <button class="primary" aria-expanded={showDeposit} aria-controls="deposit-a" onclick={() => showDeposit = !showDeposit}>{showDeposit ? "Close" : "Add funds"}</button>

      {#if showDeposit}
        <section id="deposit-a" class="deposit-panel">
          <h2>Add to your Balance</h2>
          <p>Choose any amount from $5.00 to $500.00.</p>
          <label>Deposit <span>$</span><input type="number" min="5" max="500" step="0.01" bind:value={deposit} /></label>
          <div class="receipt"><span>Deposit</span><b>${deposit.toFixed(2)}</b><span>Funding fee</span><b>${((deposit * 0.05 + 0.5) / 0.95).toFixed(2)}</b><span>Tax</span><b>Calculated by Polar</b></div>
          <button class="primary wide" onclick={simulateCheckout}>Continue to secure checkout</button>
          <small>The Deposit becomes spendable Balance after Model Pass confirms payment. Funding fee and tax are not added to Balance.</small>
        </section>
      {/if}
    </main>
  {:else if variant === "B"}
    <main class="wallet deposit-first">
      <header><a href="/chat">← Chat</a><span>Balance</span><b>$18.42</b></header>
      <div class="split">
        <section class="pitch">
          <p class="kicker">Pay only for what you use</p>
          <h1>Keep your models ready.</h1>
          <p>Requests use the provider's final cost plus 5%. When Balance is low, Model Pass automatically shortens the response to what it can safely cover.</p>
          <div class="hold-callout"><b>$0.37 held</b><span>Reserved for an answer in progress. Any unused amount returns automatically.</span></div>
        </section>
        <section class="checkout-card">
          {#if checkoutState === "returned"}<div class="notice">Confirming your payment… You can leave this page.</div>{/if}
          <h2>Choose a Deposit</h2>
          <div class="chips">
            {#each [10, 25, 50, 100] as amount}<button class:active={deposit === amount} onclick={() => deposit = amount}>${amount}</button>{/each}
          </div>
          <label>Or enter an amount <span class="money-input">$ <input type="number" min="5" max="500" step="0.01" bind:value={deposit} /></span></label>
          <div class="total"><span>Added to Balance</span><strong>${deposit.toFixed(2)}</strong></div>
          <p class="fineprint">A separately disclosed Funding Fee and Polar-calculated tax appear before you pay. $5 minimum · $500 maximum.</p>
          <button class="primary wide" onclick={simulateCheckout}>Review at Polar</button>
        </section>
      </div>
    </main>
  {:else}
    <main class="wallet dashboard">
      <header><div><p class="kicker">Wallet</p><h1>Your Balance</h1></div><a href="/chat">Back to chat</a></header>
      {#if checkoutState === "returned"}<div class="notice">Payment received · waiting for confirmation before Balance changes.</div>{/if}
      <div class="metric-grid">
        <section class="metric primary-metric"><span>Available now</span><strong>$18.42</strong><button class="primary" onclick={simulateCheckout}>Add funds</button></section>
        <section class="metric"><span>Temporarily held</span><strong>$0.37</strong><small>1 response in progress</small></section>
        <section class="metric"><span>Request availability</span><strong>Ready</strong><small>Responses may shorten automatically near $0</small></section>
      </div>
      <section class="rules">
        <h2>How your wallet works</h2>
        <div><b>Deposit</b><span>You choose $5–$500. Funding fee and tax do not become Balance.</span></div>
        <div><b>Use</b><span>Each request costs OpenRouter's final Provider Cost plus 5%.</span></div>
        <div><b>Protection</b><span>Model Pass will not let a request make your Balance negative.</span></div>
      </section>
      <aside class="low-balance"><div><b>Low Balance preview</b><span>At checkout or before a request, clearly explain when more funds are needed.</span></div><button onclick={() => deposit = 25}>Add $25</button></aside>
    </main>
  {/if}

  {#if import.meta.env.DEV}
    <nav class="switcher" aria-label="Prototype variants">
      <button aria-label="Previous variant" onclick={() => cycle(-1)}>←</button>
      <span>{variant} — {labels[variant]}</span>
      <button aria-label="Next variant" onclick={() => cycle(1)}>→</button>
    </nav>
  {/if}
</section>

<style>
  :global(body) { background: #171411; }
  .prototype-shell { min-height: 100vh; width: 100%; padding: 34px 28px 100px; color: #f5eee6; }
  .prototype-flag { position: fixed; top: 12px; right: 14px; z-index: 3; padding: 7px 10px; border: 1px dashed #dd9d50; border-radius: 8px; background: #251e18; color: #ddae76; font-size: 11px; }
  .wallet { width: min(100%, 1040px); margin: 30px auto 0; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
  header a { color: #bfb4a7; text-decoration: none; }
  h1, h2, p { margin-top: 0; }
  h1 { letter-spacing: -.045em; }
  .kicker { margin-bottom: 8px; color: #dc9b4d; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
  .notice { margin: 24px 0; padding: 13px 16px; border: 1px solid #4f7b63; border-radius: 10px; background: #1c3025; color: #cde5d6; }
  .primary { border: 0; border-radius: 10px; padding: 12px 18px; background: #e8a04d; color: #19130e; font-weight: 700; }
  .wide { width: 100%; }

  .quiet { max-width: 700px; text-align: center; }
  .quiet h1 { margin: 70px 0 3px; font-size: clamp(62px, 11vw, 108px); font-weight: 500; }
  .held { color: #94887b; }
  .deposit-panel { margin-top: 70px; padding: 28px; border: 1px solid #3a322b; border-radius: 18px; background: #201c18; text-align: left; }
  label { display: grid; gap: 8px; color: #b9aea2; font-size: 13px; }
  label span { color: #e8a04d; }
  input { width: 100%; padding: 13px; border: 1px solid #4a4037; border-radius: 9px; background: #181411; color: white; font-size: 18px; }
  .receipt { display: grid; grid-template-columns: 1fr auto; gap: 9px 18px; margin: 20px 0; color: #978b7f; font-size: 13px; }
  .receipt b { color: #ded5cb; text-align: right; }
  small { display: block; margin-top: 13px; color: #887d72; line-height: 1.5; }

  .deposit-first { max-width: 1100px; }
  .deposit-first header { padding-bottom: 18px; border-bottom: 1px solid #342e28; }
  .split { display: grid; grid-template-columns: 1.2fr .8fr; gap: 60px; align-items: center; min-height: 650px; }
  .pitch h1 { max-width: 600px; font-size: clamp(46px, 7vw, 78px); }
  .pitch > p:not(.kicker) { max-width: 620px; color: #aaa095; font-size: 18px; line-height: 1.6; }
  .hold-callout { display: grid; gap: 5px; max-width: 520px; margin-top: 34px; padding: 18px; border-left: 3px solid #e8a04d; background: #211c18; }
  .hold-callout span { color: #918579; }
  .checkout-card { padding: 26px; border-radius: 18px; background: #f0e7dc; color: #211a15; }
  .chips { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; margin: 18px 0; }
  .chips button { padding: 10px; border: 1px solid #cdbfae; border-radius: 8px; background: transparent; }
  .chips button.active { border-color: #9e5e17; background: #e8a04d; }
  .money-input { display: flex; align-items: center; gap: 5px; color: #624b38; }
  .checkout-card input { border-color: #cdbfae; background: white; color: #201912; }
  .total { display: flex; justify-content: space-between; margin-top: 22px; padding: 16px 0; border-top: 1px solid #d5c8b9; font-size: 18px; }
  .fineprint { color: #685d52; font-size: 12px; line-height: 1.5; }

  .dashboard header h1 { margin: 0; font-size: 46px; }
  .metric-grid { display: grid; grid-template-columns: 1.4fr 1fr 1fr; gap: 14px; margin-top: 40px; }
  .metric { min-height: 190px; display: flex; flex-direction: column; padding: 24px; border: 1px solid #3b332c; border-radius: 16px; background: #201c18; }
  .metric span { color: #94897d; }
  .metric strong { margin: 14px 0 auto; font-size: 30px; }
  .primary-metric { background: #e8a04d; color: #1d1712; }
  .primary-metric span { color: #5d3c1b; }
  .primary-metric strong { font-size: 54px; }
  .primary-metric .primary { background: #1d1712; color: #f6e7d6; }
  .rules { margin-top: 28px; padding: 26px; border: 1px solid #3b332c; border-radius: 16px; }
  .rules > div { display: grid; grid-template-columns: 130px 1fr; gap: 16px; padding: 15px 0; border-top: 1px solid #352f29; color: #9f958a; }
  .rules b { color: #e9e0d7; }
  .low-balance { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-top: 18px; padding: 18px 22px; border-radius: 12px; background: #332518; }
  .low-balance div { display: grid; gap: 5px; }
  .low-balance span { color: #b7a797; }
  .low-balance button { padding: 10px 15px; border: 1px solid #e8a04d; border-radius: 9px; background: transparent; color: #e8a04d; }

  .switcher { position: fixed; left: 50%; bottom: 24px; z-index: 5; display: flex; align-items: center; gap: 6px; transform: translateX(-50%); padding: 6px; border: 1px solid #605448; border-radius: 999px; background: #0d0b09; box-shadow: 0 10px 35px #0009; }
  .switcher button { width: 38px; height: 34px; border: 0; border-radius: 999px; background: #2b251f; color: white; }
  .switcher span { min-width: 170px; padding: 0 8px; text-align: center; font-size: 13px; }
  @media (max-width: 760px) { .prototype-shell { padding-inline: 18px; } .split, .metric-grid { grid-template-columns: 1fr; } .split { gap: 28px; padding-top: 50px; } .metric { min-height: 150px; } .rules > div { grid-template-columns: 1fr; gap: 5px; } .low-balance { align-items: flex-start; flex-direction: column; } }
</style>
