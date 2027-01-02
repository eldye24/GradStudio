// Browser UI fixture coverage; real PostgreSQL/byte checks live in final-archive.test.js.
export async function verifyArchiveDelivery(page, origin, zip) {
  const assert = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  const endpoint = '/api/bookings/GS-ZIP';
  const archivePath = endpoint + '/final-delivery/archive';
  let booking = {
    id: 'GS-ZIP',
    bookingCode: 'GS-ZIP',
    conversationId: 'conv_zip',
    customerName: 'ZIP Customer',
    customerEmail: 'zip@example.test',
    packageName: 'Album',
    serviceType: 'Chân dung',
    status: 'Đã đặt lịch',
    durationMinutes: 120,
    editedPhotoLimit: 30,
    photographyCompleted: true,
    editingCompleted: true,
    previewPhotos: [],
    selectedPhotoIds: [],
    finalFileUrl: null,
    deliveryNote: null,
    schedule: {
      shootDate: '2026-10-24',
      shootSlot: {
        startTime: '10:00',
        endTime: '12:00',
        staffName: 'Tuấn',
        staffId: 'staff',
        roomName: 'A',
        roomId: 'room',
      },
      retoucherStaffName: 'Tuấn',
    },
    paymentSummary: {
      totalAmount: 1800000,
      depositPercent: 30,
      depositAmount: 540000,
      remainingAmount: 1260000,
      depositPaid: true,
      remainingPaid: true,
      remainingPaymentLocked: false,
    },
  };
  let uploads = 0,
    downloads = 0,
    failUpload = true,
    failDownload = false;
  await page.route(origin + '/api/**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    const json = (value, status = 200) =>
      route.fulfill({ status, json: value });
    if (path === archivePath && req.method() === 'POST') {
      uploads++;
      await new Promise((r) => setTimeout(r, 120));
      if (failUpload)
        return json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid archive',
              details: [{ field: 'archive', message: 'Chọn file ZIP hợp lệ.' }],
            },
          },
          400,
        );
      assert(
        req.headers().authorization === 'Bearer browser-zip',
        'Upload missing auth',
      );
      assert(
        req.postDataBuffer().includes(zip),
        'Upload must contain chosen bytes',
      );
      booking = {
        ...booking,
        finalFileUrl: archivePath,
        deliveryNote: 'Giao album',
        finalArchive: {
          filename: 'album.zip',
          byteSize: zip.length,
          downloadUrl: archivePath,
        },
      };
      return json({ booking });
    }
    if (path === archivePath && req.method() === 'GET') {
      downloads++;
      assert(
        req.headers().authorization === 'Bearer browser-zip',
        'Download missing auth',
      );
      await new Promise((r) => setTimeout(r, 150));
      if (failDownload)
        return json(
          { error: { code: 'NOT_FOUND', message: 'Unavailable', details: [] } },
          404,
        );
      return route.fulfill({
        status: 200,
        contentType: 'application/zip',
        headers: {
          'Content-Disposition': 'attachment; filename="GradStudio-GS-ZIP.zip"',
        },
        body: zip,
      });
    }
    if (path === endpoint + '/confirm-delivery') {
      booking = { ...booking, status: 'Hoàn thành' };
      return json({
        booking: {
          id: booking.id,
          status: booking.status,
          finalFileUrl: booking.finalFileUrl,
        },
        conversationStatus: 'Hoàn thành',
      });
    }
    if (path === endpoint) return json({ booking });
    return json({ bookings: [], reminders: [] });
  });
  const session = async (role) => {
    await page.goto(origin + '/login');
    await page.evaluate(
      (role) =>
        localStorage.setItem(
          'gradstudio_auth',
          JSON.stringify({
            token: 'browser-zip',
            user: {
              id: role === 'Admin' ? 'usr_thao' : 'usr_linh',
              name: 'Browser ZIP',
              role,
            },
          }),
        ),
      role,
    );
  };
  try {
    await session('Admin');
    await page.goto(origin + '/admin/bookings/GS-ZIP');
    await page.getByLabel('File ZIP ảnh hoàn thiện', { exact: true }).waitFor();
    assert(
      (await page.getByText('Dùng đường link', { exact: true }).count()) === 0,
      'Admin must not offer URL mode',
    );
    assert(
      (await page.locator('input[name=finalFileUrl]').count()) === 0,
      'Admin must not accept a delivery URL',
    );
    await page
      .getByLabel('File ZIP ảnh hoàn thiện', { exact: true })
      .setInputFiles({
        name: 'album.zip',
        mimeType: 'application/zip',
        buffer: zip,
      });
    await page.getByLabel('Ghi chú giao ảnh (tùy chọn)').fill('Giao album');
    await page
      .getByRole('button', { name: 'Tải ZIP và bàn giao', exact: true })
      .click();
    await page
      .getByRole('alert')
      .filter({ hasText: 'Chọn file ZIP hợp lệ.' })
      .waitFor();
    assert(
      await page
        .locator('#final-archive')
        .evaluate((el) => el.files.length === 1),
      'Chosen ZIP lost on error',
    );
    assert(
      (await page.getByLabel('Ghi chú giao ảnh (tùy chọn)').inputValue()) ===
        'Giao album',
      'Note lost on error',
    );
    failUpload = false;
    await page
      .getByRole('button', { name: 'Tải ZIP và bàn giao', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Tải ảnh ZIP', exact: true })
      .waitFor();
    assert(uploads === 2, 'Unexpected duplicate upload');
    await session('Customer');
    await page.goto(origin + '/gallery/GS-ZIP');
    await page.getByRole('button', { name: 'Nhận ảnh', exact: true }).click();
    await page
      .getByRole('button', { name: 'Tải ảnh ZIP', exact: true })
      .waitFor();
    const received = page.waitForEvent('download');
    await page
      .getByRole('button', { name: 'Tải ảnh ZIP', exact: true })
      .click();
    const file = await received;
    assert(
      file.suggestedFilename() === 'GradStudio-GS-ZIP.zip',
      'Unexpected download name',
    );
    const stream = await file.createReadStream(),
      chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    assert(
      Buffer.concat(chunks).equals(zip),
      'Browser download differs from uploaded ZIP',
    );
    assert(
      new URL(page.url()).pathname === '/gallery/GS-ZIP',
      'Download navigated away',
    );
    await page.reload();
    failDownload = true;
    await page
      .getByRole('button', { name: 'Tải ảnh ZIP', exact: true })
      .click();
    await page
      .getByRole('alert')
      .filter({ hasText: 'File ZIP hiện không khả dụng' })
      .waitFor();
    failDownload = false;
    const retried = page.waitForEvent('download');
    await page
      .getByRole('button', { name: 'Thử tải lại ZIP', exact: true })
      .click();
    await retried;
    assert(downloads === 3, 'Unexpected download count');
    booking = {
      ...booking,
      finalFileUrl: 'https://example.test/legacy-album',
      finalArchive: undefined,
    };
    await page.reload();
    assert(
      (await page
        .getByRole('link', { name: 'Mở file ảnh', exact: true })
        .count()) === 0,
      'URL fallback must not be displayed',
    );
    assert(
      (await page
        .getByRole('button', { name: 'Tải ảnh ZIP', exact: true })
        .count()) === 0,
      'URL-only booking must not offer a ZIP',
    );
    await page.setViewportSize({ width: 390, height: 844 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      'Mobile overflow',
    );
    return {
      uploads,
      downloads,
      checks: [
        'retained file and note after error',
        'Admin multipart upload',
        'Customer receipt',
        'exact ZIP browser download',
        'no navigation',
        'retry after 404',
        'no URL mode or URL fallback',
        '390px layout',
      ],
    };
  } finally {
    await page.unroute(origin + '/api/**');
  }
}
