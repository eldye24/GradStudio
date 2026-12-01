// TODO: Implement handlers from 08-staff.md.
// Multipart example fixture from the repository root: mock/data/preview-sample.png.
// TODO: Confirm taskType values for “Trang điểm” and “Chỉnh ảnh” before returning them.
export default [
  { method: 'GET', path: '/api/staff/tasks' },
  { method: 'PATCH', path: '/api/staff/tasks/{taskId}' },
  { method: 'POST', path: '/api/bookings/{bookingId}/previews' },
];
