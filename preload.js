const { contextBridge, ipcRenderer } = require('electron');

// Exponemos una API segura al "mundo" de la ventana (login.html)
contextBridge.exposeInMainWorld('api', {
    /**
     * Envía las credenciales de login al proceso principal (main.js)
     * @param {string} usuario 
     * @param {string} contrasena 
     * @returns {Promise<object>} - Una promesa que resuelve con el resultado del login
     */
    login: (usuario, contrasena) => {
        // 'do-login' es el nombre del canal que main.js escuchará
        return ipcRenderer.invoke('do-login', usuario, contrasena);
    }
});