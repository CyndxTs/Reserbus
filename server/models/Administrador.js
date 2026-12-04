const definir = require('../lib/modelo');
module.exports = (sequelize, { INTEGER, STRING, UUID, BOOLEAN }) => {
  const Administrador = definir(sequelize, 'Administrador', 'administrador', {
    id: { type: INTEGER, primaryKey: true, autoIncrement: true },
    auth_id: { type: UUID, allowNull: false, unique: true },
    nombres: { type: STRING(80), allowNull: false },
    apellidos: { type: STRING(80), allowNull: false },
    activo: { type: BOOLEAN, allowNull: false, defaultValue: true },
    id_pais: { type: INTEGER, allowNull: true },
    telefono: { type: STRING(12), allowNull: true },                 // sin código de país, opcional
  });
  Administrador.associate = (m) => { Administrador.belongsTo(m.Pais, { foreignKey: 'id_pais' }); };
  return Administrador;
};
