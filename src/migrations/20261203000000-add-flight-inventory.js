"use strict";

module.exports = {
  async up(query, types) {
    await query.createTable("FlightReservations", {
      id: { type: types.UUID, primaryKey: true },
      flightId: { type: types.INTEGER, allowNull: false },
      seats: { type: types.INTEGER, allowNull: false },
      totalCost: { type: types.INTEGER, allowNull: false },
      released: { type: types.BOOLEAN, allowNull: false, defaultValue: false },
    });
    await query.addColumn("Flights", "availableSeats", { type: types.INTEGER });
    await query.sequelize.query("UPDATE Flights SET availableSeats = totalSeats");
    await query.changeColumn("Flights", "availableSeats", { type: types.INTEGER, allowNull: false });
  },
  async down(query) {
    await query.removeColumn("Flights", "availableSeats");
    await query.dropTable("FlightReservations");
  },
};
