# Campus Lost and Found Portal

A full-stack web application built for **Sai University** (Web Technology and Internet Programming — Individual Project) using **HTML5, CSS3, ES6+ JavaScript Modules, Node.js, Express.js, and MongoDB**.

## Features Implemented

### Core Functional Requirements
1. **Home Page (`index.html`)**: Responsive campus listings interface displaying recently reported items, summary counts, keyword search, and multi-criteria filtering.
2. **User Authentication (`login.html`, `register.html`)**: Secure registration, login, logout, password hashing (`bcryptjs`), and JWT-protected API routes and dashboard pages.
3. **Lost & Found Reports (`report.html`)**: Validated forms to submit item title, listing type (`lost` / `found`), category, campus building, specific location, incident date, description, and optional image upload (`multer`) or image URL.
4. **Search, Filters & Date Sorting**: Search by keyword across title, description, and location; filter by listing type, category, campus building, and status; sort by newest/oldest reported or incident date.
5. **Claim Management (`item.html`)**: View item details, submit claims with identifying proof and contact details, and allow item reporters or admins to approve/reject claims with automatic status updates.
6. **User Dashboard (`dashboard.html`)**: Manage personal listings (edit, mark resolved, delete), review incoming claims, track submitted claims (including withdrawing pending claims), update profile details, and manage notifications.
7. **Admin Dashboard (`admin.html`)**: Role-protected admin panel with summary statistics, category/building/status charts, full listing moderation, claim approval/rejection, and user directory.

### Additional Features (Section 5)
- **Campus-Building Filters & Date Sorting** across all listings.
- **Duplicate & Potential Match Alerts** while typing a new lost/found report (`/api/items/check-duplicates`).
- **In-App Notifications** for incoming claims, claim status decisions, and potential cross-matches (`/api/notifications`).
- **Admin Analytics Charts** rendered cleanly with responsive bars and SVG donut visualization.
- **12 Seeded Sample Item Records** across Sai University buildings (`seed/seedData.js`).

---

## Technology Stack

- **Frontend**: Semantic HTML5, Responsive CSS3 (Grid & Flexbox), Vanilla JavaScript ES6+ Modules, Fetch API (`async/await`)
- **Backend**: Node.js, Express.js, Helmet, CORS, Express Rate Limit, Multer
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT (`jsonwebtoken`) + `bcryptjs`
- **API Testing**: Postman Collection (`postman/Campus_Lost_Found_API.postman_collection.json`) + Node built-in test runner (`tests/api.test.js`)

---

## Project Structure

```text
web_tech_project/
├── config/
│   └── db.js                   # MongoDB connection helper
├── middleware/
│   ├── auth.js                 # JWT protect, optionalAuth, authorizeRoles
│   ├── errorHandler.js         # AppError, 404, centralized error handler
│   └── upload.js               # Multer image upload configuration
├── models/
│   ├── Claim.js                # Claim schema
│   ├── Item.js                 # Lost/Found Item schema + categories/buildings
│   ├── Notification.js         # User notification schema
│   └── User.js                 # User schema with bcrypt password hashing
├── postman/
│   └── Campus_Lost_Found_API.postman_collection.json
├── public/
│   ├── css/styles.css          # Responsive stylesheet
│   ├── js/                     # Modular ES6+ frontend scripts
│   ├── index.html              # Home / Browse page
│   ├── login.html              # Login page
│   ├── register.html           # Registration page
│   ├── report.html             # Report / Edit item page
│   ├── item.html               # Item detail & claim workflow page
│   ├── dashboard.html          # Student dashboard
│   └── admin.html              # Admin dashboard & charts
├── routes/
│   ├── adminRoutes.js          # Admin stats, claims, users, status moderation
│   ├── authRoutes.js           # Register, login, logout, profile
│   ├── claimRoutes.js          # Create, list, approve/reject/withdraw claims
│   ├── itemRoutes.js           # CRUD, search/filter/sort, duplicate check
│   └── notificationRoutes.js   # Fetch & mark notifications read
├── seed/
│   └── seedData.js             # Seeds 3 users, 12 items, 3 claims, 2 alerts
├── tests/
│   └── api.test.js             # Automated HTTP smoke tests
├── uploads/                    # Uploaded item photos
├── .env.example                # Environment variables template
├── .gitignore
├── app.js                      # Express app factory
├── package.json
└── server.js                   # Entry point
```

---

## Setup & Running Locally

### 1. Prerequisites
- **Node.js** v18+ (tested on Node v24)
- **MongoDB** (Local MongoDB Community Server or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster)

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and update `MONGODB_URI` and `JWT_SECRET`:
```bash
cp .env.example .env
```
Example `.env`:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/campus_lost_found
JWT_SECRET=your_secure_random_jwt_secret
JWT_EXPIRES_IN=7d
CORS_ORIGIN=*
```

### 4. Seed Sample Data (12 Items + Demo Users)
```bash
npm run seed
```
Demo accounts created by the seed script:
- **Admin**: `admin@saiuniversity.edu.in` / `AdminPassword@123`
- **Student 1**: `aarav.sharma@saiuniversity.edu.in` / `StudentPassword@123`
- **Student 2**: `diya.nair@saiuniversity.edu.in` / `StudentPassword@123`

### 5. Start the Application
```bash
npm run dev
```
Open `http://localhost:5000` in your browser.

---

## REST API Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | API health check |
| `POST` | `/api/auth/register` | Public | Register a student account |
| `POST` | `/api/auth/login` | Public | Authenticate user & issue JWT |
| `POST` | `/api/auth/logout` | Public | Logout confirmation |
| `GET` | `/api/auth/me` | Protected | Get logged-in user profile |
| `PATCH` | `/api/auth/me` | Protected | Update profile details |
| `GET` | `/api/items/meta` | Public | Fetch category & building enums |
| `GET` | `/api/items/check-duplicates` | Public | Find potential matches/duplicates |
| `GET` | `/api/items` | Public | Search, filter, sort, and paginate items |
| `GET` | `/api/items/mine` | Protected | List items reported by current user |
| `GET` | `/api/items/:id` | Public/Opt | View item details (+ claims if owner/admin) |
| `POST` | `/api/items` | Protected | Report a lost or found item |
| `PUT` | `/api/items/:id` | Owner/Admin | Update an item report |
| `DELETE` | `/api/items/:id` | Owner/Admin | Delete an item report |
| `POST` | `/api/claims` | Protected | Submit a claim on an item |
| `GET` | `/api/claims/mine` | Protected | View claims submitted by current user |
| `GET` | `/api/claims/received` | Protected | View claims received on user's items |
| `PATCH` | `/api/claims/:id/status` | Owner/Admin/Claimant | Approve, reject, or withdraw a claim |
| `GET` | `/api/notifications` | Protected | Fetch user notifications |
| `PATCH` | `/api/notifications/read-all` | Protected | Mark all notifications as read |
| `GET` | `/api/admin/stats` | Admin | Dashboard counts & chart breakdowns |
| `GET` | `/api/admin/claims` | Admin | View all claims across campus |
| `GET` | `/api/admin/users` | Admin | List registered users |
| `PATCH` | `/api/admin/items/:id/status` | Admin | Update any item's status |

---

## Testing

### Postman Collection (12 Test Cases)
1. Start the server (`npm start`) with a seeded database (`npm run seed`).
2. Import `postman/Campus_Lost_Found_API.postman_collection.json` into **Postman**.
3. Run the collection using **Collection Runner** to execute all 12 test cases covering successful requests, validation errors (`400`), unauthorized access (`401`), forbidden admin access (`403`), CRUD updates, and claim approvals.

### Automated Smoke Tests
```bash
npm test
```

---

## Deployment Guide (Render + MongoDB Atlas)

1. Create a free cluster in **MongoDB Atlas**, add a database user, allow network access (`0.0.0.0/0`), and copy the connection string.
2. Push this repository to **GitHub**.
3. Create a **Web Service** on **Render** (or Railway):
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Environment Variables**: `MONGODB_URI`, `JWT_SECRET`, `NODE_ENV=production`
4. Run `npm run seed` once against your Atlas `MONGODB_URI` to populate the initial 12 sample records.
