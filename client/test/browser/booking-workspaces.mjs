// Read-only browser verification with controlled API data; not DB integration evidence.
async function verifyBookingWorkspaces(page) {
  const origin = new URL(page.url()).origin;
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const base = {
    id: 'GS-UI',
    bookingCode: 'GS-UI',
    conversationId: 'conv_ui',
    customerName: 'Khách kiểm thử',
    customerEmail: 'customer@example.test',
    packageName: 'Gói kiểm thử',
    serviceType: 'Tốt nghiệp cá nhân',
    status: 'Đã đặt lịch',
    durationMinutes: 120,
    editedPhotoLimit: 30,
    photographyCompleted: true,
    editingCompleted: false,
    selectedPhotoIds: [],
    previewPhotos: [
      {
        id: 'p1',
        filename: 'preview.png',
        url: '/api/bookings/GS-UI/previews/p1',
      },
    ],
    finalFileUrl: null,
    schedule: {
      shootDate: '2026-10-24',
      shootSlot: {
        startTime: '14:00',
        endTime: '16:00',
        staffName: 'Người chụp',
        staffId: 'staff_ui',
        roomName: 'Phòng B',
        roomId: 'room_b',
      },
      retoucherStaffName: 'Người chỉnh ảnh',
    },
    paymentSummary: {
      totalAmount: 1800000,
      depositPercent: 30,
      depositAmount: 540000,
      remainingAmount: 1260000,
      depositPaid: true,
      remainingPaid: false,
      remainingPaymentLocked: true,
    },
  };
  let detail = structuredClone(base);
  const waiting = {
    ...base,
    id: 'GS-WAIT',
    bookingCode: 'GS-WAIT',
    status: 'Chờ cọc 30%',
    paymentSummary: { ...base.paymentSummary, depositPaid: false },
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
            message: 'No writes in this check',
            details: [],
          },
        },
      });
    }
    if (path.includes('/previews/')) {
      assert(
        request.headers().authorization === 'Bearer ui-fixture',
        'Private preview must send bearer',
      );
      return route.fulfill({
        contentType: 'image/png',
        body: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
          'base64',
        ),
      });
    }
    if (path === '/api/bookings')
      return route.fulfill({ json: { bookings: [base, waiting] } });
    if (path === '/api/bookings/GS-UI')
      return route.fulfill({ json: { booking: detail } });
    if (path === '/api/reminders')
      return route.fulfill({ json: { reminders: [] } });
    if (path === '/api/payments/pending/GS-UI/final')
      return route.fulfill({ json: { session: null, canCheckout: false } });
    if (path === '/api/catalog/services')
      return route.fulfill({ json: { services: [] } });
    if (path === '/api/catalog/gallery')
      return route.fulfill({ json: { items: [] } });
    if (path === '/api/catalog/reviews')
      return route.fulfill({
        json: { reviews: [], averageRating: 0, totalReviews: 0 },
      });
    return route.fulfill({
      status: 404,
      json: {
        error: { code: 'NOT_FOUND', message: 'Fixture missing', details: [] },
      },
    });
  };
  await page.route(origin + '/api/**', handler);
  const login = async (role) =>
    page.evaluate(
      (role) =>
        localStorage.setItem(
          'gradstudio_auth',
          JSON.stringify({
            token: 'ui-fixture',
            user: { id: 'ui_user', name: 'UI check', role },
          }),
        ),
      role,
    );
  try {
    await page.goto(origin + '/');
    await login('Admin');
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(origin + '/admin/bookings');
    await page.getByRole('table').waitFor();
    const headers = await page
      .locator('.booking-table thead th')
      .allTextContents();
    assert(
      JSON.stringify(headers) ===
        JSON.stringify([
          'Mã lịch',
          'Khách hàng',
          'Ngày/giờ',
          'Gói chụp',
          'Trạng thái',
          'Thanh toán',
          'Chi tiết',
        ]),
      'Desktop must expose seven columns',
    );
    const quick = page.getByRole('group', { name: 'Lọc nhanh trạng thái' });
    await quick.getByRole('button', { name: /Chờ cọc/ }).click();
    assert(
      (await page.locator('.booking-table tbody tr').count()) === 1,
      'Quick filter must restrict rows',
    );
    await page.getByRole('button', { name: 'Lịch tuần', exact: true }).click();
    assert(
      (await page.locator('.booking-week-event').count()) === 1,
      'Week must retain same filter',
    );
    await page.getByRole('button', { name: 'Tuần sau →', exact: true }).click();
    assert(
      (await page.locator('.booking-week-event').count()) === 0,
      'Next week must move displayed days',
    );
    await page
      .getByRole('button', { name: '← Tuần trước', exact: true })
      .click();
    assert(
      (await page.locator('.booking-week-event').count()) === 1,
      'Previous week must restore events',
    );
    await page.getByRole('button', { name: 'Bảng', exact: true }).click();
    await quick.getByRole('button', { name: /Chờ cọc/ }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    assert(
      !(await page.getByRole('table').isVisible()) &&
        (await page.locator('.booking-mobile-cards').isVisible()),
      'Mobile must use cards',
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      'Booking list must fit mobile',
    );
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(origin + '/admin/bookings/GS-UI');
    await page
      .getByRole('heading', { name: 'Tiến trình thực hiện', exact: true })
      .waitFor();
    const [main, side] = await Promise.all([
      page.locator('.booking-detail-main').boundingBox(),
      page.locator('.booking-detail-sidebar').boundingBox(),
    ]);
    assert(
      main.x + main.width <= side.x + 2,
      'Admin details must have a separate right column',
    );
    assert(
      (await page.locator('.booking-admin-preview').count()) === 1,
      'Admin must show protected previews',
    );
    assert(
      (await page.getByText('Người chỉnh ảnh', { exact: true }).count()) === 1,
      'Admin must show retoucher',
    );
    assert(
      (await page
        .getByRole('button', { name: 'Đổi lịch', exact: true })
        .count()) === 0,
      'Completed photography must hide reschedule',
    );
    await page.setViewportSize({ width: 390, height: 844 });
    const [mobileMain, mobileSide] = await Promise.all([
      page.locator('.booking-detail-main').boundingBox(),
      page.locator('.booking-detail-sidebar').boundingBox(),
    ]);
    assert(
      mobileSide.y >= mobileMain.y + mobileMain.height,
      'Mobile detail must stack',
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      'Admin detail must fit mobile',
    );
    await login('Customer');
    await page.goto(origin + '/my-bookings/GS-UI');
    await page
      .getByRole('heading', { name: 'Đến bước chọn ảnh rồi', exact: true })
      .waitFor();
    const banner = page.locator('.booking-journey');
    const schedule = page.locator('.booking-schedule');
    const [bannerBox, scheduleBox] = await Promise.all([
      banner.boundingBox(),
      schedule.boundingBox(),
    ]);
    assert(
      bannerBox.y < scheduleBox.y,
      'Customer next action must precede schedule',
    );
    assert(
      (await banner
        .getByRole('link', { name: 'Chọn ảnh', exact: true })
        .getAttribute('href')) === '/gallery/GS-UI#gallery-previews',
      'Selection CTA must target gallery control',
    );
    assert(
      (await banner.locator('li').count()) === 6,
      'Customer must see six progress milestones',
    );
    assert(
      (await banner.locator('li[aria-current=step]').innerText()).includes(
        'Chọn ảnh',
      ),
      'Current step must follow server photography and selections',
    );
    await banner.getByRole('link', { name: 'Chọn ảnh', exact: true }).click();
    await page
      .getByRole('heading', { name: 'Chọn ảnh để chỉnh sửa', exact: true })
      .waitFor();
    await page.waitForFunction(
      () =>
        Math.abs(
          document.getElementById('gallery-previews').getBoundingClientRect()
            .top,
        ) < 100,
      undefined,
      { timeout: 5000 },
    );
    await page.goto(origin + '/my-bookings/GS-UI');
    detail = { ...base, photographyCompleted: false };
    await page.reload();
    await page
      .getByRole('link', { name: 'Xem lịch chụp', exact: true })
      .click();
    await page.waitForFunction(
      () =>
        Math.abs(
          document.getElementById('booking-schedule').getBoundingClientRect()
            .top,
        ) < 100,
      undefined,
      { timeout: 5000 },
    );
    detail = {
      ...base,
      status: 'Chờ cọc 30%',
      paymentSummary: {
        ...base.paymentSummary,
        depositHeldReason: 'schedule-taken-by-other-booking',
      },
    };
    await page.reload();
    await page
      .getByRole('heading', {
        name: 'Studio cần thống nhất lại lịch',
        exact: true,
      })
      .waitFor();
    assert(
      (await page.getByRole('button', { name: /Thanh toán cọc/ }).count()) ===
        0,
      'Held deposit must never offer another deposit',
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      'Customer detail must fit mobile',
    );
    assert(writes.length === 0, 'All booking UI checks must remain read-only');
    return {
      passed: [
        'seven desktop columns',
        'shared table/week quick filters',
        'week navigation',
        'mobile cards',
        'Admin two-column detail and protected previews',
        'mobile detail stack',
        'customer top action and six steps',
        'next-action scroll to gallery and schedule',
        'held-deposit CTA',
      ],
      data: 'controlled fixtures; no DB writes',
    };
  } finally {
    await page.evaluate(() => localStorage.removeItem('gradstudio_auth'));
    await page.unroute(origin + '/api/**', handler);
  }
}
