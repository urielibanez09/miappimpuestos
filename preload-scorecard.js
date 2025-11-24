const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    // Recibe los datos de sesión del usuario que abrió la ventana
    recibirSessionData: (callback) => {
        ipcRenderer.on('user:session-data', (event, data) => callback(data));
    },

    // --- Funciones para la Etapa 2 ---
    obtenerDatosScorecard: (filtros) => ipcRenderer.invoke('scorecard:obtener-datos', filtros),

    // --- Funciones para la Etapa 3 ---
    cargarAcuse: (datos) => ipcRenderer.invoke('scorecard:cargar-acuse', datos),

    // --- Funciones para la Etapa 4 ---
    visualizarAcuse: (datos) => ipcRenderer.send('scorecard:visualizar-acuse', datos),

    // --- ¡NUEVO! Función para guardar notas ---
    guardarNota: (datos) => ipcRenderer.invoke('scorecard:guardar-nota', datos),
});