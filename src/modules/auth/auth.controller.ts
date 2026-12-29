import { Request, Response } from "express";
import { authService } from "./auth.service";
import { isUniqueViolation, sendError, sendSuccess } from "../../utils/response";

const signup = async (req: Request, res: Response) => {
    try {
        const { name, email, password, phone, role } = req.body ?? {};

        if (!name || !email || !password || !phone || !role) {
            return sendError(
                res,
                400,
                "Name, email, password, phone and role are required"
            );
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email))) {
            return sendError(res, 400, "Invalid email address");
        }

        if (typeof password !== "string" || password.length < 6) {
            return sendError(
                res,
                400,
                "Password must be at least 6 characters long"
            );
        }

        if (!["admin", "customer"].includes(role)) {
            return sendError(res, 400, "Role must be either 'admin' or 'customer'");
        }

        const user = await authService.signup({
            name: String(name),
            email: String(email),
            password,
            phone: String(phone),
            role,
        });

        return sendSuccess(res, 201, "User registered successfully", user);
    } catch (error) {
        if (isUniqueViolation(error)) {
            return sendError(res, 400, "User with this email already exists");
        }
        return sendError(res, 500, "Internal server error");
    }
};

const signin = async (req: Request, res: Response) => {
    try {
        const { email, password } = req.body ?? {};

        if (!email || !password) {
            return sendError(res, 400, "Email and password are required");
        }

        const result = await authService.signin(String(email), String(password));

        if (!result) {
            return sendError(res, 401, "Invalid email or password");
        }

        return sendSuccess(res, 200, "Login successful", result);
    } catch {
        return sendError(res, 500, "Internal server error");
    }
};

export const authController = { signup, signin };
