import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../../config/db";
import config from "../../config";

export interface SignupPayload {
    name: string;
    email: string;
    password: string;
    phone: string;
    role: "admin" | "customer";
}

const signup = async (payload: SignupPayload) => {
    const hashedPassword = await bcrypt.hash(payload.password, 10);
    const result = await pool.query(
        `INSERT INTO users (name, email, password, phone, role)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, name, email, phone, role`,
        [
            payload.name,
            payload.email.toLowerCase(),
            hashedPassword,
            payload.phone,
            payload.role,
        ]
    );
    return result.rows[0];
};

const signin = async (email: string, password: string) => {
    const result = await pool.query(`SELECT * FROM users WHERE email = $1`, [
        email.toLowerCase(),
    ]);

    if (result.rows.length === 0) {
        return null;
    }

    const user = result.rows[0];
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
        return null;
    }

    const token = jwt.sign(
        { id: user.id, name: user.name, email: user.email, role: user.role },
        config.jwtSecret as string,
        { expiresIn: "2d" }
    );

    return {
        token,
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: user.role,
        },
    };
};

export const authService = { signup, signin };
