const { sequelize, Verificacion } = require('../models');
const { QueryTypes } = require('sequelize');
const { supabaseAdmin } = require('../lib/supabase');
const { ErrorHttp } = require('../lib/errores');

// Elimina la cuenta de un viajero conservando el historial:
//  1) una transacción cancela sus reservas PENDIENTE/CONFIRMADO que aún no salieron (el trigger libera los
//     asientos), anonimiza el perfil y le quita el auth_id;
//  2) luego se borra el usuario de Supabase Auth (ya nadie lo referencia, así no hay bloqueos).
// Las reservas de viajes ya realizados se quedan tal cual (el manifiesto de pasajeros no se toca).
async function eliminarCuentaViajero(viajero, authId) {
  await sequelize.transaction(async (transaction) => {
    await sequelize.query(
      `UPDATE reserbus.viaje v SET estado = 'CANCELADO', cancelado_en = now()
        WHERE v.id_viajero = :id AND v.estado IN ('PENDIENTE', 'CONFIRMADO')
          AND (SELECT min(tp.salida_estimada) FROM reserbus.viaje_has_tramo_programado vt
                 JOIN reserbus.tramo_programado tp ON tp.id = vt.id_tramo_programado
                WHERE vt.id_viaje = v.id) > now()`,
      { replacements: { id: viajero.id }, type: QueryTypes.UPDATE, transaction });
    await viajero.update({
      auth_id: null, nombres: 'Cuenta eliminada', apellidos: null, tipo_documento: null, numero_documento: null,
      id_pais: null, telefono: null, eliminado_en: new Date(),
    }, { transaction });
    await Verificacion.destroy({ where: { auth_id: authId }, transaction });
  });
  const { error } = await supabaseAdmin.auth.admin.deleteUser(authId);
  if (error) {
    console.error('No se pudo borrar el usuario de Auth tras anonimizar el perfil:', authId, error.message);
    throw new ErrorHttp(502, 'Tu perfil se eliminó, pero no pudimos cerrar tu cuenta de acceso. Escríbenos desde Contacto para completarlo.');
  }
}

module.exports = { eliminarCuentaViajero };
