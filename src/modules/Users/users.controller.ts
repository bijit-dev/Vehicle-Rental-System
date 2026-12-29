import { Request, Response } from "express";
import { userServices, UpdateUserPayload } from "./users.service";
import { isUniqueViolation, sendError, sendSuccess } from "../../utils/response";

const getAllUsers = async (req: Request, res: Response) => {
    try {
        const users = await userServices.getAllUsers();
        return sendSuccess(res, 200, "Users retrieved successfully", users);
    } catch {
        return sendError(res, 500, "Internal server error");
    }
};

const updateUser = async (req: Request, res: Response) => {
    try {
        const loggedInUser = req.user;
        const userIdToUpdate = Number(req.params.userId);

        if (!loggedInUser) {
            return sendError(res, 401, "Unauthorized: token is missing");
        }

        if (loggedInUser.role === "customer" && loggedInUser.id !== userIdToUpdate) {
            return sendError(
                res,
                403,
                "Forbidden: you can only update your own profile"
            );
        }

        const body = req.body ?? {};
        const payload: UpdateUserPayload = {};

        if (body.name !== undefined) payload.name = String(body.name);
        if (body.phone !== undefined) payload.phone = String(body.phone);

        if (body.email !== undefined) {
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(body.email))) {
                return sendError(res, 400, "Invalid email address");
            }
            payload.email = String(body.email);
        }

        if (body.password !== undefined) {
            if (typeof body.password !== "string" || body.password.length < 6) {
                return sendError(
                    res,
                    400,
                    "Password must be at least 6 characters long"
                );
            }
            payload.password = body.password;
        }

        // Only an admin can change a user's role. A customer's role
        // in the request body is ignored, so customers cannot
        // promote themselves to admin.
        if (body.role !== undefined && loggedInUser.role === "admin") {
            if (!["admin", "customer"].includes(body.role)) {
                return sendError(
                    res,
                    400,
                    "Role must be either 'admin' or 'customer'"
                );
            }
            payload.role = String(body.role);
        }

        const user = await userServices.updateUser(userIdToUpdate, payload);
        if (!user) {
            return sendError(res, 404, "User not found");
        }
        return sendSuccess(res, 200, "User updated successfully", user);
    } catch (error) {
        if (isUniqueViolation(error)) {
            return sendError(res, 400, "User with this email already exists");
        }
        return sendError(res, 500, "Internal server error");
    }
};

const deleteUser = async (req: Request, res: Response) => {
    try {
        const result = await userServices.deleteUser(Number(req.params.userId));

        if (result.status === "not_found") {
            return sendError(res, 404, "User not found");
        }
        if (result.status === "has_active_bookings") {
            return sendError(res, 400, "Cannot delete user with active bookings");
        }
        return sendSuccess(res, 200, "User deleted successfully");
    } catch {
        return sendError(res, 500, "Internal server error");
    }
};

export const usersController = { getAllUsers, updateUser, deleteUser };
