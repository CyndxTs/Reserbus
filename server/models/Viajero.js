const definir = require('../lib/modelo');
module.exports = (sequelize, { INTEGER, STRING, UUID, DATE, BOOLEAN }) => {
  const Viajero = definir(sequelize, 'Viajero', 'viajero', {
    id: { type: INTEGER, primaryKey: true, autoIncrement: true },
    auth_id: { type: UUID, allowNull: true, unique: true },          // NULL = cuenta eliminada
    nombres: { type: STRING(80), allowNull: false },
    apellidos: { type: STRING(80), allowNull: true },                // NULL si Google no los entregó
    tipo_documento: { type: STRING, allowNull: true, validate: { isIn: [['DNI', 'CE', 'PASAPORTE']] } },
    numero_documento: { type: STRING(20), allowNull: true },
    eliminado_en: { type: DATE, allowNull: true },
    activo: { type: BOOLEAN, allowNull: false, defaultValue: true },
    id_pais: { type: INTEGER, allowNull: true },
    telefono: { type: STRING(12), allowNull: true },                 // sin código de país, opcional
    terminos_aceptados_en: { type: DATE, allowNull: true },
  });
  Viajero.associate = (m) => {
    Viajero.hasMany(m.Viaje, { foreignKey: 'id_viajero' });
    Viajero.belongsTo(m.Pais, { foreignKey: 'id_pais' });
  };
  return Viajero;
};
