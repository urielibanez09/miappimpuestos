const { Pool } = require('pg');

// Un "pool" de conexiones es más eficiente que crear un cliente para cada consulta.
// Lee las credenciales de las variables de entorno para mayor seguridad.
const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

// Función para inicializar la base de datos (crear tablas si no existen)
const initializeDb = async () => {
  const createFacturasTableQuery = `
    CREATE TABLE IF NOT EXISTS facturas_master (
      id SERIAL PRIMARY KEY,
      uuid VARCHAR(36) UNIQUE NOT NULL,
      cliente_id INTEGER,
      ano VARCHAR(4),
      mes_emision VARCHAR(2),
      fecha_emision TIMESTAMPTZ,
      tipo VARCHAR(20),
      subtotal NUMERIC(12, 2),
      descuento NUMERIC(12, 2),
      iva_trasladado NUMERIC(12, 2),
      iva_retenido NUMERIC(12, 2) DEFAULT 0, -- Esta línea ya estaba, pero la confirmamos
      isr_retenido NUMERIC(12, 2),
      total NUMERIC(12, 2),
      mes_acumulacion VARCHAR(2),
      es_deducible BOOLEAN DEFAULT true,
      es_acumulable BOOLEAN DEFAULT true,
      estatus_xml VARCHAR(20),
      rfc_emisor VARCHAR(13),
      nombre_emisor VARCHAR(255),
      rfc_receptor VARCHAR(13),
      nombre_receptor VARCHAR(255),
      uso_cfdi VARCHAR(10),
      moneda VARCHAR(5),
      metodo_pago VARCHAR(10),
      conceptos TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;
  await pool.query(createFacturasTableQuery);
  console.log('Tabla "facturas_master" verificada/creada con éxito.');

  const createClientesTableQuery = `
    CREATE TABLE IF NOT EXISTS clientes (
      id SERIAL PRIMARY KEY,
      rfc VARCHAR(13) UNIQUE NOT NULL,
      nombre_completo VARCHAR(255) NOT NULL,
      regimen VARCHAR(50) NOT NULL,
      email VARCHAR(255),
      notas TEXT
    );
  `;
  await pool.query(createClientesTableQuery);
  console.log('Tabla "clientes" verificada/creada con éxito.');

  const createUsuariosTableQuery = `
    CREATE TABLE IF NOT EXISTS usuarios (
      id SERIAL PRIMARY KEY,
      usuario VARCHAR(50) UNIQUE NOT NULL,
      contrasena VARCHAR(255) NOT NULL,
      rol VARCHAR(20) NOT NULL DEFAULT 'contador' -- 'admin' o 'contador'
    );
  `;
  await pool.query(createUsuariosTableQuery);
  console.log('Tabla "usuarios" verificada/creada con éxito.');

  // Insertar usuario admin por defecto si no existe
  const adminCheck = await pool.query("SELECT * FROM usuarios WHERE usuario = 'admin'");
  if (adminCheck.rows.length === 0) {
    // En un entorno real, la contraseña debería estar "hasheada"
    await pool.query("INSERT INTO usuarios (usuario, contrasena, rol) VALUES ('admin', 'admin', 'admin')");
    console.log('Usuario "admin" por defecto creado.');
  }

  const createUsuariosClientesTableQuery = `
    CREATE TABLE IF NOT EXISTS usuarios_clientes (
      usuario_id INTEGER NOT NULL,
      cliente_id INTEGER NOT NULL,
      FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
      FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE,
      PRIMARY KEY (usuario_id, cliente_id)
    );
  `;
  await pool.query(createUsuariosClientesTableQuery);
  console.log('Tabla "usuarios_clientes" verificada/creada con éxito.');

  const createCalculosTableQuery = `
    CREATE TABLE IF NOT EXISTS calculos_mensuales (
      id SERIAL PRIMARY KEY,
      cliente_id INTEGER NOT NULL,
      ano INTEGER NOT NULL,
      mes VARCHAR(2) NOT NULL,
      ingresos_periodo NUMERIC(12, 2) DEFAULT 0,
      impuesto_predial NUMERIC(12, 2) DEFAULT 0,
      deducciones_periodo NUMERIC(12, 2) DEFAULT 0,
      isr_retenido_periodo NUMERIC(12, 2) DEFAULT 0,
      ingresos_acumulados NUMERIC(12, 2) DEFAULT 0,
      deducciones_acumuladas NUMERIC(12, 2) DEFAULT 0,
      base_gravable_acumulada NUMERIC(12, 2) DEFAULT 0,
      limite_inferior NUMERIC(12, 2) DEFAULT 0,
      excedente_limite_inferior NUMERIC(12, 2) DEFAULT 0,
      porcentaje_aplicable NUMERIC(5, 4) DEFAULT 0,
      impuesto_marginal NUMERIC(12, 2) DEFAULT 0,
      cuota_fija NUMERIC(12, 2) DEFAULT 0,
      impuesto_causado NUMERIC(12, 2) DEFAULT 0,
      isr_retenido_acumulado NUMERIC(12, 2) DEFAULT 0,
      pagos_provisionales_efectuados NUMERIC(12, 2) DEFAULT 0,
      impuesto_a_cargo NUMERIC(12, 2) DEFAULT 0,

      -- ¡NUEVO! Columnas para IVA
      iva_base_ingresos_periodo NUMERIC(12, 2) DEFAULT 0,
      iva_base_deducciones_periodo NUMERIC(12, 2) DEFAULT 0,
      iva_cargo_periodo NUMERIC(12, 2) DEFAULT 0,
      iva_acreditable_periodo NUMERIC(12, 2) DEFAULT 0,
      iva_retenido_periodo NUMERIC(12, 2) DEFAULT 0,
      saldo_favor_iva_anterior NUMERIC(12, 2) DEFAULT 0,
      iva_a_pagar NUMERIC(12, 2) DEFAULT 0,

      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE,
      UNIQUE(cliente_id, ano, mes)
    );
  `;
  await pool.query(createCalculosTableQuery);
  console.log('Tabla "calculos_mensuales" verificada/creada con éxito.');
};

// Exportamos una función para poder hacer consultas desde cualquier parte de la app
module.exports = {
  query: (text, params) => pool.query(text, params),
  initializeDb,
};