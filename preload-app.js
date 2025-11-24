const { contextBridge, ipcRenderer } = require('electron');

// Exponemos las funciones que 'app.html' necesita
contextBridge.exposeInMainWorld(
    'api', 
    {
        /**
         * Pide al backend crear un nuevo cliente
         */
        crearCliente: (datosCliente) => ipcRenderer.invoke('cliente:crear', datosCliente),

        /**
         * Pide al backend la lista completa de clientes
         */
        obtenerClientes: () => ipcRenderer.invoke('clientes:obtener'),

        /**
         * Pide al backend la lista de clientes para un usuario específico.
         */
        obtenerClientesPorUsuario: (usuarioId) => ipcRenderer.invoke('clientes:obtener-por-usuario', usuarioId),
        
        /**
         * Pide al backend abrir la ventana de cálculo
         */
        abrirVentanaCalculo: (id, nombre, regimen) => ipcRenderer.send('calculo:abrir-ventana', { id, nombre, regimen }),

        /**
         * Pide al backend eliminar un cliente (¡ESTA ES LA LÍNEA CLAVE!)
         */
        eliminarCliente: (id, rfc) => ipcRenderer.invoke('cliente:eliminar', { id, rfc }),

        /**
         * Pide al backend importar una lista de clientes desde un CSV.
         */
        importarClientesCsv: (clientes) => ipcRenderer.invoke('clientes:importar-csv', clientes),

        /**
         * Pide al backend que genere y permita descargar el layout CSV.
         */
        descargarLayoutCsv: () => ipcRenderer.invoke('clientes:descargar-layout-csv'),

        /**
         * Pide al backend que cree una copia de seguridad completa.
         */
        crearBackup: () => ipcRenderer.invoke('backup:crear'),

        /**
         * Pide al backend que restaure una copia de seguridad.
         */
        restaurarBackup: () => ipcRenderer.invoke('backup:restaurar')
        ,
        /**
         * Recibe el rol del usuario desde el proceso principal.
         */
        recibirSessionData: (callback) => {
            ipcRenderer.on('user:session-data', (event, data) => callback(data));
        },
        /**
         * Pide al backend que cree un backup para un solo cliente.
         */
        crearBackupCliente: (rfc) => ipcRenderer.invoke('backup:crear-cliente', rfc),
        /**
         * Pide al backend que restaure un backup para un solo cliente.
         */
        restaurarBackupCliente: (rfc) => ipcRenderer.invoke('backup:restaurar-cliente', rfc)
        ,
        /**
         * Pide al backend que abra la ventana de configuración.
         */
        abrirVentanaConfiguracion: () => ipcRenderer.send('configuracion:abrir-ventana')
        ,
        /**
         * Pide al backend que abra la ventana del Scorecard de Obligaciones.
         */
        abrirVentanaScorecard: (sessionData) => ipcRenderer.send('scorecard:abrir-ventana', sessionData)
        ,
        /**
         * Pide al backend la lista de todos los usuarios (para gestión de permisos).
         */
        obtenerUsuarios: () => ipcRenderer.invoke('usuarios:obtener'),
        /**
         * Pide al backend crear un nuevo usuario.
         */
        crearUsuario: (datos) => ipcRenderer.invoke('usuario:crear', datos),
        /**
         * Pide al backend eliminar un usuario.
         */
        eliminarUsuario: (id) => ipcRenderer.invoke('usuario:eliminar', id),

        /**
         * Pide al backend editar el rol de un usuario.
         */
        editarRolUsuario: (datos) => ipcRenderer.invoke('usuario:editar-rol', datos),

        /**
         * Pide al backend los permisos actuales para un cliente.
         */
        obtenerPermisosPorCliente: (clienteId) => ipcRenderer.invoke('permisos:obtener-por-cliente', clienteId),
        /**
         * Envía al backend los nuevos permisos para un cliente.
         */
        actualizarPermisos: (datos) => ipcRenderer.invoke('permisos:actualizar', datos)
    }
);