import assert from 'node:assert/strict';
import test from 'node:test';
import {
  filterConversations,
  inquiryFromSearch,
  sendChatMessage,
} from '../src/chat/chatRequests.js';
import { bookingNextStep } from '../src/pages/customer/bookingGuidance.js';

test('catalog inquiry survives a login URL round trip and never invents a package', () => {
  const search =
    '?' +
    new URLSearchParams({ serviceType: 'Kỷ yếu lớp', packageId: 'pkg_class' });
  assert.deepEqual(inquiryFromSearch(search), {
    serviceType: 'Kỷ yếu lớp',
    packageId: 'pkg_class',
  });
  assert.equal(inquiryFromSearch('?packageId=pkg_class'), null);
  assert.equal(inquiryFromSearch(''), null);
});

test('a package inquiry targets the server conversation router even from a completed thread', async (t) => {
  const inquiry = {
    ...inquiryFromSearch('?serviceType=Kỷ+yếu+lớp&packageId=pkg_class'),
    preferredDate: '2026-10-26',
    preferredStartTime: '10:00',
    extras: [],
    soLuongNguoi: 30,
  };
  const fetch = t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, '/api/conversations');
    assert.equal(init.method, 'POST');
    assert.deepEqual(JSON.parse(init.body), {
      ...inquiry,
      initialMessage: 'Tư vấn giúp mình',
    });
    return Response.json({ routedToExisting: true });
  });
  await sendChatMessage({
    conversationId: 'completed-thread',
    inquiry,
    content: 'Tư vấn giúp mình',
    token: 'demo',
  });
  assert.equal(fetch.mock.callCount(), 1);
});

test('admin can distinguish and filter same-name conversations by booking, ID and status', () => {
  const items = [
    {
      id: 'conv_1',
      customerName: 'Linh',
      bookingId: 'GS-1024',
      status: 'Hoàn thành',
    },
    {
      id: 'conv_2',
      customerName: 'Linh',
      bookingId: null,
      status: 'Đang tư vấn',
    },
  ];
  assert.deepEqual(filterConversations(items, ' gs-1024 ', ''), [items[0]]);
  assert.deepEqual(filterConversations(items, 'LINH', 'Đang tư vấn'), [
    items[1],
  ]);
  assert.deepEqual(filterConversations(items, 'conv_2', ''), [items[1]]);
  assert.deepEqual(filterConversations(items, 'missing', ''), []);
});

test('booking guidance respects held deposits and never infers photography from the date', () => {
  assert.match(
    bookingNextStep({
      status: 'Chờ cọc 30%',
      paymentSummary: { depositPaid: true },
    }),
    /studio/i,
  );
  assert.doesNotMatch(
    bookingNextStep({
      status: 'Chờ cọc 30%',
      paymentSummary: { depositPaid: true },
    }),
    /Thanh toán cọc/,
  );
  assert.match(
    bookingNextStep({
      status: 'Chờ cọc 30%',
      paymentSummary: { depositPaid: false },
    }),
    /cọc/,
  );
  assert.match(
    bookingNextStep({
      status: 'Đã đặt lịch',
      schedule: { shootDate: '2000-01-01' },
      paymentSummary: { remainingPaid: false, remainingPaymentLocked: true },
    }),
    /thư viện/i,
  );
  assert.match(
    bookingNextStep({
      status: 'Đã đặt lịch',
      paymentSummary: { remainingPaid: false, remainingPaymentLocked: false },
    }),
    /70%/,
  );
  assert.match(
    bookingNextStep({
      status: 'Đã đặt lịch',
      paymentSummary: { remainingPaid: true },
    }),
    /giao ảnh/,
  );
  assert.match(bookingNextStep({ status: 'Hoàn thành' }), /ảnh/);
});
