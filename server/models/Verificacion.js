const definir = require('../lib/modelo');
module.exports = (sequelize, { INTEGER, STRING, UUID, DATE, JSONB, SMALLINT, CHAR }) =>
  definir(sequelize, 'Verificacion', 'verificacion_codigo', {
    id: { type: INTEGER, primaryKey: true, autoIncrement: true },
    proposito: { type: STRING(14), allowNull: false, validate: { isIn: [['REGISTRO', 'VERIFICACION', 'CAMBIO_CORREO']] } },
    correo: { type: STRING(255), allowNull: false },
    auth_id: { type: UUID, allowNull: true },
    codigo_hash: { type: CHAR(64), allowNull: false },
    datos: { type: JSONB, allowNull: false, defaultValue: {} },
    intentos: { type: SMALLINT, allowNull: false, defaultValue: 0 },
    creado_en: { type: DATE, allowNull: false, defaultValue: sequelize.literal('now()') },
    vence_en: { type: DATE, allowNull: false },
  });
