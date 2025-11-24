import { useState, useEffect } from 'react';
import axios from 'axios';
import AssignClients from './AssignClients'; // ¡NUEVO!

const API_URL = 'http://localhost:3001/api';

function UserManagement() {
  const [users, setUsers] = useState([]);
  const [newUser, setNewUser] = useState({ usuario: '', contrasena: '', rol: 'contador' });
  const [error, setError] = useState('');
  const [editingUser, setEditingUser] = useState(null); // ¡NUEVO! Para saber si estamos editando
  const [assigningUser, setAssigningUser] = useState(null); // ¡NUEVO! Para la modal de asignación

  const fetchUsers = async () => {
    try {
      const response = await axios.get(`${API_URL}/usuarios`);
      setUsers(response.data.data);
    } catch (err) {
      console.error("Error al cargar usuarios", err);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewUser(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!newUser.usuario || (!newUser.contrasena && !editingUser)) {
      setError('El usuario y la contraseña son obligatorios para crear un nuevo usuario.');
      return;
    }
    setError('');

    if (editingUser) {
      // --- Lógica de Actualización ---
      try {
        const payload = { rol: newUser.rol };
        if (newUser.contrasena) { // Solo enviar contraseña si se escribió una nueva
          payload.contrasena = newUser.contrasena;
        }
        await axios.put(`${API_URL}/usuarios/${editingUser.id}`, payload);
        cancelEdit();
        fetchUsers();
      } catch (err) {
        setError('Error al actualizar el usuario.');
      }
    } else {
      // --- Lógica de Creación ---
      try {
        await axios.post(`${API_URL}/usuarios`, newUser);
        setNewUser({ usuario: '', contrasena: '', rol: 'contador' }); // Limpiar formulario
        fetchUsers(); // Refrescar lista
      } catch (err) {
        setError('Error al crear el usuario. Puede que ya exista.');
      }
    }
  };

  const handleEditClick = (user) => {
    setEditingUser(user);
    setNewUser({ usuario: user.usuario, contrasena: '', rol: user.rol }); // Dejar contraseña en blanco para cambio opcional
  };

  const cancelEdit = () => {
    setEditingUser(null);
    setNewUser({ usuario: '', contrasena: '', rol: 'contador' });
    setError('');
  };

  const handleDeleteUser = async (userId) => {
    if (window.confirm('¿Estás seguro de que quieres eliminar este usuario?')) {
      try {
        await axios.delete(`${API_URL}/usuarios/${userId}`);
        fetchUsers(); // Refrescar lista
      } catch (err) {
        alert('No se pudo eliminar el usuario.');
      }
    }
  };

  return (
    <div className="user-management-container">
      <h2>Administrar Usuarios</h2>

      <div className="add-user-form">
        <h3>{editingUser ? `Editando Usuario: ${editingUser.usuario}` : 'Crear Nuevo Usuario'}</h3>
        <form onSubmit={handleSubmit}>
          <input
            type="text"
            name="usuario"
            placeholder="Nombre de usuario"
            value={newUser.usuario}
            onChange={handleInputChange}
            disabled={!!editingUser} // Deshabilitar campo de usuario al editar
            required
          />
          <input
            type="password"
            name="contrasena"
            placeholder={editingUser ? "Nueva contraseña (opcional)" : "Contraseña"}
            value={newUser.contrasena}
            onChange={handleInputChange}
            required={!editingUser} // Requerido solo al crear
          />
          <select name="rol" value={newUser.rol} onChange={handleInputChange}>
            <option value="contador">Contador</option>
            <option value="admin">Administrador</option>
          </select>
          <button type="submit">{editingUser ? 'Actualizar Usuario' : 'Añadir Usuario'}</button>
          {editingUser && <button type="button" onClick={cancelEdit} style={{marginLeft: '10px', backgroundColor: '#6c757d'}}>Cancelar</button>}
          {error && <p className="error-message" style={{marginTop: '10px'}}>{error}</p>}
        </form>
      </div>

      <hr />

      <div className="user-list-management">
        <h3>Usuarios Existentes</h3>
        <table>
          <thead>
            <tr>
              <th>Usuario</th>
              <th>Rol</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {users.map(user => (
              <tr key={user.id}>
                <td>{user.usuario}</td>
                <td>{user.rol}</td>
                <td>
                  <button onClick={() => handleEditClick(user)}>Editar</button>
                  <button onClick={() => setAssigningUser(user)} style={{marginLeft: '5px'}}>Asignar Clientes</button>
                  <button onClick={() => handleDeleteUser(user.id)} className="delete-client-btn">Eliminar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {assigningUser && (
        <div className="modal-overlay">
          <div className="modal-content" style={{maxWidth: '800px'}}>
            <button onClick={() => setAssigningUser(null)} className="modal-close-btn">&times;</button>
            <AssignClients user={assigningUser} onClose={() => setAssigningUser(null)} />
          </div>
        </div>
      )}
    </div>
  );
}

export default UserManagement;