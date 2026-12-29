import { Request, Response } from "express";
import { vehicleServices, VehiclePayload } from "./vehicles.service";
import { isUniqueViolation, sendError, sendSuccess } from "../../utils/response";

const VEHICLE_TYPES = ["car", "bike", "van", "SUV"];
const AVAILABILITY_STATUSES = ["available", "booked"];

const validateVehicleFields = (
    payload: VehiclePayload,
    requireAll: boolean
): string | null => {
    if (requireAll) {
        if (
            !payload.vehicle_name ||
            !payload.type ||
            !payload.registration_number ||
            payload.daily_rent_price === undefined ||
            !payload.availability_status
        ) {
            return "Vehicle name, type, registration number, daily rent price and availability status are required";
        }
    }

    if (payload.type !== undefined && !VEHICLE_TYPES.includes(payload.type)) {
        return "Type must be one of 'car', 'bike', 'van' or 'SUV'";
    }

    if (
        payload.availability_status !== undefined &&
        !AVAILABILITY_STATUSES.includes(payload.availability_status)
    ) {
        return "Availability status must be either 'available' or 'booked'";
    }

    if (
        payload.daily_rent_price !== undefined &&
        (typeof payload.daily_rent_price !== "number" ||
            Number.isNaN(payload.daily_rent_price) ||
            payload.daily_rent_price <= 0)
    ) {
        return "Daily rent price must be a positive number";
    }

    return null;
};

const normalizePayload = (body: Record<string, unknown>): VehiclePayload => ({
    vehicle_name:
        body.vehicle_name !== undefined ? String(body.vehicle_name) : undefined,
    type: body.type !== undefined ? String(body.type) : undefined,
    registration_number:
        body.registration_number !== undefined
            ? String(body.registration_number)
            : undefined,
    daily_rent_price:
        body.daily_rent_price !== undefined
            ? Number(body.daily_rent_price)
            : undefined,
    availability_status:
        body.availability_status !== undefined
            ? String(body.availability_status).toLowerCase()
            : undefined,
});

const createVehicle = async (req: Request, res: Response) => {
    try {
        const payload = normalizePayload(req.body ?? {});
        const validationError = validateVehicleFields(payload, true);
        if (validationError) {
            return sendError(res, 400, validationError);
        }

        const vehicle = await vehicleServices.createVehicle(
            payload as Required<VehiclePayload>
        );
        return sendSuccess(res, 201, "Vehicle created successfully", vehicle);
    } catch (error) {
        if (isUniqueViolation(error)) {
            return sendError(
                res,
                400,
                "Vehicle with this registration number already exists"
            );
        }
        return sendError(res, 500, "Internal server error");
    }
};

const getAllVehicles = async (req: Request, res: Response) => {
    try {
        const vehicles = await vehicleServices.getAllVehicles();
        if (vehicles.length === 0) {
            return sendSuccess(res, 200, "No vehicles found", []);
        }
        return sendSuccess(res, 200, "Vehicles retrieved successfully", vehicles);
    } catch {
        return sendError(res, 500, "Internal server error");
    }
};

const getVehicleById = async (req: Request, res: Response) => {
    try {
        const vehicle = await vehicleServices.getVehicleById(
            Number(req.params.vehicleId)
        );
        if (!vehicle) {
            return sendError(res, 404, "Vehicle not found");
        }
        return sendSuccess(res, 200, "Vehicle retrieved successfully", vehicle);
    } catch {
        return sendError(res, 500, "Internal server error");
    }
};

const updateVehicle = async (req: Request, res: Response) => {
    try {
        const payload = normalizePayload(req.body ?? {});
        const validationError = validateVehicleFields(payload, false);
        if (validationError) {
            return sendError(res, 400, validationError);
        }

        const vehicle = await vehicleServices.updateVehicle(
            Number(req.params.vehicleId),
            payload
        );
        if (!vehicle) {
            return sendError(res, 404, "Vehicle not found");
        }
        return sendSuccess(res, 200, "Vehicle updated successfully", vehicle);
    } catch (error) {
        if (isUniqueViolation(error)) {
            return sendError(
                res,
                400,
                "Vehicle with this registration number already exists"
            );
        }
        return sendError(res, 500, "Internal server error");
    }
};

const deleteVehicle = async (req: Request, res: Response) => {
    try {
        const result = await vehicleServices.deleteVehicle(
            Number(req.params.vehicleId)
        );

        if (result.status === "not_found") {
            return sendError(res, 404, "Vehicle not found");
        }
        if (result.status === "has_active_bookings") {
            return sendError(
                res,
                400,
                "Cannot delete vehicle with active bookings"
            );
        }
        return sendSuccess(res, 200, "Vehicle deleted successfully");
    } catch {
        return sendError(res, 500, "Internal server error");
    }
};

export const vehicleControllers = {
    createVehicle,
    getAllVehicles,
    getVehicleById,
    updateVehicle,
    deleteVehicle,
};
