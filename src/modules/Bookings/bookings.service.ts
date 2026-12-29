import { pool } from "../../config/db";

const BOOKING_COLUMNS = `
    id,
    customer_id,
    vehicle_id,
    TO_CHAR(rent_start_date, 'YYYY-MM-DD') AS rent_start_date,
    TO_CHAR(rent_end_date, 'YYYY-MM-DD') AS rent_end_date,
    total_price,
    status
`;

/**
 * Auto-return: bookings whose rent period has ended are marked
 * "returned" and their vehicles become "available" again.
 */
export const autoReturnExpiredBookings = async () => {
    const expired = await pool.query(
        `UPDATE bookings
         SET status = 'returned'
         WHERE status = 'active' AND rent_end_date::date < CURRENT_DATE
         RETURNING vehicle_id`
    );

    for (const row of expired.rows) {
        await pool.query(
            `UPDATE vehicles
             SET availability_status = 'available'
             WHERE id = $1
               AND NOT EXISTS (
                   SELECT 1 FROM bookings
                   WHERE vehicle_id = $1 AND status = 'active'
               )`,
            [row.vehicle_id]
        );
    }
};

export interface CreateBookingPayload {
    customer_id: number;
    vehicle_id: number;
    rent_start_date: string;
    rent_end_date: string;
}

const createBooking = async (payload: CreateBookingPayload) => {
    await autoReturnExpiredBookings();

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const customer = await client.query(
            `SELECT id FROM users WHERE id = $1`,
            [payload.customer_id]
        );
        if (customer.rows.length === 0) {
            await client.query("ROLLBACK");
            return { status: "customer_not_found" as const };
        }

        // Lock the vehicle row so two simultaneous requests
        // cannot book the same vehicle.
        const vehicleResult = await client.query(
            `SELECT id, vehicle_name, daily_rent_price, availability_status
             FROM vehicles WHERE id = $1 FOR UPDATE`,
            [payload.vehicle_id]
        );
        if (vehicleResult.rows.length === 0) {
            await client.query("ROLLBACK");
            return { status: "vehicle_not_found" as const };
        }

        const vehicle = vehicleResult.rows[0];
        if (vehicle.availability_status !== "available") {
            await client.query("ROLLBACK");
            return { status: "vehicle_not_available" as const };
        }

        const startDate = new Date(payload.rent_start_date);
        const endDate = new Date(payload.rent_end_date);
        const numberOfDays = Math.ceil(
            (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)
        );
        const totalPrice = vehicle.daily_rent_price * numberOfDays;

        const bookingResult = await client.query(
            `INSERT INTO bookings
                (customer_id, vehicle_id, rent_start_date, rent_end_date, total_price, status)
             VALUES ($1, $2, $3, $4, $5, 'active')
             RETURNING ${BOOKING_COLUMNS}`,
            [
                payload.customer_id,
                payload.vehicle_id,
                payload.rent_start_date,
                payload.rent_end_date,
                totalPrice,
            ]
        );

        await client.query(
            `UPDATE vehicles SET availability_status = 'booked' WHERE id = $1`,
            [payload.vehicle_id]
        );

        await client.query("COMMIT");

        return {
            status: "created" as const,
            data: {
                ...bookingResult.rows[0],
                vehicle: {
                    vehicle_name: vehicle.vehicle_name,
                    daily_rent_price: vehicle.daily_rent_price,
                },
            },
        };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const getBookings = async (user: { id: number; role: "admin" | "customer" }) => {
    await autoReturnExpiredBookings();

    if (user.role === "admin") {
        const result = await pool.query(`
            SELECT
                b.id,
                b.customer_id,
                b.vehicle_id,
                TO_CHAR(b.rent_start_date, 'YYYY-MM-DD') AS rent_start_date,
                TO_CHAR(b.rent_end_date, 'YYYY-MM-DD') AS rent_end_date,
                b.total_price,
                b.status,
                json_build_object(
                    'name', u.name,
                    'email', u.email
                ) AS customer,
                json_build_object(
                    'vehicle_name', v.vehicle_name,
                    'registration_number', v.registration_number
                ) AS vehicle
            FROM bookings b
            JOIN users u ON u.id = b.customer_id
            JOIN vehicles v ON v.id = b.vehicle_id
            ORDER BY b.id
        `);
        return result.rows;
    }

    const result = await pool.query(
        `
        SELECT
            b.id,
            b.vehicle_id,
            TO_CHAR(b.rent_start_date, 'YYYY-MM-DD') AS rent_start_date,
            TO_CHAR(b.rent_end_date, 'YYYY-MM-DD') AS rent_end_date,
            b.total_price,
            b.status,
            json_build_object(
                'vehicle_name', v.vehicle_name,
                'registration_number', v.registration_number,
                'type', v.type
            ) AS vehicle
        FROM bookings b
        JOIN vehicles v ON v.id = b.vehicle_id
        WHERE b.customer_id = $1
        ORDER BY b.id
        `,
        [user.id]
    );
    return result.rows;
};

const updateBooking = async (
    bookingId: number,
    user: { id: number; role: "admin" | "customer" },
    status: string
) => {
    await autoReturnExpiredBookings();

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const bookingResult = await client.query(
            `SELECT * FROM bookings WHERE id = $1 FOR UPDATE`,
            [bookingId]
        );
        if (bookingResult.rows.length === 0) {
            await client.query("ROLLBACK");
            return { status: "not_found" as const };
        }

        const booking = bookingResult.rows[0];

        if (user.role === "customer") {
            if (booking.customer_id !== user.id) {
                await client.query("ROLLBACK");
                return { status: "forbidden" as const };
            }
            if (status !== "cancelled") {
                await client.query("ROLLBACK");
                return { status: "forbidden" as const };
            }
            if (booking.status !== "active") {
                await client.query("ROLLBACK");
                return { status: "not_active" as const, currentStatus: booking.status };
            }
            // Customers can only cancel before the rent start date.
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const startDate = new Date(booking.rent_start_date);
            startDate.setHours(0, 0, 0, 0);
            if (today >= startDate) {
                await client.query("ROLLBACK");
                return { status: "already_started" as const };
            }
        }

        if (user.role === "admin") {
            if (status !== "returned") {
                await client.query("ROLLBACK");
                return { status: "forbidden" as const };
            }
            if (booking.status !== "active") {
                await client.query("ROLLBACK");
                return { status: "not_active" as const, currentStatus: booking.status };
            }
        }

        const updated = await client.query(
            `UPDATE bookings SET status = $1 WHERE id = $2
             RETURNING ${BOOKING_COLUMNS}`,
            [status, bookingId]
        );

        await client.query(
            `UPDATE vehicles
             SET availability_status = 'available'
             WHERE id = $1
               AND NOT EXISTS (
                   SELECT 1 FROM bookings
                   WHERE vehicle_id = $1 AND status = 'active'
               )`,
            [booking.vehicle_id]
        );

        await client.query("COMMIT");

        if (status === "returned") {
            return {
                status: "returned" as const,
                data: {
                    ...updated.rows[0],
                    vehicle: { availability_status: "available" },
                },
            };
        }

        return { status: "cancelled" as const, data: updated.rows[0] };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const bookingService = { createBooking, getBookings, updateBooking };
