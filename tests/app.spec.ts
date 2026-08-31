import { expect, test, type Page } from '@playwright/test'

const billingSummary = {
  balance: {
    creditBalance: 475,
    creditsUsed: 25,
    tokensUsed: 12_000,
  },
  packages: [
    {
      id: 'starter',
      name: 'Starter',
      credits: 100,
      price: '$5.00',
      highlight: false,
      checkoutAvailable: true,
    },
    {
      id: 'plus',
      name: 'Plus',
      credits: 500,
      price: '$20.00',
      highlight: true,
      checkoutAvailable: true,
    },
    {
      id: 'pro',
      name: 'Pro',
      credits: 1_200,
      price: '$40.00',
      highlight: false,
      checkoutAvailable: true,
    },
  ],
  transactions: [
    {
      id: 'transaction_1',
      type: 'purchase',
      credits: 500,
      balanceAfter: 500,
      description: 'Plus credit package',
      createdAt: '2026-07-15T12:00:00.000Z',
    },
    {
      id: 'transaction_2',
      type: 'usage',
      credits: -25,
      balanceAfter: 475,
      description: 'GPT response',
      createdAt: '2026-07-15T12:05:00.000Z',
    },
  ],
  fulfillmentEnabled: true,
}

const modelOptions = [
  { id: 'openai/gpt-4o-mini', name: 'GPT-4o mini', contextLength: 128000, priceTier: 2 },
  { id: 'anthropic/claude-sonnet-4', name: 'Claude Sonnet 4', contextLength: 200000, priceTier: 4 },
]

async function mockAuthenticatedBilling(page: Page) {
  await page.route('**/auth/me', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        user: {
          id: 'user_123',
          email: 'sam@example.com',
          firstName: 'Sam',
          lastName: 'Rivera',
        },
      }),
    })
  })
  await page.route('**/api/billing', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(billingSummary),
    })
  })
  await page.route('**/api/models', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ models: modelOptions }),
    })
  })
}

for (const routeName of ['login', 'signup']) {
  test(`${routeName} route redirects to the backend WorkOS endpoint`, async ({ page }) => {
    await page.route(`**/auth/${routeName}`, async (route) => {
      await route.fulfill({ contentType: 'text/html', body: `WorkOS ${routeName}` })
    })

    await page.goto(`/${routeName}`)

    await expect(page).toHaveURL(new RegExp(`/auth/${routeName}$`))
  })
}

for (const authAction of [
  { name: 'Log in', route: 'login' },
  { name: 'Sign up', route: 'signup' },
]) {
  test(`no-auth ${authAction.name} button navigates through the app router`, async ({ page }) => {
    await page.route(`**/auth/${authAction.route}`, async (route) => {
      await route.fulfill({ contentType: 'text/html', body: `WorkOS ${authAction.route}` })
    })
    await page.goto('/no-auth')

    await page.getByRole('button', { name: authAction.name, exact: true }).click()

    await expect(page).toHaveURL(new RegExp(`/auth/${authAction.route}$`))
  })
}

for (const protectedRoute of ['/', '/chat', '/chat/chat_123', '/credits', '/profile', '/missing']) {
  test(`signed-out visitors to ${protectedRoute} are redirected to no-auth`, async ({ page }) => {
    await page.route('**/auth/me', async (route) => {
      await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' })
    })

    await page.goto(protectedRoute)

    await expect(page).toHaveURL('/no-auth')
    await expect(page.getByRole('heading', { name: "It looks like you haven't signed in yet." })).toBeVisible()
  })
}

test('protected content does not render while the session check is pending', async ({ page }) => {
  let releaseSessionCheck: () => void = () => undefined
  const sessionCheckReleased = new Promise<void>((resolve) => {
    releaseSessionCheck = resolve
  })
  await page.route('**/auth/me', async (route) => {
    await sessionCheckReleased
    await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' })
  })

  await page.goto('/chat')

  await expect(page.getByRole('heading', { name: 'Checking your session...' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Message' })).toHaveCount(0)

  releaseSessionCheck()
  await expect(page).toHaveURL('/no-auth')
})

test('auth service failures remain retryable without redirecting', async ({ page }) => {
  await page.route('**/auth/me', async (route) => {
    await route.fulfill({ status: 503, contentType: 'application/json', body: '{}' })
  })

  await page.goto('/')

  await expect(page).toHaveURL('/')
  await expect(page.getByRole('heading', { name: "We couldn't verify your session." })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('protected route changes revalidate an expired session', async ({ page }) => {
  let sessionChecks = 0
  await page.route('**/auth/me', async (route) => {
    sessionChecks += 1
    await route.fulfill(sessionChecks === 1
      ? {
          contentType: 'application/json',
          body: JSON.stringify({ user: { id: 'user_123', email: 'sam@example.com' } }),
        }
      : { status: 401, contentType: 'application/json', body: '{}' })
  })
  await page.route('**/api/billing', async (route) => {
    await route.fulfill({ status: 503, contentType: 'application/json', body: '{}' })
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Howdy' })).toBeVisible()

  await page.getByRole('button', { name: 'New chat' }).click()

  await expect(page).toHaveURL('/no-auth')
  await expect(page.getByRole('textbox', { name: 'Message' })).toHaveCount(0)
})

test('home page renders the app shell and empty state', async ({ page }) => {
  await mockAuthenticatedBilling(page)
  await page.goto('/')

  await expect(page.getByRole('complementary', { name: 'Primary' })).toBeVisible()
  await expect(page.getByText('Model Pass').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Howdy' })).toBeVisible()
  await expect(page.getByText('Please create a new chat to start working with AI.')).toBeVisible()
})

test('profile sign out redirects to the backend logout endpoint', async ({ page }) => {
  await mockAuthenticatedBilling(page)
  await page.route('**/auth/logout', async (route) => {
    await route.fulfill({ contentType: 'text/html', body: 'WorkOS logout' })
  })

  await page.goto('/profile')
  await page.getByRole('button', { name: 'Sign out' }).click()

  await expect(page).toHaveURL(/\/auth\/logout$/)
})

test('new chat button navigates to the chat page', async ({ page }) => {
  await mockAuthenticatedBilling(page)
  await page.goto('/')

  await page.getByRole('button', { name: 'New chat' }).click()

  await expect(page).toHaveURL('/chat')
  await expect(page.getByRole('heading', { name: /Good evening, Sam/ })).toBeVisible()
  await expect(page.getByLabel('New chat')).toBeVisible()
})

test('sidebar lists the user chats and opens the selected chat', async ({ page }) => {
  const chatId = '507f1f77bcf86cd799439011'
  await mockAuthenticatedBilling(page)
  await page.route('**/chats/all/user_123', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([
        { _id: chatId, title: 'Plan the summer trip' },
        { _id: '507f191e810c19729de860ea', title: 'Explain compound interest' },
      ]),
    })
  })
  await page.route(`**/chats/${chatId}`, async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        _id: chatId,
        title: 'Plan the summer trip',
        model: 'openai/gpt-4o-mini',
        messages: [],
      }),
    })
  })
  await page.goto('/')

  await expect(page.getByRole('button', { name: 'Plan the summer trip' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Explain compound interest' })).toBeVisible()
  await page.getByRole('button', { name: 'Plan the summer trip' }).click()

  await expect(page).toHaveURL(`/chat/${chatId}`)
  await expect(page.getByRole('textbox', { name: 'Message' })).toBeVisible()
})

test('sidebar search filters chats by title', async ({ page }) => {
  await mockAuthenticatedBilling(page)
  await page.route('**/chats/all/user_123', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([
        { _id: '507f1f77bcf86cd799439011', title: 'Plan the summer trip' },
        { _id: '507f191e810c19729de860ea', title: 'Explain compound interest' },
      ]),
    })
  })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Plan the summer trip' })).toBeVisible()

  await page.getByRole('searchbox', { name: 'Search chats' }).fill('COMPOUND')

  await expect(page.getByRole('button', { name: 'Plan the summer trip' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Explain compound interest' })).toBeVisible()
})

test('chat composer enables send after typing and clears after sending', async ({ page }) => {
  await mockAuthenticatedBilling(page)
  await page.goto('/chat')

  const messageInput = page.getByRole('textbox', { name: 'Message' })
  const sendButton = page.getByRole('button', { name: 'Send message' })

  await expect(sendButton).toBeDisabled()

  await messageInput.fill('Hello Model Pass')
  await expect(sendButton).toBeEnabled()

  await sendButton.click()
  await expect(messageInput).toHaveValue('')
  await expect(sendButton).toBeDisabled()
})

test('chat page shows model selector and starter suggestions', async ({ page }) => {
  await mockAuthenticatedBilling(page)
  await page.goto('/chat')

  await expect(page.getByRole('button', { name: 'Selected model' })).toContainText('GPT-4o mini')
  await expect(page.getByRole('button', { name: 'Write a quick message' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Explain something simply' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Plan my week' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Help me decide' })).toBeVisible()
})

test('model selector searches and selects by model name', async ({ page }) => {
  await mockAuthenticatedBilling(page)
  await page.goto('/chat')

  await page.getByRole('button', { name: 'Selected model' }).click()
  await page.getByRole('searchbox', { name: 'Search models' }).fill('claude')

  await expect(page.getByRole('button', { name: /Claude Sonnet 4/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /GPT-4o mini/ })).toHaveCount(0)
  await expect(page.getByText('$$$$', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Claude Sonnet 4/ }).click()
  await expect(page.getByRole('button', { name: 'Selected model' })).toContainText('Claude Sonnet 4')
})

test('profile saves the selected default model', async ({ page }) => {
  let savedModel = ''
  await mockAuthenticatedBilling(page)
  await page.route('**/auth/me', async (route) => {
    if (route.request().method() === 'PATCH') {
      savedModel = route.request().postDataJSON().defaultModel
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          user: { id: 'user_123', email: 'sam@example.com', defaultModel: savedModel },
        }),
      })
      return
    }

    await route.fallback()
  })
  await page.goto('/profile')

  await page.getByRole('button', { name: 'Default model' }).click()
  await page.getByRole('searchbox', { name: 'Search models' }).fill('claude')
  await page.getByRole('button', { name: /Claude Sonnet 4/ }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()

  await expect.poll(() => savedModel).toBe('anthropic/claude-sonnet-4')
  await expect(page.getByText('Preferences saved')).toBeVisible()
})

test('credits page and sidebar show persisted accounting values', async ({ page }) => {
  await mockAuthenticatedBilling(page)

  await page.goto('/credits')

  await expect(page.getByRole('heading', { name: 'Credits', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Choose a credit package' })).toBeVisible()
  await expect(page.getByText('475 credits left')).toBeVisible()
  await expect(page.getByText('Plus credit package')).toBeVisible()
  await expect(page.getByText('GPT response')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Buy Starter package' })).toBeEnabled()
})

test('credits page preserves the current balance during background refreshes', async ({ page }) => {
  let delayBilling = false
  let signalRefreshStarted: () => void = () => undefined
  let releaseRefresh: () => void = () => undefined
  const refreshStarted = new Promise<void>((resolve) => {
    signalRefreshStarted = resolve
  })
  const refreshReleased = new Promise<void>((resolve) => {
    releaseRefresh = resolve
  })

  await page.route('**/auth/me', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ user: { id: 'user_123', email: 'sam@example.com' } }),
    })
  })
  await page.route('**/api/billing', async (route) => {
    if (delayBilling) {
      signalRefreshStarted()
      await refreshReleased
    }

    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(billingSummary),
    })
  })

  await page.goto('/credits?checkout=success')
  await expect(page.getByLabel('Credit balance')).toContainText('475')

  delayBilling = true
  await refreshStarted

  await expect(page.getByLabel('Credit balance')).toContainText('475')
  await expect(page.getByText('475 credits left')).toBeVisible()
  await expect(page.getByText('Loading billing information…')).toHaveCount(0)
  await expect(page.getByText('Loading credits…')).toHaveCount(0)

  releaseRefresh()
})

test('signed-out credits page redirects before loading billing', async ({ page }) => {
  let billingRequests = 0
  await page.route('**/auth/me', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 100))
    await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' })
  })
  await page.route('**/api/billing', async (route) => {
    billingRequests += 1
    await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' })
  })

  await page.goto('/credits')

  await expect(page).toHaveURL('/no-auth')
  expect(billingRequests).toBe(0)
})

test('profile shows the current balance and token usage without a credits-used row', async ({ page }) => {
  await mockAuthenticatedBilling(page)

  await page.goto('/profile')

  await expect(page.getByText('475 credits left')).toHaveCount(2)
  await expect(page.getByText('Credits used', { exact: true })).toHaveCount(0)
  await expect(page.getByText('12,000', { exact: true })).toBeVisible()
})
