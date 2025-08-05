# Bus Management System

A simple Express.js API for managing bus routes, trips, and users. Students can register, drivers can manage trips, and admins can manage routes and bus stops.

## Features

- **Student Registration & Login**: Students can register and log in to view trips and manage profiles
- **Driver/Admin Login**: Drivers and admins can log in to access their respective functionalities
- **Route Management**: Admins can create and manage bus routes with start/end stops
- **Bus Stop Management**: Admins can add and manage bus stop locations
- **Trip Management**: Drivers can create immediate or scheduled trips
- **Trip Status Updates**: Drivers can update trip status with 5 standard options (Delayed, At Start Stop, En Route, At End Stop, Returning)
- **Student Trip Viewing**: Students can view all active trips, routes, and trip history
- **Profile Management**: Students can update their profile information and change passwords
- **Round Trip Support**: Routes can be configured as round trips

## Tech Stack

- Node.js with Express.js
- PostgreSQL database
- Prisma ORM
- JWT for authentication
- bcryptjs for password hashing

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Configuration

Create a `.env` file in the root directory with the following variables:

```env
# Database
DATABASE_URL="postgresql://username:password@localhost:5432/busapp?schema=public"

# JWT Secret
JWT_SECRET="your-super-secret-jwt-key-change-this-in-production"

# Port (optional)
PORT=3000
```

**Important**: Replace the database credentials with your actual PostgreSQL credentials.

### 3. Database Setup

Generate Prisma client and push the schema to your database:

```bash
npm run db:generate
npm run db:push
```

### 4. Create Initial Admin User

You'll need to manually create an admin user in your database or modify the registration endpoint temporarily to create an admin. Here's a SQL command to create an admin user (replace with your actual values):

```sql
INSERT INTO users (id, email, "firstName", "lastName", password, role, "createdAt", "updatedAt") 
VALUES (
  'admin-id-123', 
  'admin@busapp.com', 
  'Admin', 
  'User', 
  '$2a$10$yourHashedPasswordHere', 
  'ADMIN', 
  NOW(), 
  NOW()
);
```

### 5. Start the Server

```bash
# Development mode
npm run dev

# Production mode
npm start
```

The server will start on `http://localhost:3000`

## API Endpoints

### Authentication Routes

#### Student Registration
```http
POST /api/auth/register
Content-Type: application/json

{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "password": "password123"
}
```

#### Login (Student/Driver/Admin)
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "student@example.com",
  "password": "password123"
}
```

### Admin Routes
*All admin routes require authentication and ADMIN role*

#### Bus Stop Management
```http
# Get all bus stops
GET /api/admin/bus-stops

# Create bus stop
POST /api/admin/bus-stops
{
  "name": "Lefke Central",
  "location": "Lefke, TRNC"
}

# Update bus stop
PUT /api/admin/bus-stops/:id
{
  "name": "Updated Name",
  "location": "Updated Location"
}

# Delete bus stop
DELETE /api/admin/bus-stops/:id
```

#### Route Management
```http
# Get all routes
GET /api/admin/routes

# Create route
POST /api/admin/routes
{
  "startStopId": "bus-stop-id-1",
  "endStopId": "bus-stop-id-2",
  "isRoundTrip": false
}

# Update route
PUT /api/admin/routes/:id
{
  "startStopId": "new-start-stop-id",
  "endStopId": "new-end-stop-id",
  "isRoundTrip": true,
  "active": true
}

# Delete route
DELETE /api/admin/routes/:id
```

### Driver Routes
*All driver routes require authentication and DRIVER or ADMIN role*

#### View Routes
```http
# Get all available routes
GET /api/driver/routes
```

#### Trip Management
```http
# Get driver's trips
GET /api/driver/trips
GET /api/driver/trips?status=SCHEDULED

# Create immediate trip (starts now)
POST /api/driver/trips
{
  "routeId": "route-id-123"
}

# Create scheduled trip
POST /api/driver/trips
{
  "routeId": "route-id-123",
  "departureTime": "2024-01-15T10:30:00Z",
  "isScheduled": true
}

# Update trip status (5 standard updates)
PATCH /api/driver/trips/:id/status
{
  "status": "DELAYED"  // Options: DELAYED, AT_START_STOP, EN_ROUTE, AT_END_STOP, RETURNING
}

# Start a scheduled trip
PATCH /api/driver/trips/:id/start

# Complete a trip
PATCH /api/driver/trips/:id/complete

# Cancel a trip
PATCH /api/driver/trips/:id/cancel

# Get trip details
GET /api/driver/trips/:id
```

### Student Routes
*All student routes require authentication and STUDENT role*

#### View Trips and Routes
```http
# Get all active trips (available for students to see)
GET /api/student/trips
GET /api/student/trips?status=SCHEDULED
GET /api/student/trips?routeId=route-id-123

# Get specific trip details
GET /api/student/trips/:id

# Get all available routes
GET /api/student/routes

# Get trip history (completed trips)
GET /api/student/trips/history
```

#### Profile Management
```http
# Get current user profile
GET /api/student/profile

# Update profile information
PUT /api/student/profile
{
  "firstName": "Updated First Name",
  "lastName": "Updated Last Name",
  "email": "newemail@example.com"
}

# Change password
PATCH /api/student/profile/password
{
  "currentPassword": "oldpassword123",
  "newPassword": "newpassword456"
}
```

## Authentication

All protected routes require a JWT token in the Authorization header:

```http
Authorization: Bearer <your-jwt-token>
```

## Database Schema

### User Roles
- `STUDENT`: Can register and potentially book trips (future feature)
- `DRIVER`: Can manage trips and view routes
- `ADMIN`: Full access to manage bus stops, routes, and view all data

### Trip Statuses
- `SCHEDULED`: Trip is planned for future
- `IN_PROGRESS`: Trip is currently active
- `DELAYED`: Trip is running behind schedule
- `AT_START_STOP`: Driver is waiting at the starting bus stop
- `EN_ROUTE`: Bus is traveling between stops
- `AT_END_STOP`: Bus has reached the destination stop
- `RETURNING`: Bus is on return journey (for round trips)
- `COMPLETED`: Trip has finished
- `CANCELLED`: Trip was cancelled

## Example Usage Flow

1. **Admin Setup**:
   - Create bus stops (Lefke, Guzelyurt, etc.)
   - Create routes (Lefke → Guzelyurt, with round trip option)

2. **Driver Operations**:
   - Login to get access token
   - View available routes
   - Create immediate trip or schedule future trip
   - Start/complete/cancel trips as needed

3. **Student Operations**:
   - Register for an account
   - Login to access student features
   - View all available trips and routes
   - View specific trip details and track status
   - Update profile information and change password
   - View trip history

## Development

### Database Management
```bash
# View database in Prisma Studio
npm run db:studio

# Reset database (recreate all tables)
npm run db:push --force-reset
```

### Project Structure
```
busback/
├── prisma/
│   └── schema.prisma
├── middleware/
│   └── auth.js
├── routes/
│   ├── auth.js
│   ├── admin.js
│   ├── driver.js
│   └── student.js
├── scripts/
│   └── create-admin.js
├── index.js
├── package.json
├── .gitignore
└── README.md
```

## Security Notes

- Change the `JWT_SECRET` in production
- Use environment variables for sensitive data
- Implement rate limiting for production use
- Add input validation middleware
- Use HTTPS in production 