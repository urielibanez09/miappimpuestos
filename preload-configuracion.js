const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld(
    'api',
    {
        obtenerConfiguracion: () => ipcRenderer.invoke('configuracion:obtener'),
        guardarConfiguracion: (config) => ipcRenderer.invoke('configuracion:guardar', config),
        abrirArchivoTarifas: () => ipcRenderer.invoke('configuracion:abrir-tarifas')
    }
);