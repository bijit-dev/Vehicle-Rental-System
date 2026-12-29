import { Request, Response } from "express";
import { bookingService } from "./bookings.service";
import { sendError, sendSuccess } from "../../utils/response";

const createBooking = async (req: Request, res: Response) => {
    try {
        const user = req.user;
        if (!user) {
            return sendError(res, 401, "Unauthorized: token is missing");
        }

        const { customer_id, vehicle_id, rent_start_date, rent_end_date } =
            req.body ?? {};

        if (
            customer_id === undefined ||
            vehicle_id === undefined ||
            !rent_start_date ||
            !rent_end_date
        ) {
            return sendError(
                res,
                400,
                "Customer ID, vehicle ID, rent start date and rent end date are required"
            );
        }

        // A customer can only create bookings for themselves.
        if (user.role === "customer" && Number(customer_id) !== user.id) {
            return sendError(
                res,
                403,
                "Forbidden: you can only create bookings for yourself"
            );
        }

        const startDate = new Date(rent_start_date);
        const endDate = new Date(rent_end_date);
        if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
            return sendError(res, 400, "Invalid rent start or end date");
        }
        if (endDate <= startDate) {
            return sendError(
                res,
                400,
                "Rent end date must be after rent start date"
            );
        }

        const result = await bookingService.createBooking({
            customer_id: Number(customer_id),
            vehicle_id: Number(vehicle_id),
            rent_start_date: String(rent_start_date),
            rent_end_date: String(rent_end_date),
        });

        if (result.status === "customer_not_found") {
            return sendError(res, 404, "Customer not found");
        }
        if (result.status === "vehicle_not_found") {
            return sendError(res, 404, "Vehicle not found");
        }
        if (result.status === "vehicle_not_available") {
            return sendError(res, 400, "Vehicle is not available for booking");
        }

        return sendSuccess(res, 201, "Booking created successfully", result.data);
    } catch {
        return sendError(res, 500, "Internal server error");
    }
};

const getBookings = async (req: Request, res: Response) => {
    try {
        const user = req.user;
        if (!user) {
            return sendError(res, 401, "Unauthorized: token is missing");
        }

        const bookings = await bookingService.getBookings(user);
        const message =
            user.role === "admin"
                ? "Bookings retrieved successfully"
                : "Your bookings retrieved successfully";

        return sendSuccess(res, 200, message, bookings);
    } catch {
        return sendError(res, 500, "Internal server error");
    }
};

const updateBooking = async (req: Request, res: Response) => {
    try {
        const user = req.user;
        if (!user) {
            return sendError(res, 401, "Unauthorized: token is missing");
        }

        const { status } = req.body ?? {};
        if (!["cancelled", "returned"].includes(status)) {
            return sendError(
                res,
                400,
                "Status must be either 'cancelled' or 'returned'"
            );
        }

        const result = await bookingService.updateBooking(
            Number(req.params.bookingId),
            user,
            status
        );

        if (result.status === "not_found") {
            return sendError(res, 404, "Booking not found");
        }
        if (result.status === "forbidden") {
            return sendError(
                res,
                403,
                user.role === "customer"
                    ? "Forbidden: you can only cancel your own bookings"
                    : "Forbidden: admin can only mark bookings as returned"
            );
        }
        if (result.status === "not_active") {
            return sendError(
                res,
                400,
                `Booking is already ${result.currentStatus}`
            );
        }
        if (result.status === "already_started") {
            return sendError(
                res,
                400,
                "Cannot cancel booking on or after the rent start date"
            );
        }
        if (result.status === "cancelled") {
            return sendSuccess(
                res,
                200,
                "Booking cancelled successfully",
                result.data
            );
        }
        return sendSuccess(
            res,
            200,
            "Booking marked as returned. Vehicle is now available",
            result.data
        );
    } catch {
        return sendError(res, 500, "Internal server error");
    }
};

export const bookingController = { createBooking, getBookings, updateBooking };
