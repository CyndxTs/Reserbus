const definir = require('../lib/modelo');
module.exports = (sequelize, { INTEGER, STRING, UUID, BOOLEAN }) => {
  const Trabajador = definir(sequelize, 'Trabajador', 'trabajador', {
    id: { type: INTEGER, primaryKey: true, autoIncrement: true },
    auth_id: { type: UUID, allowNull: true, unique: true },          // NULL para choferes (no entran a la web)
    id_empresa: { type: INTEGER, allowNull: false },
    tipo: { type: STRING, allowNull: false, validate: { isIn: [['CHOFER', 'ADMINISTRATIVO']] } },
    nombres: { type: STRING(80), allowNull: false },
    apellidos: { type: STRING(80), allowNull: false },
    correo_electronico: { type: STRING(255), allowNull: true },      // solo choferes, como dato de contacto
    activo: { type: BOOLEAN, allowNull: false, defaultValue: true },
    id_pais: { type: INTEGER, allowNull: true },
    telefono: { type: STRING(12), allowNull: true },                 // sin código de país, opcional
  });
  Trabajador.associate = (m) => {
    Trabajador.belongsTo(m.Empresa, { foreignKey: 'id_empresa' });
    Trabajador.belongsTo(m.Pais, { foreignKey: 'id_pais' });
  };
  return Trabajador;
};
