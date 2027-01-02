import { bookingJourney } from '../pages/customer/bookingGuidance.js';
import './bookingProgress.css';

export default function BookingProgress({ booking }) {
  const { steps } = bookingJourney(booking);
  return (
    <ol className="booking-progress" aria-label="Tiến trình lịch chụp">
      {steps.map((step, index) => (
        <li
          key={step.id}
          data-state={step.state}
          aria-current={step.state === 'current' ? 'step' : undefined}
        >
          <span className="booking-progress-number" aria-hidden="true">
            {step.state === 'done' ? '✓' : index + 1}
          </span>
          <span>
            {step.label}
            <small>
              {step.state === 'done'
                ? 'Đã hoàn tất'
                : step.state === 'current'
                  ? 'Bước hiện tại'
                  : 'Sắp tới'}
            </small>
          </span>
        </li>
      ))}
    </ol>
  );
}
