# Property

Next.js frontend and a standalone Express API backed by MongoDB.

## Environment

Set `MONGODB_URI` to your MongoDB connection string and optionally `MONGODB_DB` to the database name. The frontend's server-rendered property listings use this connection.

Run the frontend with `npm run dev`. Run the Express API separately with `npm run start:api` (default port `4000`). The API exposes `/api/health`, `/api/properties`, and `/api/inquiries`. Set `FRONTEND_ORIGIN` on the API service to the exact deployed frontend origin to restrict CORS; it defaults to `*` for local development.

For the contact form, set `NEXT_PUBLIC_API_URL` to the base URL of the Express API (for example `http://localhost:4000` locally, or your deployed API origin in production). Do not expose `MONGODB_URI` as a `NEXT_PUBLIC_` variable.
