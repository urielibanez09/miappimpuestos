// 1. Importaciones (Aquí nos aseguramos de tener TODO)
const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { Parser } = require('xml2js');
const xmlParser = new Parser();
const pdfParse = require('pdf-parse');
const AdmZip = require('adm-zip');

// 2. Importar la DB (Esto corre primero y es lo que ves en la terminal)
const db = require('./database.js'); 

// 3. Tarifas de ISR (Las 12 tablas que ya tenías)
let TARIFAS_ISR_PROVISIONAL = {};
let APP_CONFIG = {};

const configPath = path.join(__dirname, 'config.json');
const tarifasPath = path.join(__dirname, 'tarifas_isr.json');

function loadConfigs() {
    // Cargar config.json
    if (!fs.existsSync(configPath)) {
        fs.writeFileSync(configPath, JSON.stringify({ validation_tolerance: 5.0 }, null, 2));
    }
    APP_CONFIG = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

    // Cargar tarifas_isr.json
    if (!fs.existsSync(tarifasPath)) {
        const defaultTarifas = {
    "01": [ { li: 0.01, ls: 746.04, cf: 0.00, p: 1.92 }, { li: 746.05, ls: 6332.05, cf: 14.32, p: 6.40 }, { li: 6332.06, ls: 11128.01, cf: 371.83, p: 10.88 }, { li: 11128.02, ls: 12935.82, cf: 893.63, p: 16.00 }, { li: 12935.83, ls: 15487.71, cf: 1182.88, p: 17.92 }, { li: 15487.72, ls: 31236.49, cf: 1640.18, p: 21.36 }, { li: 31236.50, ls: 49233.00, cf: 5004.47, p: 23.52 }, { li: 49233.01, ls: 93993.90, cf: 9236.89, p: 30.00 }, { li: 93993.91, ls: 125325.20, cf: 22665.17, p: 32.00 }, { li: 125325.21, ls: 375975.61, cf: 32691.18, p: 34.00 }, { li: 375975.62, ls: Infinity, cf: 117708.32, p: 35.00 } ],
    "02": [ { li: 0.01, ls: 1492.08, cf: 0.00, p: 1.92 }, { li: 1492.09, ls: 12664.10, cf: 28.64, p: 6.40 }, { li: 12664.11, ls: 22256.02, cf: 743.66, p: 10.88 }, { li: 22256.03, ls: 25871.64, cf: 1787.26, p: 16.00 }, { li: 25871.65, ls: 30975.42, cf: 2365.76, p: 17.92 }, { li: 30975.43, ls: 62472.98, cf: 3280.36, p: 21.36 }, { li: 62472.99, ls: 98466.00, cf: 10008.94, p: 23.52 }, { li: 98466.01, ls: 187987.80, cf: 18473.78, p: 30.00 }, { li: 187987.81, ls: 250650.40, cf: 45320.34, p: 32.00 }, { li: 250650.41, ls: 751951.22, cf: 65382.36, p: 34.00 }, { li: 751951.23, ls: Infinity, cf: 235410.64, p: 35.00 } ],
    "03": [ { li: 0.01, ls: 2238.12, cf: 0.00, p: 1.92 }, { li: 2238.13, ls: 18996.15, cf: 42.96, p: 6.40 }, { li: 18996.16, ls: 33384.03, cf: 1115.49, p: 10.88 }, { li: 33384.04, ls: 38807.46, cf: 2680.89, p: 16.00 }, { li: 38807.47, ls: 46463.13, cf: 3548.64, p: 17.92 }, { li: 46463.14, ls: 93709.47, cf: 4920.54, p: 21.36 }, { li: 93709.48, ls: 147699.00, cf: 15013.41, p: 23.52 }, { li: 147699.01, ls: 281981.70, cf: 27710.67, p: 30.00 }, { li: 281981.71, ls: 375975.60, cf: 67995.51, p: 32.00 }, { li: 375975.61, ls: 1127926.83, cf: 98073.53, p: 34.00 }, { li: 1127926.84, ls: Infinity, cf: 353736.95, p: 35.00 } ],
    "04": [ { li: 0.01, ls: 2984.16, cf: 0.00, p: 1.92 }, { li: 2984.17, ls: 25328.20, cf: 57.28, p: 6.40 }, { li: 25328.21, ls: 44512.04, cf: 1487.32, p: 10.88 }, { li: 44512.05, ls: 51743.28, cf: 3574.52, p: 16.00 }, { li: 51743.29, ls: 61950.84, cf: 4731.52, p: 17.92 }, { li: 61950.85, ls: 124945.96, cf: 6560.72, p: 21.36 }, { li: 124945.97, ls: 196932.00, cf: 20017.88, p: 23.52 }, { li: 196932.01, ls: 375975.60, cf: 36947.56, p: 30.00 }, { li: 375975.61, ls: 501300.80, cf: 90660.68, p: 32.00 }, { li: 501300.81, ls: 1503902.44, cf: 130764.71, p: 34.00 }, { li: 1503902.45, ls: Infinity, cf: 471637.26, p: 35.00 } ],
    "05": [ { li: 0.01, ls: 3730.20, cf: 0.00, p: 1.92 }, { li: 3730.21, ls: 31660.25, cf: 71.60, p: 6.40 }, { li: 31660.26, ls: 55640.05, cf: 1859.16, p: 10.88 }, { li: 55640.06, ls: 64679.10, cf: 4468.15, p: 16.00 }, { li: 64679.11, ls: 77438.55, cf: 5914.40, p: 17.92 }, { li: 77438.56, ls: 156182.45, cf: 8200.90, p: 21.36 }, { li: 156182.46, ls: 246165.00, cf: 25022.35, p: 23.52 }, { li: 246165.01, ls: 469969.50, cf: 46184.45, p: 30.00 }, { li: 469969.51, ls: 626626.00, cf: 113325.80, p: 32.00 }, { li: 626626.01, ls: 1879878.05, cf: 163451.89, p: 34.00 }, { li: 1879878.06, ls: Infinity, cf: 589557.59, p: 35.00 } ],
    "06": [ { li: 0.01, ls: 4476.24, cf: 0.00, p: 1.92 }, { li: 4476.25, ls: 37992.30, cf: 85.92, p: 6.40 }, { li: 37992.31, ls: 66768.06, cf: 2230.99, p: 10.88 }, { li: 66768.07, ls: 77614.92, cf: 5361.78, p: 16.00 }, { li: 77614.93, ls: 92926.26, cf: 7097.28, p: 17.92 }, { li: 92926.27, ls: 187418.94, cf: 9841.08, p: 21.36 }, { li: 187418.95, ls: 295398.00, cf: 30026.82, p: 23.52 }, { li: 295398.01, ls: 563963.40, cf: 55421.34, p: 30.00 }, { li: 563963.41, ls: 751951.20, cf: 135990.96, p: 32.00 }, { li: 751951.21, ls: 2255853.66, cf: 196143.07, p: 34.00 }, { li: 2255853.67, ls: Infinity, cf: 707480.91, p: 35.00 } ],
    "07": [ { li: 0.01, ls: 5222.28, cf: 0.00, p: 1.92 }, { li: 5222.29, ls: 44324.35, cf: 100.24, p: 6.40 }, { li: 44324.36, ls: 77896.07, cf: 2602.83, p: 10.88 }, { li: 77896.08, ls: 90550.74, cf: 6255.41, p: 16.00 }, { li: 90550.75, ls: 108413.97, cf: 8280.16, p: 17.92 }, { li: 108413.98, ls: 218655.43, cf: 11481.26, p: 21.36 }, { li: 218655.44, ls: 344631.00, cf: 35031.29, p: 23.52 }, { li: 344631.01, ls: 657957.30, cf: 64658.23, p: 30.00 }, { li: 657957.31, ls: 877276.40, cf: 158656.12, p: 32.00 }, { li: 877276.41, ls: 2631829.27, cf: 228830.23, p: 34.00 }, { li: 2631829.28, ls: Infinity, cf: 825404.23, p: 35.00 } ],
    "08": [ { li: 0.01, ls: 5968.32, cf: 0.00, p: 1.92 }, { li: 5968.33, ls: 50656.40, cf: 114.56, p: 6.40 }, { li: 50656.41, ls: 89024.08, cf: 2984.67, p: 10.88 }, { li: 89024.09, ls: 103486.56, cf: 7149.04, p: 16.00 }, { li: 103486.57, ls: 123801.68, cf: 9464.06, p: 17.92 }, { li: 123801.69, ls: 249891.92, cf: 13121.44, p: 21.36 }, { li: 249891.93, ls: 393864.00, cf: 40035.76, p: 23.52 }, { li: 393864.01, ls: 751951.20, cf: 73895.12, p: 30.00 }, { li: 751951.21, ls: 1002601.60, cf: 181321.28, p: 32.00 }, { li: 1002601.61, ls: 3007804.88, cf: 261517.41, p: 34.00 }, { li: 3007804.89, ls: Infinity, cf: 943328.53, p: 35.00 } ],
    "09": [ { li: 0.01, ls: 6714.36, cf: 0.00, p: 1.92 }, { li: 6714.37, ls: 56988.45, cf: 128.88, p: 6.40 }, { li: 56988.46, ls: 100152.09, cf: 3346.51, p: 10.88 }, { li: 100152.10, ls: 116422.38, cf: 8042.67, p: 16.00 }, { li: 116422.39, ls: 139289.39, cf: 10646.96, p: 17.92 }, { li: 139289.40, ls: 281128.41, cf: 14761.62, p: 21.36 }, { li: 281128.42, ls: 443097.00, cf: 45040.23, p: 23.52 }, { li: 443097.01, ls: 845945.10, cf: 83132.01, p: 30.00 }, { li: 845945.11, ls: 1127926.80, cf: 204006.44, p: 32.00 }, { li: 1127926.81, ls: 3383780.49, cf: 294204.59, p: 34.00 }, { li: 3383780.50, ls: Infinity, cf: 1061252.83, p: 35.00 } ],
    "10": [ { li: 0.01, ls: 7460.40, cf: 0.00, p: 1.92 }, { li: 7460.41, ls: 63320.50, cf: 143.20, p: 6.40 }, { li: 63320.51, ls: 111280.10, cf: 3718.30, p: 10.88 }, { li: 111280.11, ls: 129358.20, cf: 8936.29, p: 16.00 }, { li: 129358.21, ls: 154777.10, cf: 11828.79, p: 17.92 }, { li: 154777.11, ls: 312364.90, cf: 16401.80, p: 21.36 }, { li: 312364.91, ls: 492330.00, cf: 50044.70, p: 23.52 }, { li: 492330.01, ls: 939939.00, cf: 92368.90, p: 30.00 }, { li: 939939.01, ls: 1253252.00, cf: 226671.60, p: 32.00 }, { li: 1253252.01, ls: 3759756.10, cf: 326896.77, p: 34.00 }, { li: 1253252.01, ls: Infinity, cf: 1179177.15, p: 35.00 } ],
    "11": [ { li: 0.01, ls: 8206.44, cf: 0.00, p: 1.92 }, { li: 8206.45, ls: 69652.55, cf: 157.52, p: 6.40 }, { li: 69652.56, ls: 122408.11, cf: 4089.13, p: 10.88 }, { li: 122408.12, ls: 142294.02, cf: 9829.92, p: 16.00 }, { li: 142294.03, ls: 170254.81, cf: 13011.66, p: 17.92 }, { li: 170254.82, ls: 343601.39, cf: 18041.98, p: 21.36 }, { li: 343601.40, ls: 541563.00, cf: 55049.17, p: 23.52 }, { li: 541563.01, ls: 1033932.90, cf: 101605.79, p: 30.00 }, { li: 1033932.91, ls: 1378577.20, cf: 249316.76, p: 32.00 }, { li: 1378577.21, ls: 4135731.71, cf: 359588.95, p: 34.00 }, { li: 4135731.72, ls: Infinity, cf: 1297101.48, p: 35.00 } ],
    "12": [ { li: 0.01, ls: 8952.48, cf: 0.00, p: 1.92 }, { li: 8952.49, ls: 75984.60, cf: 171.84, p: 6.40 }, { li: 75984.61, ls: 133536.12, cf: 4461.90, p: 10.88 }, { li: 133536.13, ls: 155229.84, cf: 10723.50, p: 16.00 }, { li: 155229.85, ls: 185852.52, cf: 14194.49, p: 17.92 }, { li: 185852.53, ls: 374837.88, cf: 19682.12, p: 21.36 }, { li: 374837.89, ls: 590796.00, cf: 60053.64, p: 23.52 }, { li: 590796.01, ls: 1127914.80, cf: 110842.68, p: 30.00 }, { li: 1127914.81, ls: 1503886.40, cf: 271978.32, p: 32.00 }, { li: 1503886.41, ls: 4511659.20, cf: 392288.23, p: 34.00 }, { li: 4511659.21, ls: Infinity, cf: 1414930.98, p: 35.00 } ]
        };
        fs.writeFileSync(tarifasPath, JSON.stringify(defaultTarifas, null, 2));
    }
    TARIFAS_ISR_PROVISIONAL = JSON.parse(fs.readFileSync(tarifasPath, 'utf-8'));
}

loadConfigs(); // Cargar al iniciar la app

function buscarEnTarifa(baseGravable, mes) {
    const tablaMes = TARIFAS_ISR_PROVISIONAL[mes] || TARIFAS_ISR_PROVISIONAL["12"];
    for (const renglon of tablaMes) {
        if (baseGravable >= renglon.li && baseGravable <= renglon.ls) {
            return { limiteInferior: renglon.li, cuotaFija: renglon.cf, porcentaje: renglon.p / 100 };
        }
    }
    return { limiteInferior: 0, cuotaFija: 0, porcentaje: 0 };
}
// --- ¡NUEVA TABLA Y FUNCIÓN PARA RESICO! ---
const TARIFAS_ISR_RESICO = [
    { hasta: 25000.00, tasa: 0.0100 }, // 1.00%
    { hasta: 50000.00, tasa: 0.0110 }, // 1.10%
    { hasta: 83333.33, tasa: 0.0150 }, // 1.50%
    { hasta: 208333.33, tasa: 0.0200 }, // 2.00%
    { hasta: 3500000.00, tasa: 0.0250 }  // 2.50% (Límite anual, pero se usa como tope)
];
function buscarEnTarifaResico(ingresos) { for (const tramo of TARIFAS_ISR_RESICO) { if (ingresos <= tramo.hasta) { return tramo.tasa; } } return 0.025; }

// 4. Definiciones de Ventanas (Sin cambios)
function createWindow() {
    console.log("Paso 2: app.whenReady() se ha completado, creando ventana..."); 
    const win = new BrowserWindow({ width: 800, height: 600, webPreferences: { preload: path.join(__dirname, 'preload.js') } });
    win.loadFile('login.html');
}
function createAppWindow(userRole) {
    console.log("Abriendo ventana principal de la app...");
    const appWin = new BrowserWindow({ width: 1000, height: 700, webPreferences: { preload: path.join(__dirname, 'preload-app.js') } });
    appWin.loadFile('app.html');
    appWin.webContents.on('did-finish-load', () => {
        appWin.webContents.send('user:session-data', { role: userRole.role, id: userRole.id });
    });
}
function createCalculoWindow(clienteId, clienteNombre, clienteRegimen) {
    console.log(`Creando ventana de cálculo para ID: ${clienteId}`);
    const calculoWin = new BrowserWindow({ width: 900, height: 600, title: `Cálculo para ${clienteNombre}`, webPreferences: { preload: path.join(__dirname, 'preload-calculo.js') } });
    calculoWin.loadFile('calculo.html');
    calculoWin.webContents.on('did-finish-load', () => {
        calculoWin.webContents.send('cliente:datos-para-calculo', { id: clienteId, nombre: clienteNombre, regimen: clienteRegimen });
    });
}
function createConfiguracionWindow() {
    console.log("Abriendo ventana de configuración...");
    const configWin = new BrowserWindow({ width: 600, height: 400, title: 'Configuración', webPreferences: { preload: path.join(__dirname, 'preload-configuracion.js') } });
    configWin.loadFile('configuracion.html');
}
function createScorecardWindow(sessionData) {
    console.log("Abriendo ventana de Scorecard de Obligaciones...");
    const scorecardWin = new BrowserWindow({ width: 1200, height: 800, title: 'Scorecard de Obligaciones', webPreferences: { preload: path.join(__dirname, 'preload-scorecard.js') } });
    scorecardWin.loadFile('scorecard.html');
    scorecardWin.webContents.on('did-finish-load', () => {
        scorecardWin.webContents.send('user:session-data', sessionData);
    });
}

function crearEstructuraCarpetas(rfc) {
    console.log(`Creando estructura de carpetas para ${rfc}...`);
    const rfcLimpio = rfc.toUpperCase(); 
    const userDataPath = app.getPath('userData');
    const clienteBasePath = path.join(userDataPath, 'clientes', rfcLimpio);
    const tipos = ['emitidos', 'recibidos']; 
    const anos = ['2023', '2024', '2025', '2026', '2027']; // <-- ¡Ahora creará carpetas para todos estos años!
    const meses = [ '01 ENE', '02 FEB', '03 MAR', '04 ABR', '05 MAY', '06 JUN', '07 JUL', '08 AGO', '09 SEP', '10 OCT', '11 NOV', '12 DIC' ];
    // --- ¡NUEVO! Crear carpeta base para acuses ---
    const acusesPath = path.join(userDataPath, 'acuses');
    fs.mkdirSync(acusesPath, { recursive: true });

    try {
        for (const tipo of tipos) {
            for (const ano of anos) {
                for (const mes of meses) {
                    const mesPath = path.join(clienteBasePath, tipo, ano, mes);
                    fs.mkdirSync(mesPath, { recursive: true });
                }
            }
        }
        console.log(`Estructura de carpetas creada con éxito para ${rfcLimpio}`);
    } catch (err) {
        console.error(`Error creando la estructura de carpetas para ${rfcLimpio}:`, err);
    }
}


// --- SECCIÓN DE RECEPTORES (HANDLERS) ---

// Receptor de Login (sin cambios)
ipcMain.handle('do-login', async (event, usuario, contrasena) => {
    console.log(`Intento de login recibido: ${usuario} / ${contrasena}`); 
    return new Promise((resolve, reject) => {
        const sql = `SELECT * FROM usuarios WHERE usuario = ? AND contrasena = ?`;
        db.get(sql, [usuario, contrasena], (err, row) => {
            if (err) { reject({ status: false, message: 'Error en la base de datos.' }); }
            if (row) {
                console.log("Login exitoso para:", row.usuario);
                createAppWindow({ role: row.modulo_permitido, id: row.id });
                BrowserWindow.fromWebContents(event.sender).close();
                resolve({ status: true, message: '¡Bienvenido!', role: row.modulo_permitido, userId: row.id });
            } else {
                console.log("Login fallido.");
                resolve({ status: false, message: 'Usuario o contraseña incorrectos.' });
            }
        });
    });
});

// Receptor para OBTENER Clientes (sin cambios)
ipcMain.handle('clientes:obtener', async (event) => {
    // --- LÓGICA MEJORADA ---
    // Esta función ahora devuelve todos los clientes, destinada solo para admins.
    return new Promise((resolve, reject) => {
        const sql = "SELECT * FROM clientes ORDER BY nombre_completo";
        db.all(sql, [], (err, rows) => {
            if (err) reject(err);
            resolve(rows || []);
        });
    });
});

// --- ¡NUEVO! RECEPTOR para OBTENER CLIENTES POR USUARIO ---
ipcMain.handle('clientes:obtener-por-usuario', async (event, usuarioId) => {
    console.log(`Petición recibida: obtener clientes para usuario ID: ${usuarioId}.`);
    return new Promise((resolve, reject) => {
        const sql = `SELECT c.* FROM clientes c JOIN usuarios_clientes uc ON c.id = uc.cliente_id WHERE uc.usuario_id = ? ORDER BY c.nombre_completo`;
        db.all(sql, [usuarioId], (err, rows) => {
            if (err) reject(err);
            resolve(rows);
        });
    });
});

// Receptor para CREAR Cliente (sin cambios)
ipcMain.handle('cliente:crear', async (event, datosCliente) => {
    console.log("Petición recibida: crear cliente:", datosCliente.nombre);
    return new Promise((resolve, reject) => {
        const sql = `INSERT INTO clientes (rfc, nombre_completo, regimen, email, presenta_diot) VALUES (?, ?, ?, ?, ?)`;
        const params = [datosCliente.rfc.toUpperCase(), datosCliente.nombre.toUpperCase(), datosCliente.regimen, datosCliente.email, datosCliente.presenta_diot ? 1 : 0];
        db.run(sql, params, function(err) {
            if (err) {
                reject({ success: false, message: err.message });
            } else {
                crearEstructuraCarpetas(datosCliente.rfc);
                resolve({ success: true, id: this.lastID });
            }
        });
    });
});

// --- ¡NUEVO! RECEPTOR para IMPORTAR CLIENTES DESDE CSV ---
ipcMain.handle('clientes:importar-csv', async (event, clientes) => {
    console.log(`Petición recibida: Importar ${clientes.length} clientes desde CSV.`);
    const sql = `INSERT OR IGNORE INTO clientes (rfc, nombre_completo, regimen, email) VALUES (?, ?, ?, ?)`;
    let importados = 0;
    let errores = 0;

    for (const cliente of clientes) {
        try {
            const result = await new Promise((resolve, reject) => {
                const params = [cliente.rfc.toUpperCase(), cliente.nombre_completo.toUpperCase(), cliente.regimen, cliente.email];
                db.run(sql, params, function(err) {
                    if (err) return reject(err);
                    // this.changes será 1 si se insertó, 0 si se ignoró (duplicado)
                    resolve({ changes: this.changes });
                });
            });

            if (result.changes > 0) {
                importados++;
                crearEstructuraCarpetas(cliente.rfc);
            }
        } catch (error) {
            console.error(`Error importando cliente ${cliente.rfc}:`, error.message);
            errores++;
        }
    }

    return { success: true, importados, omitidos: clientes.length - importados - errores, errores };
});

// --- ¡NUEVO! RECEPTOR para DESCARGAR LAYOUT CSV ---
ipcMain.handle('clientes:descargar-layout-csv', async () => {
    console.log('Petición recibida: Descargar layout de CSV.');
    try {
        const headers = 'rfc,nombre_completo,regimen,email';
        const exampleRow = 'XAXX010101000,Cliente de Ejemplo SA de CV,actividad_empresarial,ejemplo@correo.com';
        const csvContent = `${headers}\n${exampleRow}\n\n# NOTA: Los valores para la columna 'regimen' deben ser: actividad_empresarial, resico, o arrendamiento.`;

        const { filePath } = await dialog.showSaveDialog({
            title: 'Guardar Layout CSV para Importación',
            defaultPath: 'layout_importacion_clientes.csv',
            filters: [{ name: 'Archivos CSV', extensions: ['csv'] }]
        });

        if (filePath) {
            fs.writeFileSync(filePath, csvContent, 'utf8');
            return { success: true };
        }
        return { success: false, message: 'Descarga cancelada por el usuario.' };
    } catch (error) {
        console.error('Error al descargar layout CSV:', error);
        return { success: false, message: error.message };
    }
});

ipcMain.handle('permisos:actualizar', async (event, { clienteId, permisos }) => {
    // `permisos` es un objeto como { usuarioId: tieneAcceso (boolean) }
    console.log(`Actualizando permisos para cliente ${clienteId}`);
    try {
        // 1. Borrar todos los permisos existentes para este cliente
        await new Promise((res, rej) => db.run("DELETE FROM usuarios_clientes WHERE cliente_id = ?", [clienteId], (err) => err ? rej(err) : res()));
        // 2. Insertar los nuevos permisos
        const sqlInsert = "INSERT INTO usuarios_clientes (usuario_id, cliente_id) VALUES (?, ?)";
        for (const usuarioId in permisos) {
            if (permisos[usuarioId]) { // Si el checkbox estaba marcado
                await new Promise((res, rej) => db.run(sqlInsert, [usuarioId, clienteId], (err) => err ? rej(err) : res()));
            }
        }
        return { success: true, message: 'Permisos actualizados con éxito.' };
    } catch (error) {
        return { success: false, message: error.message };
    }
});

// --- ¡NUEVO! RECEPTOR para CREAR COPIA DE SEGURIDAD ---
ipcMain.handle('backup:crear', async () => {
    console.log('Petición recibida: Crear copia de seguridad.');
    try {
        const fecha = new Date().toISOString().slice(0, 10);
        const { filePath } = await dialog.showSaveDialog({
            title: 'Guardar Copia de Seguridad',
            defaultPath: `backup_impuestos_${fecha}.zip`,
            filters: [{ name: 'Archivos ZIP', extensions: ['zip'] }]
        });

        if (!filePath) {
            return { success: false, message: 'Copia de seguridad cancelada por el usuario.' };
        }

        const zip = new AdmZip();

        // 1. Añadir la base de datos
        const dbPath = path.join(__dirname, 'mis_impuestos.db');
        if (fs.existsSync(dbPath)) {
            zip.addLocalFile(dbPath);
        }

        // 2. Añadir la carpeta de clientes
        const clientesPath = path.join(app.getPath('userData'), 'clientes');
        if (fs.existsSync(clientesPath)) {
            zip.addLocalFolder(clientesPath, 'clientes'); // El segundo argumento es el nombre de la carpeta dentro del zip
        }

        // 3. --- ¡NUEVO! Añadir la carpeta de acuses ---
        const acusesPath = path.join(app.getPath('userData'), 'acuses');
        if (fs.existsSync(acusesPath)) {
            zip.addLocalFolder(acusesPath, 'acuses');
        }

        zip.writeZip(filePath);
        return { success: true, message: `Copia de seguridad creada con éxito en: ${filePath}` };
    } catch (error) {
        console.error('Error al crear la copia de seguridad:', error);
        return { success: false, message: `Error: ${error.message}` };
    }
});

// --- ¡NUEVO! RECEPTOR para CREAR BACKUP DE UN SOLO CLIENTE ---
ipcMain.handle('backup:crear-cliente', async (event, rfc) => {
    console.log(`Petición recibida: Crear copia de seguridad para el cliente ${rfc}.`);
    try {
        const fecha = new Date().toISOString().slice(0, 10);
        const { filePath } = await dialog.showSaveDialog({
            title: `Guardar Copia de Seguridad para ${rfc}`,
            defaultPath: `backup_${rfc}_${fecha}.zip`,
            filters: [{ name: 'Archivos ZIP', extensions: ['zip'] }]
        });

        if (!filePath) {
            return { success: false, message: 'Copia de seguridad cancelada.' };
        }

        const zip = new AdmZip();
        const clientePath = path.join(app.getPath('userData'), 'clientes', rfc.toUpperCase());

        if (fs.existsSync(clientePath)) {
            zip.addLocalFolder(clientePath, rfc.toUpperCase());
            zip.writeZip(filePath);
            return { success: true, message: `Copia de seguridad para ${rfc} creada con éxito.` };
        } else {
            return { success: false, message: `No se encontró la carpeta para el cliente ${rfc}.` };
        }
    } catch (error) {
        console.error(`Error al crear backup para ${rfc}:`, error);
        return { success: false, message: `Error: ${error.message}` };
    }
});

// --- ¡NUEVO! RECEPTOR para RESTAURAR BACKUP DE UN SOLO CLIENTE ---
ipcMain.handle('backup:restaurar-cliente', async (event, rfc) => {
    // La lógica es muy similar a la restauración general, pero acotada a una carpeta.
    // Por simplicidad y seguridad, la restauración individual simplemente sobreescribirá los archivos existentes.
    // No borraremos la carpeta primero para no perder datos si el zip está corrupto.
    const { filePaths } = await dialog.showOpenDialog({ title: `Seleccionar Backup para ${rfc}`, properties: ['openFile'], filters: [{ name: 'Archivos ZIP', extensions: ['zip'] }] });
    if (!filePaths || filePaths.length === 0) return { success: false, message: 'Restauración cancelada.' };
    
    const zip = new AdmZip(filePaths[0]);
    const targetPath = path.join(app.getPath('userData'), 'clientes');
    zip.extractAllTo(targetPath, /*overwrite*/ true);
    return { success: true, message: `Archivos para ${rfc} restaurados. La ventana se recargará para reflejar los cambios.` };
});

// --- ¡NUEVO! RECEPTOR para RESTAURAR COPIA DE SEGURIDAD ---
ipcMain.handle('backup:restaurar', async () => {
    console.log('Petición recibida: Restaurar copia de seguridad.');
    try {
        const { filePaths } = await dialog.showOpenDialog({
            title: 'Seleccionar Copia de Seguridad para Restaurar',
            properties: ['openFile'],
            filters: [{ name: 'Archivos ZIP', extensions: ['zip'] }]
        });

        if (!filePaths || filePaths.length === 0) {
            return { success: false, message: 'Restauración cancelada por el usuario.' };
        }

        const backupPath = filePaths[0];
        const zip = new AdmZip(backupPath);

        // Rutas de destino
        const dbPath = path.join(__dirname, 'mis_impuestos.db');
        const userDataPath = app.getPath('userData');
        const clientesPath = path.join(userDataPath, 'clientes');
        const acusesPath = path.join(userDataPath, 'acuses');

        // 1. Cerrar la base de datos para poder sobreescribirla
        await new Promise((resolve, reject) => {
            db.close((err) => {
                if (err) return reject(new Error(`No se pudo cerrar la base de datos: ${err.message}`));
                console.log('Base de datos cerrada para restauración.');
                resolve();
            });
        });

        // 2. Eliminar datos antiguos
        if (fs.existsSync(dbPath)) fs.rmSync(dbPath, { force: true });
        if (fs.existsSync(clientesPath)) fs.rmSync(clientesPath, { recursive: true, force: true });
        if (fs.existsSync(acusesPath)) fs.rmSync(acusesPath, { recursive: true, force: true });

        // 3. Extraer el backup
        zip.extractEntryTo('mis_impuestos.db', __dirname, false, true);
        zip.extractEntryTo('clientes/', userDataPath, true, true);
        zip.extractEntryTo('acuses/', userDataPath, true, true);

        return { success: true, message: '¡Restauración completada! Por favor, reinicia la aplicación para ver los cambios.' };
    } catch (error) {
        console.error('Error al restaurar la copia de seguridad:', error);
        return { success: false, message: `Error: ${error.message}` };
    }
});

// Receptor para ELIMINAR Cliente (sin cambios)
ipcMain.handle('cliente:eliminar', async (event, { id, rfc }) => {
    console.log(`Petición recibida: eliminar cliente ID: ${id}, RFC: ${rfc}`);
    try {
        // --- ¡NUEVA VALIDACIÓN DE SEGURIDAD! ---
        // Si el RFC no es una cadena de texto válida y no vacía, detenemos todo.
        if (typeof rfc !== 'string' || rfc.trim() === '') {
            throw new Error('Intento de eliminación con RFC inválido. Operación abortada para proteger los datos.');
        }

        const userDataPath = app.getPath('userData');
        const clientePath = path.join(userDataPath, 'clientes', rfc.toUpperCase());
        if (fs.existsSync(clientePath)) {
            fs.rmSync(clientePath, { recursive: true, force: true });
            console.log(`Carpeta ${clientePath} eliminada.`);
        } else {
            console.log(`La carpeta ${clientePath} no existía, no se borró nada.`);
        }
        await new Promise((resolve, reject) => {
            const sql = "DELETE FROM clientes WHERE id = ?";
            db.run(sql, [id], function(err) {
                if (err) { console.error("Error en DB (eliminarCliente):", err.message); reject(err); }
                if (this.changes === 0) { reject(new Error("No se encontró ningún cliente con ese ID.")); }
                console.log(`Cliente ID ${id} eliminado de la base de datos.`);
                resolve();
            });
        });
        return { success: true };
    } catch (err) {
        console.error("Error en el proceso de eliminación:", err);
        return { success: false, message: err.message };
    }
});

// Receptor para ABRIR VENTANA DE CÁLCULO (sin cambios)
ipcMain.on('calculo:abrir-ventana', (event, { id, nombre, regimen }) => {
    createCalculoWindow(id, nombre, regimen);
});

ipcMain.handle('permisos:obtener-por-cliente', async (event, clienteId) => {
    // Devuelve los IDs de los usuarios que tienen acceso a un cliente
    return new Promise((resolve, reject) => {
        db.all("SELECT usuario_id FROM usuarios_clientes WHERE cliente_id = ?", [clienteId], (err, rows) => {
            if (err) reject(err);
            resolve(rows.map(r => r.usuario_id));
        });
    });
});

ipcMain.on('configuracion:abrir-ventana', () => {
    createConfiguracionWindow();
});

ipcMain.on('scorecard:abrir-ventana', (event, sessionData) => {
    createScorecardWindow(sessionData);
});

// --- ¡NUEVO! RECEPTORES PARA GESTIÓN DE USUARIOS ---
ipcMain.handle('usuarios:obtener', async () => {
    return new Promise((resolve, reject) => {
        const sql = "SELECT id, usuario, modulo_permitido FROM usuarios WHERE usuario != 'admin' ORDER BY usuario";
        db.all(sql, [], (err, rows) => {
            if (err) reject(err);
            resolve(rows);
        });
    });
});

ipcMain.handle('usuario:crear', async (event, datosUsuario) => {
    return new Promise((resolve, reject) => {
        const sql = "INSERT INTO usuarios (usuario, contrasena, modulo_permitido) VALUES (?, ?, ?)";
        db.run(sql, [datosUsuario.usuario, datosUsuario.contrasena, datosUsuario.role], function(err) {
            if (err) {
                reject({ success: false, message: `Error al crear usuario: ${err.message}` });
            } else {
                resolve({ success: true, message: 'Usuario creado con éxito.' });
            }
        });
    });
});

ipcMain.handle('usuario:eliminar', async (event, usuarioId) => {
    return new Promise((resolve, reject) => {
        // Doble seguridad: no se puede borrar al usuario con id 1 (admin por defecto)
        const sql = "DELETE FROM usuarios WHERE id = ? AND usuario != 'admin'";
        db.run(sql, [usuarioId], function(err) {
            if (err) reject({ success: false, message: err.message });
            else if (this.changes === 0) reject({ success: false, message: 'No se pudo eliminar el usuario (puede ser el admin o no existe).' });
            else resolve({ success: true, message: 'Usuario eliminado con éxito.' });
        });
    });
});

ipcMain.handle('usuario:editar-rol', async (event, { id, role }) => {
    return new Promise((resolve, reject) => {
        const sql = "UPDATE usuarios SET modulo_permitido = ? WHERE id = ?";
        db.run(sql, [role, id], function(err) {
            if (err) {
                reject({ success: false, message: `Error al actualizar rol: ${err.message}` });
            } else {
                resolve({ success: true, message: 'Rol de usuario actualizado con éxito.' });
            }
        });
    });
});

// --- ¡NUEVO! RECEPTORES PARA LA VENTANA DE CONFIGURACIÓN ---
ipcMain.handle('config:obtener', async () => {
    console.log('Petición recibida: obtener configuración.');
    return APP_CONFIG;
});

ipcMain.handle('config:guardar', async (event, newConfig) => {
    console.log('Petición recibida: guardar configuración.', newConfig);
    try {
        APP_CONFIG = { ...APP_CONFIG, ...newConfig };
        fs.writeFileSync(configPath, JSON.stringify(APP_CONFIG, null, 2));
        loadConfigs(); // Recargar la configuración en memoria
        return { success: true, message: 'Configuración guardada con éxito.' };
    } catch (error) {
        console.error('Error al guardar la configuración:', error);
        return { success: false, message: `Error: ${error.message}` };
    }
});

ipcMain.handle('config:abrir-tarifas', async () => {
    console.log('Petición recibida: abrir archivo de tarifas.');
    try {
        const { shell } = require('electron');
        await shell.openPath(tarifasPath);
        return { success: true };
    } catch (error) {
        console.error('Error al abrir el archivo de tarifas:', error);
        return { success: false, message: `Error: ${error.message}` };
    }
});

// --- ¡NUEVO! RECEPTORES PARA EL SCORECARD ---
ipcMain.handle('scorecard:obtener-datos', async (event, { userRole, userId, ano }) => {
    console.log(`Petición de datos para Scorecard: Rol=${userRole}, Año=${ano}`);
    try {
        // 1. Obtener los clientes correspondientes al rol
        let clientes;
        if (userRole === 'admin') {
            clientes = await new Promise((resolve, reject) => {
                db.all("SELECT id, nombre_completo, rfc, presenta_diot, notas FROM clientes ORDER BY nombre_completo", [], (err, rows) => err ? reject(err) : resolve(rows));
            });
        } else {
            clientes = await new Promise((resolve, reject) => {
                const sql = `SELECT c.id, c.nombre_completo, c.rfc, c.presenta_diot, c.notas FROM clientes c JOIN usuarios_clientes uc ON c.id = uc.cliente_id WHERE uc.usuario_id = ? ORDER BY c.nombre_completo`;
                db.all(sql, [userId], (err, rows) => err ? reject(err) : resolve(rows));
            });
        }

        // 2. Obtener el estado de los acuses para el año seleccionado
        const acuses = await new Promise((resolve, reject) => {
            const sql = `SELECT cliente_id, mes, isr_iva_cargado, diot_cargado FROM estado_acuses WHERE ano = ?`;
            db.all(sql, [ano], (err, rows) => err ? reject(err) : resolve(rows));
        });

        // 3. Combinar los datos en un formato fácil de usar para el frontend
        const acusesMap = {}; // { 'clienteId-mes': { isr_iva_cargado: 1, diot_cargado: 0 } }
        acuses.forEach(acuse => {
            acusesMap[`${acuse.cliente_id}-${acuse.mes}`] = acuse;
        });

        return { success: true, clientes, acusesMap };
    } catch (error) {
        console.error('Error al obtener datos del scorecard:', error);
        return { success: false, message: error.message };
    }
});

ipcMain.handle('scorecard:cargar-acuse', async (event, datos) => {
    const { clienteId, rfc, ano, mes, tipo, fileBuffer } = datos;
    console.log(`Petición para cargar acuse: Cliente ${clienteId}, ${ano}/${mes}, Tipo: ${tipo}`);

    try {
        // 1. Construir la ruta y guardar el archivo
        const userDataPath = app.getPath('userData');
        const mesPath = path.join(userDataPath, 'acuses', rfc.toUpperCase(), ano, mes);
        fs.mkdirSync(mesPath, { recursive: true });

        const filename = tipo === 'isr_iva' ? 'ISR_IVA.pdf' : 'DIOT.pdf';
        const finalPath = path.join(mesPath, filename);
        fs.writeFileSync(finalPath, Buffer.from(fileBuffer));
        console.log(`Archivo guardado en: ${finalPath}`);

        // 2. Actualizar la base de datos
        const columnName = tipo === 'isr_iva' ? 'isr_iva_cargado' : 'diot_cargado';
        const sql = `
            INSERT INTO estado_acuses (cliente_id, ano, mes, ${columnName})
            VALUES (?, ?, ?, 1)
            ON CONFLICT(cliente_id, ano, mes) DO UPDATE SET
            ${columnName} = 1
        `;
        await new Promise((resolve, reject) => {
            db.run(sql, [clienteId, ano, mes], function(err) {
                if (err) return reject(err);
                resolve();
            });
        });
        console.log('Base de datos actualizada.');

        return { success: true, message: 'Acuse cargado y registrado con éxito.' };
    } catch (error) {
        console.error('Error al cargar el acuse:', error);
        return { success: false, message: error.message };
    }
});

ipcMain.handle('scorecard:guardar-nota', async (event, { clienteId, nota }) => {
    console.log(`Guardando nota para cliente ID ${clienteId}`);
    try {
        await new Promise((resolve, reject) => {
            const sql = "UPDATE clientes SET notas = ? WHERE id = ?";
            db.run(sql, [nota, clienteId], (err) => {
                if (err) return reject(err);
                resolve();
            });
        });
        return { success: true };
    } catch (error) {
        return { success: false, message: error.message };
    }
});

ipcMain.on('scorecard:visualizar-acuse', async (event, datos) => {
    const { rfc, ano, mes, tipo } = datos;
    console.log(`Petición para visualizar acuse: ${rfc}, ${ano}/${mes}, Tipo: ${tipo}`);

    try {
        const userDataPath = app.getPath('userData');
        const filename = tipo === 'isr_iva' ? 'ISR_IVA.pdf' : 'DIOT.pdf';
        const filePath = path.join(userDataPath, 'acuses', rfc.toUpperCase(), ano, mes, filename);

        if (fs.existsSync(filePath)) {
            const { shell } = require('electron');
            await shell.openPath(filePath);
        } else {
            console.warn(`Archivo no encontrado: ${filePath}`);
            dialog.showErrorBox('Archivo no encontrado', `No se pudo encontrar el archivo del acuse en la ruta esperada.`);
        }
    } catch (error) {
        console.error('Error al visualizar el acuse:', error);
    }
});

// --- ¡BLOQUE MODIFICADO! ---
// RECEPTOR: Ahora "Importa/Sincroniza" XMLs y luego LEE desde facturas_master
ipcMain.handle('calculo:procesar-xmls', async (event, { clienteId, ano, mes }) => {
    console.log(`Petición: Importar/Sincronizar XMLs para Cliente ID ${clienteId}, Periodo: ${ano}/${mes}`);
    try {
        const cliente = await new Promise((resolve, reject) => {
            db.get("SELECT rfc FROM clientes WHERE id = ?", [clienteId], (err, row) => {
                if (err) return reject(err);
                if (!row) return reject(new Error("Cliente no encontrado en DB."));
                resolve(row);
            });
        });
        const rfcLimpio = cliente.rfc.toUpperCase();
        console.log(`Cliente encontrado: ${rfcLimpio}`);

        const userDataPath = app.getPath('userData');
        const mesesCarpetas = [ '01 ENE', '02 FEB', '03 MAR', '04 ABR', '05 MAY', '06 JUN', '07 JUL', '08 AGO', '09 SEP', '10 OCT', '11 NOV', '12 DIC' ];
        let totalNuevos = 0;
        let totalFallidos = 0;

        console.log(`--- INICIO DE SINCRONIZACIÓN AÑO ${ano} ---`);
        for (const nombreMes of mesesCarpetas) {
            const rutaEmitidos = path.join(userDataPath, 'clientes', rfcLimpio, 'emitidos', ano, nombreMes);
            const rutaRecibidos = path.join(userDataPath, 'clientes', rfcLimpio, 'recibidos', ano, nombreMes);
            
            const resImpIng = await importarCarpeta(rutaEmitidos, 'ingreso');
            const resImpDed = await importarCarpeta(rutaRecibidos, 'deduccion');

            totalNuevos += resImpIng.nuevos + resImpDed.nuevos;
            totalFallidos += resImpIng.fallidos + resImpDed.fallidos;
        }

        async function importarCarpeta(rutaCarpeta, tipoFactura) { 
            let archivosNuevos = 0, archivosFallidos = 0;
            if (!fs.existsSync(rutaCarpeta)) {
                return { nuevos: 0, fallidos: 0 };
            }
            const archivos = fs.readdirSync(rutaCarpeta).filter(f => f.toLowerCase().endsWith('.xml'));
            
            // --- ¡CAMBIO EN SQL! ---
            // Añadida 'es_acumulable' (ahora 23 '?' en total)
            const sqlInsert = `
                INSERT OR IGNORE INTO facturas_master (
                    uuid, cliente_id, ano, mes_emision, fecha_emision, tipo,
                    subtotal, descuento, iva_trasladado, iva_retenido, isr_retenido, total,
                    mes_acumulacion, es_deducible, es_acumulable, estatus_xml,
                    rfc_emisor, nombre_emisor, rfc_receptor, nombre_receptor, 
                    uso_cfdi, moneda, metodo_pago, conceptos
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `;

            for (const archivo of archivos) { 
                try {
                    const rutaCompleta = path.join(rutaCarpeta, archivo);
                    const xmlData = fs.readFileSync(rutaCompleta, 'utf-8');
                    const xmlObj = await xmlParser.parseStringPromise(xmlData);
                    const comp = xmlObj['cfdi:Comprobante'];
                    if (!comp) { archivosFallidos++; continue; } 
                    const compData = comp['$'];

                    // --- ¡NUEVA LÓGICA! ---
                    // Si el comprobante es de tipo 'P' (Pago), lo ignoramos.
                    if (compData.TipoDeComprobante === 'P') {
                        continue; // Salta al siguiente archivo
                    }

                    const emisor = comp['cfdi:Emisor']?.[0]?.['$'];
                    const receptor = comp['cfdi:Receptor']?.[0]?.['$'];
                    const timbre = comp['cfdi:Complemento']?.[0]?.['tfd:TimbreFiscalDigital']?.[0]?.['$'];
                    const impuestos = comp['cfdi:Impuestos']?.[0];
                    const uuid = timbre?.UUID;
                    if (!uuid) { archivosFallidos++; continue; }
                    const getImpuestos = (impuestosNode) => {
                        let ivaTras = 0, ivaRet = 0, isrRet = 0;
                        const traslados = impuestosNode?.['cfdi:Traslados']?.[0]?.['cfdi:Traslado'];
                        if (traslados) { for (const t of traslados) { if (t['$'].Impuesto === '002' && t['$'].TipoFactor === 'Tasa') ivaTras += parseFloat(t['$'].Importe || 0); } }
                        const retenciones = impuestosNode?.['cfdi:Retenciones']?.[0]?.['cfdi:Retencion'];
                        if (retenciones) { for (const r of retenciones) { if (r['$'].Impuesto === '001') isrRet += parseFloat(r['$'].Importe || 0); if (r['$'].Impuesto === '002') ivaRet += parseFloat(r['$'].Importe || 0); } }
                        return { ivaTras, ivaRet, isrRet };
                    };
                    const impData = getImpuestos(impuestos);
                    const fecha = compData.Fecha || 'N/A';
                    const mesEmision = fecha.substring(5, 7);
                    
                    const params = [
                        uuid, clienteId, ano, mesEmision, fecha, tipoFactura,
                        parseFloat(compData.SubTotal || 0), parseFloat(compData.Descuento || 0),
                        impData.ivaTras, impData.ivaRet, impData.isrRet, parseFloat(compData.Total || 0),
                        mesEmision, 
                        (tipoFactura === 'deduccion' ? 1 : 1), 
                        1, // es_acumulable = 1 (true) por defecto
                        'Vigente', // estatus_xml por defecto
                        emisor?.Rfc, emisor?.Nombre, receptor?.Rfc, receptor?.Nombre,
                        receptor?.UsoCFDI, compData.Moneda, compData.MetodoPago,
                        comp['cfdi:Conceptos']?.[0]?.['cfdi:Concepto']?.[0]?.['$']?.Descripcion || 'N/A'
                    ];

                    const result = await new Promise((resolve, reject) => {
                        db.run(sqlInsert, params, function(err) {
                            if (err) return reject(err);
                            resolve({ changes: this.changes }); 
                        });
                    });
                    if (result.changes > 0) { archivosNuevos++; }
                } catch (xmlErr) {
                    console.error(`Error procesando XML ${archivo} para importar:`, xmlErr.message);
                    archivosFallidos++;
                }
            }
            return { nuevos: archivosNuevos, fallidos: archivosFallidos };
        }

        console.log(`--- FIN DE SINCRONIZACIÓN ---`);
        console.log(`Resultados de importación: ${totalNuevos} nuevas facturas añadidas a la DB.`);
        if (totalFallidos > 0) { console.warn(` Hubo ${totalFallidos} errores al procesar XMLs.`); }
        console.log(`Consultando facturas_master para ${ano}/${mes}...`);
        
        const todasLasFacturasDelAno = await new Promise((resolve, reject) => {
            const sqlSelect = ` SELECT * FROM facturas_master WHERE cliente_id = ? AND ano = ? ORDER BY fecha_emision `;
            db.all(sqlSelect, [clienteId, ano], (err, rows) => {
                if (err) return reject(err);
                resolve(rows || []);
            });
        });

        const listaIngresos = todasLasFacturasDelAno.filter(f => f.tipo === 'ingreso');
        const listaDeducciones = todasLasFacturasDelAno.filter(f => f.tipo === 'deduccion');
        

        return {
            success: true,
            listaIngresos: listaIngresos, 
            listaDeducciones: listaDeducciones
        };
    } catch (err) {
        console.error("Error grave en 'calculo:procesar-xmls' (Importar/Leer DB):", err.message);
        return { success: false, message: err.message };
    }
});
// --- FIN DEL BLOQUE MODIFICADO ---


// RECEPTOR: Ejecuta el cálculo completo de ISR (Sin cambios)
ipcMain.handle('calculo:ejecutar-isr', async (event, datos) => {
    console.log("Recibida petición de cálculo ISR para mes:", datos.mes);
    const regimen = datos.regimen; // Obtenemos el régimen del cliente

    // --- ¡NUEVO! CÁLCULO PARA RESICO ---
    if (regimen === 'resico') {
        try {
            const pt = {};
            pt.regimen = 'resico';
            pt.ingresosPeriodo = datos.ingresosPeriodo;
            pt.tasaAplicable = buscarEnTarifaResico(pt.ingresosPeriodo);
            pt.impuestoCausado = pt.ingresosPeriodo * pt.tasaAplicable;
            pt.isrRetenidoPeriodo = datos.isrRetenidoPeriodo;
            pt.impuestoACargo = pt.impuestoCausado - pt.isrRetenidoPeriodo;

            console.log("Cálculo RESICO completado:", pt);
            return { success: true, papelDeTrabajo: pt };
        } catch (err) {
            console.error("Error grave en 'calculo:ejecutar-isr' para RESICO:", err.message);
            return { success: false, message: err.message };
        }
    }

    // --- ¡NUEVO! CÁLCULO PARA ARRENDAMIENTO (Deducción Ciega) ---
    if (regimen === 'arrendamiento') {
        try {
            const pt = {};
            pt.regimen = 'arrendamiento';
            pt.ingresosPeriodo = datos.ingresosPeriodo;
            pt.impuestoPredial = datos.impuestoPredialManual || 0;
            pt.deduccionCiega = pt.ingresosPeriodo * 0.35;
            pt.totalDeducciones = pt.deduccionCiega + pt.impuestoPredial;

            pt.baseGravable = pt.ingresosPeriodo - pt.totalDeducciones;
            if (pt.baseGravable < 0) pt.baseGravable = 0;

            const tarifa = buscarEnTarifa(pt.baseGravable, datos.mes); // Usa la tabla progresiva normal
            pt.limiteInferior = tarifa.limiteInferior;
            pt.porcentaje = tarifa.porcentaje;
            pt.cuotaFija = tarifa.cuotaFija;
            pt.impuestoMarginal = (pt.baseGravable - pt.limiteInferior) * pt.porcentaje;
            pt.impuestoCausado = pt.impuestoMarginal + pt.cuotaFija;
            pt.isrRetenidoPeriodo = datos.isrRetenidoPeriodo;
            pt.impuestoACargo = pt.impuestoCausado - pt.isrRetenidoPeriodo;

            console.log("Cálculo Arrendamiento completado:", pt);
            return { success: true, papelDeTrabajo: pt };
        } catch (err) {
            console.error("Error grave en 'calculo:ejecutar-isr' para Arrendamiento:", err.message);
            return { success: false, message: err.message };
        }
    }

    // --- CÁLCULO PARA ACTIVIDAD EMPRESARIAL (el que ya teníamos) ---
    if (regimen === 'actividad_empresarial') {
    try {
        const mesesAnteriores = await new Promise((resolve, reject) => {
            const sql = `
                SELECT 
                    SUM(ingresos_periodo) as ingresos_anteriores,
                    SUM(deducciones_periodo) as deducciones_anteriores,
                    SUM(isr_retenido_periodo) as isr_retenido_anterior,
                    SUM(impuesto_a_cargo) as pagos_efectuados_anteriores
                FROM calculos_mensuales
                WHERE cliente_id = ? AND ano = ? AND mes < ?
            `;
            db.get(sql, [datos.clienteId, datos.ano, datos.mes], (err, row) => {
                if (err) return reject(err);
                resolve(row || {}); 
            });
        });

        const pt = {}; 
        pt.regimen = 'actividad_empresarial';
        pt.ingresosAnteriores = mesesAnteriores.ingresos_anteriores || 0;
        pt.ingresosPeriodo = datos.ingresosPeriodo;
        pt.ingresosAcumulados = pt.ingresosAnteriores + pt.ingresosPeriodo;
        pt.deduccionesAnteriores = mesesAnteriores.deducciones_anteriores || 0;
        pt.deduccionesPeriodo = datos.deduccionesPeriodo;
        pt.deduccionesAcumuladas = pt.deduccionesAnteriores + pt.deduccionesPeriodo;
        pt.baseGravable = pt.ingresosAcumulados - pt.deduccionesAcumuladas;
        if (pt.baseGravable < 0) pt.baseGravable = 0;
        const tarifa = buscarEnTarifa(pt.baseGravable, datos.mes);
        pt.limiteInferior = tarifa.limiteInferior;
        pt.excedenteLimiteInferior = pt.baseGravable - pt.limiteInferior;
        if (pt.excedenteLimiteInferior < 0) pt.excedenteLimiteInferior = 0;
        pt.porcentaje = tarifa.porcentaje;
        pt.cuotaFija = tarifa.cuotaFija;
        pt.impuestoMarginal = pt.excedenteLimiteInferior * pt.porcentaje;
        pt.impuestoCausado = pt.impuestoMarginal + pt.cuotaFija;
        pt.isrRetenidoPeriodo = datos.isrRetenidoPeriodo;
        pt.isrRetenidoAnterior = mesesAnteriores.isr_retenido_anterior || 0;
        pt.isrRetenidoAcumulado = pt.isrRetenidoPeriodo + pt.isrRetenidoAnterior;
        pt.pagosAnteriores_Calculado = mesesAnteriores.pagos_efectuados_anteriores || 0;
        pt.pagosAnteriores_Manual = datos.pagosProvManual;
        pt.pagosAnteriores_Usado = (typeof pt.pagosAnteriores_Manual === 'number' && !isNaN(pt.pagosAnteriores_Manual))
            ? pt.pagosAnteriores_Manual
            : pt.pagosAnteriores_Calculado;
        pt.impuestoACargo = pt.impuestoCausado - pt.isrRetenidoAcumulado - pt.pagosAnteriores_Usado;
        
        console.log("Cálculo ISR completado:", pt);
        return { success: true, papelDeTrabajo: pt };

    } catch (err) {
        console.error("Error grave en 'calculo:ejecutar-isr':", err.message);
        return { success: false, message: err.message };
    }
    }

    // Si el régimen no es reconocido
    return { success: false, message: `El régimen fiscal '${regimen}' no es soportado para el cálculo de ISR.` };
});

// RECEPTOR: Guarda el cálculo en la Base de Datos (Sin cambios)
ipcMain.handle('calculo:guardar-isr', async (event, datos) => {
    console.log(`Guardando cálculo en DB para: ${datos.clienteId}, ${datos.ano}, ${datos.mes}`);
    const pt = datos.pt;
    let params;

    // Preparamos los parámetros según el régimen
    if (pt.regimen === 'resico') {
        params = [
            datos.clienteId, datos.ano, datos.mes, 0, // impuesto_predial
            pt.ingresosPeriodo, 0, pt.isrRetenidoPeriodo, // deducciones_periodo es 0
            0, 0, 0, 0, 0, // acumulados, excedente y marginal son 0
            0, pt.impuestoCausado, 0, // retenido_acumulado y pagos_prov son 0
            pt.impuestoACargo
        ];
    } else if (pt.regimen === 'arrendamiento') {
        params = [
            datos.clienteId, datos.ano, datos.mes,
            pt.impuestoPredial,
            pt.ingresosPeriodo,
            pt.deduccionCiega,
            pt.isrRetenidoPeriodo,
            0, 0, pt.baseGravable,
            0, 0,
            0, pt.impuestoCausado, 0,
            pt.impuestoACargo
        ];
    } else { // Actividad Empresarial
        params = [
            datos.clienteId, datos.ano, datos.mes, 0, // impuesto_predial
            pt.ingresosPeriodo, pt.deduccionesPeriodo, pt.isrRetenidoPeriodo,
            pt.ingresosAcumulados, pt.deduccionesAcumuladas, pt.baseGravable, pt.excedenteLimiteInferior, pt.impuestoMarginal,
            pt.isrRetenidoAcumulado, pt.impuestoCausado, pt.pagosAnteriores_Usado,
            pt.impuestoACargo
        ];
    }
    
    const sql = `
        INSERT INTO calculos_mensuales (
            cliente_id, ano, mes, impuesto_predial, 
            ingresos_periodo, deducciones_periodo, isr_retenido_periodo,
            ingresos_acumulados, deducciones_acumuladas, base_gravable_acumulada,
            excedente_limite_inferior, impuesto_marginal,
            isr_retenido_acumulado, impuesto_causado, pagos_provisionales_efectuados,
            impuesto_a_cargo
        ) VALUES ( ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? ) 
        ON CONFLICT(cliente_id, ano, mes) DO UPDATE SET
            impuesto_predial = excluded.impuesto_predial,
            ingresos_periodo = excluded.ingresos_periodo,
            deducciones_periodo = excluded.deducciones_periodo,
            isr_retenido_periodo = excluded.isr_retenido_periodo,
            ingresos_acumulados = excluded.ingresos_acumulados,
            deducciones_acumuladas = excluded.deducciones_acumuladas,
            base_gravable_acumulada = excluded.base_gravable_acumulada,
            isr_retenido_acumulado = excluded.isr_retenido_acumulado,
            excedente_limite_inferior = excluded.excedente_limite_inferior,
            impuesto_marginal = excluded.impuesto_marginal,
            impuesto_causado = excluded.impuesto_causado,
            pagos_provisionales_efectuados = excluded.pagos_provisionales_efectuados,
            impuesto_a_cargo = excluded.impuesto_a_cargo
    `;
    try {
        await new Promise((resolve, reject) => {
            db.run(sql, params, function(err) {
                if (err) return reject(err);
                console.log(`¡Cálculo guardado! Fila ID: ${this.lastID}, Cambios: ${this.changes}`);
                resolve();
            });
        });
        return { success: true, message: "¡Cálculo guardado con éxito!" };
    } catch (err) {
        console.error("Error al guardar en DB:", err.message);
        return { success: false, message: err.message };
    }
});

// --- ¡NUEVO BLOQUE PARA IVA! ---

// RECEPTOR: Ejecuta el cálculo de IVA
ipcMain.handle('calculo:ejecutar-iva', async (event, datos) => {
    console.log("Recibida petición de cálculo IVA para mes:", datos.mes);
    try {
        // 1. Buscar saldo a favor de IVA de meses anteriores
        const saldoAnteriorRow = await new Promise((resolve, reject) => {
            // Sumamos el 'iva_a_pagar'. Si fue negativo, es un saldo a favor.
            const sql = `
                SELECT SUM(iva_a_pagar) as balance_previo
                FROM calculos_mensuales
                WHERE cliente_id = ? AND ano = ? AND mes < ?
            `;
            db.get(sql, [datos.clienteId, datos.ano, datos.mes], (err, row) => {
                if (err) return reject(err);
                resolve(row || {});
            });
        });

        const balancePrevio = saldoAnteriorRow.balance_previo || 0;
        const saldoFavorAnteriorCalculado = balancePrevio < 0 ? -balancePrevio : 0;

        // 2. Construir el papel de trabajo del IVA
        const pt = {};
        pt.ivaBaseIngresos = datos.ivaBaseIngresosPeriodo;
        pt.ivaBaseDeducciones = datos.ivaBaseDeduccionesPeriodo;
        pt.ivaCargo = datos.ivaCargoPeriodo;
        pt.ivaAcreditable = datos.ivaAcreditablePeriodo;
        pt.ivaRetenido = datos.ivaRetenidoPeriodo;
        
        // Lógica para usar el valor manual si existe, si no, el calculado.
        pt.saldoFavorAnterior_Calculado = saldoFavorAnteriorCalculado;
        pt.saldoFavorAnterior_Manual = datos.saldoFavorIvaManual;
        pt.saldoFavorAnterior_Usado = (typeof pt.saldoFavorAnterior_Manual === 'number' && !isNaN(pt.saldoFavorAnterior_Manual))
            ? pt.saldoFavorAnterior_Manual
            : pt.saldoFavorAnterior_Calculado;
        
        // 3. Calcular el resultado final
        pt.ivaAPagar = pt.ivaCargo - pt.ivaAcreditable - pt.ivaRetenido - pt.saldoFavorAnterior_Usado;

        console.log("Cálculo IVA completado:", pt);
        return { success: true, papelDeTrabajoIVA: pt };

    } catch (err) {
        console.error("Error grave en 'calculo:ejecutar-iva':", err.message);
        return { success: false, message: err.message };
    }
});

// RECEPTOR: Guarda el cálculo de IVA en la Base de Datos
ipcMain.handle('calculo:guardar-iva', async (event, { clienteId, ano, mes, pt }) => {
    console.log(`Guardando cálculo de IVA en DB para: ${clienteId}, ${ano}, ${mes}`);
    // --- ¡CAMBIO CLAVE! ---
    // Usamos la misma lógica de INSERT/UPDATE que con el ISR.
    // Esto crea el registro si no existe, o lo actualiza si ya existe.
    const sql = `
        INSERT INTO calculos_mensuales (cliente_id, ano, mes, iva_base_ingresos_periodo, iva_cargo_periodo, iva_base_deducciones_periodo, iva_acreditable_periodo, iva_retenido_periodo, saldo_favor_iva_anterior, iva_a_pagar)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(cliente_id, ano, mes) DO UPDATE SET
            iva_base_ingresos_periodo = ?,
            iva_cargo_periodo = ?,
            iva_base_deducciones_periodo = ?,
            iva_acreditable_periodo = ?,
            iva_retenido_periodo = ?,
            saldo_favor_iva_anterior = ?, -- Esta columna guardará el valor que se usó
            iva_a_pagar = ?
    `;
    const params = [
        clienteId, ano, mes, pt.ivaBaseIngresos, pt.ivaCargo, pt.ivaBaseDeducciones, pt.ivaAcreditable, pt.ivaRetenido, pt.saldoFavorAnterior_Usado, pt.ivaAPagar,
        pt.ivaBaseIngresos, pt.ivaCargo, pt.ivaBaseDeducciones, pt.ivaAcreditable, pt.ivaRetenido, pt.saldoFavorAnterior_Usado, pt.ivaAPagar
    ];
    
    try {
        await new Promise((resolve, reject) => {
            db.run(sql, params, function(err) {
                if (err) return reject(err);
                console.log(`¡Cálculo de IVA guardado/actualizado! Cambios: ${this.changes}`);
                resolve();
            });
        });
        return { success: true };
    } catch (err) {
        console.error("Error al guardar IVA en DB:", err.message);
        return { success: false, message: err.message };
    }
});

// --- ¡NUEVA LÓGICA DE EXPORTACIÓN! ---
ipcMain.handle('export:excel', async (event, data) => {
    console.log(`Petición recibida: Exportar a Excel para ${data.clienteNombre}, periodo ${data.ano}/${data.mes}.`);
    const ExcelJS = require('exceljs');

    try {
        // 1. Obtener todos los datos necesarios de la DB
        const facturas = await new Promise((resolve, reject) => {
            db.all("SELECT * FROM facturas_master WHERE cliente_id = ? AND ano = ? ORDER BY fecha_emision", [data.clienteId, data.ano], (err, rows) => {
                if (err) reject(err);
                resolve(rows || []);
            });
        });

        const historial = await new Promise((resolve, reject) => {
            db.all("SELECT * FROM calculos_mensuales WHERE cliente_id = ? AND ano = ? ORDER BY mes", [data.clienteId, data.ano], (err, rows) => {
                if (err) reject(err);
                resolve(rows || []);
            });
        });

        // 2. Crear el libro de Excel
        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'App de Impuestos';

        // 3. Función para crear una hoja
        const crearHojaConEncabezado = (nombre, datos, headers) => {
            const worksheet = workbook.addWorksheet(nombre);

            // Añadir encabezado personalizado
            worksheet.addRow([`Cliente: ${data.clienteNombre}`]);
            worksheet.addRow([`Régimen: ${data.clienteRegimen}`]);
            worksheet.addRow([`Periodo: ${data.mes} ${data.ano}`]);
            worksheet.addRow([]); // Fila en blanco

            // Fusionar celdas del encabezado
            worksheet.mergeCells('A1:D1');
            worksheet.mergeCells('A2:D2');
            worksheet.mergeCells('A3:D3');

            // Estilo del encabezado
            ['A1', 'A2', 'A3'].forEach(cell => {
                worksheet.getCell(cell).font = { bold: true, size: 14 };
            });

            // Añadir cabeceras de la tabla y datos
            // Si los headers vienen como array de strings, úsalos. Si no, extrae el 'header'.
            const headerTexts = headers[0]?.header ? headers.map(h => h.header) : headers;
            const headerRow = worksheet.addRow(headerTexts);
            headerRow.font = { bold: true };
            
            datos.forEach(dato => {
                // Si los datos son un array, añádelo. Si es un objeto, extrae los valores por 'key'.
                if (Array.isArray(dato)) {
                    worksheet.addRow(dato);
                } else {
                    const row = headers.map(h => dato[h.key]);
                    worksheet.addRow(row);
                }
            });

            // Ajustar ancho de columnas
            worksheet.columns.forEach((column, i) => {
                let maxLength = 0;
                column.eachCell({ includeEmpty: true }, (cell) => {
                    let columnLength = cell.value ? cell.value.toString().length : 10;
                    if (columnLength > maxLength) {
                        maxLength = columnLength;
                    }
                });
                column.width = maxLength < 10 ? 10 : maxLength + 2;
            });
        };

        // 4. Crear hojas para facturas
        const headersFacturas = [
            { header: 'Tipo', key: 'tipo' }, { header: 'Mes Acum.', key: 'mes_acumulacion' }, { header: 'Estatus', key: 'estatus_xml' },
            { header: 'Fecha', key: 'fecha_emision' }, { header: 'UUID', key: 'uuid', width: 40 }, { header: 'RFC Emisor', key: 'rfc_emisor' },
            { header: 'Nombre Emisor', key: 'nombre_emisor', width: 40 }, { header: 'RFC Receptor', key: 'rfc_receptor' },
            { header: 'Nombre Receptor', key: 'nombre_receptor', width: 40 }, { header: 'SubTotal', key: 'subtotal' },
            { header: 'IVA Tras.', key: 'iva_trasladado' }, { header: 'IVA Ret.', key: 'iva_retenido' },
            { header: 'ISR Ret.', key: 'isr_retenido' }, { header: 'Total', key: 'total' }
        ];

        const headersCalculo = ['Concepto', 'Valor'];

        const mesSeleccionado = data.mes.substring(0, 2);
        crearHojaConEncabezado('Ingresos del Mes', facturas.filter(f => f.tipo === 'ingreso' && f.mes_acumulacion === mesSeleccionado), headersFacturas);
        crearHojaConEncabezado('Deducciones del Mes', facturas.filter(f => f.tipo === 'deduccion' && f.mes_acumulacion === mesSeleccionado), headersFacturas);
        crearHojaConEncabezado('Ingresos Pendientes', facturas.filter(f => f.tipo === 'ingreso' && !f.es_acumulable), headersFacturas);
        crearHojaConEncabezado('Deducciones Pendientes', facturas.filter(f => f.tipo === 'deduccion' && !f.es_deducible), headersFacturas);
        crearHojaConEncabezado('Cálculo ISR del Mes', data.calculoISR.rows, headersCalculo);
        crearHojaConEncabezado('Cálculo IVA del Mes', data.calculoIVA.rows, headersCalculo);

        // --- ¡NUEVO! Añadir las hojas de validación y resumen de pago si tienen datos ---
        if (data.validacionISR && data.validacionISR.rows.length > 0) {
            crearHojaConEncabezado('Validacion ISR', data.validacionISR.rows, data.validacionISR.headers);
        }
        if (data.validacionIVA && data.validacionIVA.rows.length > 0) {
            crearHojaConEncabezado('Validacion IVA', data.validacionIVA.rows, data.validacionIVA.headers);
        }
        crearHojaConEncabezado('Impuestos por Pagar', data.impuestosPagar.rows, headersCalculo);

        // 5. Crear hojas para resúmenes anuales
        const meses = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
        const crearHojaResumenConEncabezado = (nombre, conceptos) => {
            const worksheet = workbook.addWorksheet(nombre);
            // Encabezado
            worksheet.addRow([`Cliente: ${data.clienteNombre}`]);
            worksheet.addRow([`Régimen: ${data.clienteRegimen}`]);
            worksheet.addRow([`Año: ${data.ano}`]);
            worksheet.addRow([]);
            worksheet.mergeCells('A1:D1');
            worksheet.mergeCells('A2:D2');
            worksheet.mergeCells('A3:D3');
            ['A1', 'A2', 'A3'].forEach(cell => { worksheet.getCell(cell).font = { bold: true, size: 14 }; });

            // Datos
            const headerRow = worksheet.addRow(['Concepto', ...meses]);
            headerRow.font = { bold: true };
            conceptos.forEach(c => {
                const row = [c.label];
                meses.forEach(mes => {
                    const registro = historial.find(h => h.mes === mes);
                    row.push(registro ? registro[c.key] : 0);
                });
                worksheet.addRow(row);
            });
        };

        // --- ¡LÓGICA MEJORADA! ---
        // Ahora los conceptos se adaptan al régimen del cliente.
        let conceptosISR = [];
        if (data.clienteRegimen.toLowerCase().includes('resico')) {
            conceptosISR = [
                { label: 'Ingresos del Periodo (Cobrados)', key: 'ingresos_periodo' },
                { label: 'Impuesto Causado', key: 'impuesto_causado' },
                { label: '(-) ISR Retenido del Mes', key: 'isr_retenido_periodo' },
                { label: '(=) Impuesto a Cargo (o Saldo a Favor)', key: 'impuesto_a_cargo' }
            ];
        } else if (data.clienteRegimen.toLowerCase().includes('arrendamiento')) {
            conceptosISR = [
                { label: 'Ingresos del Periodo', key: 'ingresos_periodo' },
                { label: 'Deducción Ciega (35%)', key: 'deducciones_periodo' },
                { label: 'Impuesto Predial Pagado', key: 'impuesto_predial' },
                { label: 'Base Gravable', key: 'base_gravable_acumulada' },
                { label: 'Impuesto Causado', key: 'impuesto_causado' },
                { label: 'ISR Retenido del Mes', key: 'isr_retenido_periodo' },
                { label: 'Impuesto a Cargo', key: 'impuesto_a_cargo' }
            ];
        } else { // Actividad Empresarial
            conceptosISR = [ { label: 'Ingresos del Periodo', key: 'ingresos_periodo' }, { label: 'Total Ingresos Acumulables', key: 'ingresos_acumulados' }, { label: 'Deducciones Autorizadas del Periodo', key: 'deducciones_periodo' }, { label: 'Total Deducciones Acumuladas', key: 'deducciones_acumuladas' }, { label: 'Base Gravable del Pago Provisional', key: 'base_gravable_acumulada' }, { label: 'Excedente del Límite Inferior', key: 'excedente_limite_inferior' }, { label: 'Impuesto Marginal', key: 'impuesto_marginal' }, { label: 'Impuesto Causado', key: 'impuesto_causado' }, { label: 'Total Retenciones Acumuladas', key: 'isr_retenido_acumulado' }, { label: 'Pagos Provisionales Efectuados', key: 'pagos_provisionales_efectuados' }, { label: 'Impuesto a Cargo', key: 'impuesto_a_cargo' } ];
        }

        const conceptosIVA = [ { label: 'Ingresos Cobrados (Base)', key: 'iva_base_ingresos_periodo' }, { label: 'IVA Cobrado (a cargo)', key: 'iva_cargo_periodo' }, { label: 'Deducciones Pagadas (Base)', key: 'iva_base_deducciones_periodo' }, { label: 'IVA Pagado (acreditable)', key: 'iva_acreditable_periodo' }, { label: 'IVA Retenido', key: 'iva_retenido_periodo' }, { label: 'Saldo a Favor de Meses Anteriores', key: 'saldo_favor_iva_anterior' }, { label: 'IVA a Pagar (o Saldo a Favor)', key: 'iva_a_pagar' } ];
        
        crearHojaResumenConEncabezado('Resumen ISR Anual', conceptosISR);
        crearHojaResumenConEncabezado('Resumen IVA Anual', conceptosIVA);

        // 6. Guardar el archivo
        // --- ¡LÓGICA MEJORADA PARA EL NOMBRE DE ARCHIVO! ---
        const monthMap = {
            'ENERO': 'ENE', 'FEBRERO': 'FEB', 'MARZO': 'MAR', 'ABRIL': 'ABR',
            'MAYO': 'MAY', 'JUNIO': 'JUN', 'JULIO': 'JUL', 'AGOSTO': 'AGO',
            'SEPTIEMBRE': 'SEP', 'OCTUBRE': 'OCT', 'NOVIEMBRE': 'NOV', 'DICIEMBRE': 'DIC'
        };
        
        // data.mes viene como "02 Febrero"
        const mesParts = data.mes.split(' '); // ["02", "Febrero"]
        const mesNum = mesParts[0];
        const mesNombre = mesParts[1] ? mesParts[1].toUpperCase() : '';
        const mesAbbr = monthMap[mesNombre] || mesNombre.substring(0, 3);

        const nombreClienteLimpio = data.clienteNombre
            .replace(/S\.A\. DE C\.V\./gi, '')
            .replace(/S\.A\./gi, '')
            .replace(/S\.C\./gi, '')
            .trim();

        const defaultFilename = `${mesNum} ${mesAbbr} ${data.ano} ${nombreClienteLimpio.toUpperCase()} ISR IVA.xlsx`;

        const { filePath } = await dialog.showSaveDialog(BrowserWindow.getFocusedWindow(), {
            title: 'Guardar Archivo Excel',
            defaultPath: defaultFilename,
            filters: [{ name: 'Archivos Excel', extensions: ['xlsx'] }]
        });

        if (filePath) {
            await workbook.xlsx.writeFile(filePath);
            return { success: true, message: `Archivo guardado en: ${filePath}` };
        }
        return { success: false, message: 'Exportación cancelada por el usuario.' };
    } catch (error) { console.error("Error al exportar a Excel:", error); return { success: false, message: `Error al exportar: ${error.message}` }; }
});
// RECEPTOR: Actualiza el mes de acumulación (Sin cambios)
ipcMain.on('factura:actualizar-mes', (event, { uuid, nuevoMes }) => {
    console.log(`Actualizando mes de ${uuid} a ${nuevoMes}`);
    const sql = "UPDATE facturas_master SET mes_acumulacion = ? WHERE uuid = ?";
    db.run(sql, [nuevoMes, uuid], (err) => {
        if (err) console.error("Error al actualizar mes_acumulacion:", err.message);
    });
});

// RECEPTOR: Actualiza el estado 'deducible' (Sin cambios)
ipcMain.on('factura:actualizar-deducible', (event, { uuid, esDeducible }) => {
    console.log(`Actualizando ${uuid} a deducible=${esDeducible}`);
    const valorDB = esDeducible ? 1 : 0; 
    const sql = "UPDATE facturas_master SET es_deducible = ? WHERE uuid = ?";
    db.run(sql, [valorDB, uuid], (err) => {
        if (err) console.error("Error al actualizar es_deducible:", err.message);
    });
});

// --- ¡NUEVO RECEPTOR! ---
// RECEPTOR: Actualiza el estado 'acumulable' de una factura
ipcMain.on('factura:actualizar-acumulable', (event, { uuid, esAcumulable }) => {
    console.log(`Actualizando ${uuid} a acumulable=${esAcumulable}`);
    const valorDB = esAcumulable ? 1 : 0; // Convertir true/false a 1/0
    const sql = "UPDATE facturas_master SET es_acumulable = ? WHERE uuid = ?";
    db.run(sql, [valorDB, uuid], (err) => {
        if (err) console.error("Error al actualizar es_acumulable:", err.message);
    });
});
// --- FIN DEL NUEVO RECEPTOR ---


// RECEPTOR: Obtener historial anual (Sin cambios)
ipcMain.handle('calculo:obtener-historial-anual', async (event, { clienteId, ano }) => {
    console.log(`Petición: Obtener historial anual para Cliente ID ${clienteId}, Año: ${ano}`); 
    return new Promise((resolve, reject) => { 
        const sql = ` SELECT * FROM calculos_mensuales WHERE cliente_id = ? AND ano = ? ORDER BY mes ASC `; 
        db.all(sql, [clienteId, ano], (err, rows) => { 
            if (err) { console.error("Error al leer historial anual:", err.message); reject(err); } 
            resolve(rows || []); 
        }); 
    }); 
});

// --- ¡NUEVO! RECEPTOR para LEER PDF ---
ipcMain.handle('pdf:leer', async (event, pdfBuffer) => {
    console.log(`Petición recibida: Leer buffer de PDF.`);
    try {
        const data = await pdfParse(Buffer.from(pdfBuffer));
        // Devolvemos el texto extraído
        return { success: true, text: data.text };
    } catch (error) {
        console.error('Error al leer el PDF:', error);
        return { success: false, message: error.message };
    }
});

console.log("Paso 1: main.js cargado, esperando que Electron esté listo..."); 

// --- SECCIÓN DE INICIO Y CIERRE DE APP (sin cambios) ---
app.whenReady().then(() => {
    console.log(`Ruta de datos de la aplicación: ${app.getPath('userData')}`); // <-- Log para ayudar a encontrar la carpeta
    createWindow(); 
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});