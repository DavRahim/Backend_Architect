# EventHive API

একটি ইভেন্ট ম্যানেজমেন্ট ও টিকিট বুকিং REST API। Organizer ইভেন্ট তৈরি ও পরিচালনা করতে পারে, আর Attendee ইভেন্ট দেখে টিকিট বুক বা ক্যানসেল করতে পারে।

- **Live URL:**
- **API Base URL:** ``
- **Interview Video:**

---

## Table of Contents

1. [Features](#features)
2. [Tech Stack](#tech-stack)
3. [Setup Instructions](#setup-instructions)
4. [Environment Variables](#environment-variables)
5. [Database Schema](#database-schema)
6. [Authentication](#authentication)
7. [API Documentation](#api-documentation)
8. [Error Response Format](#error-response-format)
9. [Business Rules](#business-rules)

---

## Features

- JWT ভিত্তিক Authentication ও Role-based Authorization (`attendee`, `organizer`)
- Event তৈরি, দেখা, সার্চ ও আপডেট (শুধু মালিক organizer)
- ইভেন্টের টিকিট বুকিং ও ক্যানসেল
- Transaction ও row-level lock (`FOR UPDATE`) দিয়ে overbooking প্রতিরোধ
- সিট অ্যাডজাস্টমেন্ট: `total_seats` বদলালে `available_seats` স্বয়ংক্রিয়ভাবে হিসাব হয়
- Centralized error handling (`AppError` + global error handler)

## Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Language:** TypeScript
- **Database:** PostgreSQL (`pg`)
- **Auth:** JSON Web Token (`jsonwebtoken`), `bcrypt`

---

## Setup Instructions

### Prerequisites

- Node.js (v18 বা তার উপরে)
- PostgreSQL ডাটাবেস

### Installation

```bash
# 1. রিপোজিটরি ক্লোন করুন
git clone https://github.com/DavRahim/Backend_Architect/tree/master/Assignment_2
cd Assignment_2

# 2. ডিপেন্ডেন্সি ইনস্টল করুন
npm install

# 3. .env ফাইল তৈরি করুন
cp .env.example .env
# এরপর .env ফাইলে নিজের মান বসান

# 4. ডেভেলপমেন্ট সার্ভার চালান
npm run dev
```

### Production Build

```bash
npm run build
npm start
```

> টেবিলগুলো সার্ভার চালু হওয়ার সময় `CREATE TABLE IF NOT EXISTS` দিয়ে স্বয়ংক্রিয়ভাবে তৈরি হয়।

---

## Environment Variables

প্রজেক্টের রুটে `.env` ফাইল বানিয়ে নিচের ভ্যারিয়েবলগুলো সেট করুন।

**`.env.example`**

```env
PORT=5000
DATABASE_URL=postgresql://username:password@localhost:5432/eventhive
JWT_SECRET=your_super_secret_key
JWT_EXPIRES_IN=7d
```

| Variable         | Description                     |
| ---------------- | ------------------------------- |
| `PORT`           | সার্ভার যে পোর্টে চলবে          |
| `DATABASE_URL`   | PostgreSQL কানেকশন স্ট্রিং      |
| `JWT_SECRET`     | JWT সাইন ও যাচাই করার গোপন চাবি |
| `JWT_EXPIRES_IN` | টোকেনের মেয়াদ (যেমন `7d`)      |

---

## Database Schema

### users

| Field      | Type      | Notes                    |
| ---------- | --------- | ------------------------ |
| id         | SERIAL    | Primary Key              |
| name       | VARCHAR   | Required                 |
| email      | VARCHAR   | Required, Unique         |
| password   | VARCHAR   | Required (hashed)        |
| role       | VARCHAR   | `attendee` / `organizer` |
| created_at | TIMESTAMP | Auto                     |
| updated_at | TIMESTAMP | Auto                     |

### events

| Field           | Type          | Notes                                 |
| --------------- | ------------- | ------------------------------------- |
| id              | SERIAL        | Primary Key                           |
| title           | VARCHAR(255)  | Required                              |
| description     | TEXT          | Required                              |
| category        | VARCHAR(100)  | Required (যেমন tech, music, workshop) |
| date            | TIMESTAMP     | Required                              |
| location        | VARCHAR(255)  | Required                              |
| total_seats     | INT           | Required, `> 0`                       |
| available_seats | INT           | `>= 0` এবং `<= total_seats`           |
| price           | NUMERIC(10,2) | Required, `>= 0`                      |
| organizer_id    | INT           | Foreign Key → `users.id`              |
| created_at      | TIMESTAMP     | Auto                                  |
| updated_at      | TIMESTAMP     | Auto                                  |

### bookings

| Field          | Type          | Notes                          |
| -------------- | ------------- | ------------------------------ |
| id             | SERIAL        | Primary Key                    |
| event_id       | INT           | Foreign Key → `events.id`      |
| attendee_id    | INT           | Foreign Key → `users.id`       |
| tickets_booked | INT           | `> 0`                          |
| total_price    | NUMERIC(10,2) | `event.price * tickets_booked` |
| status         | VARCHAR(20)   | `confirmed` / `cancelled`      |
| created_at     | TIMESTAMP     | Auto                           |
| updated_at     | TIMESTAMP     | Auto                           |

---

## Authentication

Protected endpoint-এ টোকেন `Authorization` হেডারে পাঠাতে হবে। দুটো ফরম্যাটই কাজ করে:

```
Authorization: Bearer <JWT_TOKEN>
Authorization: <JWT_TOKEN>
```

**JWT Payload:** `{ "id": <user id>, "role": "<role>" }`

| Status | Meaning                                            |
| ------ | -------------------------------------------------- |
| `401`  | টোকেন নেই, ভুল ফরম্যাট, মেয়াদ শেষ বা অবৈধ         |
| `403`  | টোকেন বৈধ, কিন্তু রোল/মালিকানা অনুযায়ী অনুমতি নেই |

---

## API Documentation

**Base URL:** `/api/v1`

| Method | Endpoint               | Access                |
| ------ | ---------------------- | --------------------- |
| POST   | `/auth/register`       | Public                |
| POST   | `/auth/login`          | Public                |
| GET    | `/events`              | Public                |
| GET    | `/events/:id`          | Public                |
| POST   | `/events`              | Organizer             |
| PATCH  | `/events/:id`          | Organizer (owner)     |
| POST   | `/bookings`            | Attendee / Organizer  |
| GET    | `/bookings`            | Authenticated         |
| PATCH  | `/bookings/:id/cancel` | Authenticated (owner) |

---

### 1. Register

- **Endpoint:** `POST /api/v1/auth/register`
- **Access:** Public

**Request Body**

```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "123456",
  "role": "organizer"
}
```

**Success Response (201 Created)**

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "role": "organizer",
    "created_at": "2026-11-15T10:00:00.000Z",
    "updated_at": "2026-11-15T10:00:00.000Z"
  }
}
```

---

### 2. Login

- **Endpoint:** `POST /api/v1/auth/login`
- **Access:** Public

**Request Body**

```json
{
  "email": "sarah@eventhive.com",
  "password": "123456"
}
```

**Success Response (200 OK)**

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "<JWT_TOKEN>",
    "user": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com",
      "role": "organizer"
    }
  }
}
```

---

### 3. Get All Events

- **Endpoint:** `GET /api/v1/events` অথবা `GET /api/v1/events?search=TypeScript`
- **Access:** Public
- **Query Parameters:**
  - `search` (optional): `title` বা `description`-এ case-insensitive partial match। না দিলে সব ইভেন্ট newest first (`created_at DESC`) আসে।

**Success Response (200 OK)**

```json
{
  "success": true,
  "message": "Events retrieved successfully",
  "data": [
    {
      "id": 1,
      "title": "TypeScript Advanced Architecture",
      "description": "Deep dive into enterprise TS patterns and modular design.",
      "category": "tech",
      "date": "2026-12-10T10:00:00.000Z",
      "location": "Dhaka Tech Hub",
      "total_seats": 50,
      "available_seats": 50,
      "price": "1500.00",
      "organizer_id": 1,
      "created_at": "2026-11-15T10:30:00.000Z",
      "updated_at": "2026-11-15T10:30:00.000Z"
    }
  ]
}
```

খালি ফলাফলে `200` এবং `"data": []` আসে।

---

### 4. Get Single Event

- **Endpoint:** `GET /api/v1/events/:id`
- **Access:** Public

**Success Response (200 OK)**

```json
{
  "success": true,
  "message": "Event retrieved successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "organizer": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com"
    },
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

**Error Cases:** `400` invalid id · `404` event not found

---

### 5. Create Event

- **Endpoint:** `POST /api/v1/events`
- **Access:** Protected (`organizer`)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`

**Request Body**

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500
}
```

`available_seats` তৈরির সময় `total_seats`-এর সমান সেট হয়।

**Success Response (201 Created)**

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

**Error Cases:** `400` validation failure · `401` · `403` not an organizer

---

### 6. Update Event

- **Endpoint:** `PATCH /api/v1/events/:id`
- **Access:** Protected (`organizer` যিনি ইভেন্টটি তৈরি করেছেন)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`
- **Updatable fields:** `title`, `description`, `category`, `date`, `location`, `total_seats`, `price` (কমপক্ষে একটি আবশ্যক)

**Request Body**

```json
{
  "title": "TypeScript Masterclass",
  "total_seats": 60
}
```

**Seat Adjustment Rule:** `total_seats` আপডেট হলে `available_seats = new_total_seats - sold` (sold = ইভেন্টের `confirmed` বুকিংগুলোর `tickets_booked`-এর যোগফল)। ফলাফল নেগেটিভ হলে `400`। `total_seats` না পাঠালে `available_seats` অপরিবর্তিত থাকে। `price` বদলালে শুধু ভবিষ্যৎ বুকিংয়ে প্রভাব পড়ে।

**Success Response (200 OK)**

```json
{
  "success": true,
  "message": "Event updated successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Masterclass",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 60,
    "available_seats": 60,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T11:00:00.000Z"
  }
}
```

**Error Cases:** `400` validation failure / empty body / `total_seats` below tickets sold · `401` · `403` not the owner · `404` event not found

---

### 7. Book Event Tickets

- **Endpoint:** `POST /api/v1/bookings`
- **Access:** Protected (`attendee` বা `organizer`)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`

**Request Body**

```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```

**Business Rules**

1. ইভেন্ট না পেলে `404`
2. ইভেন্টের `organizer_id` ইউজারের id-র সমান হলে `403` (নিজের ইভেন্ট বুক করা যায় না)
3. ইভেন্টের তারিখ পার হয়ে গেলে `400`
4. `available_seats < tickets_booked` হলে `400`
5. `total_price = event.price * tickets_booked`
6. `available_seats` কমে যায় এবং `confirmed` স্ট্যাটাসে বুকিং তৈরি হয়

**Success Response (201 Created)**

```json
{
  "success": true,
  "message": "Tickets booked successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "confirmed",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T11:15:00.000Z"
  }
}
```

**Error Cases:** `400` validation failure / insufficient seats / event already passed · `401` · `403` organizer booking own event · `404` event not found

---

### 8. Get User Bookings

- **Endpoint:** `GET /api/v1/bookings`
- **Access:** Protected (যেকোনো authenticated user; শুধু নিজের বুকিং, newest first)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`

**Success Response (200 OK)**

```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "TypeScript Masterclass",
        "date": "2026-12-10T10:00:00.000Z",
        "location": "Dhaka Tech Hub"
      },
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2026-11-15T11:15:00.000Z"
    }
  ]
}
```

বুকিং না থাকলে `200` এবং `"data": []` আসে।

**Error Cases:** `401` missing/invalid token

---

### 9. Cancel Booking

- **Endpoint:** `PATCH /api/v1/bookings/:id/cancel`
- **Access:** Protected (যে ইউজারের বুকিং, শুধু সে-ই)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`

**Business Rules**

1. বুকিং না পেলে `404`, অন্যের বুকিং হলে `403`
2. আগেই `cancelled` হলে `409`
3. ইভেন্টের তারিখ পার হয়ে গেলে `400`
4. স্ট্যাটাস `cancelled` হয় এবং `tickets_booked` সংখ্যক সিট `available_seats`-এ ফেরত যায়

**Success Response (200 OK)**

```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "cancelled",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T12:00:00.000Z"
  }
}
```

**Error Cases:** `400` invalid id / event already passed · `401` · `403` booking belongs to another user · `404` booking not found · `409` already cancelled

---

## Error Response Format

সব এরর একই ফরম্যাটে আসে:

```json
{
  "success": false,
  "message": "Event not found"
}
```

| Status | Meaning                                              |
| ------ | ---------------------------------------------------- |
| `400`  | Validation failure / অবৈধ id / ব্যবসায়িক নিয়ম ভঙ্গ |
| `401`  | Unauthorized (টোকেন সমস্যা)                          |
| `403`  | Forbidden (রোল বা মালিকানা সমস্যা)                   |
| `404`  | Resource পাওয়া যায়নি                               |
| `409`  | Conflict (যেমন আগেই ক্যানসেল করা বুকিং)              |
| `500`  | Internal server error                                |

## Business Rules

- `:id` আছে এমন endpoint-এ আগে resource আছে কিনা (`404`), তারপর মালিকানা/অনুমতি (`403`) যাচাই হয়।
- বুকিং ও ক্যানসেল ডাটাবেস ট্রানজাকশনে চলে এবং ইভেন্ট রো লক হয়, ফলে একসাথে অনেকে বুক করলেও overbooking হয় না।
- `price` ও `total_price` `NUMERIC(10,2)`, তাই রেসপন্সে স্ট্রিং হিসেবে আসে (যেমন `"1500.00"`)।
- ইভেন্টের তারিখ পার হয়ে গেলে বুকিং বা ক্যানসেল কোনোটাই করা যায় না।

---

## Author

**Md Abdur Rahim**
