const definir = require('../lib/modelo');
module.exports = (sequelize, { INTEGER, STRING }) => {
  const Terminal = definir(sequelize, 'Terminal', 'terminal', {
    id: { type: INTEGER, primaryKey: true, autoIncrement: true },
    id_departamento: { type: INTEGER, allowNull: false },
    nombre: { type: STRING(100), allowNull: false, unique: true },
    direccion: { type: STRING(200), allowNull: false },       // calle, distrito y provincia como texto
  });
  Terminal.associate = (m) => { Terminal.belongsTo(m.Departamento, { foreignKey: 'id_departamento' }); };
  return Terminal;
};
