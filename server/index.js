// 1. Importaciones
require('dotenv').config(); // Carga las variables de entorno del archivo .env
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const { Parser } = require('xml2js');
const db = require('./database'); // Importamos nuestro módulo de base de datos
const AdmZip = require('adm-zip'); // ¡NUEVO! Importamos la librería para ZIPs
const calculos = require('./calculos'); // Importamos nuestro nuevo módulo de cálculos
const xmlParser = new Parser();

// 2. Inicialización
const app = express();
const PORT = process.env.PORT || 3001; // Usamos el puerto 3001 para no chocar con el frontend

// 3. Middlewares
app.use(cors()); // Permite peticiones desde otros orígenes (tu futuro frontend)
app.use(express.json()); // Permite al servidor entender JSON en el cuerpo de las peticiones

// Configuración de Multer para la subida de archivos
// Por ahora, guardaremos los archivos en memoria para procesarlos.
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    // Aceptar solo archivos XML
    if (path.extname(file.originalname).toLowerCase() === '.xml') {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten archivos XML.'), false);
    }
  }
});

// 4. Rutas (Endpoints de la API)

// Endpoint de prueba para subir un archivo XML
app.post('/api/invoices/upload', upload.array('xmlfiles'), async (req, res) => { // Cambiado de .single a .array
  // req.files es ahora un array de archivos
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ success: false, message: 'No se recibió ningún archivo.' });
  }

  // ¡NUEVO! Obtenemos el clienteId del cuerpo de la petición
  const { clienteId } = req.body;
  if (!clienteId) {
    return res.status(400).json({ success: false, message: 'Se requiere un ID de cliente para subir la factura.' });
  }

  try {
    const clienteResult = await db.query('SELECT rfc FROM clientes WHERE id = $1', [clienteId]);
    if (clienteResult.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Cliente no encontrado.' });
    }
    const clienteRfc = clienteResult.rows[0].rfc;

    let procesados = 0;
    let duplicados = 0;
    let errores = 0;

    for (const file of req.files) {
        try {
            const xmlData = file.buffer.toString('utf-8');
            const xmlObj = await xmlParser.parseStringPromise(xmlData);

            const comprobante = xmlObj['cfdi:Comprobante'];
            const emisor = comprobante?.['cfdi:Emisor']?.[0]?.['$'];
            const receptor = comprobante?.['cfdi:Receptor']?.[0]?.['$'];
            const timbre = comprobante?.['cfdi:Complemento']?.[0]?.['tfd:TimbreFiscalDigital']?.[0]?.['$'];
            const impuestos = comprobante?.['cfdi:Impuestos']?.[0];
            const tipoDeComprobante = comprobante?.['$']?.TipoDeComprobante;

            if (!timbre?.UUID) {
                console.warn(`Archivo ${file.originalname} omitido: sin UUID.`);
                errores++;
                continue;
            }

            const getImpuestos = (impuestosNode) => {
                let ivaTras = 0, ivaRet = 0, isrRet = 0;
                const traslados = impuestosNode?.['cfdi:Traslados']?.[0]?.['cfdi:Traslado'];
                if (traslados) { for (const t of traslados) { if (t['$'].Impuesto === '002' && t['$'].TipoFactor === 'Tasa') ivaTras += parseFloat(t['$'].Importe || 0); } }
                const retenciones = impuestosNode?.['cfdi:Retenciones']?.[0]?.['cfdi:Retencion'];
                if (retenciones) { for (const r of retenciones) { if (r['$'].Impuesto === '001') isrRet += parseFloat(r['$'].Importe || 0); if (r['$'].Impuesto === '002') ivaRet += parseFloat(r['$'].Importe || 0); } }
                return { ivaTras, ivaRet, isrRet };
            };
            const impData = getImpuestos(impuestos);

            let tipoFactura = null;
            if (emisor?.Rfc === clienteRfc && (tipoDeComprobante === 'I' || tipoDeComprobante === 'E')) {
                tipoFactura = 'ingreso';
            } else if (receptor?.Rfc === clienteRfc && (tipoDeComprobante === 'I' || tipoDeComprobante === 'E')) {
                tipoFactura = 'deduccion';
            }

            if (!tipoFactura) {
                console.warn(`Archivo ${file.originalname} omitido: no corresponde al cliente.`);
                errores++;
                continue;
            }

            const facturaData = {
                uuid: timbre?.UUID,
                cliente_id: clienteId,
                ano: comprobante?.['$']?.Fecha.substring(0, 4),
                fecha_emision: comprobante?.['$']?.Fecha,
                mes_emision: comprobante?.['$']?.Fecha.substring(5, 7),
                mes_acumulacion: comprobante?.['$']?.Fecha.substring(5, 7),
                tipo: tipoFactura,
                subtotal: parseFloat(comprobante?.['$']?.SubTotal || 0),
                total: parseFloat(comprobante?.['$']?.Total || 0),
                rfc_emisor: emisor?.Rfc,
                nombre_emisor: emisor?.Nombre,
                rfc_receptor: receptor?.Rfc,
                nombre_receptor: receptor?.Nombre,
                conceptos: comprobante?.['cfdi:Conceptos']?.[0]?.['cfdi:Concepto']?.[0]?.['$']?.Descripcion || 'N/A',
                iva_trasladado: impData.ivaTras,
                iva_retenido: impData.ivaRet,
                isr_retenido: impData.isrRet,
            };

            const insertQuery = `
              INSERT INTO facturas_master(uuid, cliente_id, ano, fecha_emision, mes_emision, mes_acumulacion, tipo, subtotal, total, rfc_emisor, nombre_emisor, rfc_receptor, nombre_receptor, conceptos, iva_trasladado, iva_retenido, isr_retenido)
              VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
              ON CONFLICT (uuid) DO NOTHING RETURNING id;
            `;
            const values = [facturaData.uuid, facturaData.cliente_id, facturaData.ano, facturaData.fecha_emision, facturaData.mes_emision, facturaData.mes_acumulacion, facturaData.tipo, facturaData.subtotal, facturaData.total, facturaData.rfc_emisor, facturaData.nombre_emisor, facturaData.rfc_receptor, facturaData.nombre_receptor, facturaData.conceptos, facturaData.iva_trasladado, facturaData.iva_retenido, facturaData.isr_retenido];
            const dbResult = await db.query(insertQuery, values);

            if (dbResult.rows.length > 0) procesados++;
            else duplicados++;

        } catch (err) {
            console.error(`Error procesando archivo ${file.originalname}:`, err);
            errores++;
        }
    }

    res.status(201).json({ success: true, message: `Proceso finalizado. Nuevas: ${procesados}, Duplicadas: ${duplicados}, Errores: ${errores}.`});

  } catch (error) {
    console.error('Error procesando el archivo XML:', error);
    res.status(500).json({ success: false, message: 'Error al procesar el archivo XML.', error: error.message });
  }
});

// Endpoint para OBTENER todas las facturas
app.get('/api/invoices', async (req, res) => {
  try {
    // ¡MEJORA! Añadimos filtros por año y mes
    const { clienteId, ano, mes, filterBy, status } = req.query; // Añadimos filterBy y status
    if (!clienteId) {
      return res.status(400).json({ success: false, message: 'Se requiere un ID de cliente.' });
    }

    let whereClauses = ['cliente_id = $1'];
    let values = [clienteId]; // ¡CORRECCIÓN! Añadir clienteId al array de valores.

    if (ano) { whereClauses.push(`ano = $${values.length + 1}`); values.push(ano); }

    if (status === 'ingreso_pendiente') {
      whereClauses.push('tipo = \'ingreso\' AND es_acumulable = false');
    } else if (status === 'deduccion_pendiente') {
      whereClauses.push('tipo = \'deduccion\' AND es_deducible = false');
    } else if (mes) {
      whereClauses.push(`${filterBy === 'acumulacion' ? 'mes_acumulacion' : 'mes_emision'} = $${values.length + 1}`); values.push(mes);
    }

    const selectQuery = `
      SELECT * FROM facturas_master WHERE ${whereClauses.join(' AND ')} ORDER BY fecha_emision DESC
    `;
    const { rows } = await db.query(selectQuery, values);

    console.log(`Se han solicitado ${rows.length} facturas de la base de datos.`);
    res.status(200).json({ success: true, data: rows });

  } catch (error) {
    console.error('Error al obtener las facturas:', error);
    res.status(500).json({ success: false, message: 'Error al obtener las facturas.', error: error.message });
  }
});

// Endpoint para OBTENER una sola factura por su UUID
app.get('/api/invoices/:uuid', async (req, res) => {
  try {
    const { uuid } = req.params; // Obtenemos el UUID de los parámetros de la URL
    const selectQuery = 'SELECT * FROM facturas_master WHERE uuid = $1';
    const { rows } = await db.query(selectQuery, [uuid]);

    if (rows.length > 0) {
      // Si encontramos la factura, la devolvemos
      console.log(`Se solicitó la factura con UUID: ${uuid}`);
      res.status(200).json({ success: true, data: rows[0] });
    } else {
      // Si no se encuentra, devolvemos un error 404 Not Found
      console.log(`No se encontró la factura con UUID: ${uuid}`);
      res.status(404).json({ success: false, message: 'Factura no encontrada.' });
    }
  } catch (error) {
    console.error('Error al obtener la factura:', error);
    res.status(500).json({ success: false, message: 'Error al obtener la factura.', error: error.message });
  }
});

// Endpoint para ACTUALIZAR una factura (ej. marcar como deducible/acumulable)
app.put('/api/invoices/:uuid', async (req, res) => {
  try {
    const { uuid } = req.params;
    const { es_deducible, es_acumulable, mes_acumulacion } = req.body; // Obtenemos los datos a actualizar del cuerpo de la petición

    // Validamos que al menos uno de los campos a actualizar esté presente
    if (typeof es_deducible === 'undefined' && typeof es_acumulable === 'undefined' && typeof mes_acumulacion === 'undefined') {
      return res.status(400).json({ success: false, message: 'Se requiere al menos un campo para actualizar (es_deducible, es_acumulable, o mes_acumulacion).' });
    }

    const updateQuery = `
      UPDATE facturas_master
      SET
        es_deducible = COALESCE($1, es_deducible), -- Si $1 es null, mantiene el valor actual
        es_acumulable = COALESCE($2, es_acumulable), -- Si $2 es null, mantiene el valor actual
        mes_acumulacion = COALESCE($3, mes_acumulacion) -- ¡NUEVO! Actualiza el mes de acumulación
      WHERE uuid = $4
      RETURNING *; -- Devuelve la fila actualizada
    `;

    const values = [es_deducible, es_acumulable, mes_acumulacion, uuid];
    const { rows } = await db.query(updateQuery, values);

    if (rows.length > 0) {
      res.status(200).json({ success: true, message: 'Factura actualizada con éxito.', data: rows[0] });
    } else {
      res.status(404).json({ success: false, message: 'Factura no encontrada para actualizar.' });
    }
  } catch (error) {
    console.error('Error al actualizar la factura:', error);
    res.status(500).json({ success: false, message: 'Error al actualizar la factura.', error: error.message });
  }
});

// Endpoint para ELIMINAR una factura por su UUID
app.delete('/api/invoices/:uuid', async (req, res) => {
  try {
    const { uuid } = req.params;
    const deleteQuery = 'DELETE FROM facturas_master WHERE uuid = $1 RETURNING id';
    const { rows } = await db.query(deleteQuery, [uuid]);

    if (rows.length > 0) {
      // Si se eliminó la fila, rows contendrá el id devuelto
      console.log(`Factura con UUID ${uuid} eliminada con éxito.`);
      res.status(200).json({ success: true, message: 'Factura eliminada con éxito.' });
    } else {
      // Si no se encontró ninguna fila con ese UUID
      console.log(`No se encontró la factura con UUID ${uuid} para eliminar.`);
      res.status(404).json({ success: false, message: 'Factura no encontrada para eliminar.' });
    }
  } catch (error) {
    console.error('Error al eliminar la factura:', error);
    res.status(500).json({ success: false, message: 'Error al eliminar la factura.', error: error.message });
  }
});

// --- NUEVA SECCIÓN DE CLIENTES ---

// ¡NUEVO! Endpoint de Login
app.post('/api/login', async (req, res) => {
  try {
    const { usuario, contrasena } = req.body;
    // En un entorno real, la contraseña debería compararse con un hash
    const query = 'SELECT id, usuario, rol FROM usuarios WHERE usuario = $1 AND contrasena = $2';
    const { rows } = await db.query(query, [usuario, contrasena]);

    if (rows.length > 0) {
      res.status(200).json({ success: true, user: rows[0] });
    } else {
      res.status(401).json({ success: false, message: 'Usuario o contraseña incorrectos.' });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error en el servidor durante el login.' });
  }
});

// Endpoint para OBTENER clientes (AHORA PROTEGIDO Y FILTRADO)
app.get('/api/clientes', async (req, res) => {
  try {
    const { userId, userRole } = req.query;
    let query;
    let values = [];

    if (userRole === 'admin') {
      query = 'SELECT * FROM clientes ORDER BY nombre_completo';
    } else {
      query = 'SELECT c.* FROM clientes c JOIN usuarios_clientes uc ON c.id = uc.cliente_id WHERE uc.usuario_id = $1 ORDER BY c.nombre_completo';
      values.push(userId);
    }
    const { rows } = await db.query(query, values);
    res.status(200).json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al obtener clientes.' });
  }
});

// --- NUEVA SECCIÓN DE USUARIOS ---

// Endpoint para OBTENER todos los usuarios (excepto el admin)
app.get('/api/usuarios', async (req, res) => {
  try {
    const { rows } = await db.query("SELECT id, usuario, rol FROM usuarios WHERE rol != 'admin' ORDER BY usuario");
    res.status(200).json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al obtener usuarios.' });
  }
});

// Endpoint para CREAR un usuario
app.post('/api/usuarios', async (req, res) => {
  try {
    const { usuario, contrasena, rol } = req.body;
    // En un entorno real, la contraseña debería estar "hasheada"
    const query = 'INSERT INTO usuarios(usuario, contrasena, rol) VALUES($1, $2, $3) RETURNING id, usuario, rol';
    const { rows } = await db.query(query, [usuario, contrasena, rol]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al crear el usuario.' });
  }
});

// Endpoint para ACTUALIZAR un usuario (contraseña o rol)
app.put('/api/usuarios/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { contrasena, rol } = req.body;

    // Construir la consulta dinámicamente para no actualizar campos vacíos
    let setParts = [];
    let values = [];
    let paramIndex = 1;

    if (contrasena) {
      setParts.push(`contrasena = $${paramIndex++}`);
      values.push(contrasena);
    }
    if (rol) {
      setParts.push(`rol = $${paramIndex++}`);
      values.push(rol);
    }

    if (setParts.length === 0) {
      return res.status(400).json({ success: false, message: 'No hay campos para actualizar.' });
    }

    values.push(id);
    const query = `UPDATE usuarios SET ${setParts.join(', ')} WHERE id = $${paramIndex} AND rol != 'admin'`;
    await db.query(query, values);
    res.status(200).json({ success: true, message: 'Usuario actualizado con éxito.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al actualizar el usuario.' });
  }
});

// Endpoint para ELIMINAR un usuario
app.delete('/api/usuarios/:id', async (req, res) => {
  try {
    const { id } = req.params;
    // No se puede borrar al admin (doble seguridad)
    await db.query("DELETE FROM usuarios WHERE id = $1 AND rol != 'admin'", [id]);
    res.status(200).json({ success: true, message: 'Usuario eliminado con éxito.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al eliminar el usuario.' });
  }
});

// --- NUEVA SECCIÓN DE ASIGNACIONES ---

// Endpoint para OBTENER la lista de clientes y sus asignaciones para un usuario
app.get('/api/assignments/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    // 1. Obtener todos los clientes
    const allClientsRes = await db.query('SELECT id, nombre_completo, rfc FROM clientes ORDER BY nombre_completo');
    // 2. Obtener los IDs de los clientes ya asignados a este usuario
    const assignedClientsRes = await db.query('SELECT cliente_id FROM usuarios_clientes WHERE usuario_id = $1', [userId]);
    const assignedClientIds = new Set(assignedClientsRes.rows.map(row => row.cliente_id));

    // 3. Combinar la información
    const clientsWithAssignments = allClientsRes.rows.map(client => ({
      ...client,
      isAssigned: assignedClientIds.has(client.id)
    }));

    res.status(200).json({ success: true, data: clientsWithAssignments });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al obtener las asignaciones de clientes.' });
  }
});

// Endpoint para GUARDAR las asignaciones de un usuario
app.post('/api/assignments/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { assignedClientIds } = req.body; // Un array de IDs

    await db.query('DELETE FROM usuarios_clientes WHERE usuario_id = $1', [userId]);
    for (const clienteId of assignedClientIds) {
      await db.query('INSERT INTO usuarios_clientes (usuario_id, cliente_id) VALUES ($1, $2)', [userId, clienteId]);
    }
    res.status(200).json({ success: true, message: 'Asignaciones guardadas con éxito.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al guardar las asignaciones.' });
  }
});

// Endpoint para CREAR un cliente
app.post('/api/clientes', async (req, res) => {
  try {
    const { rfc, nombre_completo, regimen } = req.body;
    const query = 'INSERT INTO clientes(rfc, nombre_completo, regimen) VALUES($1, $2, $3) RETURNING *';
    const { rows } = await db.query(query, [rfc.toUpperCase(), nombre_completo.toUpperCase(), regimen]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (error) {
    // ¡MEJORA! Detectar si el error es por RFC duplicado
    if (error.code === '23505' && error.constraint === 'clientes_rfc_key') {
      return res.status(409).json({ success: false, message: `El cliente con RFC ${rfc.toUpperCase()} ya existe.` });
    }
    console.error('Error al crear cliente:', error);
    res.status(500).json({ success: false, message: 'Error interno al crear el cliente.' });
  }
});

// --- ENDPOINT DE MANTENIMIENTO (TEMPORAL) ---
app.post('/api/maintenance/update-dates', async (req, res) => {
  try {
    console.log('Iniciando tarea de mantenimiento: Actualizando fechas en facturas...');
    // 1. Obtener todas las facturas que no tienen el año o mes de emisión
    const { rows: facturas } = await db.query("SELECT id, fecha_emision FROM facturas_master WHERE ano IS NULL OR mes_emision IS NULL");

    if (facturas.length === 0) {
      return res.status(200).json({ success: true, message: 'No hay facturas que necesiten actualización.' });
    }

    // 2. Recorrer cada factura y actualizarla
    for (const factura of facturas) {
      const ano = new Date(factura.fecha_emision).getFullYear().toString();
      const mes = String(new Date(factura.fecha_emision).getMonth() + 1).padStart(2, '0');
      await db.query("UPDATE facturas_master SET ano = $1, mes_emision = $2 WHERE id = $3", [ano, mes, factura.id]);
    }

    res.status(200).json({ success: true, message: `Mantenimiento completado. Se actualizaron ${facturas.length} facturas.` });
  } catch (error) {
    console.error('Error durante el mantenimiento:', error);
    res.status(500).json({ success: false, message: 'Error en la tarea de mantenimiento.' });
  }
});

// --- ¡NUEVO! ENDPOINT PARA REPORTES ANUALES ---
app.get('/api/calculos/anual', async (req, res) => {
  try {
    const { clienteId, ano } = req.query;
    const query = 'SELECT * FROM calculos_mensuales WHERE cliente_id = $1 AND ano = $2 ORDER BY mes';
    const { rows } = await db.query(query, [clienteId, ano]);
    res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error('Error al obtener el historial anual de cálculos:', error);
    res.status(500).json({ success: false, message: 'Error al obtener el historial anual.' });
  }
});

// --- ¡NUEVO! ENDPOINT OPTIMIZADO PARA CALCULADORAS ---
app.get('/api/calculos/period-summary', async (req, res) => {
  try {
    const { clienteId, ano, mes } = req.query;
    const query = `
      SELECT
        COALESCE(SUM(CASE WHEN tipo = 'ingreso' AND es_acumulable = true THEN subtotal ELSE 0 END), 0) as base_ingresos,
        COALESCE(SUM(CASE WHEN tipo = 'ingreso' AND es_acumulable = true THEN iva_trasladado ELSE 0 END), 0) as iva_cargo,
        COALESCE(SUM(CASE WHEN tipo = 'ingreso' AND es_acumulable = true THEN isr_retenido ELSE 0 END), 0) as isr_retenido,
        COALESCE(SUM(CASE WHEN tipo = 'deduccion' AND es_deducible = true THEN subtotal ELSE 0 END), 0) as base_deducciones,
        COALESCE(SUM(CASE WHEN tipo = 'deduccion' AND es_deducible = true THEN iva_trasladado ELSE 0 END), 0) as iva_acreditable,
        COALESCE(SUM(iva_retenido), 0) as iva_retenido -- ¡CORRECCIÓN! Suma el IVA retenido de todas las facturas del periodo
      FROM facturas_master
      WHERE cliente_id = $1 AND ano = $2 AND mes_acumulacion = $3
    `;
    const { rows } = await db.query(query, [clienteId, ano, mes]);
    res.status(200).json({ success: true, data: rows[0] });
  } catch (error) {
    console.error('Error al obtener el resumen del periodo:', error);
    res.status(500).json({ success: false, message: 'Error al obtener el resumen del periodo.' });
  }
});


// --- NUEVA SECCIÓN DE CÁLCULOS ---

// Endpoint para ejecutar el cálculo de ISR
app.post('/api/calculos/isr', async (req, res) => {
  // Recibimos los datos del frontend
  const { regimen, ingresosPeriodo, deduccionesPeriodo, isrRetenidoPeriodo, mes, clienteId, ano, pagosProvManual, impuestoPredialManual } = req.body;

  // Validamos que tengamos los datos mínimos
  if (!regimen || typeof ingresosPeriodo === 'undefined' || !mes) {
    return res.status(400).json({ success: false, message: 'Faltan datos para el cálculo (régimen, ingresos, mes).' });
  }

  try {
    let papelDeTrabajo = {};

    if (regimen === 'resico') {
      papelDeTrabajo.regimen = 'resico';
      papelDeTrabajo.ingresosPeriodo = ingresosPeriodo || 0;
      papelDeTrabajo.tasaAplicable = calculos.buscarEnTarifaResico(papelDeTrabajo.ingresosPeriodo || 0);
      papelDeTrabajo.impuestoCausado = (papelDeTrabajo.ingresosPeriodo || 0) * papelDeTrabajo.tasaAplicable;
      papelDeTrabajo.isrRetenidoPeriodo = isrRetenidoPeriodo || 0;
      papelDeTrabajo.impuestoACargo = papelDeTrabajo.impuestoCausado - (isrRetenidoPeriodo || 0);

    } else if (regimen === 'arrendamiento') {
      papelDeTrabajo.regimen = 'arrendamiento';
      papelDeTrabajo.ingresosPeriodo = ingresosPeriodo || 0;
      papelDeTrabajo.impuestoPredial = impuestoPredialManual || 0;
      papelDeTrabajo.deduccionCiega = papelDeTrabajo.ingresosPeriodo * 0.35;
      papelDeTrabajo.totalDeducciones = papelDeTrabajo.deduccionCiega + papelDeTrabajo.impuestoPredial;

      papelDeTrabajo.baseGravable = papelDeTrabajo.ingresosPeriodo - papelDeTrabajo.totalDeducciones;
      if (papelDeTrabajo.baseGravable < 0) papelDeTrabajo.baseGravable = 0;

      const tarifa = calculos.buscarEnTarifa(papelDeTrabajo.baseGravable, mes);
      papelDeTrabajo.limiteInferior = tarifa.limiteInferior;
      papelDeTrabajo.excedenteLimiteInferior = papelDeTrabajo.baseGravable - tarifa.limiteInferior;
      if (papelDeTrabajo.excedenteLimiteInferior < 0) papelDeTrabajo.excedenteLimiteInferior = 0;
      papelDeTrabajo.porcentajeAplicable = tarifa.porcentaje;
      papelDeTrabajo.impuestoMarginal = papelDeTrabajo.excedenteLimiteInferior * papelDeTrabajo.porcentajeAplicable;
      papelDeTrabajo.cuotaFija = tarifa.cuotaFija;
      papelDeTrabajo.impuestoCausado = papelDeTrabajo.impuestoMarginal + papelDeTrabajo.cuotaFija;
      papelDeTrabajo.isrRetenidoPeriodo = isrRetenidoPeriodo || 0;
      papelDeTrabajo.impuestoACargo = papelDeTrabajo.impuestoCausado - papelDeTrabajo.isrRetenidoPeriodo;

    } else if (regimen === 'actividad_empresarial') {
      // --- ¡LÓGICA ACUMULATIVA MEJORADA! ---

      // 1. Obtener los acumulados de la tabla 'calculos_mensuales'
      const queryAnteriores = `
        SELECT 
          COALESCE(SUM(ingresos_periodo), 0) as ingresos_anteriores,
          COALESCE(SUM(deducciones_periodo), 0) as deducciones_anteriores,
          COALESCE(SUM(isr_retenido_periodo), 0) as isr_retenido_anterior,
          COALESCE(SUM(impuesto_a_cargo), 0) as pagos_efectuados_anteriores
        FROM calculos_mensuales
        WHERE cliente_id = $1 AND ano = $2 AND mes < $3
      `;
      const resAnteriores = await db.query(queryAnteriores, [clienteId, ano, mes]);
      const { ingresos_anteriores, deducciones_anteriores, isr_retenido_anterior, pagos_efectuados_anteriores } = resAnteriores.rows[0];

      // 2. Construir el papel de trabajo
      papelDeTrabajo.regimen = 'actividad_empresarial';
      papelDeTrabajo.ingresosAnteriores = parseFloat(ingresos_anteriores);
      papelDeTrabajo.ingresosPeriodo = ingresosPeriodo;
      papelDeTrabajo.ingresosAcumulados = papelDeTrabajo.ingresosAnteriores + papelDeTrabajo.ingresosPeriodo;
      
      papelDeTrabajo.deduccionesAnteriores = parseFloat(deducciones_anteriores);
      papelDeTrabajo.deduccionesPeriodo = deduccionesPeriodo || 0;
      papelDeTrabajo.deduccionesAcumuladas = papelDeTrabajo.deduccionesAnteriores + papelDeTrabajo.deduccionesPeriodo;

      papelDeTrabajo.baseGravableAcumulada = papelDeTrabajo.ingresosAcumulados - papelDeTrabajo.deduccionesAcumuladas;
      if (papelDeTrabajo.baseGravableAcumulada < 0) papelDeTrabajo.baseGravableAcumulada = 0;

      // 3. Aplicar la tarifa sobre la base acumulada
      const tarifa = calculos.buscarEnTarifa(papelDeTrabajo.baseGravableAcumulada, mes);
      papelDeTrabajo.limiteInferior = tarifa.limiteInferior;
      papelDeTrabajo.excedenteLimiteInferior = papelDeTrabajo.baseGravableAcumulada - tarifa.limiteInferior;
      if (papelDeTrabajo.excedenteLimiteInferior < 0) papelDeTrabajo.excedenteLimiteInferior = 0;
      papelDeTrabajo.porcentajeAplicable = tarifa.porcentaje;
      papelDeTrabajo.impuestoMarginal = papelDeTrabajo.excedenteLimiteInferior * papelDeTrabajo.porcentajeAplicable;
      papelDeTrabajo.cuotaFija = tarifa.cuotaFija;
      papelDeTrabajo.impuestoCausado = papelDeTrabajo.impuestoMarginal + papelDeTrabajo.cuotaFija;

      // 4. Considerar pagos provisionales anteriores
      papelDeTrabajo.isrRetenidoAnterior = parseFloat(isr_retenido_anterior);
      papelDeTrabajo.isrRetenidoPeriodo = isrRetenidoPeriodo || 0;
      papelDeTrabajo.isrRetenidoAcumulado = papelDeTrabajo.isrRetenidoAnterior + papelDeTrabajo.isrRetenidoPeriodo;
      papelDeTrabajo.pagosAnteriores_Calculado = parseFloat(pagos_efectuados_anteriores);
      papelDeTrabajo.pagosAnteriores_Manual = pagosProvManual;
      papelDeTrabajo.pagosAnteriores_Usado = (typeof pagosProvManual === 'number' && !isNaN(pagosProvManual))
            ? pagosProvManual
            : papelDeTrabajo.pagosAnteriores_Calculado;

      papelDeTrabajo.impuestoACargo = papelDeTrabajo.impuestoCausado - papelDeTrabajo.pagosAnteriores_Usado - papelDeTrabajo.isrRetenidoAcumulado;
    } else {
      return res.status(400).json({ success: false, message: `El régimen '${regimen}' no está soportado.` });
    }

    res.status(200).json({ success: true, papelDeTrabajo });

  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al ejecutar el cálculo.', error: error.message });
  }
});

// Endpoint para ejecutar el cálculo de IVA
app.post('/api/calculos/iva', async (req, res) => {
  const { clienteId, ano, mes, ivaCargoPeriodo, ivaAcreditablePeriodo, ivaRetenidoPeriodo, saldoFavorIvaManual, baseIngresosPeriodo, baseDeduccionesPeriodo } = req.body;

  try {
    // 1. Buscar saldo a favor de IVA de meses anteriores
    const saldoAnteriorQuery = `
      SELECT COALESCE(SUM(iva_a_pagar), 0) as balance_previo
      FROM calculos_mensuales
      WHERE cliente_id = $1 AND ano = $2 AND mes < $3
    `;
    const saldoAnteriorRes = await db.query(saldoAnteriorQuery, [clienteId, ano, mes]);
    const balancePrevio = saldoAnteriorRes.rows[0].balance_previo || 0;
    const saldoFavorAnteriorCalculado = balancePrevio < 0 ? -balancePrevio : 0;

    // 2. Construir papel de trabajo
    const pt = {};
    pt.baseIngresos = baseIngresosPeriodo;
    pt.baseDeducciones = baseDeduccionesPeriodo;
    pt.ivaCargo = ivaCargoPeriodo;
    pt.ivaAcreditable = ivaAcreditablePeriodo;
    pt.ivaRetenido = ivaRetenidoPeriodo;
    pt.saldoFavorAnterior_Calculado = parseFloat(saldoFavorAnteriorCalculado);
    pt.saldoFavorAnterior_Manual = saldoFavorIvaManual;
    pt.saldoFavorAnterior_Usado = (typeof saldoFavorIvaManual === 'number' && !isNaN(saldoFavorIvaManual))
      ? saldoFavorIvaManual
      : pt.saldoFavorAnterior_Calculado;

    // 3. Calcular resultado final
    pt.ivaAPagar = pt.ivaCargo - pt.ivaAcreditable - pt.ivaRetenido - pt.saldoFavorAnterior_Usado;

    res.status(200).json({ success: true, papelDeTrabajoIVA: pt });
  } catch (error) {
    console.error('Error al calcular IVA:', error);
    res.status(500).json({ success: false, message: 'Error al calcular IVA.' });
  }
});

// Endpoint para GUARDAR el resultado de un cálculo
app.post('/api/calculos/save', async (req, res) => {
    const { clienteId, ano, mes, pt } = req.body;

    // ¡LÓGICA MEJORADA! Construimos la consulta dinámicamente
    const fieldsToUpdate = {};
    // Detecta si es un papel de trabajo de ISR (contiene 'regimen')
    if (pt.regimen) {
        fieldsToUpdate.ingresos_periodo = pt.ingresosPeriodo || 0;
        fieldsToUpdate.deducciones_periodo = pt.deduccionesPeriodo || pt.totalDeducciones || 0; // Para Arrendamiento
        fieldsToUpdate.isr_retenido_periodo = pt.isrRetenidoPeriodo || 0;
        fieldsToUpdate.ingresos_acumulados = pt.ingresosAcumulados || 0;
        fieldsToUpdate.deducciones_acumuladas = pt.deduccionesAcumuladas || 0;
        fieldsToUpdate.base_gravable_acumulada = pt.baseGravableAcumulada || pt.baseGravable || 0; // Para Arrendamiento
        fieldsToUpdate.limite_inferior = pt.limiteInferior || 0;
        fieldsToUpdate.excedente_limite_inferior = pt.excedenteLimiteInferior || 0;
        fieldsToUpdate.porcentaje_aplicable = pt.porcentajeAplicable || 0;
        fieldsToUpdate.impuesto_marginal = pt.impuestoMarginal || 0;
        fieldsToUpdate.cuota_fija = pt.cuotaFija || 0;
        fieldsToUpdate.impuesto_causado = pt.impuestoCausado || 0;
        fieldsToUpdate.isr_retenido_acumulado = pt.isrRetenidoAcumulado || 0;
        fieldsToUpdate.pagos_provisionales_efectuados = pt.pagosAnteriores_Usado || 0;
        fieldsToUpdate.impuesto_a_cargo = pt.impuestoACargo || 0;
        fieldsToUpdate.impuesto_predial = pt.impuestoPredial || 0;
    } else { // Asumimos que es un cálculo de IVA
        fieldsToUpdate.iva_base_ingresos_periodo = pt.baseIngresos || 0;
        fieldsToUpdate.iva_base_deducciones_periodo = pt.baseDeducciones || 0;
        fieldsToUpdate.iva_cargo_periodo = pt.ivaCargo || 0;
        fieldsToUpdate.iva_acreditable_periodo = pt.ivaAcreditable || 0;
        fieldsToUpdate.iva_retenido_periodo = pt.ivaRetenido || 0;
        fieldsToUpdate.saldo_favor_iva_anterior = pt.saldoFavorAnterior_Usado || 0;
        fieldsToUpdate.iva_a_pagar = pt.ivaAPagar || 0;
    }

    const setClauses = Object.keys(fieldsToUpdate).map((key, index) => `"${key}" = $${index + 4}`).join(', ');
    const values = [clienteId, ano, mes, ...Object.values(fieldsToUpdate)];

    const sql = `
      INSERT INTO calculos_mensuales (
        cliente_id, ano, mes, ${Object.keys(fieldsToUpdate).join(', ')}
      ) VALUES ($1, $2, $3, ${Object.keys(fieldsToUpdate).map((_, i) => `$${i + 4}`).join(', ')})
      ON CONFLICT (cliente_id, ano, mes) DO UPDATE SET
        ${setClauses},
        updated_at = NOW()
    `;

  try {
    await db.query(sql, values);
    res.status(200).json({ success: true, message: 'Cálculo guardado con éxito.' });
  } catch (error) {
    console.error('Error al guardar el cálculo:', error);
    res.status(500).json({ success: false, message: 'Error al guardar el cálculo.' });
  }
});

// 5. Iniciar el servidor
// app.listen(PORT, () => {
//   // Inicializamos la base de datos al arrancar el servidor
//   db.initializeDb();
//   console.log(`Servidor backend corriendo en http://localhost:${PORT}`);
// });

module.exports = app; // ¡NUEVO! Exportamos la app para Vercel