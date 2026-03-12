# KRD Website

Website for the KRD app: news, gift card marketplace, and user login. Same account can be used in the app and on the web.

## Setup

1. Copy `.env.example` to `.env` and set:
   - `MONGODB_URI` – your MongoDB connection string (e.g. Atlas)
   - `JWT_SECRET` – a long random string for signing tokens
   - `PORT` – optional, default 3000

2. Install and run:

```bash
npm install
npm start
```

3. Open http://localhost:3000

## Features

- **Landing page** – Pi-style layout with KRD colors; nav includes **Login**
- **Login / Register** – Users, creators, and admins log in here
- **Profile** – View your account (same as app account once linked)
- **News** – Public feed; **admin/creator** can post and delete
- **Marketplace** – Gift cards; **admin/creator** can add and remove items

## Admin / creator

New accounts are created as `user`. To test admin or creator:

1. Register a user.
2. In MongoDB (e.g. Atlas), open the `krd_web` database → `users` collection.
3. Set that user’s `role` to `admin` or `creator`.
4. Log in again; you’ll see “Post news” and “Add item” / “Remove” on news and marketplace.

## Tech

- **Backend:** Node.js, Express, MongoDB, JWT (cookie-based auth)
- **Frontend:** HTML, CSS, JS; no build step
