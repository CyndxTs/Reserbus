const definir = require('../lib/modelo');
module.exports = (sequelize, { INTEGER, STRING }) => {
  // id_empresa NULL = servicio genérico (del administrador, filtrable por el viajero); si no, propio de esa empresa
  const Servicio = definir(sequelize, 'Servicio', 'servicio', {
    id: { type: INTEGER, primaryKey: true, autoIncrement: true },
    id_empresa: { type: INTEGER, allowNull: true },
    nombre: { type: STRING(60), allowNull: false },
  });
  Servicio.associate = (m) => { Servicio.belongsTo(m.Empresa, { foreignKey: 'id_empresa' }); };
  return Servicio;
};
