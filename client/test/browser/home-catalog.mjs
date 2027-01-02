// Controlled browser fixtures; no network mutations or provider actions.
async function verifyHomeCatalog(page) {
  const origin = new URL(page.url()).origin;
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const packages = [
    {
      id: 'pkg_short',
      name: 'Gói ngắn',
      price: 900000,
      priceUnit: 'per_booking',
      durationMinutes: 90,
      editedPhotoLimit: 15,
      depositPercent: 30,
      makeupIncluded: false,
      includes: ['File gốc'],
    },
    {
      id: 'pkg_long',
      name: 'Gói dài',
      price: 1800000,
      priceUnit: 'per_booking',
      durationMinutes: 120,
      editedPhotoLimit: 30,
      depositPercent: 30,
      makeupIncluded: true,
      includes: ['File gốc'],
    },
  ];
  const items = [1, 2].map((n) => ({
    id: 'sample_' + n,
    title: 'Ảnh mẫu ' + n,
    alt: 'Minh họa ' + n,
    imageUrl: '/favicon.svg?sample=' + n,
  }));
  const handler = async (route) => {
    assert(route.request().method() === 'GET', 'Home check must be read-only');
    const path = new URL(route.request().url()).pathname;
    let body;
    if (path === '/api/catalog/services')
      body = {
        services: [
          {
            id: 'srv',
            serviceType: 'Tốt nghiệp cá nhân',
            description: 'Dịch vụ kiểm thử',
            packages,
          },
        ],
      };
    else if (path.startsWith('/api/catalog/packages/'))
      body = {
        package: {
          ...packages.find((p) => path.endsWith(p.id)),
          availableExtras: [],
        },
      };
    else if (path === '/api/catalog/gallery') body = { items };
    else if (path === '/api/catalog/reviews')
      body = { reviews: [], averageRating: 0, totalReviews: 0 };
    else
      return route.fulfill({
        status: 404,
        json: {
          error: { code: 'NOT_FOUND', message: 'Fixture missing', details: [] },
        },
      });
    return route.fulfill({ json: body });
  };
  await page.route(origin + '/api/**', handler);
  try {
    await page.goto(origin + '/');
    await page.evaluate(() => localStorage.removeItem('gradstudio_auth'));
    await page.reload();
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page
      .getByRole('heading', { name: 'Gói ngắn', exact: true })
      .waitFor();
    assert(
      (await page.getByText('90 phút', { exact: true }).count()) === 1,
      'Each package must expose server duration',
    );
    assert(
      (await page.getByText('15 ảnh', { exact: true }).count()) === 1,
      'Each package must expose edited photo limit',
    );
    const packageLinks = page.locator('a').filter({ hasText: /Tư vấn gói/ });
    assert(
      (await packageLinks.count()) === 2,
      'Every package must have its own inquiry link',
    );
    assert(
      (await packageLinks.nth(1).getAttribute('href')).includes(
        'packageId=pkg_long',
      ),
      'Second package CTA must target second package',
    );
    const second = page.getByRole('button', {
      name: 'Xem ảnh chủ đạo 2',
      exact: true,
    });
    await second.click();
    assert(
      (await page.locator('.hero-art > img').getAttribute('src')).endsWith(
        'sample=2',
      ),
      'Hero controls must switch within supplied portfolio',
    );
    const faq = page.locator('#faq');
    assert((await faq.count()) === 1, 'Home must include policy FAQ');
    const questions = faq.locator('summary');
    assert(
      (await questions.count()) === 3,
      'FAQ must cover deposit, reschedule and delivery',
    );
    for (const question of await questions.all()) await question.click();
    const text = await faq.innerText();
    assert(
      text.includes('30%') &&
        text.includes('70%') &&
        text.includes('giao dịch') &&
        text.includes('Nhận ảnh'),
      'FAQ must describe actual payment, reschedule and receipt gates',
    );
    await page.setViewportSize({ width: 390, height: 844 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      'Home must fit mobile width',
    );
    const metrics = await page.locator('.package-specs').first().boundingBox();
    assert(
      metrics.width > 200 && metrics.width < 390,
      'Package comparison must remain readable on mobile',
    );
    return {
      passed: [
        'server package metrics',
        'per-package inquiry links',
        'portfolio hero controls',
        'three contract-based FAQs',
        'mobile width',
      ],
      data: 'controlled fixtures, not real-photo permission or backend evidence',
    };
  } finally {
    await page.unroute(origin + '/api/**', handler);
  }
}
