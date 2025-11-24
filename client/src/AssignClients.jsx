import { useState, useEffect } from 'react';
import axios from 'axios';

const API_URL = 'http://localhost:3001/api';

function AssignClients({ user, onClose }) {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAssignments = async () => {
      try {
        const response = await axios.get(`${API_URL}/assignments/${user.id}`);
        setClients(response.data.data);
      } catch (err) {
        console.error("Error al cargar asignaciones", err);
      } finally {
        setLoading(false);
      }
    };
    fetchAssignments();
  }, [user.id]);

  const handleCheckboxChange = (clientId) => {
    setClients(prevClients =>
      prevClients.map(client =>
        client.id === clientId ? { ...client, isAssigned: !client.isAssigned } : client
      )
    );
  };

  const handleSave = async () => {
    try {
      const assignedClientIds = clients.filter(c => c.isAssigned).map(c => c.id);
      await axios.post(`${API_URL}/assignments/${user.id}`, { assignedClientIds });
      alert('Asignaciones guardadas con éxito.');
      onClose();
    } catch (err) {
      alert('Error al guardar las asignaciones.');
    }
  };

  if (loading) {
    return <div>Cargando clientes...</div>;
  }

  return (
    <div className="assign-clients-container">
      <h3>Asignar Clientes a: <strong>{user.usuario}</strong></h3>
      <div className="client-assignment-list">
        {clients.map(client => (
          <div key={client.id} className="assignment-item">
            <label>
              <input
                type="checkbox"
                checked={client.isAssigned}
                onChange={() => handleCheckboxChange(client.id)}
              />
              {client.nombre_completo} ({client.rfc})
            </label>
          </div>
        ))}
      </div>
      <div className="assignment-actions">
        <button onClick={handleSave}>Guardar Asignaciones</button>
        <button onClick={onClose} style={{backgroundColor: '#6c757d'}}>Cancelar</button>
      </div>
    </div>
  );
}

export default AssignClients;