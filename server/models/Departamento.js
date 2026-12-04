const definir = require('../lib/modelo');
module.exports = (sequelize, { INTEGER, STRING }) => {
  // Primer nivel del país (en Perú, los 25 departamentos). El viajero busca de departamento a departamento.
  const Departamento = definir(sequelize, 'Departamento', 'departamento', {
    id: { type: INTEGER, primaryKey: true, autoIncrement: true },
    id_pais: { type: INTEGER, allowNull: false },
    nombre: { type: STRING(80), allowNull: false },
  }, { name: { singular: 'Departamento', plural: 'Departamentos' } });
  Departamento.associate = (m) => {
    Departamento.belongsTo(m.Pais, { foreignKey: 'id_pais' });
    Departamento.hasMany(m.Terminal, { foreignKey: 'id_departamento' });
  };
  return Departamento;
};
