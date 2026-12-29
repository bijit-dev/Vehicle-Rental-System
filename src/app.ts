import express, { Request, Response } from "express";
import { authRoute } from "./modules/auth/auth.route";
import { usersRoute } from "./modules/Users/user.route";
import { vehiclesRoute } from "./modules/Vehicles/vehicles.route";
import { bookingRoute } from "./modules/Bookings/bookings.route";
import { sendError } from "./utils/response";

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (req: Request, res: Response) => {
    res.status(200).json({
        success: true,
        message: "Vehicle Rental System API is running",
    });
});

app.use("/api/v1/auth", authRoute);
app.use("/api/v1/users", usersRoute);
app.use("/api/v1/vehicles", vehiclesRoute);
app.use("/api/v1/bookings", bookingRoute);

app.use((req: Request, res: Response) => {
    sendError(res, 404, "Route not found");
});

export default app;
