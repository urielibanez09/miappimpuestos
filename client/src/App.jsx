import { useState, useEffect } from 'react';
import axios from 'axios'; // Importamos axios
import './App.css';

import CalculoISR from './CalculoISR'; // Importamos el nuevo componente
import CalculoIVA from './CalculoIVA'; // ¡NUEVO!
import CalculoAnualISR from './CalculoAnualISR'; // ¡NUEVO!
import CalculoAnualIVA from './CalculoAnualIVA'; // ¡NUEVO!
import UserManagement from './UserManagement'; // ¡NUEVO!
import AddClientForm from './AddClientForm'; // ¡NUEVO! Importamos el formulario de clientes
// La URL de tu API de backend
const API_URL = process.env.NODE_ENV === 'production' 
  ? '/api' 
  : 'http://localhost:3001/api';

function InvoiceUploader({ activeClient, onUploadSuccess }) {
  const [files, setFiles] = useState(null); // Cambiado de 'file' a 'files'
  const [message, setMessage] = useState('');


  const handleFileChange = (event) => {
    setFiles(event.target.files); // Almacena todos los archivos seleccionados
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!files || files.length === 0) {
      setMessage('Por favor, selecciona uno o más archivos.');
      return;
    }
    if (!activeClient) {
      setMessage('Por favor, selecciona un cliente primero.');
      return;
    }

    const formData = new FormData();
    // ¡NUEVO! Recorremos todos los archivos y los añadimos al FormData
    for (let i = 0; i < files.length; i++) {
      // Usamos 'xmlfiles' (plural) como clave para cada archivo
      formData.append('xmlfiles', files[i]);
    }
    formData.append('clienteId', activeClient.id); // Asociamos la factura al cliente activo

    try {
      setMessage('Subiendo...');
      const response = await axios.post(`${API_URL}/invoices/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      setMessage(response.data.message);
      onUploadSuccess(); // Llama a la función para refrescar la lista
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'Error al subir el archivo.';
      setMessage(errorMessage);
      console.error(err);
    }
  };

  return (
    <div>
      <h2>Subir Nueva Factura</h2>
      <form onSubmit={handleSubmit}>
        {/* ¡NUEVO! Añadimos el atributo 'multiple' */}
        <input type="file" accept=".xml" onChange={handleFileChange} multiple />
        <button type="submit">Subir</button>
      </form>
      {message && <p>{message}</p>}
    </div>
  );
}

function Login({ onLoginSuccess }) {
  const [usuario, setUsuario] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const response = await axios.post(`${API_URL}/login`, { usuario, contrasena });
      onLoginSuccess(response.data.user);
    } catch (err) {
      setError(err.response?.data?.message || 'Error de conexión.');
    }
  };

  return (
    <div className="login-container">
      <div className="login-box">
        <h1>Iniciar Sesión</h1>
        <form onSubmit={handleLogin}>
          <div className="input-group">
            <label>Usuario</label>
            <input type="text" value={usuario} onChange={e => setUsuario(e.target.value)} required />
          </div>
          <div className="input-group">
            <label>Contraseña</label>
            <input type="password" value={contrasena} onChange={e => setContrasena(e.target.value)} required />
          </div>
          {error && <p className="error-message">{error}</p>}
          <button type="submit">Entrar</button>
        </form>
      </div>
    </div>
  );
}

function App() {
  // Estados globales de la aplicación
  const [user, setUser] = useState(null); // ¡NUEVO! Estado para el usuario logueado
  const [activeClient, setActiveClient] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [calculoTab, setCalculoTab] = useState('provisional_isr'); // Sub-pestaña de cálculos
  const [mainTab, setMainTab] = useState('facturas'); // Pestañas principales: 'facturas' o 'calculo'
  const [invoiceTab, setInvoiceTab] = useState('ingreso'); // Pestañas de facturas: 'ingreso', 'deduccion', 'ingreso_pendiente', 'deduccion_pendiente'
  const [error, setError] = useState(null);
  const [clients, setClients] = useState([]);
  const [showAddClientForm, setShowAddClientForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState(''); // ¡NUEVO! Estado para la búsqueda
  const [showUserManagement, setShowUserManagement] = useState(false); // ¡NUEVO!
  const [showUploadModal, setShowUploadModal] = useState(false); // ¡NUEVO! Estado para la modal


  // ¡NUEVO! Estados para los filtros
  const [filterYear, setFilterYear] = useState(new Date().getFullYear());
  const [filterMonth, setFilterMonth] = useState(String(new Date().getMonth() + 1).padStart(2, '0'));

  // Función para obtener las facturas DEL CLIENTE ACTIVO
  const fetchInvoices = async (clientId, ano, mes, currentInvoiceTab) => {
    try {
      setLoading(true);
      let url = `${API_URL}/invoices?clienteId=${clientId}&ano=${ano}`;
      if (currentInvoiceTab === 'ingreso_pendiente' || currentInvoiceTab === 'deduccion_pendiente') {
        url += `&status=${currentInvoiceTab}`;
      } else {
        url += `&mes=${mes}&filterBy=acumulacion`;
      }
      const response = await axios.get(url);
      setInvoices(response.data.data);
    } catch (err) {
      setError('Error al cargar las facturas. Asegúrate de que el servidor backend esté corriendo.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Este efecto se ejecuta cada vez que el cliente activo cambia
  useEffect(() => {
    // ¡CORRECCIÓN! Esta lógica ahora solo se encarga de las facturas para la tabla.
    // Las calculadoras son independientes.
    if (activeClient && filterYear && filterMonth && mainTab === 'facturas') {
      fetchInvoices(activeClient.id, filterYear, filterMonth, invoiceTab);
    } else {
      setInvoices([]); // Limpiamos la lista si no estamos en la pestaña de facturas
    }
  }, [activeClient, filterYear, filterMonth, invoiceTab, mainTab]);

  // Efecto para cargar la lista de clientes al inicio
  useEffect(() => {
    const fetchClients = async () => {
      if (!user) return; // No hacer nada si no hay usuario
      try {
        // ¡NUEVO! Enviamos el ID y rol del usuario para filtrar
        const response = await axios.get(`${API_URL}/clientes?userId=${user.id}&userRole=${user.rol}`);
        setClients(response.data.data);
      } catch (error) { console.error("Error al cargar clientes", error); }
    };
    fetchClients();
  }, [user]); // Se ejecuta cuando el usuario inicia sesión

  const handleDeleteClient = async (client) => {
    // Detiene la propagación para no seleccionar el cliente al hacer clic en el botón de borrar
    event.stopPropagation(); 

    if (window.confirm(`¿Estás seguro de que quieres eliminar a "${client.nombre_completo}"?\n\n¡ATENCIÓN! Se borrarán permanentemente todas sus facturas y cálculos guardados.`)) {
      try {
        await axios.delete(`${API_URL}/clientes/${client.id}`);
        // Refrescar la lista de clientes después de borrar
        setClients(clients.filter(c => c.id !== client.id));
        alert('Cliente eliminado con éxito.');
      } catch (err) {
        alert('No se pudo eliminar el cliente.');
      }
    }
  };

  const handleDelete = async (uuid) => {
    if (window.confirm('¿Estás seguro de que quieres eliminar esta factura?')) {
      try {
        await axios.delete(`${API_URL}/invoices/${uuid}`);
        fetchInvoices(activeClient.id, filterYear, filterMonth, invoiceTab); // CORRECCIÓN: Pasar el ID del cliente activo y filtros
      } catch (err) {
        console.error('Error al eliminar la factura', err);
        alert('No se pudo eliminar la factura.');
      }
    }
  };

  const handleToggleDeductible = async (invoice) => {
    try {
      await axios.put(`${API_URL}/invoices/${invoice.uuid}`, { es_deducible: !invoice.es_deducible });
      fetchInvoices(activeClient.id, filterYear, filterMonth, invoiceTab); // CORRECCIÓN: Pasar el ID del cliente activo y filtros
    } catch (err) {
      console.error('Error al actualizar la factura', err);
      alert('No se pudo actualizar la factura.');
    }
  };
  
  // ¡NUEVO! Función para cambiar el estado 'acumulable'
  const handleToggleAcumulable = async (invoice) => {
    try {
      await axios.put(`${API_URL}/invoices/${invoice.uuid}`, { es_acumulable: !invoice.es_acumulable });
      fetchInvoices(activeClient.id, filterYear, filterMonth, invoiceTab); // CORRECCIÓN: Pasar el ID del cliente activo y filtros
    } catch (err) {
      console.error('Error al actualizar la factura', err);
      alert('No se pudo actualizar la factura.');
    }
  };

  // ¡NUEVO! Función para cambiar el mes de acumulación/deducción
  const handleMonthChange = async (uuid, nuevoMes) => {
    try {
      await axios.put(`${API_URL}/invoices/${uuid}`, { mes_acumulacion: nuevoMes });
      fetchInvoices(activeClient.id, filterYear, filterMonth, invoiceTab); // Refresca la lista para mostrar el cambio
    } catch (err) {
      console.error('Error al actualizar el mes', err);
      alert('No se pudo actualizar el mes de acumulación/deducción.');
    }
  };

  const MESES = [
    { val: '01', nombre: 'Enero' }, { val: '02', nombre: 'Febrero' },
    { val: '03', nombre: 'Marzo' }, { val: '04', nombre: 'Abril' },
    { val: '05', nombre: 'Mayo' }, { val: '06', nombre: 'Junio' },
    { val: '07', nombre: 'Julio' }, { val: '08', nombre: 'Agosto' },
    { val: '09', nombre: 'Septiembre' }, { val: '10', nombre: 'Octubre' },
    { val: '11', nombre: 'Noviembre' }, { val: '12', nombre: 'Diciembre' }
  ];

  if (error) {
    return <div style={{ color: 'red' }}>{error}</div>;
  }

  return (
    <>
      {!user ? (
        // --- VISTA DE LOGIN ---
        <Login onLoginSuccess={setUser} />
      ) : !activeClient ? (
        // --- VISTA DE SELECCIÓN DE CLIENTE ---
        <div className="client-selection-view">
          <div className="client-selection-header">
            <h1>Mis Clientes</h1>
            <div className="client-search-add">
              <input
                type="text"
                placeholder="Buscar por nombre o RFC..."
                className="client-search-bar"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {user.rol === 'admin' && <button onClick={() => setShowAddClientForm(!showAddClientForm)} className="add-client-button">
                {showAddClientForm ? 'Ocultar Formulario' : '+ Añadir Cliente'}
              </button>}
              {user.rol === 'admin' && <button onClick={() => setShowUserManagement(true)} className="manage-users-btn">
                Administrar Usuarios
              </button>}
            </div>
          </div>

          <div className="client-list">
            {clients
              .filter(client => 
                client.nombre_completo.toLowerCase().includes(searchTerm.toLowerCase()) ||
                client.rfc.toLowerCase().includes(searchTerm.toLowerCase())
              )
              .map(client => (
                <div key={client.id} className="client-list-item" onClick={() => setActiveClient(client)}>
                  <div className="client-info">
                    <span className="client-list-name">{client.nombre_completo}</span>
                    <span className="client-list-rfc">{client.rfc}</span>
                  </div>
                  <div className="client-list-actions">
                    <span className="client-list-regimen">{client.regimen.replace('_', ' ').toUpperCase()}</span>
                    {user.rol === 'admin' && <button onClick={() => handleDeleteClient(client)} className="delete-client-btn">Eliminar</button>}
                  </div>
                </div>
              ))}
          </div>
          {showAddClientForm && (
            <AddClientForm onClientAdded={() => {
              // Volver a cargar clientes después de añadir uno nuevo
              axios.get(`${API_URL}/clientes?userId=${user.id}&userRole=${user.rol}`).then(res => setClients(res.data.data));
              setShowAddClientForm(false);
            }} />
          )}
        </div>
      ) : (
        // --- VISTA PRINCIPAL DE LA APLICACIÓN ---
        <div className="app-container">
          <header className="app-header">
            <div className="header-client-info">
              <span className="client-name">{activeClient.nombre_completo}</span>
              <span className="client-details">{activeClient.rfc}</span>
              <span className="client-details">{activeClient.regimen.replace('_', ' ').toUpperCase()}</span>
            </div>
            <button onClick={() => setActiveClient(null)} className="change-client-btn">
              Cambiar Cliente &rarr;
            </button>
          </header>

          <nav className="main-nav">
            <div className="main-tabs">
              <button onClick={() => setMainTab('facturas')} className={mainTab === 'facturas' ? 'active' : ''}>Gestión de Facturas</button>
              <button onClick={() => setMainTab('calculo')} className={mainTab === 'calculo' ? 'active' : ''}>Cálculo de Impuestos</button>
            </div>
            <div className="nav-actions">
              <div className="filters">
                <label>Año: <input type="number" value={filterYear} onChange={e => setFilterYear(e.target.value)} /></label>
                <label>Mes: <select value={filterMonth} onChange={e => setFilterMonth(e.target.value)}>
                  {MESES.map(m => (<option key={m.val} value={m.val}>{m.val} - {m.nombre}</option>))}
                </select></label>
              </div>
              {/* ¡NUEVO! Botón para abrir la modal de subida */}
              <button onClick={() => setShowUploadModal(true)} className="upload-btn">Subir Facturas</button>
            </div>
          </nav>

          {mainTab === 'facturas' && (
            <div className="facturas-section">
              {/* El uploader se ha movido a la modal */}
              <h2>Facturas del Periodo</h2>

              <div className="tabs">
                <button onClick={() => setInvoiceTab('ingreso')} className={invoiceTab === 'ingreso' ? 'active' : ''}>Ingresos del Mes</button>
                <button onClick={() => setInvoiceTab('deduccion')} className={invoiceTab === 'deduccion' ? 'active' : ''}>Deducciones del Mes</button>
                <button onClick={() => setInvoiceTab('ingreso_pendiente')} className={invoiceTab === 'ingreso_pendiente' ? 'active' : ''}>Ingresos Pendientes</button>
                <button onClick={() => setInvoiceTab('deduccion_pendiente')} className={invoiceTab === 'deduccion_pendiente' ? 'active' : ''}>Deducciones Pendientes</button>
              </div>

              {loading ? (
                <div>Cargando facturas...</div>
              ) : (
                <div className="table-container">
                  <table>
                    <thead>
                      <tr>
                        <th>{invoiceTab.startsWith('ingreso') ? 'Acumular' : 'Deducir'}</th>
                        <th>Mes Acum./Deduc.</th>
                        <th>Tipo</th>
                        <th>Estatus</th>
                        <th>Fecha</th>
                        <th>UUID</th>
                        <th>RFC Emisor</th>
                        <th>Nombre Emisor</th>
                        <th>RFC Receptor</th>
                        <th>Nombre Receptor</th>
                        <th>Concepto</th>
                        <th>SubTotal</th>
                        <th>IVA Tras.</th>
                        <th>IVA Ret.</th>
                        <th>ISR Ret.</th>
                        <th>Total</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices
                        .filter(invoice => invoiceTab.startsWith(invoice.tipo)) // Filtra por 'ingreso' o 'deduccion'
                        .map((invoice) => (
                          <tr key={invoice.uuid}>
                            <td>
                              {invoice.tipo === 'ingreso' ? 
                                <input type="checkbox" checked={invoice.es_acumulable} onChange={() => handleToggleAcumulable(invoice)} /> :
                                <input type="checkbox" checked={invoice.es_deducible} onChange={() => handleToggleDeductible(invoice)} />
                              }
                            </td>
                            <td>
                              <select value={invoice.mes_acumulacion || invoice.mes_emision} onChange={(e) => handleMonthChange(invoice.uuid, e.target.value)}>
                                {MESES.map(m => (
                                  <option key={m.val} value={m.val}>{m.val} - {m.nombre}</option>
                                ))}
                              </select>
                            </td>
                            <td>{invoice.tipo}</td>
                            <td>{invoice.estatus_xml || 'Vigente'}</td>
                            <td>{new Date(invoice.fecha_emision).toLocaleDateString()}</td>
                            <td>{invoice.uuid.substring(0, 8)}...</td>
                            <td>{invoice.rfc_emisor}</td>
                            <td>{invoice.nombre_emisor}</td>
                            <td>{invoice.rfc_receptor}</td>
                            <td>{invoice.nombre_receptor}</td>
                            <td>{invoice.conceptos}</td>
                            <td>{parseFloat(invoice.subtotal || 0).toFixed(2)}</td>
                            <td>{parseFloat(invoice.iva_trasladado || 0).toFixed(2)}</td>
                            <td>{parseFloat(invoice.iva_retenido || 0).toFixed(2)}</td>
                            <td>{parseFloat(invoice.isr_retenido || 0).toFixed(2)}</td>
                            <td>{parseFloat(invoice.total || 0).toFixed(2)}</td>
                            <td>
                              <button onClick={() => handleDelete(invoice.uuid)} style={{ backgroundColor: '#ff4d4d' }}>Eliminar</button>
                            </td>
                          </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
          {mainTab === 'calculo' && (
            <div className="calculo-main-section">
              <div className="tabs">
                <button onClick={() => setCalculoTab('provisional_isr')} className={calculoTab === 'provisional_isr' ? 'active' : ''}>Cálculo Provisional ISR</button>
                <button onClick={() => setCalculoTab('anual_isr')} className={calculoTab === 'anual_isr' ? 'active' : ''}>Cálculo Anual ISR</button>
                <button onClick={() => setCalculoTab('provisional_iva')} className={calculoTab === 'provisional_iva' ? 'active' : ''}>Cálculo Provisional IVA</button>
                <button onClick={() => setCalculoTab('anual_iva')} className={calculoTab === 'anual_iva' ? 'active' : ''}>Cálculo Anual IVA</button>
              </div>
              
              {calculoTab === 'provisional_isr' && (
                <CalculoISR activeClient={activeClient} filterYear={filterYear} filterMonth={filterMonth} />
              )}
              {calculoTab === 'anual_isr' && (
                <CalculoAnualISR activeClient={activeClient} filterYear={filterYear} />
              )}
              {calculoTab === 'provisional_iva' && (
                <CalculoIVA activeClient={activeClient} filterYear={filterYear} filterMonth={filterMonth} />
              )}
              {calculoTab === 'anual_iva' && (
                <CalculoAnualIVA activeClient={activeClient} filterYear={filterYear} />
              )}
            </div>
          )}
        </div>
      )}

      {showUserManagement && (
        <div className="modal-overlay">
          <div className="modal-content" style={{maxWidth: '700px'}}>
            <button onClick={() => setShowUserManagement(false)} className="modal-close-btn">&times;</button>
            <UserManagement />
          </div>
        </div>
      )}

      {/* --- ¡NUEVO! Ventana Modal para Subir Facturas --- */}
      {showUploadModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <button onClick={() => setShowUploadModal(false)} className="modal-close-btn">&times;</button>
            <InvoiceUploader 
              activeClient={activeClient} 
              onUploadSuccess={() => {
                fetchInvoices(activeClient.id, filterYear, filterMonth, invoiceTab);
                setShowUploadModal(false); // Cierra la modal al tener éxito
              }} 
            />
          </div>
        </div>
      )}
    </>
  );
}

export default App;