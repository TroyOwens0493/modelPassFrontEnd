import { expect, test } from '@playwright/test'

test('wallet prototype exposes Balance, Hold, and low-Balance states', async ({ page }) => {
  await page.goto('/credits/prototype')

  await expect(page.getByRole('heading', { name: '$18.42' })).toBeVisible()
  await expect(page.getByText('$0.37 temporarily held for one response')).toBeVisible()

  await page.goto('/credits/prototype?balance=low&hold=none')

  await expect(page.getByRole('heading', { name: '$0.03' })).toBeVisible()
  await expect(page.getByText('$0.37 temporarily held for one response')).toHaveCount(0)
  await expect(page.getByText("This Balance cannot cover the selected model's minimum response.")).toBeVisible()
})

test('wallet prototype returns to chat through the app router', async ({ page }) => {
  await page.route('**/auth/me', async (route) => {
    await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' })
  })
  await page.goto('/credits/prototype')
  await page.evaluate(() => Object.assign(window, { walletRouteMarker: true }))

  await page.getByRole('link', { name: 'Chat' }).click()

  await expect(page).toHaveURL('/no-auth')
  await expect.poll(() => page.evaluate(() => 'walletRouteMarker' in window)).toBe(true)
})

test('wallet prototype enforces Deposit limits and confirms checkout return', async ({ page }) => {
  await page.goto('/credits/prototype')
  await page.getByRole('button', { name: 'Add funds' }).click()

  const deposit = page.getByRole('spinbutton', { name: 'Deposit' })
  const checkout = page.getByRole('button', { name: 'Continue to Polar checkout' })

  await deposit.fill('')
  await expect(checkout).toBeDisabled()

  await deposit.fill('4.99')
  await expect(checkout).toBeDisabled()

  await deposit.fill('500.01')
  await expect(checkout).toBeDisabled()

  await deposit.fill('5.001')
  await expect(checkout).toBeDisabled()

  await deposit.fill('25')
  await expect(checkout).toBeEnabled()
  await expect(page.getByText('$25.00', { exact: true })).toBeVisible()
  await checkout.click()

  await expect(page.getByText('Payment received. Confirming your Deposit…')).toBeVisible()
  await expect(page.getByText("If your balance doesn't update in a few minutes, please refresh the page.")).toBeVisible()
})
