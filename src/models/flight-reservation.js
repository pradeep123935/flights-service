module.exports = (sequelize, DataTypes) =>
  sequelize.define("FlightReservation", {
    id: { type: DataTypes.UUID, primaryKey: true },
    flightId: { type: DataTypes.INTEGER, allowNull: false },
    seats: { type: DataTypes.INTEGER, allowNull: false },
    totalCost: { type: DataTypes.INTEGER, allowNull: false },
    released: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  }, { timestamps: false });
