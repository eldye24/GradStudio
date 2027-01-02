import { Link } from 'react-router-dom';
import BookingProgress from '../../components/BookingProgress.jsx';
import BookingCheckout from './BookingCheckout.jsx';
import { bookingJourney } from './bookingGuidance.js';
import { galleryPath } from './customerBookingData.js';

export default function BookingNextAction({ booking }) {
  const { title, description, action } = bookingJourney(booking);
  return (
    <section
      className="booking-card booking-journey"
      aria-labelledby="booking-next-action"
    >
      <div className="booking-next-action">
        <div>
          <p className="studio-eyebrow">VIỆC CẦN LÀM TIẾP THEO</p>
          <h2 id="booking-next-action">{title}</h2>
          <p>{description}</p>
        </div>
        {action.type === 'deposit' ? (
          <BookingCheckout bookingId={booking.id} phase="deposit">
            {action.label}
          </BookingCheckout>
        ) : action.type === 'schedule' ? (
          <a className="booking-button" href="#booking-schedule">
            {action.label}
          </a>
        ) : (
          <Link
            className="booking-button"
            to={
              action.type === 'gallery'
                ? galleryPath(booking.id) + (action.hash ?? '')
                : '/chat'
            }
          >
            {action.label}
          </Link>
        )}
      </div>
      <BookingProgress booking={booking} />
    </section>
  );
}
