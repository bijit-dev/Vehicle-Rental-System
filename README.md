# 🚗 Vehicle Rental System

**Live Demo:** https://b6-a2-one.vercel.app/

**API Base URL:** `https://b6-a2-one.vercel.app/api/v1`

A backend API for a vehicle rental management system with secure
authentication, role-based access control (admin and customer), vehicle
inventory management, and a booking system with automatic price
calculation and vehicle availability handling.

---

## 🔥 Features

### 🔐 Authentication & Authorization
- User registration and login with JWT (`Authorization: Bearer <token>`)
- Passwords hashed with bcrypt before storage
- Role-based access control: `admin` and `customer`
- Protected routes return `401` (missing/invalid token) or `403` (insufficient permission)

### 🚗 Vehicle Management
- Admin can add, update (partial updates supported), and delete vehicles
- Public vehicle browsing (list and single vehicle)
- A vehicle cannot be deleted while it has active bookings
- Availability status (`available` / `booked`) updates automatically

### 👥 User Management
- Admin can view all users and delete users with no active bookings
- Admin can update any user's details and role
- Customer can update only their own profile (and cannot change their role)
- Password hashes are never returned in API responses

### 📅 Booking System
- Customer or admin can create a booking; a customer can only book for themselves
- Total price is calculated automatically: `daily_rent_price × number of days`
- Vehicle status becomes `booked` when a booking is created
- Admin sees all bookings, customer sees only their own
- Customer can cancel their own booking before the rent start date
- Admin can mark a booking as `returned`, making the vehicle `available` again
- Auto-return: bookings whose rent period has ended are automatically
  marked `returned` and their vehicles become `available`

---

## 🛠️ Technology Stack

- **Node.js** + **TypeScript**
- **Express.js** (web framework)
- **PostgreSQL** (database, `pg` driver)
- **bcrypt** (password hashing)
- **jsonwebtoken** (JWT authentication)
- **Vercel** (deployment)

---

## 🏗️ Project Structure

```
src/
├── config/
│   ├── db.ts              # PostgreSQL pool and table initialization
│   └── index.ts           # Environment variables configuration
├── middleware/
│   └── auth.ts            # JWT authentication and role authorization
├── modules/
│   ├── auth/              # Signup and signin
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   └── auth.route.ts
│   ├── Users/             # User management
│   │   ├── users.controller.ts
│   │   ├── users.service.ts
│   │   └── user.route.ts
│   ├── Vehicles/          # Vehicle management
│   │   ├── vehicles.controlleer.ts
│   │   ├── vehicles.service.ts
│   │   └── vehicles.route.ts
│   └── Bookings/          # Booking management
│       ├── bookings.controlleer.ts
│       ├── bookings.service.ts
│       └── bookings.route.ts
├── types/
│   └── express/index.d.ts # Express request user typing
├── utils/
│   └── response.ts        # Standard success/error response helpers
├── app.ts                 # Express app and route registration
└── server.ts              # Server entry point
```

---

## ⚙️ Setup & Installation

### 1. Clone the repository

```bash
git clone https://github.com/bijit-dev/Vehicle-Rental-System.git
cd Vehicle-Rental-System
```

### 2. Install dependencies

```bash
npm install
```

### 3. Environment variables

Create a `.env` file in the project root (see `.env.example`):

```env
PORT=5000
CONNECTION_STR=postgresql://user:password@host:5432/database
JWT_SECRET=your_jwt_secret
```

The required database tables (`users`, `vehicles`, `bookings`) are
created automatically when the server starts.

### 4. Run the project

Development (with auto-restart):

```bash
npm run dev
```

Production:

```bash
npm run build
npm start
```

The API will be available at `http://localhost:5000/api/v1`.

---

## 🌐 API Endpoints

### Authentication

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/v1/auth/signup` | Public | Register a new user account |
| POST | `/api/v1/auth/signin` | Public | Login and receive a JWT token |

### Vehicles

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/v1/vehicles` | Admin only | Add a new vehicle |
| GET | `/api/v1/vehicles` | Public | View all vehicles |
| GET | `/api/v1/vehicles/:vehicleId` | Public | View a specific vehicle |
| PUT | `/api/v1/vehicles/:vehicleId` | Admin only | Update vehicle details |
| DELETE | `/api/v1/vehicles/:vehicleId` | Admin only | Delete a vehicle with no active bookings |

### Users

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/v1/users` | Admin only | View all users |
| PUT | `/api/v1/users/:userId` | Admin or own profile | Update a user |
| DELETE | `/api/v1/users/:userId` | Admin only | Delete a user with no active bookings |

### Bookings

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/v1/bookings` | Customer or admin | Create a booking |
| GET | `/api/v1/bookings` | Role-based | Admin: all bookings, customer: own bookings |
| PUT | `/api/v1/bookings/:bookingId` | Role-based | Customer: cancel (before start date), admin: mark returned |

All responses follow the standard format:

```json
{
  "success": true,
  "message": "Operation description",
  "data": {}
}
```

---

## 🙌 Contributing

Pull requests are welcome! Feel free to submit issues or feature suggestions.
