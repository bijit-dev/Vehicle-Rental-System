import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import config from "../config";
import { sendError } from "../utils/response";

const authMiddleware = (...roles: string[]) => {
    return (req: Request, res: Response, next: NextFunction) => {
        try {
            const authHeader = req.headers.authorization;

            if (!authHeader || !authHeader.startsWith("Bearer ")) {
                return sendError(res, 401, "Unauthorized: token is missing");
            }

            const token = authHeader.split(" ")[1] as string;
            const decoded = jwt.verify(token, config.jwtSecret as string) as {
                id: number;
                name: string;
                email: string;
                role: "admin" | "customer";
            };

            req.user = decoded;

            if (roles.length && !roles.includes(decoded.role)) {
                return sendError(
                    res,
                    403,
                    "Forbidden: you do not have permission to perform this action"
                );
            }

            next();
        } catch {
            return sendError(res, 401, "Unauthorized: invalid or expired token");
        }
    };
};

export default authMiddleware;
