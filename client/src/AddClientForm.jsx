import { useState } from 'react';
import axios from 'axios';

const API_URL = 'http://localhost:3001/api';

function AddClientForm({ onClientAdded }) {
  const [nombre, setNombre] = useState('');
  const [rfc, setRfc] = useState('');
  const [regimen, setRegimen] = useState('actividad_empresarial');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nombre || !rfc || !regimen) {
      setError('Todos los campos son obligatorios.');
      return;
    }
    setIsSubmitting(true);
    setError('');

    try {
      await axios.post(`${API_URL}/clientes`, {
        nombre_completo: nombre,
        rfc: rfc,
        regimen: regimen,
      });
      // Limpiar formulario
      setNombre('');
      setRfc('');
      setRegimen('actividad_empresarial');
      // Notificar al componente padre que se añadió un cliente para que refresque la lista
      onClientAdded();
    } catch (err) {
      setError(err.response?.data?.message || 'Error al crear el cliente.');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="add-client-form">
      <h3>Añadir Nuevo Cliente</h3>
      <form onSubmit={handleSubmit}>
        <div>
          <label>Nombre Completo:</label>
          <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
        </div>
        <div>
          <label>RFC:</label>
          <input type="text" value={rfc} onChange={(e) => setRfc(e.target.value)} required maxLength="13" />
        </div>
        <div>
          <label>Régimen Fiscal:</label>
          <select value={regimen} onChange={(e) => setRegimen(e.target.value)}>
            <option value="actividad_empresarial">Actividad Empresarial</option>
            <option value="arrendamiento">Arrendamiento</option>
            <option value="resico">RESICO</option>
          </select>
        </div>
        <button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Guardando...' : 'Guardar'}</button>
        {error && <p style={{color: 'red'}}>{error}</p>}
      </form>
    </div>
  );
}

export default AddClientForm;