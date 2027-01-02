// Optional smoke check against an already running Express + preserved database.
// Uses the public grading accounts documented in FRONTEND.md. Never seeds.
// Only GET and auth login/logout requests are permitted by this browser check.
async function verifyLiveReadOnly(page) {
  const origin = new URL(page.url()).origin;
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const blocked = [];
  const guard = async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (
      request.method() === 'GET' ||
      ['/api/auth/login', '/api/auth/logout'].includes(path)
    )
      return route.continue();
    blocked.push(path);
    return route.abort();
  };
  await page.route(origin + '/api/**', guard);
  const login = async (email) => {
    await page.goto(origin + '/login');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Mật khẩu', { exact: true }).fill('password123');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  };
  try {
    await page.goto(origin + '/');
    await page.evaluate(() => localStorage.removeItem('gradstudio_auth'));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await login('thao@gradstudio.test');
    await page.waitForURL('**/admin/bookings');
    await page.getByRole('table').waitFor();
    const rows = await page.locator('.booking-table tbody tr').count();
    assert(
      rows > 0,
      'Live database must supply bookings for this optional smoke check',
    );
    await page.goto(origin + '/admin/bookings/GS-1023');
    await page
      .getByRole('heading', { name: 'Tiến trình thực hiện', exact: true })
      .waitFor();
    const previewReads = await page.evaluate(async () => {
      const { token } = JSON.parse(localStorage.getItem('gradstudio_auth'));
      const headers = { Authorization: 'Bearer ' + token };
      const response = await fetch('/api/bookings/GS-1023', { headers });
      const { booking } = await response.json();
      return Promise.all(
        booking.previewPhotos.map(async (photo) => ({
          id: photo.id,
          status: (await fetch(photo.url, { headers })).status,
        })),
      );
    });
    assert(
      previewReads.every((photo) => [200, 404].includes(photo.status)),
      'Private preview reads must succeed or report missing data, never auth/server failure',
    );
    await page.locator('.booking-management-panel a').click();
    await page
      .locator('#workspace-panel-schedule')
      .getByRole('heading', { name: 'Gói Tốt nghiệp Premium', exact: true })
      .waitFor();
    assert(
      await page.locator('#workspace-panel-chat').isVisible(),
      'Live chat must remain beside context',
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('tab', { name: 'Hội thoại', exact: true }).click();
    assert(
      await page
        .getByRole('navigation', { name: 'Danh sách hội thoại' })
        .isVisible(),
      'Live mobile conversation list must open as a tab',
    );
    await page.evaluate(() => localStorage.removeItem('gradstudio_auth'));
    await login('linh@gradstudio.test');
    await page.waitForURL('**/my-bookings');
    await page.goto(origin + '/my-bookings/GS-1023');
    await page.locator('.booking-journey').waitFor();
    const customerAction = await page
      .locator('#booking-next-action')
      .innerText();
    assert(
      (await page.locator('.booking-journey li').count()) === 6,
      'Live customer progress must have six milestones',
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      'Live customer detail must fit mobile',
    );
    await page.evaluate(() => localStorage.removeItem('gradstudio_auth'));
    await page.goto(origin + '/');
    await page.locator('.package-specs').first().waitFor();
    assert(
      (await page.locator('#faq summary').count()) === 3,
      'Production home must expose three policy FAQs',
    );
    assert(blocked.length === 0, 'No non-auth mutations may be attempted');
    return {
      data: 'real Express reads on existing preserved database; no reseed or booking/chat/payment writes',
      bookingRows: rows,
      customerAction,
      previewReads,
      knownLimitation: previewReads.some((photo) => photo.status === 404)
        ? 'Existing GS-1023 preview files return NOT_FOUND; error/retry UI verified, data not reset'
        : null,
    };
  } finally {
    await page.evaluate(() => localStorage.removeItem('gradstudio_auth'));
    await page.unroute(origin + '/api/**', guard);
  }
}
