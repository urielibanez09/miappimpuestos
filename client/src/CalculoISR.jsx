import { useState, useEffect } from 'react';
import axios from 'axios';

const API_URL = 'http://localhost:3001/api';

// ¡NUEVO! El componente ahora recibe el cliente activo y la lista de sus facturas
function CalculoISR({ activeClient, filterYear, filterMonth }) {
  // Estado para los campos del formulario y el resultado
  const [pagosProvManual, setPagosProvManual] = useState('');
  const [impuestoPredialManual, setImpuestoPredialManual] = useState('');
  const [papelDeTrabajo, setPapelDeTrabajo] = useState(null);
  const [calculoError, setCalculoError] = useState('');
  const [isCalculating, setIsCalculating] = useState(false);

  // ¡NUEVO! Estados para los totales calculados automáticamente
  const [totalIsrRetenido, setTotalIsrRetenido] = useState(0);
  const [totalIngresos, setTotalIngresos] = useState(0);
  const [totalDeducciones, setTotalDeducciones] = useState(0);

  const handleCalculoSubmit = async (event) => {
    event.preventDefault();
    setIsCalculating(true);
    setCalculoError('');
    setPapelDeTrabajo(null);

    const payload = {
      regimen: activeClient.regimen, // Usamos el régimen del cliente activo
      clienteId: activeClient.id, // ¡CORRECCIÓN! Añadimos el ID del cliente
      ano: filterYear, // ¡CORRECCIÓN! Añadimos el año del filtro
      mes: filterMonth, // Usamos el mes del filtro principal
      ingresosPeriodo: totalIngresos, // Usamos los ingresos calculados
      deduccionesPeriodo: totalDeducciones, // Usamos las deducciones calculadas
      isrRetenidoPeriodo: totalIsrRetenido, // ¡NUEVO! Usamos el ISR retenido calculado
      impuestoPredialManual: impuestoPredialManual !== '' ? parseFloat(impuestoPredialManual) : undefined,
      pagosProvManual: pagosProvManual !== '' ? parseFloat(pagosProvManual) : undefined,
    };

    try {
      const response = await axios.post(`${API_URL}/calculos/isr`, payload);
      setPapelDeTrabajo(response.data.papelDeTrabajo);
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'Error al realizar el cálculo.';
      setCalculoError(errorMessage);
      console.error(err);
    } finally {
      setIsCalculating(false);
    }
  };

  const handleSaveCalculation = async () => {
    if (!papelDeTrabajo) {
      alert('Primero debes realizar un cálculo.');
      return;
    }
    try {
      const payload = {
        clienteId: activeClient.id,
        ano: filterYear,
        mes: filterMonth,
        pt: papelDeTrabajo,
      };
      const response = await axios.post(`${API_URL}/calculos/save`, payload);
      alert(response.data.message);
    } catch (error) {
      alert('Error al guardar el cálculo.');
    }
  };

  // ¡NUEVO! Este efecto se ejecuta cada vez que cambia el mes o la lista de facturas
  // ¡LÓGICA MEJORADA! Pide los totales directamente al backend.
  useEffect(() => {
    const fetchPeriodSummary = async () => {
      if (!activeClient || !filterYear || !filterMonth) return;
      try {
        const response = await axios.get(`${API_URL}/calculos/period-summary?clienteId=${activeClient.id}&ano=${filterYear}&mes=${filterMonth}`);
        const summary = response.data.data;
        setTotalIngresos(parseFloat(summary.base_ingresos));
        setTotalDeducciones(parseFloat(summary.base_deducciones));
        setTotalIsrRetenido(parseFloat(summary.isr_retenido));
      } catch (error) {
        console.error("Error al cargar resumen del periodo para ISR", error);
      }
    };

    fetchPeriodSummary();
  }, [activeClient, filterYear, filterMonth]); // Se ejecuta cuando cambian los filtros


  const formatCurrency = (value) => {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value || 0);
  };

  return (
    <div className="calculo-container">
      <h2>Cálculo Provisional de ISR</h2>
      <form onSubmit={handleCalculoSubmit} className="calculo-form">
        <div>
          <p>Régimen: <strong>{activeClient.regimen.replace('_', ' ')}</strong></p><p>Periodo: <strong>{filterYear} - {filterMonth}</strong></p>
        </div>
        <div>
          <label>Ingresos del Periodo (Automático):</label>
          <input type="text" value={formatCurrency(totalIngresos)} readOnly disabled />
        </div>
        {activeClient.regimen === 'actividad_empresarial' && (
          <div>
            <label>Deducciones del Periodo (Automático):</label>
            <input type="text" value={formatCurrency(totalDeducciones)} readOnly disabled />
          </div>
        )}
        {activeClient.regimen === 'actividad_empresarial' && (
          <div>
            <label>Pagos Provisionales Anteriores (Manual):</label>
            <input type="number" value={pagosProvManual} onChange={(e) => setPagosProvManual(e.target.value)} placeholder="Opcional" />
          </div>
        )}
        {activeClient.regimen === 'arrendamiento' && (
          <div>
            <label>Impuesto Predial (Manual):</label>
            <input type="number" value={impuestoPredialManual} onChange={(e) => setImpuestoPredialManual(e.target.value)} placeholder="0.00" />
          </div>
        )}
        <div>
          <label>ISR Retenido en el Periodo (Automático):</label>
          <input type="text" value={formatCurrency(totalIsrRetenido)} readOnly disabled />
        </div>
        <button type="submit" disabled={isCalculating}>
          {isCalculating ? 'Calculando...' : 'Calcular ISR'}
        </button>
      </form>

      {calculoError && <p className="error-message">{calculoError}</p>}

      {papelDeTrabajo && (
        <div className="papel-trabajo">
          <h3>Papel de Trabajo</h3>
          <table>
            <tbody>
              {Object.entries(papelDeTrabajo).map(([key, value]) => (
                <tr key={key}>
                  <td>{key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}</td>
                  <td>{typeof value === 'number' ? formatCurrency(value) : value}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button onClick={handleSaveCalculation} style={{ marginTop: '1rem' }}>
            Guardar Cálculo
          </button>
        </div>
      )}
    </div>
  );
}

export default CalculoISR;