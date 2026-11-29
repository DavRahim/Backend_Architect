import type { NextFunction, Request, Response } from "express";
import { bookingService } from "./booking.service";
import { AppError } from "../../utils/AppError";
import { ApiResponse } from "../../utils/ApiResponse";

const bookEventTicket = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const bookingEvent = await bookingService.bookEventIntroDB(
      req.body,
      req.user!,
    );

    ApiResponse.send(res, 201, "Tickets booked successfully", bookingEvent);
  } catch (error: any) {
    next(error);
  }
};

const getUserBooking = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const bookingEvents = await bookingService.getBookingEventIntroDB(
      req.user!,
    );

    ApiResponse.send(
      res,
      200,
      "Bookings retrieved successfully",
      bookingEvents,
    );
  } catch (error: any) {
    next(error);
  }
};

const cancelBooking = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const cancelBooking = await bookingService.cancelBookingIntroDB(
      req.params.id as string,
      req.user!,
    );

    ApiResponse.send(res, 200, "Booking cancelled successfully", cancelBooking);
  } catch (err) {
    next(err);
  }
};

export const bookingController = {
  bookEventTicket,
  getUserBooking,
  cancelBooking,
};
