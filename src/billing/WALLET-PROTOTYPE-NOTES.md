# Customer wallet prototype verdict

Question: what should Customers see and do across the core prepaid Balance flow?

The selected direction is the quiet, Balance-first wallet at `/credits/prototype`. It shows the cent-truncated available Balance as the dominant element, shows a temporary Hold only while one exists, and reveals the Deposit form only after **Add funds**. The form accepts $5.00–$500.00, discloses the Deposit, Funding Fee, and Polar-calculated tax, and redirects directly to Polar without a separate ModelPass review step.

Low Balance is contextual: warn only when the requested model cannot produce its minimum response, never at a fixed dollar threshold. On checkout return, show “Payment received. Confirming your Deposit…” while waiting for the validated paid event, update Balance automatically, and say exactly: “If your balance doesn't update in a few minutes, please refresh the page.”

No individual Usage Charges are customer-visible. The backend retains its immutable internal Ledger Entries. This is a throwaway planning artifact, not production implementation.
