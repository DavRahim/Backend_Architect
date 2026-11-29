import { Router } from "express";
import { bookingController } from "./booking.controller";
import authMiddleware from "../../middleware/auth.middleware";
import { USER_ROLE } from "../../utils/global.type";

export const bookingRouter = Router();

bookingRouter.post(
  "/",
  authMiddleware(USER_ROLE.attendee, USER_ROLE.organizer),
  bookingController.bookEventTicket,
);

bookingRouter.get("/", authMiddleware(), bookingController.getUserBooking);
bookingRouter.patch(
  "/:id/cancel",
  authMiddleware(),
  bookingController.cancelBooking,
);
