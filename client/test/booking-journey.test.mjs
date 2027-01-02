import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bookingJourney,
  adminBookingAction,
} from '../src/pages/customer/bookingGuidance.js';

const confirmed = {
  status: 'Đã đặt lịch',
  schedule: { shootDate: '2000-01-01' },
  photographyCompleted: false,
  editingCompleted: false,
  previewPhotos: [],
  selectedPhotoIds: [],
  paymentSummary: {
    depositPaid: true,
    remainingPaid: false,
    remainingPaymentLocked: true,
  },
};

test('journey uses server prerequisites rather than elapsed dates or preview presence', () => {
  assert.equal(bookingJourney(confirmed).id, 'shoot');
  assert.equal(
    bookingJourney({ ...confirmed, previewPhotos: [{ id: 'p' }] }).id,
    'shoot',
  );
  const photographed = { ...confirmed, photographyCompleted: true };
  assert.equal(bookingJourney(photographed).id, 'previews');
  const selection = { ...photographed, previewPhotos: [{ id: 'p' }] };
  assert.equal(bookingJourney(selection).id, 'select');
  assert.equal(bookingJourney(selection).action.label, 'Chọn ảnh');
  const saved = { ...selection, selectedPhotoIds: ['p'] };
  assert.equal(bookingJourney(saved).id, 'payment-locked');
  const payable = {
    ...saved,
    paymentSummary: {
      ...confirmed.paymentSummary,
      remainingPaymentLocked: false,
    },
  };
  assert.equal(bookingJourney(payable).id, 'final-payment');
  assert.equal(
    bookingJourney(payable).steps.find((s) => s.id === 'payment').state,
    'current',
  );
});

test('held deposits and cancellation never offer another deposit or advance the shoot', () => {
  const waiting = {
    ...confirmed,
    status: 'Chờ cọc 30%',
    paymentSummary: { depositPaid: false },
  };
  assert.equal(bookingJourney(waiting).action.type, 'deposit');
  const held = { ...waiting, paymentSummary: { depositPaid: true } };
  assert.equal(bookingJourney(held).id, 'held');
  assert.equal(bookingJourney(held).action.type, 'chat');
  assert.equal(
    bookingJourney(held).steps.find((s) => s.id === 'deposit').state,
    'done',
  );
  assert.equal(
    bookingJourney(held).steps.find((s) => s.id === 'schedule').state,
    'current',
  );
  assert.equal(
    bookingJourney(held).steps.find((s) => s.id === 'shoot').state,
    'upcoming',
  );
  assert.equal(adminBookingAction(held).type, 'manage');
  const cancelled = { ...waiting, status: 'Đã hủy' };
  assert.equal(bookingJourney(cancelled).id, 'cancelled');
  assert.ok(
    bookingJourney(cancelled).steps.every((s) => s.state !== 'current'),
  );
  assert.equal(adminBookingAction(cancelled).type, 'conversation');
});

test('payment, editing and delivery have distinct next actions until receipt is confirmed', () => {
  const paid = {
    ...confirmed,
    photographyCompleted: true,
    selectedPhotoIds: ['p'],
    paymentSummary: { ...confirmed.paymentSummary, remainingPaid: true },
  };
  assert.equal(bookingJourney(paid).id, 'editing');
  assert.equal(adminBookingAction(paid).type, 'conversation');
  const edited = { ...paid, editingCompleted: true };
  assert.equal(bookingJourney(edited).id, 'delivery-pending');
  assert.equal(adminBookingAction(edited).type, 'delivery');
  const ready = { ...edited, finalFileUrl: '/assets/deliveries/photos.zip' };
  assert.equal(bookingJourney(ready).id, 'receive');
  assert.equal(bookingJourney(ready).action.label, 'Nhận ảnh');
  const done = bookingJourney({ ...ready, status: 'Hoàn thành' });
  assert.equal(done.id, 'complete');
  assert.ok(done.steps.every((s) => s.state === 'done'));
  assert.deepEqual(
    done.steps.map((s) => s.label),
    ['Chốt lịch', 'Cọc', 'Chụp', 'Chọn ảnh', 'Thanh toán', 'Nhận ảnh'],
  );
});
