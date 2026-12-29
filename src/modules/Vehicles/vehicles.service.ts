import { pool } from "../../config/db";
import { autoReturnExpiredBookings } from "../Bookings/bookings.service";

const VEHICLE_COLUMNS =
    "id, vehicle_name, type, registration_number, daily_rent_price, availability_status";

export interface VehiclePayload {
    vehicle_name?: string | undefined;
    type?: string | undefined;
    registration_number?: string | undefined;
    daily_rent_price?: number | undefined;
    availability_status?: string | undefined;
}

const createVehicle = async (payload: Required<VehiclePayload>) => {
    const result = await pool.query(
        `INSERT INTO vehicles
            (vehicle_name, type, registration_number, daily_rent_price, availability_status)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${VEHICLE_COLUMNS}`,
        [
            payload.vehicle_name,
            payload.type,
            payload.registration_number,
            payload.daily_rent_price,
            payload.availability_status,
        ]
    );
    return result.rows[0];
};

const getAllVehicles = async () => {
    await autoReturnExpiredBookings();
    const result = await pool.query(
        `SELECT ${VEHICLE_COLUMNS} FROM vehicles ORDER BY id`
    );
    return result.rows;
};

const getVehicleById = async (id: number) => {
    await autoReturnExpiredBookings();
    const result = await pool.query(
        `SELECT ${VEHICLE_COLUMNS} FROM vehicles WHERE id = $1`,
        [id]
    );
    return result.rows[0] ?? null;
};

const updateVehicle = async (id: number, payload: VehiclePayload) => {
    const fields: string[] = [];
    const values: unknown[] = [];

    const allowed: (keyof VehiclePayload)[] = [
        "vehicle_name",
        "type",
        "registration_number",
        "daily_rent_price",
        "availability_status",
    ];

    for (const key of allowed) {
        if (payload[key] !== undefined) {
            values.push(payload[key]);
            fields.push(`${key} = $${values.length}`);
        }
    }

    if (fields.length === 0) {
        return getVehicleById(id);
    }

    values.push(id);
    const result = await pool.query(
        `UPDATE vehicles SET ${fields.join(", ")}
         WHERE id = $${values.length}
         RETURNING ${VEHICLE_COLUMNS}`,
        values
    );
    return result.rows[0] ?? null;
};

const deleteVehicle = async (id: number) => {
    await autoReturnExpiredBookings();

    const vehicle = await pool.query(`SELECT id FROM vehicles WHERE id = $1`, [id]);
    if (vehicle.rows.length === 0) {
        return { status: "not_found" as const };
    }

    const activeBookings = await pool.query(
        `SELECT id FROM bookings WHERE vehicle_id = $1 AND status = 'active'`,
        [id]
    );
    if (activeBookings.rows.length > 0) {
        return { status: "has_active_bookings" as const };
    }

    await pool.query(`DELETE FROM vehicles WHERE id = $1`, [id]);
    return { status: "deleted" as const };
};

export const vehicleServices = {
    createVehicle,
    getAllVehicles,
    getVehicleById,
    updateVehicle,
    deleteVehicle,
};
