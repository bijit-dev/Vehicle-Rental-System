import bcrypt from "bcrypt";
import { pool } from "../../config/db";
import { autoReturnExpiredBookings } from "../Bookings/bookings.service";

const USER_COLUMNS = "id, name, email, phone, role";

export interface UpdateUserPayload {
    name?: string;
    email?: string;
    password?: string;
    phone?: string;
    role?: string;
}

const getAllUsers = async () => {
    const result = await pool.query(
        `SELECT ${USER_COLUMNS} FROM users ORDER BY id`
    );
    return result.rows;
};

const updateUser = async (id: number, payload: UpdateUserPayload) => {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (payload.name !== undefined) {
        values.push(payload.name);
        fields.push(`name = $${values.length}`);
    }
    if (payload.email !== undefined) {
        values.push(payload.email.toLowerCase());
        fields.push(`email = $${values.length}`);
    }
    if (payload.password !== undefined) {
        values.push(await bcrypt.hash(payload.password, 10));
        fields.push(`password = $${values.length}`);
    }
    if (payload.phone !== undefined) {
        values.push(payload.phone);
        fields.push(`phone = $${values.length}`);
    }
    if (payload.role !== undefined) {
        values.push(payload.role);
        fields.push(`role = $${values.length}`);
    }

    if (fields.length === 0) {
        const existing = await pool.query(
            `SELECT ${USER_COLUMNS} FROM users WHERE id = $1`,
            [id]
        );
        return existing.rows[0] ?? null;
    }

    values.push(id);
    const result = await pool.query(
        `UPDATE users SET ${fields.join(", ")}
         WHERE id = $${values.length}
         RETURNING ${USER_COLUMNS}`,
        values
    );
    return result.rows[0] ?? null;
};

const deleteUser = async (id: number) => {
    await autoReturnExpiredBookings();

    const user = await pool.query(`SELECT id FROM users WHERE id = $1`, [id]);
    if (user.rows.length === 0) {
        return { status: "not_found" as const };
    }

    const activeBookings = await pool.query(
        `SELECT id FROM bookings WHERE customer_id = $1 AND status = 'active'`,
        [id]
    );
    if (activeBookings.rows.length > 0) {
        return { status: "has_active_bookings" as const };
    }

    await pool.query(`DELETE FROM users WHERE id = $1`, [id]);
    return { status: "deleted" as const };
};

export const userServices = { getAllUsers, updateUser, deleteUser };
