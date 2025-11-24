import { useState, useEffect } from 'react';
import axios from 'axios';

const API_URL = 'http://localhost:3001/api';

// ¡CORRECCIÓN! El componente ya no recibe 'invoices', pide sus propios datos.
function CalculoIVA({ activeClient, filterYear, filterMonth }) {
  const [saldoFavorManual, setSaldoFavorManual] = useState('');
  const [papelDeTrabajo, setPapelDeTrabajo] = useState(null);
  const [calculoError, setCalculoError] = useState('');
  const [isCalculating, setIsCalculating] = useState(false);

  // Estados para los totales automáticos
  const [baseIngresos, setBaseIngresos] = useState(0);
  const [baseDeducciones, setBaseDeducciones] = useState(0);
  const [ivaCargo, setIvaCargo] = useState(0);
  const [ivaAcreditable, setIvaAcreditable] = useState(0);
  const [ivaRetenido, setIvaRetenido] = useState(0);

  // ¡LÓGICA MEJORADA! Pide los totales directamente al backend.
  useEffect(() => {
    const fetchPeriodSummary = async () => {
      if (!activeClient || !filterYear || !filterMonth) return;
      try {
        const response = await axios.get(`${API_URL}/calculos/period-summary?clienteId=${activeClient.id}&ano=${filterYear}&mes=${filterMonth}`);
        const summary = response.data.data;
        setBaseIngresos(parseFloat(summary.base_ingresos));
        setIvaCargo(parseFloat(summary.iva_cargo));
        setBaseDeducciones(parseFloat(summary.base_deducciones));
        setIvaAcreditable(parseFloat(summary.iva_acreditable));
        setIvaRetenido(parseFloat(summary.iva_retenido)); // ¡CORRECCIÓN! Usar iva_retenido en lugar de isr_retenido.
      } catch (error) {
        console.error("Error al cargar resumen del periodo para IVA", error);
      }
    };

    fetchPeriodSummary();
  }, [activeClient, filterYear, filterMonth]); // Se ejecuta cuando cambian los filtros

  const handleCalculoSubmit = async (e) => {
    e.preventDefault();
    setIsCalculating(true);
    setCalculoError('');
    setPapelDeTrabajo(null);

    const payload = {
      clienteId: activeClient.id,
      ano: filterYear,
      mes: filterMonth,
      ivaCargoPeriodo: ivaCargo,
      ivaAcreditablePeriodo: ivaAcreditable,
      ivaRetenidoPeriodo: ivaRetenido,
      baseIngresosPeriodo: baseIngresos, // ¡NUEVO!
      baseDeduccionesPeriodo: baseDeducciones, // ¡NUEVO!
      saldoFavorIvaManual: saldoFavorManual !== '' ? parseFloat(saldoFavorManual) : undefined,
    };

    try {
      const response = await axios.post(`${API_URL}/calculos/iva`, payload);
      setPapelDeTrabajo(response.data.papelDeTrabajoIVA);
    } catch (err) {
      setCalculoError(err.response?.data?.message || 'Error al calcular IVA.');
    } finally {
      setIsCalculating(false);
    }
  };

  const handleSaveCalculation = async () => {
    if (!papelDeTrabajo) {
      alert('Primero debes realizar un cálculo de IVA.');
      return;
    }
    try {
      // El endpoint de guardado es el mismo que el de ISR.
      // Le enviamos el papel de trabajo del IVA. El backend se encargará
      // de actualizar solo los campos de IVA para este mes.
      const payload = {
        clienteId: activeClient.id,
        ano: filterYear,
        mes: filterMonth,
        pt: papelDeTrabajo,
      };
      const response = await axios.post(`${API_URL}/calculos/save`, payload);
      alert(response.data.message);
    } catch (error) {
      alert('Error al guardar el cálculo de IVA.');
      console.error(error);
    }
  };

  const formatCurrency = (value) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value || 0);

  return (
    <div className="calculo-container">
      <h2>Cálculo Provisional de IVA</h2>
      <form onSubmit={handleCalculoSubmit} className="calculo-form">
        <div>
          <p>Periodo: <strong>{filterYear} - {filterMonth}</strong></p>
        </div>
        <div>
          <label>Ingresos Cobrados (Base Automático):</label>
          <input type="text" value={formatCurrency(baseIngresos)} readOnly disabled />
        </div>
        <div>
          <label>IVA a Cargo (Automático):</label>
          <input type="text" value={formatCurrency(ivaCargo)} readOnly disabled />
        </div>
        <div>
          <label>IVA Acreditable (Automático):</label>
          <input type="text" value={formatCurrency(ivaAcreditable)} readOnly disabled />
        </div>
        <div>
          <label>Deducciones Pagadas (Base Automático):</label>
          <input type="text" value={formatCurrency(baseDeducciones)} readOnly disabled />
        </div>
        <div>
          <label>IVA Retenido (Automático):</label>
          <input type="text" value={formatCurrency(ivaRetenido)} readOnly disabled />
        </div>
        <div>
          <label>Saldo a Favor de Meses Anteriores (Manual):</label>
          <input type="number" value={saldoFavorManual} onChange={(e) => setSaldoFavorManual(e.target.value)} placeholder="Opcional" />
        </div>
        <button type="submit" disabled={isCalculating}>
          {isCalculating ? 'Calculando...' : 'Calcular IVA'}
        </button>
      </form>

      {calculoError && <p className="error-message">{calculoError}</p>}

      {papelDeTrabajo && (
        <div className="papel-trabajo">
          <h3>Papel de Trabajo IVA</h3>
          <table>
            {/* ¡NUEVO! Mostramos los conceptos con las etiquetas solicitadas */}
            <tbody>
              <tr><td>Ingresos Cobrados en el Periodo (Base)</td><td>{formatCurrency(papelDeTrabajo.baseIngresos)}</td></tr>
              <tr><td>IVA Cobrado en el Periodo (a cargo)</td><td>{formatCurrency(papelDeTrabajo.ivaCargo)}</td></tr>
              <tr><td>Deducciones Pagadas en el Periodo (Base)</td><td>{formatCurrency(papelDeTrabajo.baseDeducciones)}</td></tr>
              <tr><td>(-) IVA Pagado en el Periodo (acreditable)</td><td>{formatCurrency(papelDeTrabajo.ivaAcreditable)}</td></tr>
              <tr><td>(-) IVA Retenido en el Periodo</td><td>{formatCurrency(papelDeTrabajo.ivaRetenido)}</td></tr>
              <tr><td>(-) Saldo a Favor de Meses Anteriores</td><td>{formatCurrency(papelDeTrabajo.saldoFavorAnterior_Usado)}</td></tr>
              <tr><td><strong>(=) Impuesto a Cargo (o Saldo a Favor)</strong></td><td><strong>{formatCurrency(papelDeTrabajo.ivaAPagar)}</strong></td></tr>
            </tbody>
          </table>
          <button onClick={handleSaveCalculation} style={{ marginTop: '1rem' }}>
            Guardar Cálculo IVA
          </button>
        </div>
      )}
    </div>
  );
}

export default CalculoIVA;