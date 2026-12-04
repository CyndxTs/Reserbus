-- =====================================================================
-- RESERBUS · CATALOG & SCHEDULE (DML)  ·  generado
-- Perú: 25 departamentos, 135 terminales, 12 empresas, 138 rutas (ida y vuelta),
-- 302 planes y los tramos programados de los próximos 6 meses.
-- Correr DESPUÉS de schema.sql y users.sql (necesita empresas y choferes).
--
-- NO crea viajes (reservas), pasajeros ni pasajes: las reservas las hacen los usuarios.
--
-- VENTANA DE FECHAS (automática): desde HOY (hora de Perú) hasta hoy + 6 meses. Se recalcula cada vez
-- que se corre el seed. Todo se guarda en UTC: los horarios de abajo están en HORA LOCAL por
-- legibilidad y se convierten con pais.desfase_utc_min (horario.hora_salida es UTC).
-- (Opcional, para pruebas: SET reserbus.seed_desde = '2026-12-01';  SET reserbus.seed_meses = 6;)
--
-- Duraciones: calculadas con la distancia entre ciudades y una velocidad por tipo de vía (costa más
-- rápida que sierra y selva). Precio base del tramo = max(10, 0.11 S/ por minuto) x factor del tipo de bus.
-- =====================================================================
BEGIN;
SET LOCAL search_path TO reserbus, public;

-- ---------------------------------------------------------------------
-- 1. UBICACIÓN: país -> departamento -> terminal
-- ---------------------------------------------------------------------
-- Perú va primero (id 1): es el país de operación. Los demás sirven para registrar teléfonos de otros países.
INSERT INTO pais (nombre, desfase_utc_min, codigo_telefono) VALUES
  ('Perú', -300, '51'),
  ('Argentina', -180, '54'),
  ('Bolivia', -240, '591'),
  ('Brasil', -180, '55'),
  ('Chile', -240, '56'),
  ('Colombia', -300, '57'),
  ('Costa Rica', -360, '506'),
  ('Cuba', -300, '53'),
  ('Ecuador', -300, '593'),
  ('El Salvador', -360, '503'),
  ('Guatemala', -360, '502'),
  ('Honduras', -360, '504'),
  ('México', -360, '52'),
  ('Nicaragua', -360, '505'),
  ('Panamá', -300, '507'),
  ('Paraguay', -180, '595'),
  ('República Dominicana', -240, '1'),
  ('Uruguay', -180, '598'),
  ('Venezuela', -240, '58'),
  ('Estados Unidos', -300, '1'),
  ('Canadá', -300, '1'),
  ('España', 60, '34'),
  ('Francia', 60, '33'),
  ('Italia', 60, '39'),
  ('Alemania', 60, '49'),
  ('Reino Unido', 0, '44'),
  ('Portugal', 0, '351'),
  ('China', 480, '86'),
  ('Japón', 540, '81'),
  ('Corea del Sur', 540, '82'),
  ('India', 330, '91'),
  ('Australia', 600, '61');

INSERT INTO departamento (id_pais, nombre)
SELECT p.id, v.nombre
  FROM pais p
 CROSS JOIN (VALUES
   ('Amazonas'),
   ('Áncash'),
   ('Apurímac'),
   ('Arequipa'),
   ('Ayacucho'),
   ('Cajamarca'),
   ('Callao'),
   ('Cusco'),
   ('Huancavelica'),
   ('Huánuco'),
   ('Ica'),
   ('Junín'),
   ('La Libertad'),
   ('Lambayeque'),
   ('Lima'),
   ('Loreto'),
   ('Madre de Dios'),
   ('Moquegua'),
   ('Pasco'),
   ('Piura'),
   ('Puno'),
   ('San Martín'),
   ('Tacna'),
   ('Tumbes'),
   ('Ucayali')
 ) AS v (nombre)
 WHERE p.nombre = 'Perú'
 ORDER BY v.nombre;

INSERT INTO terminal (id_departamento, nombre, direccion)
SELECT d.id, v.nombre, v.direccion
  FROM (VALUES
    ('Amazonas', 'Terminal Terrestre Chachapoyas', 'Jr. Salamanca 961, Chachapoyas, Chachapoyas'),
    ('Amazonas', 'Terminal Bagua Grande', 'Av. Chachapoyas 1420, Bagua Grande, Utcubamba'),
    ('Amazonas', 'Terminal Pedro Ruiz', 'Carretera Fernando Belaunde km 280, Jazán, Bongará'),
    ('Amazonas', 'Terminal Bagua', 'Av. Héroes del Cenepa 310, Bagua, Bagua'),
    ('Amazonas', 'Terminal Rodríguez de Mendoza', 'Jr. Toribio Rodríguez 250, San Nicolás, Rodríguez de Mendoza'),
    ('Áncash', 'Terminal Terrestre Huaraz', 'Av. Confraternidad Oeste 1020, Huaraz, Huaraz'),
    ('Áncash', 'Terminal Huaraz Norte', 'Av. Centenario 800, Independencia, Huaraz'),
    ('Áncash', 'Terminal Terrestre El Chimbador', 'Panamericana Norte km 431, Nuevo Chimbote, Santa'),
    ('Áncash', 'Terminal Casma', 'Av. Luis Ormeño 140, Casma, Casma'),
    ('Áncash', 'Terminal Huarmey', 'Panamericana Norte km 292, Huarmey, Huarmey'),
    ('Áncash', 'Terminal Caraz', 'Av. Noé Bazán Peralta 310, Caraz, Huaylas'),
    ('Apurímac', 'Terminal Terrestre Abancay', 'Av. Pachacútec 410, Abancay, Abancay'),
    ('Apurímac', 'Terminal Las Américas Abancay', 'Av. Las Américas 120, Tamburco, Abancay'),
    ('Apurímac', 'Terminal Andahuaylas', 'Av. Perú 640, Andahuaylas, Andahuaylas'),
    ('Apurímac', 'Terminal Chalhuanca', 'Av. Libertadores 210, Chalhuanca, Aymaraes'),
    ('Apurímac', 'Terminal Chincheros', 'Jr. Ayacucho 150, Chincheros, Chincheros'),
    ('Arequipa', 'Terminal Terrestre Arequipa', 'Av. Arturo Ibáñez s/n, Jacobo Hunter, Arequipa'),
    ('Arequipa', 'Terrapuerto Arequipa', 'Av. Arturo Ibáñez 210, Jacobo Hunter, Arequipa'),
    ('Arequipa', 'Terminal Camaná', 'Av. Lima 520, Camaná, Camaná'),
    ('Arequipa', 'Terminal Mollendo', 'Av. Mariscal Castilla 330, Mollendo, Islay'),
    ('Arequipa', 'Terminal Chivay', 'Av. Siglo XX 108, Chivay, Caylloma'),
    ('Ayacucho', 'Terminal Terrestre Huamanga', 'Av. Javier Pérez de Cuéllar 1250, Ayacucho, Huamanga'),
    ('Ayacucho', 'Terminal Libertadores Huamanga', 'Jr. Manco Cápac 295, Ayacucho, Huamanga'),
    ('Ayacucho', 'Terminal Puquio', 'Av. Nazca 180, Puquio, Lucanas'),
    ('Ayacucho', 'Terminal Huanta', 'Jr. Gervacio Santillana 410, Huanta, Huanta'),
    ('Ayacucho', 'Terminal San Francisco', 'Av. Ayacucho 120, Ayna, La Mar'),
    ('Cajamarca', 'Terminal Terrestre Cajamarca', 'Av. Vía de Evitamiento Norte 1300, Cajamarca, Cajamarca'),
    ('Cajamarca', 'Terminal Jaén', 'Av. Mesones Muro 450, Jaén, Jaén'),
    ('Cajamarca', 'Terminal Chota', 'Jr. Exequiel Montoya 620, Chota, Chota'),
    ('Cajamarca', 'Terminal Cajabamba', 'Jr. Grau 300, Cajabamba, Cajabamba'),
    ('Cajamarca', 'Terminal Celendín', 'Jr. Unión 150, Celendín, Celendín'),
    ('Callao', 'Terminal Callao Faucett', 'Av. Elmer Faucett 3400, Callao, Callao'),
    ('Callao', 'Terminal Bellavista', 'Av. Óscar R. Benavides 4800, Bellavista, Callao'),
    ('Callao', 'Terminal Ventanilla', 'Av. Néstor Gambetta 7800, Ventanilla, Callao'),
    ('Callao', 'Terminal La Perla', 'Av. La Paz 1200, La Perla, Callao'),
    ('Callao', 'Terminal Carmen de la Legua', 'Av. Argentina 3900, Carmen de la Legua Reynoso, Callao'),
    ('Cusco', 'Terminal Terrestre Cusco', 'Av. Vía de Evitamiento 429, Wanchaq, Cusco'),
    ('Cusco', 'Terminal Cusco Huancaro', 'Av. Antonio Lorena 100, Santiago, Cusco'),
    ('Cusco', 'Terminal Sicuani', 'Av. Manuel Callo Zevallos 210, Sicuani, Canchis'),
    ('Cusco', 'Terminal Quillabamba', 'Av. San Martín 600, Santa Ana, La Convención'),
    ('Cusco', 'Terminal Urubamba', 'Av. Mariscal Castilla 110, Urubamba, Urubamba'),
    ('Cusco', 'Terminal Espinar', 'Av. Tintaya 320, Espinar, Espinar'),
    ('Huancavelica', 'Terminal Terrestre Huancavelica', 'Av. Augusto B. Leguía 530, Huancavelica, Huancavelica'),
    ('Huancavelica', 'Terminal Pampas', 'Jr. Bolognesi 220, Pampas, Tayacaja'),
    ('Huancavelica', 'Terminal Lircay', 'Av. Huancavelica 140, Lircay, Angaraes'),
    ('Huancavelica', 'Terminal Castrovirreyna', 'Jr. Lima 90, Castrovirreyna, Castrovirreyna'),
    ('Huancavelica', 'Terminal Huaytará', 'Av. Los Libertadores 75, Huaytará, Huaytará'),
    ('Huánuco', 'Terminal Terrestre Huánuco', 'Av. Universitaria 1500, Pillco Marca, Huánuco'),
    ('Huánuco', 'Terminal Tingo María', 'Av. Enrique Pimentel 250, Rupa-Rupa, Leoncio Prado'),
    ('Huánuco', 'Terminal Ambo', 'Av. Huánuco 410, Ambo, Ambo'),
    ('Huánuco', 'Terminal La Unión', 'Jr. Comercio 180, La Unión, Dos de Mayo'),
    ('Huánuco', 'Terminal Aucayacu', 'Av. Tingo María 300, José Crespo y Castillo, Leoncio Prado'),
    ('Ica', 'Terminal Terrestre Ica', 'Av. Los Maestros 420, Ica, Ica'),
    ('Ica', 'Terminal Chincha', 'Panamericana Sur km 197, Pueblo Nuevo, Chincha'),
    ('Ica', 'Terminal Pisco', 'Av. Fermín Tanguis 410, Pisco, Pisco'),
    ('Ica', 'Terminal Nazca', 'Av. Los Incas 180, Nazca, Nazca'),
    ('Ica', 'Terminal Palpa', 'Panamericana Sur km 398, Palpa, Palpa'),
    ('Junín', 'Terminal Terrestre Huancayo', 'Av. Evitamiento 1600, El Tambo, Huancayo'),
    ('Junín', 'Terminal La Oroya', 'Av. Horacio Zevallos 200, La Oroya, Yauli'),
    ('Junín', 'Terminal Tarma', 'Av. Vienrich 650, Tarma, Tarma'),
    ('Junín', 'Terminal Jauja', 'Jr. Junín 900, Jauja, Jauja'),
    ('Junín', 'Terminal La Merced', 'Av. Circunvalación 200, Chanchamayo, Chanchamayo'),
    ('Junín', 'Terminal Satipo', 'Av. Augusto B. Leguía 500, Satipo, Satipo'),
    ('La Libertad', 'Terminal Terrestre Trujillo', 'Av. América Sur 2857, Trujillo, Trujillo'),
    ('La Libertad', 'Terminal Trujillo Norte', 'Av. Nicolás de Piérola 1250, Trujillo, Trujillo'),
    ('La Libertad', 'Terminal Pacasmayo', 'Panamericana Norte km 667, Pacasmayo, Pacasmayo'),
    ('La Libertad', 'Terminal Chepén', 'Av. Gonzales Cáceda 300, Chepén, Chepén'),
    ('La Libertad', 'Terminal Huamachuco', 'Jr. Sánchez Carrión 540, Huamachuco, Sánchez Carrión'),
    ('La Libertad', 'Terminal Otuzco', 'Jr. Tacna 120, Otuzco, Otuzco'),
    ('Lambayeque', 'Terminal Terrestre Chiclayo', 'Av. Bolognesi 536, Chiclayo, Chiclayo'),
    ('Lambayeque', 'Terminal Chiclayo Epsel', 'Av. Augusto B. Leguía 1450, José Leonardo Ortiz, Chiclayo'),
    ('Lambayeque', 'Terminal Lambayeque', 'Av. Ramón Castilla 820, Lambayeque, Lambayeque'),
    ('Lambayeque', 'Terminal Ferreñafe', 'Av. Augusto B. Leguía 230, Ferreñafe, Ferreñafe'),
    ('Lambayeque', 'Terminal Motupe', 'Panamericana Norte km 870, Motupe, Lambayeque'),
    ('Lambayeque', 'Terminal Olmos', 'Av. Augusto B. Leguía 400, Olmos, Lambayeque'),
    ('Lima', 'Terminal Plaza Norte', 'Av. Túpac Amaru s/n, Independencia, Lima'),
    ('Lima', 'Terminal Javier Prado', 'Av. Javier Prado Este 1155, La Victoria, Lima'),
    ('Lima', 'Terminal Atocongo', 'Av. Circunvalación 1290, San Juan de Miraflores, Lima'),
    ('Lima', 'Terminal Huacho', 'Av. Túpac Amaru 300, Huacho, Huaura'),
    ('Lima', 'Terminal Barranca', 'Panamericana Norte km 194, Barranca, Barranca'),
    ('Lima', 'Terminal Cañete', 'Av. Mariscal Benavides 400, San Vicente de Cañete, Cañete'),
    ('Loreto', 'Terminal Iquitos', 'Av. Participación 1300, Iquitos, Maynas'),
    ('Loreto', 'Terminal San Juan Bautista', 'Av. José Abelardo Quiñones km 3, San Juan Bautista, Maynas'),
    ('Loreto', 'Terminal Santa Clara', 'Carretera Iquitos-Nauta km 6, San Juan Bautista, Maynas'),
    ('Loreto', 'Terminal Nauta', 'Av. Fernando Lores 210, Nauta, Loreto'),
    ('Loreto', 'Terminal Yurimaguas', 'Av. Libertad 900, Yurimaguas, Alto Amazonas'),
    ('Madre de Dios', 'Terminal Terrestre Puerto Maldonado', 'Av. Circunvalación 650, Tambopata, Tambopata'),
    ('Madre de Dios', 'Terminal Puerto Maldonado Centro', 'Av. Ernesto Rivero 230, Tambopata, Tambopata'),
    ('Madre de Dios', 'Terminal Mazuko', 'Carretera Interoceánica km 220, Inambari, Tambopata'),
    ('Madre de Dios', 'Terminal Iñapari', 'Av. León Velarde 110, Iñapari, Tahuamanu'),
    ('Madre de Dios', 'Terminal Iberia', 'Av. Fitzcarrald 200, Iberia, Tahuamanu'),
    ('Madre de Dios', 'Terminal Laberinto', 'Carretera a Laberinto km 50, Laberinto, Tambopata'),
    ('Moquegua', 'Terminal Terrestre Moquegua', 'Av. Ejército 300, Moquegua, Mariscal Nieto'),
    ('Moquegua', 'Terminal Moquegua San Antonio', 'Av. Andrés Avelino Cáceres 410, Moquegua, Mariscal Nieto'),
    ('Moquegua', 'Terminal Ilo', 'Av. Venecia 120, Ilo, Ilo'),
    ('Moquegua', 'Terminal Omate', 'Jr. Moquegua 90, Omate, General Sánchez Cerro'),
    ('Moquegua', 'Terminal Torata', 'Av. Torata 60, Torata, Mariscal Nieto'),
    ('Pasco', 'Terminal Terrestre Cerro de Pasco', 'Av. El Minero 400, Yanacancha, Pasco'),
    ('Pasco', 'Terminal Oxapampa', 'Jr. Mullembruck 320, Oxapampa, Oxapampa'),
    ('Pasco', 'Terminal Villa Rica', 'Av. Leopoldo Krause 150, Villa Rica, Oxapampa'),
    ('Pasco', 'Terminal Yanahuanca', 'Jr. Comercio 70, Yanahuanca, Daniel Alcides Carrión'),
    ('Pasco', 'Terminal Puerto Bermúdez', 'Av. Pachitea 40, Puerto Bermúdez, Oxapampa'),
    ('Piura', 'Terminal Terrestre Piura', 'Av. Sánchez Cerro 1100, Piura, Piura'),
    ('Piura', 'Terminal Piura Castilla', 'Av. Guardia Civil 600, Castilla, Piura'),
    ('Piura', 'Terminal Sullana', 'Av. José de Lama 900, Sullana, Sullana'),
    ('Piura', 'Terminal Talara', 'Av. G-1 200, Pariñas, Talara'),
    ('Piura', 'Terminal Paita', 'Av. Grau 450, Paita, Paita'),
    ('Piura', 'Terminal Máncora', 'Av. Piura 300, Máncora, Talara'),
    ('Piura', 'Terminal Chulucanas', 'Jr. Cusco 150, Chulucanas, Morropón'),
    ('Puno', 'Terminal Terrestre Puno', 'Jr. Primero de Mayo 703, Puno, Puno'),
    ('Puno', 'Terminal Terrestre Juliaca', 'Jr. Tumbes 450, Juliaca, San Román'),
    ('Puno', 'Terminal Desaguadero', 'Av. Panamericana 120, Desaguadero, Chucuito'),
    ('Puno', 'Terminal Ayaviri', 'Jr. Grau 250, Ayaviri, Melgar'),
    ('Puno', 'Terminal Ilave', 'Av. 28 de Julio 300, Ilave, El Collao'),
    ('Puno', 'Terminal Macusani', 'Jr. San Martín 110, Macusani, Carabaya'),
    ('San Martín', 'Terminal Terrestre Tarapoto', 'Av. Salaverry 1200, Morales, San Martín'),
    ('San Martín', 'Terminal Moyobamba', 'Av. Grau 600, Moyobamba, Moyobamba'),
    ('San Martín', 'Terminal Rioja', 'Av. Fernando Belaunde 410, Rioja, Rioja'),
    ('San Martín', 'Terminal Juanjuí', 'Jr. Huallaga 220, Juanjuí, Mariscal Cáceres'),
    ('San Martín', 'Terminal Tocache', 'Av. Fernando Belaunde 900, Tocache, Tocache'),
    ('Tacna', 'Terminal Terrestre Manuel A. Odría', 'Av. Hipólito Unanue 1100, Tacna, Tacna'),
    ('Tacna', 'Terminal Collasuyo', 'Av. Internacional 820, Alto de la Alianza, Tacna'),
    ('Tacna', 'Terminal Candarave', 'Jr. Tacna 50, Candarave, Candarave'),
    ('Tacna', 'Terminal Tarata', 'Jr. Lima 120, Tarata, Tarata'),
    ('Tacna', 'Terminal Locumba', 'Av. Principal 80, Locumba, Jorge Basadre'),
    ('Tumbes', 'Terminal Terrestre Tumbes', 'Av. Tumbes Norte 1200, Tumbes, Tumbes'),
    ('Tumbes', 'Terminal Zarumilla', 'Av. Grau 300, Zarumilla, Zarumilla'),
    ('Tumbes', 'Terminal Aguas Verdes', 'Av. República de Panamá 100, Aguas Verdes, Zarumilla'),
    ('Tumbes', 'Terminal Zorritos', 'Panamericana Norte km 1235, Zorritos, Contralmirante Villar'),
    ('Tumbes', 'Terminal Puerto Pizarro', 'Av. Puerto Pizarro 50, Tumbes, Tumbes'),
    ('Ucayali', 'Terminal Terrestre Pucallpa', 'Av. Centenario km 4, Yarinacocha, Coronel Portillo'),
    ('Ucayali', 'Terminal Pucallpa Centro', 'Jr. Raimondi 600, Callería, Coronel Portillo'),
    ('Ucayali', 'Terminal Aguaytía', 'Av. Simón Bolívar 300, Padre Abad, Padre Abad'),
    ('Ucayali', 'Terminal Campo Verde', 'Carretera Federico Basadre km 34, Campo Verde, Coronel Portillo'),
    ('Ucayali', 'Terminal Neshuya', 'Carretera Federico Basadre km 60, Neshuya, Padre Abad')
  ) AS v (departamento, nombre, direccion)
  JOIN departamento d ON d.nombre = v.departamento;

-- ---------------------------------------------------------------------
-- 2. RUTAS (por empresa). Cada definición crea la ruta de IDA y la de VUELTA (secuencia invertida).
--    terminales = paradas en orden; duraciones = minutos de cada tramo (1 menos que terminales).
--    Ninguna ruta pasa de 24 h para que un bus pueda repetirla todos los días.
-- ---------------------------------------------------------------------
CREATE TEMP TABLE _ruta_def (
  empresa TEXT, ida TEXT, vuelta TEXT, terminales TEXT[], duraciones INT[]
) ON COMMIT DROP;

INSERT INTO _ruta_def VALUES
  ('Transportes Andes', 'Atocongo - Cañete - Chincha - Pisco - Ica - Nazca - Camaná - Arequipa', 'Arequipa - Camaná - Nazca - Ica - Pisco - Chincha - Cañete - Atocongo',
     ARRAY['Terminal Atocongo', 'Terminal Cañete', 'Terminal Chincha', 'Terminal Pisco', 'Terminal Terrestre Ica', 'Terminal Nazca', 'Terminal Camaná', 'Terminal Terrestre Arequipa'],
     ARRAY[145, 55, 40, 80, 145, 375, 150]),
  ('Transportes Andes', 'Arequipa - Juliaca - Puno', 'Puno - Juliaca - Arequipa',
     ARRAY['Terminal Terrestre Arequipa', 'Terminal Terrestre Juliaca', 'Terminal Terrestre Puno'],
     ARRAY[320, 70]),
  ('Transportes Andes', 'Terrapuerto Arequipa - Cusco', 'Cusco - Terrapuerto Arequipa',
     ARRAY['Terrapuerto Arequipa', 'Terminal Terrestre Cusco'],
     ARRAY[540]),
  ('Transportes Andes', 'Arequipa - Chivay', 'Chivay - Arequipa',
     ARRAY['Terminal Terrestre Arequipa', 'Terminal Chivay'],
     ARRAY[175]),
  ('Expreso Altiplano', 'Cusco - Sicuani - Ayaviri - Juliaca - Puno', 'Puno - Juliaca - Ayaviri - Sicuani - Cusco',
     ARRAY['Terminal Terrestre Cusco', 'Terminal Sicuani', 'Terminal Ayaviri', 'Terminal Terrestre Juliaca', 'Terminal Terrestre Puno'],
     ARRAY[155, 130, 115, 55]),
  ('Expreso Altiplano', 'Puno - Ilave - Desaguadero', 'Desaguadero - Ilave - Puno',
     ARRAY['Terminal Terrestre Puno', 'Terminal Ilave', 'Terminal Desaguadero'],
     ARRAY[75, 125]),
  ('Expreso Altiplano', 'Collasuyo - Tarata - Ilave - Puno', 'Puno - Ilave - Tarata - Collasuyo',
     ARRAY['Terminal Collasuyo', 'Terminal Tarata', 'Terminal Ilave', 'Terminal Terrestre Puno'],
     ARRAY[145, 365, 115]),
  ('Expreso Altiplano', 'Cusco Huancaro - Espinar', 'Espinar - Cusco Huancaro',
     ARRAY['Terminal Cusco Huancaro', 'Terminal Espinar'],
     ARRAY[285]),
  ('Expreso Altiplano', 'Juliaca - Terrapuerto Arequipa', 'Terrapuerto Arequipa - Juliaca',
     ARRAY['Terminal Terrestre Juliaca', 'Terrapuerto Arequipa'],
     ARRAY[325]),
  ('Norte Express', 'Plaza Norte - Tumbes (10 paradas)', 'Tumbes - Plaza Norte (10 paradas)',
     ARRAY['Terminal Plaza Norte', 'Terminal Huacho', 'Terminal Barranca', 'Terminal Huarmey', 'Terminal Casma', 'Terminal Terrestre El Chimbador', 'Terminal Terrestre Trujillo', 'Terminal Pacasmayo', 'Terminal Terrestre Chiclayo', 'Terminal Terrestre Piura', 'Terminal Sullana', 'Terminal Terrestre Tumbes'],
     ARRAY[120, 45, 90, 70, 50, 130, 105, 80, 205, 35, 155]),
  ('Norte Express', 'Plaza Norte - Trujillo - Chiclayo - Piura', 'Piura - Chiclayo - Trujillo - Plaza Norte',
     ARRAY['Terminal Plaza Norte', 'Terminal Terrestre Trujillo', 'Terminal Terrestre Chiclayo', 'Terminal Terrestre Piura'],
     ARRAY[480, 175, 195]),
  ('Norte Express', 'Chiclayo Epsel - Lambayeque - Motupe - Olmos', 'Olmos - Motupe - Lambayeque - Chiclayo Epsel',
     ARRAY['Terminal Chiclayo Epsel', 'Terminal Lambayeque', 'Terminal Motupe', 'Terminal Olmos'],
     ARRAY[20, 85, 25]),
  ('Norte Express', 'Piura Castilla - Talara - Máncora - Zorritos - Tumbes - Zarumilla - Aguas Verdes', 'Aguas Verdes - Zarumilla - Tumbes - Zorritos - Máncora - Talara - Piura Castilla',
     ARRAY['Terminal Piura Castilla', 'Terminal Talara', 'Terminal Máncora', 'Terminal Zorritos', 'Terminal Terrestre Tumbes', 'Terminal Zarumilla', 'Terminal Aguas Verdes'],
     ARRAY[125, 75, 80, 35, 25, 20]),
  ('Norte Express', 'Piura - Paita', 'Paita - Piura',
     ARRAY['Terminal Terrestre Piura', 'Terminal Paita'],
     ARRAY[70]),
  ('Norte Express', 'Piura Castilla - Chulucanas', 'Chulucanas - Piura Castilla',
     ARRAY['Terminal Piura Castilla', 'Terminal Chulucanas'],
     ARRAY[75]),
  ('Sierra Central', 'Javier Prado - La Oroya - Jauja - Huancayo', 'Huancayo - Jauja - La Oroya - Javier Prado',
     ARRAY['Terminal Javier Prado', 'Terminal La Oroya', 'Terminal Jauja', 'Terminal Terrestre Huancayo'],
     ARRAY[315, 120, 105]),
  ('Sierra Central', 'Huancayo - Pampas - Huancavelica', 'Huancavelica - Pampas - Huancayo',
     ARRAY['Terminal Terrestre Huancayo', 'Terminal Pampas', 'Terminal Terrestre Huancavelica'],
     ARRAY[120, 105]),
  ('Sierra Central', 'Javier Prado - La Oroya - Tarma - La Merced - Satipo', 'Satipo - La Merced - Tarma - La Oroya - Javier Prado',
     ARRAY['Terminal Javier Prado', 'Terminal La Oroya', 'Terminal Tarma', 'Terminal La Merced', 'Terminal Satipo'],
     ARRAY[340, 65, 140, 195]),
  ('Sierra Central', 'Huancayo - Huanta - Huamanga', 'Huamanga - Huanta - Huancayo',
     ARRAY['Terminal Terrestre Huancayo', 'Terminal Huanta', 'Terminal Terrestre Huamanga'],
     ARRAY[355, 60]),
  ('Pacífico Sur', 'Atocongo - Terrapuerto Arequipa', 'Terrapuerto Arequipa - Atocongo',
     ARRAY['Terminal Atocongo', 'Terrapuerto Arequipa'],
     ARRAY[940]),
  ('Pacífico Sur', 'Arequipa - Moquegua - Manuel A. Odría', 'Manuel A. Odría - Moquegua - Arequipa',
     ARRAY['Terminal Terrestre Arequipa', 'Terminal Terrestre Moquegua', 'Terminal Terrestre Manuel A. Odría'],
     ARRAY[145, 160]),
  ('Pacífico Sur', 'Manuel A. Odría - Locumba - Ilo', 'Ilo - Locumba - Manuel A. Odría',
     ARRAY['Terminal Terrestre Manuel A. Odría', 'Terminal Locumba', 'Terminal Ilo'],
     ARRAY[105, 90]),
  ('Pacífico Sur', 'Terrapuerto Arequipa - Mollendo', 'Mollendo - Terrapuerto Arequipa',
     ARRAY['Terrapuerto Arequipa', 'Terminal Mollendo'],
     ARRAY[125]),
  ('Pacífico Sur', 'Callao Faucett - Atocongo - Ica - Nazca', 'Nazca - Ica - Atocongo - Callao Faucett',
     ARRAY['Terminal Callao Faucett', 'Terminal Atocongo', 'Terminal Terrestre Ica', 'Terminal Nazca'],
     ARRAY[20, 305, 145]),
  ('Selva Bus', 'Chiclayo - Jaén - Bagua Grande - Pedro Ruiz - Rioja - Moyobamba - Tarapoto', 'Tarapoto - Moyobamba - Rioja - Pedro Ruiz - Bagua Grande - Jaén - Chiclayo',
     ARRAY['Terminal Terrestre Chiclayo', 'Terminal Jaén', 'Terminal Bagua Grande', 'Terminal Pedro Ruiz', 'Terminal Rioja', 'Terminal Moyobamba', 'Terminal Terrestre Tarapoto'],
     ARRAY[300, 75, 100, 165, 40, 155]),
  ('Selva Bus', 'Pedro Ruiz - Chachapoyas', 'Chachapoyas - Pedro Ruiz',
     ARRAY['Terminal Pedro Ruiz', 'Terminal Terrestre Chachapoyas'],
     ARRAY[75]),
  ('Selva Bus', 'Chachapoyas - Rodríguez de Mendoza', 'Rodríguez de Mendoza - Chachapoyas',
     ARRAY['Terminal Terrestre Chachapoyas', 'Terminal Rodríguez de Mendoza'],
     ARRAY[115]),
  ('Selva Bus', 'Bagua Grande - Bagua', 'Bagua - Bagua Grande',
     ARRAY['Terminal Bagua Grande', 'Terminal Bagua'],
     ARRAY[35]),
  ('Selva Bus', 'Tarapoto - Yurimaguas', 'Yurimaguas - Tarapoto',
     ARRAY['Terminal Terrestre Tarapoto', 'Terminal Yurimaguas'],
     ARRAY[165]),
  ('Selva Bus', 'Tarapoto - Juanjuí - Tocache', 'Tocache - Juanjuí - Tarapoto',
     ARRAY['Terminal Terrestre Tarapoto', 'Terminal Juanjuí', 'Terminal Tocache'],
     ARRAY[175, 230]),
  ('Selva Bus', 'Plaza Norte - Chiclayo - Chota', 'Chota - Chiclayo - Plaza Norte',
     ARRAY['Terminal Plaza Norte', 'Terminal Terrestre Chiclayo', 'Terminal Chota'],
     ARRAY[755, 155]),
  ('Costa Azul', 'Callao Faucett - Atocongo - Cañete - Chincha - Pisco - Ica', 'Ica - Pisco - Chincha - Cañete - Atocongo - Callao Faucett',
     ARRAY['Terminal Callao Faucett', 'Terminal Atocongo', 'Terminal Cañete', 'Terminal Chincha', 'Terminal Pisco', 'Terminal Terrestre Ica'],
     ARRAY[25, 160, 65, 45, 85]),
  ('Costa Azul', 'Ventanilla - Huacho - Barranca', 'Barranca - Huacho - Ventanilla',
     ARRAY['Terminal Ventanilla', 'Terminal Huacho', 'Terminal Barranca'],
     ARRAY[135, 60]),
  ('Costa Azul', 'Bellavista - Huacho', 'Huacho - Bellavista',
     ARRAY['Terminal Bellavista', 'Terminal Huacho'],
     ARRAY[155]),
  ('Costa Azul', 'Carmen de la Legua - Chincha - Ica - Palpa - Nazca', 'Nazca - Palpa - Ica - Chincha - Carmen de la Legua',
     ARRAY['Terminal Carmen de la Legua', 'Terminal Chincha', 'Terminal Terrestre Ica', 'Terminal Palpa', 'Terminal Nazca'],
     ARRAY[245, 110, 105, 55]),
  ('Costa Azul', 'La Perla - Cañete', 'Cañete - La Perla',
     ARRAY['Terminal La Perla', 'Terminal Cañete'],
     ARRAY[195]),
  ('Ruta Inca', 'Cusco Huancaro - Abancay - Andahuaylas - Chincheros - Libertadores Huamanga', 'Libertadores Huamanga - Chincheros - Andahuaylas - Abancay - Cusco Huancaro',
     ARRAY['Terminal Cusco Huancaro', 'Terminal Terrestre Abancay', 'Terminal Andahuaylas', 'Terminal Chincheros', 'Terminal Libertadores Huamanga'],
     ARRAY[245, 135, 100, 170]),
  ('Ruta Inca', 'Nazca - Puquio - Chalhuanca - Las Américas Abancay - Cusco', 'Cusco - Las Américas Abancay - Chalhuanca - Puquio - Nazca',
     ARRAY['Terminal Nazca', 'Terminal Puquio', 'Terminal Chalhuanca', 'Terminal Las Américas Abancay', 'Terminal Terrestre Cusco'],
     ARRAY[175, 210, 170, 195]),
  ('Ruta Inca', 'Cusco - Urubamba', 'Urubamba - Cusco',
     ARRAY['Terminal Terrestre Cusco', 'Terminal Urubamba'],
     ARRAY[70]),
  ('Ruta Inca', 'Cusco Huancaro - Quillabamba', 'Quillabamba - Cusco Huancaro',
     ARRAY['Terminal Cusco Huancaro', 'Terminal Quillabamba'],
     ARRAY[270]),
  ('Ruta Inca', 'Cusco - Mazuko - Puerto Maldonado', 'Puerto Maldonado - Mazuko - Cusco',
     ARRAY['Terminal Terrestre Cusco', 'Terminal Mazuko', 'Terminal Terrestre Puerto Maldonado'],
     ARRAY[320, 245]),
  ('Ruta Inca', 'Abancay - Andahuaylas', 'Andahuaylas - Abancay',
     ARRAY['Terminal Terrestre Abancay', 'Terminal Andahuaylas'],
     ARRAY[130]),
  ('Amazonía Express', 'Plaza Norte - Pucallpa (7 paradas)', 'Pucallpa - Plaza Norte (7 paradas)',
     ARRAY['Terminal Plaza Norte', 'Terminal Terrestre Cerro de Pasco', 'Terminal Ambo', 'Terminal Terrestre Huánuco', 'Terminal Tingo María', 'Terminal Aguaytía', 'Terminal Neshuya', 'Terminal Campo Verde', 'Terminal Terrestre Pucallpa'],
     ARRAY[375, 135, 50, 165, 135, 165, 55, 65]),
  ('Amazonía Express', 'Tingo María - Aucayacu - Tocache', 'Tocache - Aucayacu - Tingo María',
     ARRAY['Terminal Tingo María', 'Terminal Aucayacu', 'Terminal Tocache'],
     ARRAY[95, 200]),
  ('Amazonía Express', 'Cerro de Pasco - Yanahuanca', 'Yanahuanca - Cerro de Pasco',
     ARRAY['Terminal Terrestre Cerro de Pasco', 'Terminal Yanahuanca'],
     ARRAY[85]),
  ('Amazonía Express', 'La Merced - Villa Rica - Oxapampa - Puerto Bermúdez', 'Puerto Bermúdez - Oxapampa - Villa Rica - La Merced',
     ARRAY['Terminal La Merced', 'Terminal Villa Rica', 'Terminal Oxapampa', 'Terminal Puerto Bermúdez'],
     ARRAY[90, 55, 150]),
  ('Amazonía Express', 'Huánuco - La Unión', 'La Unión - Huánuco',
     ARRAY['Terminal Terrestre Huánuco', 'Terminal La Unión'],
     ARRAY[150]),
  ('Amazonía Express', 'Iquitos - San Juan Bautista - Santa Clara - Nauta', 'Nauta - Santa Clara - San Juan Bautista - Iquitos',
     ARRAY['Terminal Iquitos', 'Terminal San Juan Bautista', 'Terminal Santa Clara', 'Terminal Nauta'],
     ARRAY[20, 20, 130]),
  ('Amazonía Express', 'Pucallpa Centro - Campo Verde - Neshuya', 'Neshuya - Campo Verde - Pucallpa Centro',
     ARRAY['Terminal Pucallpa Centro', 'Terminal Campo Verde', 'Terminal Neshuya'],
     ARRAY[50, 40]),
  ('Cóndor Tours', 'Plaza Norte - Barranca - Huaraz - Caraz', 'Caraz - Huaraz - Barranca - Plaza Norte',
     ARRAY['Terminal Plaza Norte', 'Terminal Barranca', 'Terminal Terrestre Huaraz', 'Terminal Caraz'],
     ARRAY[295, 260, 115]),
  ('Cóndor Tours', 'El Chimbador - Casma - Huaraz Norte', 'Huaraz Norte - Casma - El Chimbador',
     ARRAY['Terminal Terrestre El Chimbador', 'Terminal Casma', 'Terminal Huaraz Norte'],
     ARRAY[105, 195]),
  ('Cóndor Tours', 'Trujillo Norte - Otuzco - Huamachuco', 'Huamachuco - Otuzco - Trujillo Norte',
     ARRAY['Terminal Trujillo Norte', 'Terminal Otuzco', 'Terminal Huamachuco'],
     ARRAY[135, 145]),
  ('Cóndor Tours', 'Huamachuco - Cajabamba - Cajamarca', 'Cajamarca - Cajabamba - Huamachuco',
     ARRAY['Terminal Huamachuco', 'Terminal Cajabamba', 'Terminal Terrestre Cajamarca'],
     ARRAY[55, 180]),
  ('Cóndor Tours', 'Trujillo - Chepén - Cajamarca', 'Cajamarca - Chepén - Trujillo',
     ARRAY['Terminal Terrestre Trujillo', 'Terminal Chepén', 'Terminal Terrestre Cajamarca'],
     ARRAY[205, 190]),
  ('Cóndor Tours', 'Cajamarca - Celendín', 'Celendín - Cajamarca',
     ARRAY['Terminal Terrestre Cajamarca', 'Terminal Celendín'],
     ARRAY[125]),
  ('Cóndor Tours', 'Chiclayo Epsel - Ferreñafe - Chota', 'Chota - Ferreñafe - Chiclayo Epsel',
     ARRAY['Terminal Chiclayo Epsel', 'Terminal Ferreñafe', 'Terminal Chota'],
     ARRAY[30, 290]),
  ('Titicaca Bus', 'Juliaca - Macusani - Mazuko - Puerto Maldonado Centro', 'Puerto Maldonado Centro - Mazuko - Macusani - Juliaca',
     ARRAY['Terminal Terrestre Juliaca', 'Terminal Macusani', 'Terminal Mazuko', 'Terminal Puerto Maldonado Centro'],
     ARRAY[325, 220, 280]),
  ('Titicaca Bus', 'Puno - Ilave - Moquegua San Antonio - Ilo', 'Ilo - Moquegua San Antonio - Ilave - Puno',
     ARRAY['Terminal Terrestre Puno', 'Terminal Ilave', 'Terminal Moquegua San Antonio', 'Terminal Ilo'],
     ARRAY[85, 325, 120]),
  ('Titicaca Bus', 'Collasuyo - Candarave', 'Candarave - Collasuyo',
     ARRAY['Terminal Collasuyo', 'Terminal Candarave'],
     ARRAY[200]),
  ('Titicaca Bus', 'Moquegua - Omate', 'Omate - Moquegua',
     ARRAY['Terminal Terrestre Moquegua', 'Terminal Omate'],
     ARRAY[130]),
  ('Titicaca Bus', 'Moquegua San Antonio - Torata', 'Torata - Moquegua San Antonio',
     ARRAY['Terminal Moquegua San Antonio', 'Terminal Torata'],
     ARRAY[35]),
  ('Titicaca Bus', 'Puerto Maldonado - Laberinto', 'Laberinto - Puerto Maldonado',
     ARRAY['Terminal Terrestre Puerto Maldonado', 'Terminal Laberinto'],
     ARRAY[70]),
  ('Titicaca Bus', 'Puerto Maldonado Centro - Iberia - Iñapari', 'Iñapari - Iberia - Puerto Maldonado Centro',
     ARRAY['Terminal Puerto Maldonado Centro', 'Terminal Iberia', 'Terminal Iñapari'],
     ARRAY[205, 80]),
  ('Titicaca Bus', 'Tumbes - Puerto Pizarro', 'Puerto Pizarro - Tumbes',
     ARRAY['Terminal Terrestre Tumbes', 'Terminal Puerto Pizarro'],
     ARRAY[20]),
  ('Libertadores', 'Javier Prado - Pisco - Huaytará - Huamanga', 'Huamanga - Huaytará - Pisco - Javier Prado',
     ARRAY['Terminal Javier Prado', 'Terminal Pisco', 'Terminal Huaytará', 'Terminal Terrestre Huamanga'],
     ARRAY[375, 175, 245]),
  ('Libertadores', 'Huancavelica - Castrovirreyna - Pisco', 'Pisco - Castrovirreyna - Huancavelica',
     ARRAY['Terminal Terrestre Huancavelica', 'Terminal Castrovirreyna', 'Terminal Pisco'],
     ARRAY[165, 265]),
  ('Libertadores', 'Huancavelica - Lircay', 'Lircay - Huancavelica',
     ARRAY['Terminal Terrestre Huancavelica', 'Terminal Lircay'],
     ARRAY[80]),
  ('Libertadores', 'Libertadores Huamanga - San Francisco', 'San Francisco - Libertadores Huamanga',
     ARRAY['Terminal Libertadores Huamanga', 'Terminal San Francisco'],
     ARRAY[205]),
  ('Libertadores', 'Ica - Huaytará - Libertadores Huamanga', 'Libertadores Huamanga - Huaytará - Ica',
     ARRAY['Terminal Terrestre Ica', 'Terminal Huaytará', 'Terminal Libertadores Huamanga'],
     ARRAY[140, 285]);

CREATE TEMP TABLE _leg ON COMMIT DROP AS
SELECT d.empresa, d.ida AS ruta, g AS pos,
       d.terminales[g] AS origen, d.terminales[g + 1] AS destino, d.duraciones[g] AS dur
  FROM _ruta_def d
 CROSS JOIN LATERAL generate_series(1, array_length(d.duraciones, 1)) AS g
UNION ALL
SELECT d.empresa, d.vuelta, g,
       d.terminales[array_length(d.terminales, 1) - g + 1],
       d.terminales[array_length(d.terminales, 1) - g],
       d.duraciones[array_length(d.terminales, 1) - g]
  FROM _ruta_def d
 CROSS JOIN LATERAL generate_series(1, array_length(d.duraciones, 1)) AS g;

INSERT INTO tramo (id_terminal_origen, id_terminal_destino)
SELECT DISTINCT o.id, de.id
  FROM _leg l
  JOIN terminal o  ON o.nombre  = l.origen
  JOIN terminal de ON de.nombre = l.destino;

INSERT INTO ruta (id_empresa, nombre)
SELECT e.id, r.nombre
  FROM (SELECT empresa, ida AS nombre FROM _ruta_def UNION ALL SELECT empresa, vuelta FROM _ruta_def) r
  JOIN empresa e ON e.nombre = r.empresa;

INSERT INTO ruta_has_tramo (id_ruta, id_tramo, posicion, duracion_min)
SELECT r.id, t.id, l.pos, l.dur
  FROM _leg l
  JOIN empresa e   ON e.nombre = l.empresa
  JOIN ruta r      ON r.id_empresa = e.id AND r.nombre = l.ruta
  JOIN terminal o  ON o.nombre  = l.origen
  JOIN terminal de ON de.nombre = l.destino
  JOIN tramo t     ON t.id_terminal_origen = o.id AND t.id_terminal_destino = de.id;

-- ---------------------------------------------------------------------
-- 3. SERVICIOS, TIPOS DE ASIENTO, TIPOS DE BUS Y TARIFAS
--    Servicios genéricos (id_empresa NULL, los crea el administrador) y propios de cada empresa.
-- ---------------------------------------------------------------------
INSERT INTO servicio (id_empresa, nombre) VALUES
  (NULL, 'Wifi'),
  (NULL, 'Baño'),
  (NULL, 'Enchufes USB'),
  (NULL, 'Aire acondicionado'),
  (NULL, 'Calefacción'),
  (NULL, 'TV'),
  (NULL, 'Snack'),
  (NULL, 'Frazada');

INSERT INTO servicio (id_empresa, nombre)
SELECT e.id, v.nombre
  FROM (VALUES
    ('Transportes Andes', 'Menú a bordo'),
    ('Expreso Altiplano', 'Oxígeno a bordo'),
    ('Norte Express', 'Asiento 160°'),
    ('Pacífico Sur', 'Terramoza'),
    ('Selva Bus', 'Bodega refrigerada'),
    ('Ruta Inca', 'Guía de viaje'),
    ('Titicaca Bus', 'Oxígeno a bordo')
  ) AS v (empresa, nombre)
  JOIN empresa e ON e.nombre = v.empresa;

INSERT INTO tipo_asiento (id_empresa, nombre, tarifa_extra)
SELECT e.id, v.nombre, v.extra
  FROM (VALUES
    ('Transportes Andes', 'Cama', 40),
    ('Transportes Andes', 'Semicama', 15),
    ('Expreso Altiplano', 'Estándar', 0),
    ('Expreso Altiplano', 'Semicama', 15),
    ('Norte Express', 'Cama', 50),
    ('Norte Express', 'Semicama', 20),
    ('Sierra Central', 'Estándar', 0),
    ('Sierra Central', 'VIP', 25),
    ('Pacífico Sur', 'Cama', 45),
    ('Pacífico Sur', 'Semicama', 15),
    ('Selva Bus', 'Estándar', 0),
    ('Selva Bus', 'Semicama', 15),
    ('Costa Azul', 'Estándar', 0),
    ('Costa Azul', 'Semicama', 10),
    ('Ruta Inca', 'Cama', 40),
    ('Ruta Inca', 'Semicama', 15),
    ('Amazonía Express', 'Estándar', 0),
    ('Amazonía Express', 'Semicama', 15),
    ('Cóndor Tours', 'Estándar', 0),
    ('Cóndor Tours', 'Semicama', 15),
    ('Titicaca Bus', 'Estándar', 0),
    ('Titicaca Bus', 'Semicama', 15),
    ('Libertadores', 'Estándar', 0),
    ('Libertadores', 'VIP', 20)
  ) AS v (empresa, nombre, extra)
  JOIN empresa e ON e.nombre = v.empresa;

-- factor = multiplicador sobre el precio base del tramo
CREATE TEMP TABLE _tipo_bus_def (
  empresa TEXT, nombre TEXT, filas INT, por_fila INT, factor NUMERIC
) ON COMMIT DROP;
INSERT INTO _tipo_bus_def VALUES
  ('Transportes Andes', 'Premium 2+2', 10, 4, 1.20),
  ('Expreso Altiplano', 'Económico 2+2', 12, 4, 1.00),
  ('Expreso Altiplano', 'Ejecutivo 2+2', 10, 4, 1.15),
  ('Norte Express', 'Suite 1+1', 8, 2, 1.60),
  ('Norte Express', 'Semicama 2+2', 11, 4, 1.15),
  ('Sierra Central', 'Económico 2+2', 13, 4, 1.00),
  ('Sierra Central', 'VIP 2+2', 10, 4, 1.25),
  ('Pacífico Sur', 'Imperial 2+2', 11, 4, 1.30),
  ('Selva Bus', 'Selva 2+2', 12, 4, 1.05),
  ('Costa Azul', 'Interprovincial 2+2', 12, 4, 0.90),
  ('Ruta Inca', 'Cusqueño 2+2', 11, 4, 1.15),
  ('Amazonía Express', 'Amazónico 2+2', 12, 4, 1.05),
  ('Amazonía Express', 'Urbano 2+2', 10, 4, 0.85),
  ('Cóndor Tours', 'Andino 2+2', 11, 4, 1.05),
  ('Titicaca Bus', 'Altiplánico 2+2', 11, 4, 1.00),
  ('Libertadores', 'Libertador 2+2', 11, 4, 1.05);

INSERT INTO tipo_bus (id_empresa, nombre, filas, asientos_por_fila)
SELECT e.id, d.nombre, d.filas, d.por_fila
  FROM _tipo_bus_def d JOIN empresa e ON e.nombre = d.empresa;

-- Qué filas son de qué tipo de asiento (sin solaparse y cubriendo todas las filas)
INSERT INTO tipo_bus_has_tipo_asiento (id_tipo_bus, id_tipo_asiento, id_empresa, fila_desde, fila_hasta)
SELECT tb.id, ta.id, e.id, v.desde, v.hasta
  FROM (VALUES
    ('Transportes Andes', 'Premium 2+2', 'Cama', 1, 3),
    ('Transportes Andes', 'Premium 2+2', 'Semicama', 4, 10),
    ('Expreso Altiplano', 'Económico 2+2', 'Estándar', 1, 12),
    ('Expreso Altiplano', 'Ejecutivo 2+2', 'Semicama', 1, 3),
    ('Expreso Altiplano', 'Ejecutivo 2+2', 'Estándar', 4, 10),
    ('Norte Express', 'Suite 1+1', 'Cama', 1, 8),
    ('Norte Express', 'Semicama 2+2', 'Semicama', 1, 11),
    ('Sierra Central', 'Económico 2+2', 'Estándar', 1, 13),
    ('Sierra Central', 'VIP 2+2', 'VIP', 1, 3),
    ('Sierra Central', 'VIP 2+2', 'Estándar', 4, 10),
    ('Pacífico Sur', 'Imperial 2+2', 'Cama', 1, 4),
    ('Pacífico Sur', 'Imperial 2+2', 'Semicama', 5, 11),
    ('Selva Bus', 'Selva 2+2', 'Semicama', 1, 4),
    ('Selva Bus', 'Selva 2+2', 'Estándar', 5, 12),
    ('Costa Azul', 'Interprovincial 2+2', 'Semicama', 1, 3),
    ('Costa Azul', 'Interprovincial 2+2', 'Estándar', 4, 12),
    ('Ruta Inca', 'Cusqueño 2+2', 'Cama', 1, 3),
    ('Ruta Inca', 'Cusqueño 2+2', 'Semicama', 4, 11),
    ('Amazonía Express', 'Amazónico 2+2', 'Semicama', 1, 3),
    ('Amazonía Express', 'Amazónico 2+2', 'Estándar', 4, 12),
    ('Amazonía Express', 'Urbano 2+2', 'Estándar', 1, 10),
    ('Cóndor Tours', 'Andino 2+2', 'Semicama', 1, 3),
    ('Cóndor Tours', 'Andino 2+2', 'Estándar', 4, 11),
    ('Titicaca Bus', 'Altiplánico 2+2', 'Semicama', 1, 3),
    ('Titicaca Bus', 'Altiplánico 2+2', 'Estándar', 4, 11),
    ('Libertadores', 'Libertador 2+2', 'VIP', 1, 3),
    ('Libertadores', 'Libertador 2+2', 'Estándar', 4, 11)
  ) AS v (empresa, tipo_bus, tipo_asiento, desde, hasta)
  JOIN empresa e       ON e.nombre = v.empresa
  JOIN tipo_bus tb     ON tb.id_empresa = e.id AND tb.nombre = v.tipo_bus
  JOIN tipo_asiento ta ON ta.id_empresa = e.id AND ta.nombre = v.tipo_asiento;

-- Tarifa de CADA tipo de bus de la empresa para CADA tramo de sus rutas
INSERT INTO tarifa (id_tipo_bus, id_tramo, monto_base)
SELECT tb.id, t.id, ROUND(GREATEST(10, l.dur * 0.11) * d.factor, 0)
  FROM (SELECT DISTINCT empresa, origen, destino, dur FROM _leg) l
  JOIN _tipo_bus_def d ON d.empresa = l.empresa
  JOIN empresa e   ON e.nombre = l.empresa
  JOIN tipo_bus tb ON tb.id_empresa = e.id AND tb.nombre = d.nombre
  JOIN terminal o  ON o.nombre  = l.origen
  JOIN terminal de ON de.nombre = l.destino
  JOIN tramo t     ON t.id_terminal_origen = o.id AND t.id_terminal_destino = de.id
ON CONFLICT (id_tipo_bus, id_tramo) DO NOTHING;   -- dos empresas pueden compartir tramo, pero no tipo de bus

-- ---------------------------------------------------------------------
-- 4. HORARIOS, PLANES, BUSES Y CHOFERES
--    Un plan = una ruta + una hora de salida + su bus + sus choferes. Un bus por plan.
-- ---------------------------------------------------------------------
CREATE TEMP TABLE _plan_def ON COMMIT DROP AS
SELECT v.empresa, v.ruta, v.hora_local::time AS hora_local, v.tipo_bus,
       ((v.hora_local::time) - (SELECT desfase_utc_min FROM pais WHERE nombre = 'Perú') * INTERVAL '1 minute')::time AS hora_utc
  FROM (VALUES
    ('Transportes Andes', 'Atocongo - Cañete - Chincha - Pisco - Ica - Nazca - Camaná - Arequipa', '17:00', 'Premium 2+2'),
    ('Transportes Andes', 'Arequipa - Camaná - Nazca - Ica - Pisco - Chincha - Cañete - Atocongo', '17:30', 'Premium 2+2'),
    ('Transportes Andes', 'Atocongo - Cañete - Chincha - Pisco - Ica - Nazca - Camaná - Arequipa', '20:30', 'Premium 2+2'),
    ('Transportes Andes', 'Arequipa - Camaná - Nazca - Ica - Pisco - Chincha - Cañete - Atocongo', '21:00', 'Premium 2+2'),
    ('Transportes Andes', 'Arequipa - Juliaca - Puno', '08:00', 'Premium 2+2'),
    ('Transportes Andes', 'Puno - Juliaca - Arequipa', '08:30', 'Premium 2+2'),
    ('Transportes Andes', 'Arequipa - Juliaca - Puno', '22:00', 'Premium 2+2'),
    ('Transportes Andes', 'Puno - Juliaca - Arequipa', '22:30', 'Premium 2+2'),
    ('Transportes Andes', 'Terrapuerto Arequipa - Cusco', '09:00', 'Premium 2+2'),
    ('Transportes Andes', 'Cusco - Terrapuerto Arequipa', '09:30', 'Premium 2+2'),
    ('Transportes Andes', 'Terrapuerto Arequipa - Cusco', '21:00', 'Premium 2+2'),
    ('Transportes Andes', 'Cusco - Terrapuerto Arequipa', '21:30', 'Premium 2+2'),
    ('Transportes Andes', 'Arequipa - Chivay', '06:30', 'Premium 2+2'),
    ('Transportes Andes', 'Chivay - Arequipa', '07:00', 'Premium 2+2'),
    ('Transportes Andes', 'Arequipa - Chivay', '13:00', 'Premium 2+2'),
    ('Transportes Andes', 'Chivay - Arequipa', '13:30', 'Premium 2+2'),
    ('Expreso Altiplano', 'Cusco - Sicuani - Ayaviri - Juliaca - Puno', '07:00', 'Ejecutivo 2+2'),
    ('Expreso Altiplano', 'Puno - Juliaca - Ayaviri - Sicuani - Cusco', '07:30', 'Ejecutivo 2+2'),
    ('Expreso Altiplano', 'Cusco - Sicuani - Ayaviri - Juliaca - Puno', '13:30', 'Ejecutivo 2+2'),
    ('Expreso Altiplano', 'Puno - Juliaca - Ayaviri - Sicuani - Cusco', '14:00', 'Ejecutivo 2+2'),
    ('Expreso Altiplano', 'Cusco - Sicuani - Ayaviri - Juliaca - Puno', '22:00', 'Ejecutivo 2+2'),
    ('Expreso Altiplano', 'Puno - Juliaca - Ayaviri - Sicuani - Cusco', '22:30', 'Ejecutivo 2+2'),
    ('Expreso Altiplano', 'Puno - Ilave - Desaguadero', '06:00', 'Económico 2+2'),
    ('Expreso Altiplano', 'Desaguadero - Ilave - Puno', '06:30', 'Económico 2+2'),
    ('Expreso Altiplano', 'Puno - Ilave - Desaguadero', '11:00', 'Económico 2+2'),
    ('Expreso Altiplano', 'Desaguadero - Ilave - Puno', '11:30', 'Económico 2+2'),
    ('Expreso Altiplano', 'Puno - Ilave - Desaguadero', '16:00', 'Económico 2+2'),
    ('Expreso Altiplano', 'Desaguadero - Ilave - Puno', '16:30', 'Económico 2+2'),
    ('Expreso Altiplano', 'Collasuyo - Tarata - Ilave - Puno', '07:30', 'Económico 2+2'),
    ('Expreso Altiplano', 'Puno - Ilave - Tarata - Collasuyo', '08:00', 'Económico 2+2'),
    ('Expreso Altiplano', 'Collasuyo - Tarata - Ilave - Puno', '20:00', 'Económico 2+2'),
    ('Expreso Altiplano', 'Puno - Ilave - Tarata - Collasuyo', '20:30', 'Económico 2+2'),
    ('Expreso Altiplano', 'Cusco Huancaro - Espinar', '08:00', 'Económico 2+2'),
    ('Expreso Altiplano', 'Espinar - Cusco Huancaro', '08:30', 'Económico 2+2'),
    ('Expreso Altiplano', 'Cusco Huancaro - Espinar', '15:00', 'Económico 2+2'),
    ('Expreso Altiplano', 'Espinar - Cusco Huancaro', '15:30', 'Económico 2+2'),
    ('Expreso Altiplano', 'Juliaca - Terrapuerto Arequipa', '09:30', 'Ejecutivo 2+2'),
    ('Expreso Altiplano', 'Terrapuerto Arequipa - Juliaca', '10:00', 'Ejecutivo 2+2'),
    ('Expreso Altiplano', 'Juliaca - Terrapuerto Arequipa', '23:00', 'Ejecutivo 2+2'),
    ('Expreso Altiplano', 'Terrapuerto Arequipa - Juliaca', '23:30', 'Ejecutivo 2+2'),
    ('Norte Express', 'Plaza Norte - Tumbes (10 paradas)', '15:00', 'Semicama 2+2'),
    ('Norte Express', 'Tumbes - Plaza Norte (10 paradas)', '15:30', 'Semicama 2+2'),
    ('Norte Express', 'Plaza Norte - Tumbes (10 paradas)', '19:00', 'Semicama 2+2'),
    ('Norte Express', 'Tumbes - Plaza Norte (10 paradas)', '19:30', 'Semicama 2+2'),
    ('Norte Express', 'Plaza Norte - Trujillo - Chiclayo - Piura', '21:00', 'Suite 1+1'),
    ('Norte Express', 'Piura - Chiclayo - Trujillo - Plaza Norte', '21:30', 'Suite 1+1'),
    ('Norte Express', 'Chiclayo Epsel - Lambayeque - Motupe - Olmos', '07:00', 'Semicama 2+2'),
    ('Norte Express', 'Olmos - Motupe - Lambayeque - Chiclayo Epsel', '07:30', 'Semicama 2+2'),
    ('Norte Express', 'Chiclayo Epsel - Lambayeque - Motupe - Olmos', '12:00', 'Semicama 2+2'),
    ('Norte Express', 'Olmos - Motupe - Lambayeque - Chiclayo Epsel', '12:30', 'Semicama 2+2'),
    ('Norte Express', 'Chiclayo Epsel - Lambayeque - Motupe - Olmos', '17:00', 'Semicama 2+2'),
    ('Norte Express', 'Olmos - Motupe - Lambayeque - Chiclayo Epsel', '17:30', 'Semicama 2+2'),
    ('Norte Express', 'Piura Castilla - Talara - Máncora - Zorritos - Tumbes - Zarumilla - Aguas Verdes', '06:00', 'Semicama 2+2'),
    ('Norte Express', 'Aguas Verdes - Zarumilla - Tumbes - Zorritos - Máncora - Talara - Piura Castilla', '06:30', 'Semicama 2+2'),
    ('Norte Express', 'Piura Castilla - Talara - Máncora - Zorritos - Tumbes - Zarumilla - Aguas Verdes', '14:00', 'Semicama 2+2'),
    ('Norte Express', 'Aguas Verdes - Zarumilla - Tumbes - Zorritos - Máncora - Talara - Piura Castilla', '14:30', 'Semicama 2+2'),
    ('Norte Express', 'Piura - Paita', '07:30', 'Semicama 2+2'),
    ('Norte Express', 'Paita - Piura', '08:00', 'Semicama 2+2'),
    ('Norte Express', 'Piura - Paita', '12:30', 'Semicama 2+2'),
    ('Norte Express', 'Paita - Piura', '13:00', 'Semicama 2+2'),
    ('Norte Express', 'Piura - Paita', '18:00', 'Semicama 2+2'),
    ('Norte Express', 'Paita - Piura', '18:30', 'Semicama 2+2'),
    ('Norte Express', 'Piura Castilla - Chulucanas', '08:00', 'Semicama 2+2'),
    ('Norte Express', 'Chulucanas - Piura Castilla', '08:30', 'Semicama 2+2'),
    ('Norte Express', 'Piura Castilla - Chulucanas', '16:00', 'Semicama 2+2'),
    ('Norte Express', 'Chulucanas - Piura Castilla', '16:30', 'Semicama 2+2'),
    ('Sierra Central', 'Javier Prado - La Oroya - Jauja - Huancayo', '07:00', 'VIP 2+2'),
    ('Sierra Central', 'Huancayo - Jauja - La Oroya - Javier Prado', '07:30', 'VIP 2+2'),
    ('Sierra Central', 'Javier Prado - La Oroya - Jauja - Huancayo', '13:00', 'VIP 2+2'),
    ('Sierra Central', 'Huancayo - Jauja - La Oroya - Javier Prado', '13:30', 'VIP 2+2'),
    ('Sierra Central', 'Javier Prado - La Oroya - Jauja - Huancayo', '22:30', 'VIP 2+2'),
    ('Sierra Central', 'Huancayo - Jauja - La Oroya - Javier Prado', '23:00', 'VIP 2+2'),
    ('Sierra Central', 'Huancayo - Pampas - Huancavelica', '06:30', 'Económico 2+2'),
    ('Sierra Central', 'Huancavelica - Pampas - Huancayo', '07:00', 'Económico 2+2'),
    ('Sierra Central', 'Huancayo - Pampas - Huancavelica', '14:00', 'Económico 2+2'),
    ('Sierra Central', 'Huancavelica - Pampas - Huancayo', '14:30', 'Económico 2+2'),
    ('Sierra Central', 'Javier Prado - La Oroya - Tarma - La Merced - Satipo', '08:00', 'Económico 2+2'),
    ('Sierra Central', 'Satipo - La Merced - Tarma - La Oroya - Javier Prado', '08:30', 'Económico 2+2'),
    ('Sierra Central', 'Javier Prado - La Oroya - Tarma - La Merced - Satipo', '21:30', 'Económico 2+2'),
    ('Sierra Central', 'Satipo - La Merced - Tarma - La Oroya - Javier Prado', '22:00', 'Económico 2+2'),
    ('Sierra Central', 'Huancayo - Huanta - Huamanga', '07:30', 'VIP 2+2'),
    ('Sierra Central', 'Huamanga - Huanta - Huancayo', '08:00', 'VIP 2+2'),
    ('Sierra Central', 'Huancayo - Huanta - Huamanga', '20:30', 'VIP 2+2'),
    ('Sierra Central', 'Huamanga - Huanta - Huancayo', '21:00', 'VIP 2+2'),
    ('Pacífico Sur', 'Atocongo - Terrapuerto Arequipa', '15:00', 'Imperial 2+2'),
    ('Pacífico Sur', 'Terrapuerto Arequipa - Atocongo', '15:30', 'Imperial 2+2'),
    ('Pacífico Sur', 'Atocongo - Terrapuerto Arequipa', '19:30', 'Imperial 2+2'),
    ('Pacífico Sur', 'Terrapuerto Arequipa - Atocongo', '20:00', 'Imperial 2+2'),
    ('Pacífico Sur', 'Arequipa - Moquegua - Manuel A. Odría', '08:30', 'Imperial 2+2'),
    ('Pacífico Sur', 'Manuel A. Odría - Moquegua - Arequipa', '09:00', 'Imperial 2+2'),
    ('Pacífico Sur', 'Arequipa - Moquegua - Manuel A. Odría', '18:00', 'Imperial 2+2'),
    ('Pacífico Sur', 'Manuel A. Odría - Moquegua - Arequipa', '18:30', 'Imperial 2+2'),
    ('Pacífico Sur', 'Manuel A. Odría - Locumba - Ilo', '07:00', 'Imperial 2+2'),
    ('Pacífico Sur', 'Ilo - Locumba - Manuel A. Odría', '07:30', 'Imperial 2+2'),
    ('Pacífico Sur', 'Manuel A. Odría - Locumba - Ilo', '15:00', 'Imperial 2+2'),
    ('Pacífico Sur', 'Ilo - Locumba - Manuel A. Odría', '15:30', 'Imperial 2+2'),
    ('Pacífico Sur', 'Terrapuerto Arequipa - Mollendo', '07:30', 'Imperial 2+2'),
    ('Pacífico Sur', 'Mollendo - Terrapuerto Arequipa', '08:00', 'Imperial 2+2'),
    ('Pacífico Sur', 'Terrapuerto Arequipa - Mollendo', '16:30', 'Imperial 2+2'),
    ('Pacífico Sur', 'Mollendo - Terrapuerto Arequipa', '17:00', 'Imperial 2+2'),
    ('Pacífico Sur', 'Callao Faucett - Atocongo - Ica - Nazca', '21:00', 'Imperial 2+2'),
    ('Pacífico Sur', 'Nazca - Ica - Atocongo - Callao Faucett', '21:30', 'Imperial 2+2'),
    ('Selva Bus', 'Chiclayo - Jaén - Bagua Grande - Pedro Ruiz - Rioja - Moyobamba - Tarapoto', '16:00', 'Selva 2+2'),
    ('Selva Bus', 'Tarapoto - Moyobamba - Rioja - Pedro Ruiz - Bagua Grande - Jaén - Chiclayo', '16:30', 'Selva 2+2'),
    ('Selva Bus', 'Chiclayo - Jaén - Bagua Grande - Pedro Ruiz - Rioja - Moyobamba - Tarapoto', '19:30', 'Selva 2+2'),
    ('Selva Bus', 'Tarapoto - Moyobamba - Rioja - Pedro Ruiz - Bagua Grande - Jaén - Chiclayo', '20:00', 'Selva 2+2'),
    ('Selva Bus', 'Pedro Ruiz - Chachapoyas', '07:00', 'Selva 2+2'),
    ('Selva Bus', 'Chachapoyas - Pedro Ruiz', '07:30', 'Selva 2+2'),
    ('Selva Bus', 'Pedro Ruiz - Chachapoyas', '14:00', 'Selva 2+2'),
    ('Selva Bus', 'Chachapoyas - Pedro Ruiz', '14:30', 'Selva 2+2'),
    ('Selva Bus', 'Chachapoyas - Rodríguez de Mendoza', '08:00', 'Selva 2+2'),
    ('Selva Bus', 'Rodríguez de Mendoza - Chachapoyas', '08:30', 'Selva 2+2'),
    ('Selva Bus', 'Chachapoyas - Rodríguez de Mendoza', '15:00', 'Selva 2+2'),
    ('Selva Bus', 'Rodríguez de Mendoza - Chachapoyas', '15:30', 'Selva 2+2'),
    ('Selva Bus', 'Bagua Grande - Bagua', '07:00', 'Selva 2+2'),
    ('Selva Bus', 'Bagua - Bagua Grande', '07:30', 'Selva 2+2'),
    ('Selva Bus', 'Bagua Grande - Bagua', '13:00', 'Selva 2+2'),
    ('Selva Bus', 'Bagua - Bagua Grande', '13:30', 'Selva 2+2'),
    ('Selva Bus', 'Bagua Grande - Bagua', '18:00', 'Selva 2+2'),
    ('Selva Bus', 'Bagua - Bagua Grande', '18:30', 'Selva 2+2'),
    ('Selva Bus', 'Tarapoto - Yurimaguas', '06:00', 'Selva 2+2'),
    ('Selva Bus', 'Yurimaguas - Tarapoto', '06:30', 'Selva 2+2'),
    ('Selva Bus', 'Tarapoto - Yurimaguas', '12:00', 'Selva 2+2'),
    ('Selva Bus', 'Yurimaguas - Tarapoto', '12:30', 'Selva 2+2'),
    ('Selva Bus', 'Tarapoto - Yurimaguas', '17:00', 'Selva 2+2'),
    ('Selva Bus', 'Yurimaguas - Tarapoto', '17:30', 'Selva 2+2'),
    ('Selva Bus', 'Tarapoto - Juanjuí - Tocache', '07:00', 'Selva 2+2'),
    ('Selva Bus', 'Tocache - Juanjuí - Tarapoto', '07:30', 'Selva 2+2'),
    ('Selva Bus', 'Tarapoto - Juanjuí - Tocache', '15:30', 'Selva 2+2'),
    ('Selva Bus', 'Tocache - Juanjuí - Tarapoto', '16:00', 'Selva 2+2'),
    ('Selva Bus', 'Plaza Norte - Chiclayo - Chota', '16:30', 'Selva 2+2'),
    ('Selva Bus', 'Chota - Chiclayo - Plaza Norte', '17:00', 'Selva 2+2'),
    ('Costa Azul', 'Callao Faucett - Atocongo - Cañete - Chincha - Pisco - Ica', '06:00', 'Interprovincial 2+2'),
    ('Costa Azul', 'Ica - Pisco - Chincha - Cañete - Atocongo - Callao Faucett', '06:30', 'Interprovincial 2+2'),
    ('Costa Azul', 'Callao Faucett - Atocongo - Cañete - Chincha - Pisco - Ica', '10:00', 'Interprovincial 2+2'),
    ('Costa Azul', 'Ica - Pisco - Chincha - Cañete - Atocongo - Callao Faucett', '10:30', 'Interprovincial 2+2'),
    ('Costa Azul', 'Callao Faucett - Atocongo - Cañete - Chincha - Pisco - Ica', '14:00', 'Interprovincial 2+2'),
    ('Costa Azul', 'Ica - Pisco - Chincha - Cañete - Atocongo - Callao Faucett', '14:30', 'Interprovincial 2+2'),
    ('Costa Azul', 'Callao Faucett - Atocongo - Cañete - Chincha - Pisco - Ica', '18:00', 'Interprovincial 2+2'),
    ('Costa Azul', 'Ica - Pisco - Chincha - Cañete - Atocongo - Callao Faucett', '18:30', 'Interprovincial 2+2'),
    ('Costa Azul', 'Ventanilla - Huacho - Barranca', '06:30', 'Interprovincial 2+2'),
    ('Costa Azul', 'Barranca - Huacho - Ventanilla', '07:00', 'Interprovincial 2+2'),
    ('Costa Azul', 'Ventanilla - Huacho - Barranca', '11:00', 'Interprovincial 2+2'),
    ('Costa Azul', 'Barranca - Huacho - Ventanilla', '11:30', 'Interprovincial 2+2'),
    ('Costa Azul', 'Ventanilla - Huacho - Barranca', '16:00', 'Interprovincial 2+2'),
    ('Costa Azul', 'Barranca - Huacho - Ventanilla', '16:30', 'Interprovincial 2+2'),
    ('Costa Azul', 'Bellavista - Huacho', '07:00', 'Interprovincial 2+2'),
    ('Costa Azul', 'Huacho - Bellavista', '07:30', 'Interprovincial 2+2'),
    ('Costa Azul', 'Bellavista - Huacho', '17:30', 'Interprovincial 2+2'),
    ('Costa Azul', 'Huacho - Bellavista', '18:00', 'Interprovincial 2+2'),
    ('Costa Azul', 'Carmen de la Legua - Chincha - Ica - Palpa - Nazca', '07:30', 'Interprovincial 2+2'),
    ('Costa Azul', 'Nazca - Palpa - Ica - Chincha - Carmen de la Legua', '08:00', 'Interprovincial 2+2'),
    ('Costa Azul', 'Carmen de la Legua - Chincha - Ica - Palpa - Nazca', '21:00', 'Interprovincial 2+2'),
    ('Costa Azul', 'Nazca - Palpa - Ica - Chincha - Carmen de la Legua', '21:30', 'Interprovincial 2+2'),
    ('Costa Azul', 'La Perla - Cañete', '08:00', 'Interprovincial 2+2'),
    ('Costa Azul', 'Cañete - La Perla', '08:30', 'Interprovincial 2+2'),
    ('Costa Azul', 'La Perla - Cañete', '13:00', 'Interprovincial 2+2'),
    ('Costa Azul', 'Cañete - La Perla', '13:30', 'Interprovincial 2+2'),
    ('Costa Azul', 'La Perla - Cañete', '19:00', 'Interprovincial 2+2'),
    ('Costa Azul', 'Cañete - La Perla', '19:30', 'Interprovincial 2+2'),
    ('Ruta Inca', 'Cusco Huancaro - Abancay - Andahuaylas - Chincheros - Libertadores Huamanga', '18:30', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Libertadores Huamanga - Chincheros - Andahuaylas - Abancay - Cusco Huancaro', '19:00', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Nazca - Puquio - Chalhuanca - Las Américas Abancay - Cusco', '16:00', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Cusco - Las Américas Abancay - Chalhuanca - Puquio - Nazca', '16:30', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Cusco - Urubamba', '06:00', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Urubamba - Cusco', '06:30', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Cusco - Urubamba', '10:00', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Urubamba - Cusco', '10:30', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Cusco - Urubamba', '15:00', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Urubamba - Cusco', '15:30', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Cusco Huancaro - Quillabamba', '07:00', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Quillabamba - Cusco Huancaro', '07:30', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Cusco Huancaro - Quillabamba', '19:00', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Quillabamba - Cusco Huancaro', '19:30', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Cusco - Mazuko - Puerto Maldonado', '08:00', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Puerto Maldonado - Mazuko - Cusco', '08:30', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Cusco - Mazuko - Puerto Maldonado', '20:00', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Puerto Maldonado - Mazuko - Cusco', '20:30', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Abancay - Andahuaylas', '08:00', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Andahuaylas - Abancay', '08:30', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Abancay - Andahuaylas', '14:00', 'Cusqueño 2+2'),
    ('Ruta Inca', 'Andahuaylas - Abancay', '14:30', 'Cusqueño 2+2'),
    ('Amazonía Express', 'Plaza Norte - Pucallpa (7 paradas)', '16:00', 'Amazónico 2+2'),
    ('Amazonía Express', 'Pucallpa - Plaza Norte (7 paradas)', '16:30', 'Amazónico 2+2'),
    ('Amazonía Express', 'Plaza Norte - Pucallpa (7 paradas)', '19:00', 'Amazónico 2+2'),
    ('Amazonía Express', 'Pucallpa - Plaza Norte (7 paradas)', '19:30', 'Amazónico 2+2'),
    ('Amazonía Express', 'Tingo María - Aucayacu - Tocache', '07:00', 'Amazónico 2+2'),
    ('Amazonía Express', 'Tocache - Aucayacu - Tingo María', '07:30', 'Amazónico 2+2'),
    ('Amazonía Express', 'Tingo María - Aucayacu - Tocache', '14:00', 'Amazónico 2+2'),
    ('Amazonía Express', 'Tocache - Aucayacu - Tingo María', '14:30', 'Amazónico 2+2'),
    ('Amazonía Express', 'Cerro de Pasco - Yanahuanca', '07:30', 'Amazónico 2+2'),
    ('Amazonía Express', 'Yanahuanca - Cerro de Pasco', '08:00', 'Amazónico 2+2'),
    ('Amazonía Express', 'Cerro de Pasco - Yanahuanca', '15:00', 'Amazónico 2+2'),
    ('Amazonía Express', 'Yanahuanca - Cerro de Pasco', '15:30', 'Amazónico 2+2'),
    ('Amazonía Express', 'La Merced - Villa Rica - Oxapampa - Puerto Bermúdez', '06:30', 'Amazónico 2+2'),
    ('Amazonía Express', 'Puerto Bermúdez - Oxapampa - Villa Rica - La Merced', '07:00', 'Amazónico 2+2'),
    ('Amazonía Express', 'La Merced - Villa Rica - Oxapampa - Puerto Bermúdez', '13:30', 'Amazónico 2+2'),
    ('Amazonía Express', 'Puerto Bermúdez - Oxapampa - Villa Rica - La Merced', '14:00', 'Amazónico 2+2'),
    ('Amazonía Express', 'Huánuco - La Unión', '08:00', 'Amazónico 2+2'),
    ('Amazonía Express', 'La Unión - Huánuco', '08:30', 'Amazónico 2+2'),
    ('Amazonía Express', 'Huánuco - La Unión', '15:00', 'Amazónico 2+2'),
    ('Amazonía Express', 'La Unión - Huánuco', '15:30', 'Amazónico 2+2'),
    ('Amazonía Express', 'Iquitos - San Juan Bautista - Santa Clara - Nauta', '06:00', 'Urbano 2+2'),
    ('Amazonía Express', 'Nauta - Santa Clara - San Juan Bautista - Iquitos', '06:30', 'Urbano 2+2'),
    ('Amazonía Express', 'Iquitos - San Juan Bautista - Santa Clara - Nauta', '09:00', 'Urbano 2+2'),
    ('Amazonía Express', 'Nauta - Santa Clara - San Juan Bautista - Iquitos', '09:30', 'Urbano 2+2'),
    ('Amazonía Express', 'Iquitos - San Juan Bautista - Santa Clara - Nauta', '12:00', 'Urbano 2+2'),
    ('Amazonía Express', 'Nauta - Santa Clara - San Juan Bautista - Iquitos', '12:30', 'Urbano 2+2'),
    ('Amazonía Express', 'Iquitos - San Juan Bautista - Santa Clara - Nauta', '15:00', 'Urbano 2+2'),
    ('Amazonía Express', 'Nauta - Santa Clara - San Juan Bautista - Iquitos', '15:30', 'Urbano 2+2'),
    ('Amazonía Express', 'Iquitos - San Juan Bautista - Santa Clara - Nauta', '18:00', 'Urbano 2+2'),
    ('Amazonía Express', 'Nauta - Santa Clara - San Juan Bautista - Iquitos', '18:30', 'Urbano 2+2'),
    ('Amazonía Express', 'Pucallpa Centro - Campo Verde - Neshuya', '06:30', 'Urbano 2+2'),
    ('Amazonía Express', 'Neshuya - Campo Verde - Pucallpa Centro', '07:00', 'Urbano 2+2'),
    ('Amazonía Express', 'Pucallpa Centro - Campo Verde - Neshuya', '11:30', 'Urbano 2+2'),
    ('Amazonía Express', 'Neshuya - Campo Verde - Pucallpa Centro', '12:00', 'Urbano 2+2'),
    ('Amazonía Express', 'Pucallpa Centro - Campo Verde - Neshuya', '16:30', 'Urbano 2+2'),
    ('Amazonía Express', 'Neshuya - Campo Verde - Pucallpa Centro', '17:00', 'Urbano 2+2'),
    ('Cóndor Tours', 'Plaza Norte - Barranca - Huaraz - Caraz', '08:00', 'Andino 2+2'),
    ('Cóndor Tours', 'Caraz - Huaraz - Barranca - Plaza Norte', '08:30', 'Andino 2+2'),
    ('Cóndor Tours', 'Plaza Norte - Barranca - Huaraz - Caraz', '21:30', 'Andino 2+2'),
    ('Cóndor Tours', 'Caraz - Huaraz - Barranca - Plaza Norte', '22:00', 'Andino 2+2'),
    ('Cóndor Tours', 'El Chimbador - Casma - Huaraz Norte', '07:00', 'Andino 2+2'),
    ('Cóndor Tours', 'Huaraz Norte - Casma - El Chimbador', '07:30', 'Andino 2+2'),
    ('Cóndor Tours', 'El Chimbador - Casma - Huaraz Norte', '20:00', 'Andino 2+2'),
    ('Cóndor Tours', 'Huaraz Norte - Casma - El Chimbador', '20:30', 'Andino 2+2'),
    ('Cóndor Tours', 'Trujillo Norte - Otuzco - Huamachuco', '07:00', 'Andino 2+2'),
    ('Cóndor Tours', 'Huamachuco - Otuzco - Trujillo Norte', '07:30', 'Andino 2+2'),
    ('Cóndor Tours', 'Trujillo Norte - Otuzco - Huamachuco', '19:30', 'Andino 2+2'),
    ('Cóndor Tours', 'Huamachuco - Otuzco - Trujillo Norte', '20:00', 'Andino 2+2'),
    ('Cóndor Tours', 'Huamachuco - Cajabamba - Cajamarca', '08:00', 'Andino 2+2'),
    ('Cóndor Tours', 'Cajamarca - Cajabamba - Huamachuco', '08:30', 'Andino 2+2'),
    ('Cóndor Tours', 'Huamachuco - Cajabamba - Cajamarca', '14:00', 'Andino 2+2'),
    ('Cóndor Tours', 'Cajamarca - Cajabamba - Huamachuco', '14:30', 'Andino 2+2'),
    ('Cóndor Tours', 'Trujillo - Chepén - Cajamarca', '09:00', 'Andino 2+2'),
    ('Cóndor Tours', 'Cajamarca - Chepén - Trujillo', '09:30', 'Andino 2+2'),
    ('Cóndor Tours', 'Trujillo - Chepén - Cajamarca', '22:00', 'Andino 2+2'),
    ('Cóndor Tours', 'Cajamarca - Chepén - Trujillo', '22:30', 'Andino 2+2'),
    ('Cóndor Tours', 'Cajamarca - Celendín', '07:30', 'Andino 2+2'),
    ('Cóndor Tours', 'Celendín - Cajamarca', '08:00', 'Andino 2+2'),
    ('Cóndor Tours', 'Cajamarca - Celendín', '14:30', 'Andino 2+2'),
    ('Cóndor Tours', 'Celendín - Cajamarca', '15:00', 'Andino 2+2'),
    ('Cóndor Tours', 'Chiclayo Epsel - Ferreñafe - Chota', '08:30', 'Andino 2+2'),
    ('Cóndor Tours', 'Chota - Ferreñafe - Chiclayo Epsel', '09:00', 'Andino 2+2'),
    ('Cóndor Tours', 'Chiclayo Epsel - Ferreñafe - Chota', '20:30', 'Andino 2+2'),
    ('Cóndor Tours', 'Chota - Ferreñafe - Chiclayo Epsel', '21:00', 'Andino 2+2'),
    ('Titicaca Bus', 'Juliaca - Macusani - Mazuko - Puerto Maldonado Centro', '15:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Puerto Maldonado Centro - Mazuko - Macusani - Juliaca', '15:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Juliaca - Macusani - Mazuko - Puerto Maldonado Centro', '19:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Puerto Maldonado Centro - Mazuko - Macusani - Juliaca', '19:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Puno - Ilave - Moquegua San Antonio - Ilo', '08:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Ilo - Moquegua San Antonio - Ilave - Puno', '08:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Puno - Ilave - Moquegua San Antonio - Ilo', '21:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Ilo - Moquegua San Antonio - Ilave - Puno', '21:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Collasuyo - Candarave', '07:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Candarave - Collasuyo', '07:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Collasuyo - Candarave', '14:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Candarave - Collasuyo', '14:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Moquegua - Omate', '07:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Omate - Moquegua', '08:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Moquegua - Omate', '15:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Omate - Moquegua', '16:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Moquegua San Antonio - Torata', '07:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Torata - Moquegua San Antonio', '07:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Moquegua San Antonio - Torata', '12:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Torata - Moquegua San Antonio', '12:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Moquegua San Antonio - Torata', '17:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Torata - Moquegua San Antonio', '17:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Puerto Maldonado - Laberinto', '06:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Laberinto - Puerto Maldonado', '07:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Puerto Maldonado - Laberinto', '12:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Laberinto - Puerto Maldonado', '13:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Puerto Maldonado - Laberinto', '17:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Laberinto - Puerto Maldonado', '18:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Puerto Maldonado Centro - Iberia - Iñapari', '07:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Iñapari - Iberia - Puerto Maldonado Centro', '07:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Puerto Maldonado Centro - Iberia - Iñapari', '14:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Iñapari - Iberia - Puerto Maldonado Centro', '14:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Tumbes - Puerto Pizarro', '08:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Puerto Pizarro - Tumbes', '08:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Tumbes - Puerto Pizarro', '12:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Puerto Pizarro - Tumbes', '12:30', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Tumbes - Puerto Pizarro', '16:00', 'Altiplánico 2+2'),
    ('Titicaca Bus', 'Puerto Pizarro - Tumbes', '16:30', 'Altiplánico 2+2'),
    ('Libertadores', 'Javier Prado - Pisco - Huaytará - Huamanga', '08:00', 'Libertador 2+2'),
    ('Libertadores', 'Huamanga - Huaytará - Pisco - Javier Prado', '08:30', 'Libertador 2+2'),
    ('Libertadores', 'Javier Prado - Pisco - Huaytará - Huamanga', '20:30', 'Libertador 2+2'),
    ('Libertadores', 'Huamanga - Huaytará - Pisco - Javier Prado', '21:00', 'Libertador 2+2'),
    ('Libertadores', 'Huancavelica - Castrovirreyna - Pisco', '07:00', 'Libertador 2+2'),
    ('Libertadores', 'Pisco - Castrovirreyna - Huancavelica', '07:30', 'Libertador 2+2'),
    ('Libertadores', 'Huancavelica - Castrovirreyna - Pisco', '19:00', 'Libertador 2+2'),
    ('Libertadores', 'Pisco - Castrovirreyna - Huancavelica', '19:30', 'Libertador 2+2'),
    ('Libertadores', 'Huancavelica - Lircay', '07:30', 'Libertador 2+2'),
    ('Libertadores', 'Lircay - Huancavelica', '08:00', 'Libertador 2+2'),
    ('Libertadores', 'Huancavelica - Lircay', '14:00', 'Libertador 2+2'),
    ('Libertadores', 'Lircay - Huancavelica', '14:30', 'Libertador 2+2'),
    ('Libertadores', 'Libertadores Huamanga - San Francisco', '06:00', 'Libertador 2+2'),
    ('Libertadores', 'San Francisco - Libertadores Huamanga', '06:30', 'Libertador 2+2'),
    ('Libertadores', 'Libertadores Huamanga - San Francisco', '19:00', 'Libertador 2+2'),
    ('Libertadores', 'San Francisco - Libertadores Huamanga', '19:30', 'Libertador 2+2'),
    ('Libertadores', 'Ica - Huaytará - Libertadores Huamanga', '21:00', 'Libertador 2+2'),
    ('Libertadores', 'Libertadores Huamanga - Huaytará - Ica', '21:30', 'Libertador 2+2')
  ) AS v (empresa, ruta, hora_local, tipo_bus);

INSERT INTO horario (id_ruta, hora_salida)
SELECT DISTINCT r.id, p.hora_utc
  FROM _plan_def p
  JOIN empresa e ON e.nombre = p.empresa
  JOIN ruta r    ON r.id_empresa = e.id AND r.nombre = p.ruta;

INSERT INTO plan (id_empresa, id_ruta, id_horario)
SELECT r.id_empresa, r.id, h.id
  FROM _plan_def p
  JOIN empresa e ON e.nombre = p.empresa
  JOIN ruta r    ON r.id_empresa = e.id AND r.nombre = p.ruta
  JOIN horario h ON h.id_ruta = r.id AND h.hora_salida = p.hora_utc
 ORDER BY r.id, h.id;

-- Un bus por plan. Placa: 3 letras de la empresa + número correlativo.
CREATE TEMP TABLE _bus_def ON COMMIT DROP AS
SELECT x.id_plan, x.id_empresa, x.id_tipo_bus,
       pf.pref || '-' || (100 + row_number() OVER (PARTITION BY x.id_empresa ORDER BY x.id_plan))::text AS placa
  FROM (
    SELECT pl.id AS id_plan, pl.id_empresa, tb.id AS id_tipo_bus, p.empresa
      FROM _plan_def p
      JOIN empresa e   ON e.nombre = p.empresa
      JOIN ruta r      ON r.id_empresa = e.id AND r.nombre = p.ruta
      JOIN horario h   ON h.id_ruta = r.id AND h.hora_salida = p.hora_utc
      JOIN plan pl     ON pl.id_ruta = r.id AND pl.id_horario = h.id
      JOIN tipo_bus tb ON tb.id_empresa = e.id AND tb.nombre = p.tipo_bus
  ) x
  JOIN (VALUES
    ('Transportes Andes', 'AND'),
    ('Expreso Altiplano', 'ALT'),
    ('Norte Express', 'NOR'),
    ('Sierra Central', 'SIE'),
    ('Pacífico Sur', 'PAC'),
    ('Selva Bus', 'SEL'),
    ('Costa Azul', 'COS'),
    ('Ruta Inca', 'INC'),
    ('Amazonía Express', 'AMA'),
    ('Cóndor Tours', 'CON'),
    ('Titicaca Bus', 'TIT'),
    ('Libertadores', 'LIB')
  ) AS pf (empresa, pref) ON pf.empresa = x.empresa;

INSERT INTO bus (id_empresa, id_tipo_bus, placa)
SELECT id_empresa, id_tipo_bus, placa FROM _bus_def ORDER BY placa;

INSERT INTO plan_has_bus (id_plan, id_bus, id_empresa)
SELECT d.id_plan, b.id, d.id_empresa
  FROM _bus_def d JOIN bus b ON b.placa = d.placa;

-- Servicios por tipo de bus (genéricos y propios de la empresa)
INSERT INTO bus_has_servicio (id_bus, id_servicio)
SELECT DISTINCT b.id, s.id
  FROM (VALUES
    ('Transportes Andes', 'Premium 2+2', 'Wifi'),
    ('Transportes Andes', 'Premium 2+2', 'Baño'),
    ('Transportes Andes', 'Premium 2+2', 'Enchufes USB'),
    ('Transportes Andes', 'Premium 2+2', 'Aire acondicionado'),
    ('Transportes Andes', 'Premium 2+2', 'TV'),
    ('Transportes Andes', 'Premium 2+2', 'Frazada'),
    ('Transportes Andes', 'Premium 2+2', 'Snack'),
    ('Transportes Andes', 'Premium 2+2', 'Menú a bordo'),
    ('Expreso Altiplano', 'Económico 2+2', 'Baño'),
    ('Expreso Altiplano', 'Económico 2+2', 'Calefacción'),
    ('Expreso Altiplano', 'Ejecutivo 2+2', 'Wifi'),
    ('Expreso Altiplano', 'Ejecutivo 2+2', 'Baño'),
    ('Expreso Altiplano', 'Ejecutivo 2+2', 'Enchufes USB'),
    ('Expreso Altiplano', 'Ejecutivo 2+2', 'Calefacción'),
    ('Expreso Altiplano', 'Ejecutivo 2+2', 'Frazada'),
    ('Expreso Altiplano', 'Ejecutivo 2+2', 'Oxígeno a bordo'),
    ('Norte Express', 'Suite 1+1', 'Wifi'),
    ('Norte Express', 'Suite 1+1', 'Baño'),
    ('Norte Express', 'Suite 1+1', 'Enchufes USB'),
    ('Norte Express', 'Suite 1+1', 'Aire acondicionado'),
    ('Norte Express', 'Suite 1+1', 'TV'),
    ('Norte Express', 'Suite 1+1', 'Frazada'),
    ('Norte Express', 'Suite 1+1', 'Snack'),
    ('Norte Express', 'Suite 1+1', 'Asiento 160°'),
    ('Norte Express', 'Semicama 2+2', 'Wifi'),
    ('Norte Express', 'Semicama 2+2', 'Baño'),
    ('Norte Express', 'Semicama 2+2', 'Enchufes USB'),
    ('Norte Express', 'Semicama 2+2', 'Aire acondicionado'),
    ('Sierra Central', 'Económico 2+2', 'Baño'),
    ('Sierra Central', 'Económico 2+2', 'Calefacción'),
    ('Sierra Central', 'VIP 2+2', 'Wifi'),
    ('Sierra Central', 'VIP 2+2', 'Baño'),
    ('Sierra Central', 'VIP 2+2', 'Enchufes USB'),
    ('Sierra Central', 'VIP 2+2', 'Calefacción'),
    ('Sierra Central', 'VIP 2+2', 'Snack'),
    ('Pacífico Sur', 'Imperial 2+2', 'Wifi'),
    ('Pacífico Sur', 'Imperial 2+2', 'Baño'),
    ('Pacífico Sur', 'Imperial 2+2', 'Enchufes USB'),
    ('Pacífico Sur', 'Imperial 2+2', 'Aire acondicionado'),
    ('Pacífico Sur', 'Imperial 2+2', 'TV'),
    ('Pacífico Sur', 'Imperial 2+2', 'Frazada'),
    ('Pacífico Sur', 'Imperial 2+2', 'Snack'),
    ('Pacífico Sur', 'Imperial 2+2', 'Terramoza'),
    ('Selva Bus', 'Selva 2+2', 'Baño'),
    ('Selva Bus', 'Selva 2+2', 'Aire acondicionado'),
    ('Selva Bus', 'Selva 2+2', 'Enchufes USB'),
    ('Selva Bus', 'Selva 2+2', 'Bodega refrigerada'),
    ('Costa Azul', 'Interprovincial 2+2', 'Aire acondicionado'),
    ('Costa Azul', 'Interprovincial 2+2', 'Enchufes USB'),
    ('Costa Azul', 'Interprovincial 2+2', 'Wifi'),
    ('Ruta Inca', 'Cusqueño 2+2', 'Wifi'),
    ('Ruta Inca', 'Cusqueño 2+2', 'Baño'),
    ('Ruta Inca', 'Cusqueño 2+2', 'Calefacción'),
    ('Ruta Inca', 'Cusqueño 2+2', 'Frazada'),
    ('Ruta Inca', 'Cusqueño 2+2', 'Snack'),
    ('Ruta Inca', 'Cusqueño 2+2', 'Guía de viaje'),
    ('Amazonía Express', 'Amazónico 2+2', 'Baño'),
    ('Amazonía Express', 'Amazónico 2+2', 'Aire acondicionado'),
    ('Amazonía Express', 'Amazónico 2+2', 'Enchufes USB'),
    ('Amazonía Express', 'Urbano 2+2', 'Aire acondicionado'),
    ('Cóndor Tours', 'Andino 2+2', 'Baño'),
    ('Cóndor Tours', 'Andino 2+2', 'Calefacción'),
    ('Cóndor Tours', 'Andino 2+2', 'Frazada'),
    ('Cóndor Tours', 'Andino 2+2', 'Wifi'),
    ('Titicaca Bus', 'Altiplánico 2+2', 'Baño'),
    ('Titicaca Bus', 'Altiplánico 2+2', 'Calefacción'),
    ('Titicaca Bus', 'Altiplánico 2+2', 'Frazada'),
    ('Titicaca Bus', 'Altiplánico 2+2', 'Oxígeno a bordo'),
    ('Libertadores', 'Libertador 2+2', 'Baño'),
    ('Libertadores', 'Libertador 2+2', 'Calefacción'),
    ('Libertadores', 'Libertador 2+2', 'Enchufes USB'),
    ('Libertadores', 'Libertador 2+2', 'Snack')
  ) AS v (empresa, tipo_bus, servicio)
  JOIN empresa e   ON e.nombre = v.empresa
  JOIN tipo_bus tb ON tb.id_empresa = e.id AND tb.nombre = v.tipo_bus
  JOIN bus b       ON b.id_tipo_bus = tb.id AND b.id_empresa = e.id
  JOIN servicio s  ON s.nombre = v.servicio AND (s.id_empresa IS NULL OR s.id_empresa = e.id);

-- Choferes por plan: 2 por plan, en rotación entre los choferes de la empresa
WITH ch AS (
  SELECT id, id_empresa,
         row_number() OVER (PARTITION BY id_empresa ORDER BY id) - 1 AS i,
         count(*)     OVER (PARTITION BY id_empresa)                 AS m
    FROM trabajador WHERE tipo = 'CHOFER'
), pl AS (
  SELECT id, id_empresa, row_number() OVER (PARTITION BY id_empresa ORDER BY id) - 1 AS i FROM plan
)
INSERT INTO plan_has_trabajador (id_plan, id_trabajador, id_empresa)
SELECT pl.id, ch.id, pl.id_empresa
  FROM pl
  JOIN ch ON ch.id_empresa = pl.id_empresa
 CROSS JOIN generate_series(0, 1) AS j
 WHERE ch.i = (pl.i * 2 + j) % ch.m;

-- ---------------------------------------------------------------------
-- 5. VENTANA DE FECHAS: desde HOY (hora de Perú) por 6 meses
-- ---------------------------------------------------------------------
CREATE TEMP TABLE _ventana ON COMMIT DROP AS
WITH cfg AS (
  SELECT COALESCE(NULLIF(current_setting('reserbus.seed_meses', true), '')::int, 6) AS meses,
         NULLIF(current_setting('reserbus.seed_desde', true), '')::date               AS desde_forzado,
         (SELECT desfase_utc_min FROM pais WHERE nombre = 'Perú')                      AS desfase
), loc AS (
  SELECT meses, desfase,
         COALESCE(desde_forzado, ((now() AT TIME ZONE 'UTC') + desfase * INTERVAL '1 minute')::date) AS desde
    FROM cfg
)
SELECT meses, desfase, desde,
       (desde + make_interval(months => meses))::date - 1 AS hasta,
       ((desde::timestamp                                    - desfase * INTERVAL '1 minute') AT TIME ZONE 'UTC') AS inicio_utc,
       (((desde + make_interval(months => meses))::timestamp - desfase * INTERVAL '1 minute') AT TIME ZONE 'UTC') AS fin_utc
  FROM loc;

-- ---------------------------------------------------------------------
-- 6. TRAMOS PROGRAMADOS
--    Para cada día de la ventana, el bus de cada plan activo recorre los tramos de su ruta:
--      salida del tramo N = hora de salida (UTC) + suma de las duraciones de los tramos anteriores.
--    No se crea nada cuya salida inicial ya pasó.
-- ---------------------------------------------------------------------
INSERT INTO tramo_programado (id_plan, id_bus, id_ruta, id_tramo, salida_estimada, llegada_estimada)
SELECT x.id_plan, x.id_bus, x.id_ruta, x.id_tramo, x.salida, x.salida + x.duracion_min * INTERVAL '1 minute'
  FROM (
    SELECT p.id AS id_plan, pb.id_bus, p.id_ruta, rt.id_tramo, rt.duracion_min,
           (d::date + h.hora_salida) AT TIME ZONE 'UTC' AS inicio_viaje,
           ((d::date + h.hora_salida) AT TIME ZONE 'UTC')
             + COALESCE(SUM(rt.duracion_min) OVER (
                 PARTITION BY p.id, pb.id_bus, d ORDER BY rt.posicion
                 ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) * INTERVAL '1 minute' AS salida
      FROM plan p
      JOIN horario h         ON h.id = p.id_horario
      JOIN plan_has_bus pb   ON pb.id_plan = p.id
      JOIN bus b             ON b.id = pb.id_bus AND b.activo
      JOIN ruta_has_tramo rt ON rt.id_ruta = p.id_ruta
     CROSS JOIN _ventana v
     CROSS JOIN LATERAL generate_series(v.desde::timestamp - INTERVAL '1 day',
                                        v.hasta::timestamp + INTERVAL '1 day',
                                        INTERVAL '1 day') AS d   -- 1 día de margen: la hora UTC puede caer al día siguiente
     WHERE p.activo
  ) x
 CROSS JOIN _ventana v
 WHERE x.inicio_viaje >= v.inicio_utc
   AND x.inicio_viaje <  v.fin_utc
   AND x.inicio_viaje >  now();

-- ---------------------------------------------------------------------
-- 7. RESUMEN (lo imprime el runner como NOTICE)
-- ---------------------------------------------------------------------
DO $$
DECLARE v RECORD; r RECORD;
BEGIN
  SELECT * INTO v FROM _ventana;
  SELECT count(*) AS n,
         (min(salida_estimada) AT TIME ZONE 'UTC') + v.desfase * INTERVAL '1 minute' AS primera,
         (max(salida_estimada) AT TIME ZONE 'UTC') + v.desfase * INTERVAL '1 minute' AS ultima
    INTO r FROM tramo_programado;
  RAISE NOTICE 'Ventana (hora Perú): % a % (% meses)', v.desde, v.hasta, v.meses;
  RAISE NOTICE 'Tramos programados: % | primera salida local: % | última salida local: %', r.n, r.primera, r.ultima;
END $$;

COMMIT;
