// Visual regression with varying package content; all API requests are GET fixtures.
async function verifyPackageCardLayout(page) {
  const origin = new URL(page.url()).origin;
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const services = [
    {
      id: 'solo',
      serviceType: 'Tốt nghiệp cá nhân',
      description:
        'Chụp ảnh tốt nghiệp cá nhân trong studio hoặc ngoại cảnh với hỗ trợ trang điểm và trang phục.',
      count: 3,
    },
    {
      id: 'class',
      serviceType: 'Kỷ yếu lớp',
      description: 'Chụp tập thể và ảnh nhóm lưu giữ kỷ niệm cuối cấp.',
      count: 2,
    },
    {
      id: 'cv',
      serviceType: 'Chân dung / CV',
      description: 'Chụp chân dung dùng cho hồ sơ nghề nghiệp và CV.',
      count: 1,
    },
  ].map((service, index) => ({
    ...service,
    packages: [
      {
        id: 'pkg_' + service.id,
        name: 'Gói ' + service.serviceType,
        price: [1800000, 350000, 690000][index],
        priceUnit: index === 1 ? 'per_person' : 'per_booking',
        durationMinutes: [120, 180, 60][index],
        editedPhotoLimit: [30, 40, 10][index],
        depositPercent: 30,
        makeupIncluded: index === 0,
        includes: [
          'Thời gian chụp và hỗ trợ chuẩn bị theo gói đã chọn',
          'Ảnh chỉnh sửa chi tiết',
          'Toàn bộ file gốc chất lượng cao',
        ].slice(0, service.count),
      },
    ],
  }));
  const handler = async (route) => {
    assert(
      route.request().method() === 'GET',
      'Layout check must not mutate data',
    );
    const path = new URL(route.request().url()).pathname;
    let json;
    if (path === '/api/catalog/services') json = { services };
    else if (path.startsWith('/api/catalog/packages/'))
      json = {
        package: {
          availableExtras: [
            { label: 'Trang điểm chuyên nghiệp' },
            { label: 'Thuê lễ phục tốt nghiệp' },
          ],
        },
      };
    else if (path === '/api/catalog/gallery') json = { items: [] };
    else if (path === '/api/catalog/reviews')
      json = { reviews: [], averageRating: 0, totalReviews: 0 };
    else throw new Error('Unexpected API request: ' + path);
    return route.fulfill({ json });
  };
  await page.route(origin + '/api/**', handler);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  try {
    await page.goto(origin + '/');
    await page.locator('.service-cta').last().waitFor();
    await page
      .getByText(/Dịch vụ thêm:/)
      .first()
      .waitFor();
    for (const width of [1920, 1440, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.mouse.move(0, 0);
      const geometry = await page
        .locator('.service-card')
        .evaluateAll((cards) =>
          cards.map((card) => {
            const box = card.getBoundingClientRect();
            const cta = card
              .querySelector('.service-cta')
              .getBoundingClientRect();
            return {
              top: box.top,
              bottom: box.bottom,
              ctaTop: cta.top,
              ctaBottom: cta.bottom,
              width: cta.width,
            };
          }),
        );
      for (const card of geometry) {
        const row = geometry.filter(
          (other) => Math.abs(other.top - card.top) < 2,
        );
        assert(
          row.every((other) => Math.abs(other.ctaTop - card.ctaTop) < 2),
          'Consultation buttons must align despite different feature counts at ' +
            width +
            'px',
        );
        assert(
          card.width >= 200,
          'Consultation button must remain easy to target at ' + width + 'px',
        );
      }
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        'Package cards must fit viewport at ' + width + 'px',
      );
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.locator('#services').scrollIntoViewIfNeeded();
    await page.locator('.service-card').first().hover();
    await page.waitForTimeout(300);
    const tops = await page
      .locator('.service-cta')
      .evaluateAll((links) =>
        links.map((link) => link.getBoundingClientRect().top),
      );
    assert(
      Math.max(...tops) - Math.min(...tops) < 2,
      'Hover must preserve button alignment',
    );
    const targets = await page
      .locator('.service-cta')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    assert(
      targets.every((href, index) =>
        href.includes('packageId=pkg_' + services[index].id),
      ),
      'Each consultation must retain its own package destination',
    );
    return {
      passed: [
        'aligned consultation buttons with different feature counts',
        '1920/1440/1024/768/390/320px',
        'stable alignment on hover',
        'correct package destinations',
      ],
      data: 'controlled catalog fixtures',
    };
  } finally {
    await page.unroute(origin + '/api/**', handler);
    await page.emulateMedia({ reducedMotion: null });
  }
}
