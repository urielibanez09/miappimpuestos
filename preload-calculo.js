const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    /**
     * Recibe los datos del cliente (ID, nombre, régimen) desde el proceso principal.
     * @param {function} callback - La función que se ejecutará con los datos del cliente.
     */
    recibirDatosCliente: (callback) => {
        ipcRenderer.on('cliente:datos-para-calculo', (event, datos) => callback(datos));
    },

    /**
     * Pide al backend que sincronice los XMLs y devuelva las facturas del año.
     */
    procesarXMLs: (datos) => ipcRenderer.invoke('calculo:procesar-xmls', datos),

    /**
     * Pide al backend que ejecute el cálculo de ISR.
     */
    ejecutarCalculoISR: (datos) => ipcRenderer.invoke('calculo:ejecutar-isr', datos),

    /**
     * Pide al backend que guarde el resultado del cálculo de ISR.
     */
    guardarCalculoISR: (datos) => ipcRenderer.invoke('calculo:guardar-isr', datos),

    /**
     * Pide al backend que ejecute el cálculo de IVA.
     */
    ejecutarCalculoIVA: (datos) => ipcRenderer.invoke('calculo:ejecutar-iva', datos),

    /**
     * Pide al backend que guarde el resultado del cálculo de IVA.
     */
    guardarCalculoIVA: (datos) => ipcRenderer.invoke('calculo:guardar-iva', datos),

    /**
     * Pide al backend el historial de cálculos de un año para un cliente.
     */
    obtenerHistorialAnual: (datos) => ipcRenderer.invoke('calculo:obtener-historial-anual', datos),

    /**
     * Pide al backend que exporte los datos a un archivo Excel.
     */
    exportToExcel: (data) => ipcRenderer.invoke('export:excel', data),

    // ... (y todas las demás funciones que calculo.html necesita)
    actualizarFacturaMes: (uuid, nuevoMes) => ipcRenderer.send('factura:actualizar-mes', { uuid, nuevoMes }),
    actualizarFacturaDeducible: (uuid, esDeducible) => ipcRenderer.send('factura:actualizar-deducible', { uuid, esDeducible }),
    actualizarFacturaAcumulable: (uuid, esAcumulable) => ipcRenderer.send('factura:actualizar-acumulable', { uuid, esAcumulable }),
    leerPdf: (pdfBuffer) => ipcRenderer.invoke('pdf:leer', pdfBuffer),
    // --- ¡LÍNEA AÑADIDA! ---
    obtenerConfiguracion: () => ipcRenderer.invoke('config:obtener'), 
});