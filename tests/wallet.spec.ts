import { expect, test, type Page } from '@playwright/test'

const summary = { balance: { availableUsd: '18.42', holdUsd: '0.37', frozen: false }, activeHolds: [{ id: 'hold_1', amountUsd: '0.37', createdAt: new Date().toISOString() }], deposit: { minimumUsd: '5.00', maximumUsd: '500.00', currency: 'USD', fundingFeeNonrefundable: true }, checkoutEnabled: true }
async function mockWallet(page: Page) {
  await page.route('**/auth/me', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ user: { id: 'user_1', email: 'user@example.com' } }) }))
  await page.route('**/api/billing', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(summary) }))
  await page.route('**/api/billing/quote', async (route) => { const request = route.request().postDataJSON(); const deposit = Number(request.depositUsd); await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ depositUsd: deposit.toFixed(2), fundingFeeUsd: '1.57', subtotalUsd: (deposit + 1.57).toFixed(2), tax: 'Calculated by Polar' }) }) })
}

test('wallet exposes the cent-truncated Balance and active Hold', async ({ page }) => { await mockWallet(page); await page.goto('/credits'); await expect(page.getByRole('heading', { name: '$18.42' })).toBeVisible(); await expect(page.getByText('$0.37 temporarily held for one response')).toBeVisible() })

test('wallet enforces Deposit limits and discloses the server quote', async ({ page }) => {
  await mockWallet(page); await page.goto('/credits'); await page.getByRole('button', { name: 'Add funds' }).click()
  const deposit = page.getByRole('spinbutton', { name: 'Deposit' }); const checkout = page.getByRole('button', { name: 'Continue to Polar checkout' })
  await deposit.fill('4.99'); await expect(checkout).toBeDisabled(); await deposit.fill('500.01'); await expect(checkout).toBeDisabled(); await deposit.fill('5.001'); await expect(checkout).toBeDisabled(); await deposit.fill('25'); await expect(page.getByText('$25.00', { exact: true })).toBeVisible(); await expect(page.getByText('$1.57', { exact: true })).toBeVisible(); await expect(checkout).toBeEnabled()
})

test('wallet confirms a Polar return until Balance updates', async ({ page }) => { await mockWallet(page); await page.goto('/credits?checkout=success'); await expect(page.getByText('Payment received. Confirming your Deposit…')).toBeVisible(); await expect(page.getByText("If your balance doesn't update in a few minutes, please refresh the page.")).toBeVisible() })
