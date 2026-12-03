const { timingSafeEqual } = require("node:crypto");
const express = require("express");
const { Flight, FlightReservation, sequelize } = require("../../models");

const router = express.Router();
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

router.use((req, res, next) => {
  const expected = Buffer.from(process.env.INVENTORY_TOKEN || "");
  const supplied = Buffer.from(req.get("X-Inventory-Token") || "");
  if (!expected.length || expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    return res.status(401).json({ message: "Inventory credentials required" });
  }
  next();
});

async function updateInventory(req, res) {
  const id = req.params.id.toLowerCase();
  const { flightId, seats } = req.body || {};
  const releasing = req.method === "DELETE";
  if (!uuid.test(id) || ![flightId, seats].every(value => Number.isSafeInteger(value) && value > 0 && value <= 2147483647)) {
    return res.status(400).json({ message: "A reservation UUID, flight ID, and positive seat count are required" });
  }

  const result = await sequelize.transaction(async transaction => {
    const flight = await Flight.findByPk(flightId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!flight) return { status: 404, message: "Flight not found" };

    const reservation = await FlightReservation.findByPk(id, { transaction });
    if (reservation && (reservation.flightId !== flightId || reservation.seats !== seats)) {
      return { status: 409, message: "Reservation ID is already in use" };
    }

    if (releasing) {
      if (reservation && !reservation.released) {
        await flight.increment("availableSeats", { by: seats, transaction });
        await reservation.update({ released: true }, { transaction });
      } else if (!reservation) {
        // Record the release so a delayed reservation request cannot take seats.
        await FlightReservation.create({ id, flightId, seats, totalCost: 0, released: true }, { transaction });
      }
      return { status: 204 };
    }

    if (reservation?.released) return { status: 409, message: "Reservation was cancelled" };
    if (reservation) return { status: 200, totalCost: reservation.totalCost };

    const totalCost = flight.price * seats;
    if (flight.availableSeats < seats) return { status: 409, message: "Insufficient seats" };
    if (totalCost < 0 || totalCost > 2147483647) return { status: 422, message: "Fare is outside the supported range" };

    await FlightReservation.create({ id, flightId, seats, totalCost }, { transaction });
    await flight.decrement("availableSeats", { by: seats, transaction });
    return { status: 200, totalCost };
  });

  const { status, ...body } = result;
  return status === 204 ? res.sendStatus(204) : res.status(status).json(body);
}

router.put("/:id", updateInventory);
router.delete("/:id", updateInventory);
router.use((error, req, res, next) => {
  console.error("Inventory update failed:", error.name);
  res.status(error.name === "SequelizeUniqueConstraintError" ? 409 : 500)
    .json({ message: "Inventory update failed" });
});

module.exports = router;
