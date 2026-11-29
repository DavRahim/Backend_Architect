import { pool } from "../../config/db";
import { AppError } from "../../utils/AppError";

const bookEventIntroDB = async (
  payload: { event_id: number; tickets_booked: number },
  user: { id: number; role: string },
) => {
  const { event_id, tickets_booked } = payload ?? {};

  if (!Number.isInteger(event_id) || event_id <= 0) {
    throw new AppError(400, "event_id must be a positive integer");
  }
  if (!Number.isInteger(tickets_booked) || tickets_booked <= 0) {
    throw new AppError(400, "tickets_booked must be an integer greater than 0");
  }

  await pool.query("BEGIN");

  // Find the event by event_id
  const eventResult = await pool.query(
    `SELECT * FROM events WHERE id = $1 FOR UPDATE`,
    [event_id],
  );
  if (eventResult.rowCount === 0) {
    throw new AppError(404, "Event not found");
  }
  const event = eventResult.rows[0];

  // If the event's organizer_id equals req.user.id
  if (event.organizer_id === user.id) {
    throw new AppError(403, "Organizers cannot book their own events");
  }

  // If the event date has already passed
  if (new Date(event.date).getTime() < Date.now()) {
    throw new AppError(400, "Event has already passed");
  }

  // Check if available_seats >= tickets_booked. If insufficient
  if (event.available_seats < tickets_booked) {
    throw new AppError(400, "Sold out or insufficient seats available");
  }

  //   Calculate total_price = event.price * tickets_booked
  await pool.query(
    `UPDATE events
       SET available_seats = available_seats - $1, updated_at = NOW()
       WHERE id = $2`,
    [tickets_booked, event_id],
  );

  const bookingResult = await pool.query(
    `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
       VALUES ($1, $2, $3, $4::numeric * $3::int, 'confirmed')
       RETURNING *`,
    [event_id, user.id, tickets_booked, event.price],
  );

  await pool.query("COMMIT");

  return bookingResult.rows[0];
};

const getBookingEventIntroDB = async (user: { id: number; role: string }) => {
  const result = await pool.query(
    `
    SELECT
      b.id,
      b.tickets_booked,
      b.total_price,
      b.status,
      b.created_at,
      e.id       AS event_id,
      e.title    AS event_title,
      e.date     AS event_date,
      e.location AS event_location
    FROM bookings b
    JOIN events e ON e.id = b.event_id
    WHERE b.attendee_id = $1
    ORDER BY b.created_at DESC
    `,
    [user.id],
  );

  const userBookingEvent = result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));

  console.log(userBookingEvent);
  return userBookingEvent;
};

const cancelBookingIntroDB = async (
  id: string,
  user: { id: number; role: string },
) => {
  const bookingId = Number(id);
  if (!Number.isInteger(bookingId) || bookingId <= 0) {
    throw new AppError(400, "Invalid booking id");
  }

  await pool.query("BEGIN");

  // ১. বুকিং খুঁজে লক করা
  const bookingResult = await pool.query(
    `SELECT * FROM bookings WHERE id = $1 FOR UPDATE`,
    [bookingId],
  );
  if (bookingResult.rowCount === 0) {
    throw new AppError(404, "Booking not found");
  }
  const booking = bookingResult.rows[0];

  // ২. মালিকানা
  if (booking.attendee_id !== user.id) {
    throw new AppError(403, "You are not allowed to cancel this booking");
  }

  // ৩. আগেই ক্যানসেল?
  if (booking.status === "cancelled") {
    throw new AppError(409, "Booking is already cancelled");
  }

  // ৪. ইভেন্টের তারিখ
  const eventResult = await pool.query(
    `SELECT id, date FROM events WHERE id = $1 FOR UPDATE`,
    [booking.event_id],
  );
  const event = eventResult.rows[0];

  if (new Date(event.date).getTime() < Date.now()) {
    throw new AppError(
      400,
      "Booking cannot be cancelled after the event has started",
    );
  }

  // ৫. স্ট্যাটাস আপডেট
  const updated = await pool.query(
    `UPDATE bookings
       SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
    [bookingId],
  );

  // সিট ফেরত
  await pool.query(
    `UPDATE events
       SET available_seats = available_seats + $1, updated_at = NOW()
       WHERE id = $2`,
    [booking.tickets_booked, booking.event_id],
  );

  await pool.query("COMMIT");
  return updated.rows[0];
};

export const bookingService = {
  bookEventIntroDB,
  getBookingEventIntroDB,
  cancelBookingIntroDB,
};
