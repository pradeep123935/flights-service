# Flights service

The flights service owns the flight catalog and seat inventory. The [booking service](https://github.com/pradeep123935/flights-booking-service) calls it to reserve and release seats.

## Technology stack

- Node.js and Express 5 for HTTP APIs.
- Sequelize 6 and Sequelize CLI for models, transactions, and migrations.
- The `mysql2` driver with Sequelize's MySQL dialect. MariaDB was used for local integration testing. `DATABASE_URL` selects the database server.
- dotenv for local configuration and Winston for application logging.

## Local setup

Use Node.js 20 or later and a running MySQL-compatible server. Create the database and an application user with permissions on that database. Copy `.env.example` to `.env` and set `DATABASE_URL` using that user's credentials. Use separate databases for the two services and set the same `INVENTORY_TOKEN` in both.

```sh
npm ci
npx sequelize-cli db:migrate
npm start
```

The example configuration uses database `flights` and port `3000`.

## Catalog API

All paths are relative to `/api/v1`.

| Method and path | Purpose |
| --- | --- |
| `GET /info` | Check that the HTTP server is up |
| `POST /airplanes`, `GET /airplanes`, `GET /airplanes/:id`, `DELETE /airplanes/:id` | Manage aircraft |
| `POST /city`, `DELETE /city/:id` | Manage cities |
| `POST /airport`, `GET /airport`, `GET /airport/:id`, `DELETE /airport/:id` | Manage airports |
| `POST /flight` | Create a flight |
| `GET /flight` | Search flights |

Create an aircraft and two airports before creating a flight. `departureAirportId` and `arrivalAirportId` take airport codes. Supply an existing `airplaneId`, a `flightNumber`, ISO timestamps for `departureTime` and `arrivalTime`, an integer `price` per seat in your chosen currency unit, and `totalSeats`. Example search path is `/flight?trips=HYD-BLR&travellers=2&sort=price_ASC`. Searches can also filter by `tripDate` and `price`.

## Inventory API

The booking service sends `X-Inventory-Token` and a JSON body with numeric `flightId` and `seats`.

- `PUT /inventory/:reservationId` reserves seats and returns `totalCost`. Repeating the same UUID and details returns the same fare.
- `DELETE /inventory/:reservationId` releases inventory and returns `204`. Repeating it does not restore seats again.

A database transaction locks the flight while it changes availability. `totalSeats` is capacity and `availableSeats` is the remaining count used by search. Migrations initialize availability for existing flights from capacity.

## Concurrent reservations

A reservation or release locks the flight row in a database transaction. The service reads availability and updates the seat count while holding that lock. If two requests compete for the last seat, the first successful transaction reserves it and the next receives `409 Conflict`.

Each reservation UUID identifies a single inventory change. Repeating a successful reservation returns its stored fare. Releasing the same reservation twice restores seats only once. A release received before a delayed reservation is recorded so the delayed request cannot claim seats afterward.

Run the [booking flow](https://github.com/pradeep123935/flights-booking-service#try-a-booking) to test the two services together.
