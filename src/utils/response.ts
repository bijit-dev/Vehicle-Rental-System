import { Response } from "express";

export const sendSuccess = (
    res: Response,
    statusCode: number,
    message: string,
    data?: unknown
) => {
    const body: Record<string, unknown> = { success: true, message };
    if (data !== undefined) {
        body.data = data;
    }
    return res.status(statusCode).json(body);
};

export const sendError = (res: Response, statusCode: number, message: string) => {
    return res.status(statusCode).json({
        success: false,
        message,
        errors: message,
    });
};

export const isUniqueViolation = (error: unknown): boolean => {
    return (
        typeof error === "object" &&
        error !== null &&
        (error as { code?: string }).code === "23505"
    );
};
