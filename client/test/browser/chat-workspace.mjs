// Browser fixture regression. Run with Playwright browser_run_code_unsafe(filename).
// All /api requests are intercepted; non-GET requests fail this check.
async function verifyChatWorkspace(page) {
  const origin = new URL(page.url()).origin;
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const conversation = {
    id: 'conv_ui',
    customerName: 'Khách kiểm thử',
    status: 'Đang tư vấn',
    bookingId: 'GS-UI',
    inquiry: {
      packageId: 'pkg_ui',
      packageName: 'Gói kiểm thử',
      serviceType: 'Tốt nghiệp cá nhân',
      extras: [],
      preferredDate: '2026-10-24',
    },
  };
  const proposal = {
    id: 'prop_ui',
    status: 'accepted',
    shootDate: '2026-10-24',
    shootSlot: {
      startTime: '14:00',
      endTime: '16:00',
      staffId: 'staff_ui',
      staffName: 'Nhiếp ảnh gia',
      roomId: 'room_ui',
      roomName: 'Phòng kiểm thử',
    },
  };
  const writes = [];
  const handler = async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() !== 'GET') {
      writes.push(path);
      return route.fulfill({
        status: 500,
        json: {
          error: {
            code: 'TEST_WRITE_BLOCKED',
            message: 'Read-only test',
            details: [],
          },
        },
      });
    }
    let body;
    if (path === '/api/conversations') body = { conversations: [conversation] };
    else if (path === '/api/conversations/conv_ui')
      body = {
        conversation,
        messages: [],
        proposals: [proposal],
        canCreateBooking: false,
      };
    else if (path === '/api/bookings')
      body = {
        bookings: [
          {
            id: 'GS-UI',
            bookingCode: 'GS-UI',
            status: 'Đã đặt lịch',
            packageName: 'Gói kiểm thử',
            customerName: 'Khách kiểm thử',
            schedule: proposal,
          },
        ],
      };
    else if (path === '/api/catalog/services') body = { services: [] };
    else if (path === '/api/schedule/availability')
      body = {
        date: '2026-10-24',
        staff: [],
        rooms: [],
        studioHours: { openTime: '08:00', closeTime: '20:00' },
      };
    else
      return route.fulfill({
        status: 404,
        json: {
          error: {
            code: 'NOT_FOUND',
            message: 'Missing test fixture: ' + path,
            details: [],
          },
        },
      });
    return route.fulfill({ json: body });
  };
  await page.route(origin + '/api/**', handler);
  try {
    await page.goto(origin + '/');
    await page.evaluate(() =>
      localStorage.setItem(
        'gradstudio_auth',
        JSON.stringify({
          token: 'ui-fixture',
          user: { id: 'admin_ui', name: 'Admin UI', role: 'Admin' },
        }),
      ),
    );
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(origin + '/chat/conv_ui');
    await page
      .getByRole('heading', { name: 'Khách kiểm thử', exact: true })
      .waitFor();
    const chat = page.locator('#workspace-panel-chat');
    const tools = page.locator('#workspace-panel-schedule');
    const list = page.getByRole('navigation', { name: 'Danh sách hội thoại' });
    assert(await list.isVisible(), 'Desktop must show conversations');
    assert(await chat.isVisible(), 'Desktop must show chat');
    assert(await tools.isVisible(), 'Desktop must show schedule beside chat');
    const [a, b, c] = await Promise.all([
      list.boundingBox(),
      chat.boundingBox(),
      tools.boundingBox(),
    ]);
    assert(
      a.x + a.width <= b.x + 2 && b.x + b.width <= c.x + 2,
      'Three regions must be side by side',
    );
    assert(
      (await tools.getByRole('link', { name: /GS-UI/ }).count()) > 0,
      'Context must link related booking',
    );
    assert(
      (await tools.innerText()).includes('Gói kiểm thử'),
      'Context must show current package',
    );
    assert(
      (await tools.innerText()).includes('14:00'),
      'Context must show proposal time',
    );
    conversation.inquiry = null;
    await page.reload();
    await tools.getByRole('link', { name: /GS-UI/ }).waitFor();
    await tools
      .getByRole('heading', { name: 'Gói kiểm thử', exact: true })
      .waitFor({ timeout: 5000 });
    assert(
      (await tools.innerText()).includes('Gói kiểm thử'),
      'Existing text-only consultation must use linked booking package',
    );
    await page.setViewportSize({ width: 390, height: 844 });
    const listTab = page.getByRole('tab', { name: 'Hội thoại', exact: true });
    await listTab.click();
    assert(
      (await list.isVisible()) && !(await chat.isVisible()),
      'Mobile list tab must isolate the list',
    );
    await page.getByRole('tab', { name: 'Trò chuyện', exact: true }).click();
    const composer = chat.locator('textarea');
    await composer.fill('Bản nháp giữ lại khi chuyển tab');
    await page
      .getByRole('tab', { name: 'Lịch & đặt chỗ', exact: true })
      .click();
    assert(
      (await tools.isVisible()) && !(await chat.isVisible()),
      'Mobile tools tab must isolate context',
    );
    await page.getByRole('tab', { name: 'Trò chuyện', exact: true }).click();
    assert(
      (await composer.inputValue()) === 'Bản nháp giữ lại khi chuyển tab',
      'Tab switches must preserve draft',
    );
    await page
      .getByRole('tab', { name: 'Trò chuyện', exact: true })
      .press('ArrowLeft');
    assert(
      (await listTab.getAttribute('aria-selected')) === 'true',
      'Arrow keys must navigate all three tabs',
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      'Mobile must not overflow horizontally',
    );
    assert(writes.length === 0, 'Fixture check must remain read-only');
    return {
      passed: [
        'desktop three regions',
        'package/proposal/booking context',
        'mobile three tabs',
        'retained draft',
        'keyboard navigation',
        'mobile width',
      ],
      data: 'controlled API fixtures; not backend integration evidence',
    };
  } finally {
    await page.evaluate(() => localStorage.removeItem('gradstudio_auth'));
    await page.unroute(origin + '/api/**', handler);
  }
}
