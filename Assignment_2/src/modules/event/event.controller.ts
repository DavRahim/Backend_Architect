import type { NextFunction, Request, Response } from "express";
import { eventService } from "./event.service";
import { ApiResponse } from "../../utils/ApiResponse";

const createEvent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    const event = await eventService.createEventIntroDB(req.body, req.user!.id);

    ApiResponse.send(res, 201, "Event created successfully", event);
  } catch (error: any) {
    next(error);
  }
};

const getAllEvents = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
    const events = await eventService.getAllEventsFromDB(search as string);

    ApiResponse.send(res, 200, "Events retrieved successfully", events);
  } catch (error: any) {
    next(error);
  }
};

const getSingleEvent = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const event = await eventService.getSingleEventFromDB(
      req.params.id as string,
    );

    ApiResponse.send(res, 200, "Event retrieved successfully", event);
  } catch (error: any) {
    next(error);
  }
};
const updateEvent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const UpdateEvent = await eventService.updateEventFromDB(
      req.params.id as string,
      req.body,
      req.user!,
    );

    ApiResponse.send(res, 200, "Event updated successfully", UpdateEvent);
  } catch (error: any) {
    next(error);
  }
};

const deleteEvent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await eventService.deleteEventFromDB(req.params.id as string, req.user!);

    ApiResponse.send(res, 200, "Event deleted successfully");
  } catch (error: any) {
    next(error);
  }
};

export const eventController = {
  createEvent,
  getAllEvents,
  getSingleEvent,
  updateEvent,
  deleteEvent,
};
