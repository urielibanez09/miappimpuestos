// Importamos la librería 'sqlite3'
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { app } = require('electron');
const fs = require('fs');

// --- LÓGICA MEJORADA PARA LA RUTA DE LA DB ---
// En desarrollo, usa la carpeta local. En producción, usa la carpeta de datos del usuario.
const userDataPath = app.isPackaged ? app.getPath('userData') : __dirname;
const dbPath = path.join(userDataPath, 'mis_impuestos.db');

// Asegurarse de que la carpeta de datos del usuario exista en producción
if (app.isPackaged && !fs.existsSync(userDataPath)) {
    fs.mkdirSync(userDataPath, { recursive: true });
}

// Creamos (o abrimos) la base de datos
// Se añade OPEN_CREATE para asegurar que el archivo se cree si no existe.
const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE, (err) => {
    if (err) {
        console.error('Error al abrir la base de datos:', err.message);
    } else {
        // --- ¡CAMBIO EN EL LOG! ---
        console.log('¡Conectado a la base de datos SQLite (Con es_acumulable)!');
        crearTablas();
    }
});

// Función para crear las tablas
function crearTablas() {
    db.serialize(() => {
        // --- Tabla de Usuarios (Sin cambios) ---
        db.run(`
            CREATE TABLE IF NOT EXISTS usuarios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                usuario TEXT UNIQUE NOT NULL,
                contrasena TEXT NOT NULL,
                modulo_permitido TEXT DEFAULT 'contador'
            )
        `, (err) => {
            if (err) console.error("Error creando tabla usuarios:", err);
            else {
                console.log("Tabla 'usuarios' lista.");
                const sqlInsert = `INSERT OR IGNORE INTO usuarios (usuario, contrasena, modulo_permitido)
                                   VALUES ('admin', '1234', 'admin')`;
                db.run(sqlInsert, (err) => {
                    if (err) console.error("Error insertando usuario admin:", err);
                    else console.log("Usuario 'admin' asegurado.");
                });
            }
        });

        // --- Tabla de Clientes (Sin cambios) ---
        db.run(`
            CREATE TABLE IF NOT EXISTS clientes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                rfc TEXT UNIQUE NOT NULL,
                nombre_completo TEXT NOT NULL,
                regimen TEXT NOT NULL, -- Opciones: 'actividad_empresarial', 'resico', 'arrendamiento'
                email TEXT,
                presenta_diot INTEGER DEFAULT 1 NOT NULL, -- 1 para sí, 0 para no
                notas TEXT
            )
        `, (err) => {
            if (err) console.error("Error creando tabla clientes:", err);
            else {
                console.log("Tabla 'clientes' lista.");
                // --- ¡MIGRACIÓN! Añadir la columna si no existe ---
                // CORRECCIÓN: Usamos db.all() para obtener una lista de columnas, no solo la primera.
                db.all("PRAGMA table_info(clientes)", (err, columns) => {
                    if (err) {
                        console.error("Error al verificar columnas de 'clientes':", err);
                        return;
                    }
                    const hasDiotColumn = columns.some(col => col.name === 'presenta_diot');
                    if (!hasDiotColumn) {
                        console.log("Aplicando migración: añadiendo columna 'presenta_diot' a 'clientes'...");
                        db.run("ALTER TABLE clientes ADD COLUMN presenta_diot INTEGER DEFAULT 1 NOT NULL", (alterErr) => {
                            if (alterErr) {
                                console.error("Error al añadir columna 'presenta_diot':", alterErr);
                            }
                        });
                    }
                    // --- ¡NUEVA MIGRACIÓN! Añadir la columna 'notas' si no existe ---
                    const hasNotasColumn = columns.some(col => col.name === 'notas');
                    if (!hasNotasColumn) {
                        console.log("Aplicando migración: añadiendo columna 'notas' a 'clientes'...");
                        db.run("ALTER TABLE clientes ADD COLUMN notas TEXT", (alterErr) => {
                            if (alterErr) {
                                console.error("Error al añadir columna 'notas':", alterErr);
                            }
                        });
                    }
                });
            }
        });

        // --- Tabla de Cálculos Mensuales (Sin cambios) ---
        db.run(`
            CREATE TABLE IF NOT EXISTS calculos_mensuales (
                id INTEGER PRIMARY KEY AUTOINCREMENT, cliente_id INTEGER NOT NULL, ano INTEGER NOT NULL, mes TEXT NOT NULL,
                impuesto_predial REAL DEFAULT 0, -- Para Arrendamiento
                ingresos_periodo REAL DEFAULT 0, deducciones_periodo REAL DEFAULT 0, isr_retenido_periodo REAL DEFAULT 0,
                ingresos_acumulados REAL DEFAULT 0, deducciones_acumuladas REAL DEFAULT 0, base_gravable_acumulada REAL DEFAULT 0,
                excedente_limite_inferior REAL DEFAULT 0, -- Para Actividad Empresarial
                impuesto_marginal REAL DEFAULT 0, -- Para Actividad Empresarial
                isr_retenido_acumulado REAL DEFAULT 0, impuesto_causado REAL DEFAULT 0, pagos_provisionales_efectuados REAL DEFAULT 0, impuesto_a_cargo REAL DEFAULT 0,
                
                -- Nuevas columnas para el cálculo de IVA
                iva_base_ingresos_periodo REAL DEFAULT 0,
                iva_base_deducciones_periodo REAL DEFAULT 0,
                iva_cargo_periodo REAL DEFAULT 0,
                iva_acreditable_periodo REAL DEFAULT 0,
                iva_retenido_periodo REAL DEFAULT 0,
                saldo_favor_iva_anterior REAL DEFAULT 0,
                iva_a_pagar REAL DEFAULT 0,

                FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE, 
                UNIQUE(cliente_id, ano, mes)
            )
        `, (err) => {
            if (err) console.error("Error creando tabla calculos_mensuales:", err);
            else console.log("Tabla 'calculos_mensuales' lista.");
        });

        
        // --- Tabla 'facturas_master' (ACTUALIZADA) ---
        db.run(`
            CREATE TABLE IF NOT EXISTS facturas_master (
                uuid TEXT PRIMARY KEY,
                cliente_id INTEGER NOT NULL,
                ano INTEGER NOT NULL,
                mes_emision TEXT NOT NULL,
                fecha_emision TEXT NOT NULL,
                
                tipo TEXT NOT NULL,
                subtotal REAL DEFAULT 0,
                descuento REAL DEFAULT 0,
                iva_trasladado REAL DEFAULT 0,
                iva_retenido REAL DEFAULT 0,
                isr_retenido REAL DEFAULT 0,
                total REAL DEFAULT 0,
                
                -- Columnas editables
                mes_acumulacion TEXT NOT NULL,
                es_deducible INTEGER DEFAULT 1,    -- 1 para Sí, 0 para No
                
                -- --- ¡NUEVA LÍNEA AÑADIDA! ---
                es_acumulable INTEGER DEFAULT 1,   -- 1 para Sí, 0 para No (para ingresos)
                estatus_xml TEXT DEFAULT 'Vigente', -- 'Vigente' o 'Cancelado'
                
                -- Otros datos
                rfc_emisor TEXT,
                nombre_emisor TEXT,
                rfc_receptor TEXT,
                nombre_receptor TEXT,
                uso_cfdi TEXT,
                moneda TEXT,
                metodo_pago TEXT,
                conceptos TEXT,
                
                FOREIGN KEY (cliente_id) REFERENCES clientes (id)
                    ON DELETE CASCADE 
            )
        `, (err) => {
            if (err) console.error("Error creando tabla facturas_master:", err);
            // --- ¡CAMBIO EN EL LOG! ---
            else console.log("Tabla 'facturas_master' (Actualizada) lista.");
        });
        // --- FIN DE LA NUEVA TABLA ---

        // --- ¡NUEVA TABLA DE PERMISOS! ---
        db.run(`
            CREATE TABLE IF NOT EXISTS usuarios_clientes (
                usuario_id INTEGER NOT NULL,
                cliente_id INTEGER NOT NULL,
                FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
                FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE,
                PRIMARY KEY (usuario_id, cliente_id)
            )
        `, (err) => {
            if (err) console.error("Error creando tabla usuarios_clientes:", err);
            else console.log("Tabla 'usuarios_clientes' lista.");
        });

        // --- ¡NUEVA TABLA PARA EL SCORECARD! ---
        db.run(`
            CREATE TABLE IF NOT EXISTS estado_acuses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                cliente_id INTEGER NOT NULL,
                ano INTEGER NOT NULL,
                mes TEXT NOT NULL, -- '01', '02', etc.
                isr_iva_cargado INTEGER DEFAULT 0, -- 0 para no, 1 para sí
                diot_cargado INTEGER DEFAULT 0, -- 0 para no, 1 para sí
                FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE,
                UNIQUE(cliente_id, ano, mes)
            )
        `, (err) => {
            if (err) console.error("Error creando tabla estado_acuses:", err);
            else console.log("Tabla 'estado_acuses' lista.");
        });
    });
}

// Exportamos la 'db' para que main.js la pueda usar
module.exports = db;