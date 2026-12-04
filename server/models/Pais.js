const definir = require('../lib/modelo');
module.exports = (sequelize, { INTEGER, STRING, SMALLINT }) => {
  const Pais = definir(sequelize, 'Pais', 'pais', {
    id: { type: INTEGER, primaryKey: true, autoIncrement: true },
    nombre: { type: STRING(80), allowNull: false, unique: true },
    desfase_utc_min: { type: SMALLINT, allowNull: false },   // Perú = -300
    codigo_telefono: { type: STRING(4), allowNull: false, validate: { is: /^[0-9]{1,4}$/ } },   // sin "+": Perú = 51
  }, { name: { singular: 'Pais', plural: 'Paises' } });   // sin esto Sequelize singulariza "Pais" como "Pai" en los include
  Pais.associate = (m) => { Pais.hasMany(m.Departamento, { foreignKey: 'id_pais' }); };
  return Pais;
};
