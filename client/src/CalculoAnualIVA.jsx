import { useState, useEffect } from 'react';
import axios from 'axios';

const API_URL = 'http://localhost:3001/api';

const MESES = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

const CONCEPTOS_IVA = [
  { label: 'Ingresos Cobrados en el Periodo (Base)', key: 'iva_base_ingresos_periodo', isSum: true },
  { label: 'IVA Cobrado en el Periodo (a cargo)', key: 'iva_cargo_periodo', isSum: true },
  { label: 'Deducciones Pagadas en el Periodo (Base)', key: 'iva_base_deducciones_periodo', isSum: true },
  { label: '(-) IVA Pagado en el Periodo (acreditable)', key: 'iva_acreditable_periodo', isSum: true },
  { label: '(-) IVA Retenido en el Periodo', key: 'iva_retenido_periodo', isSum: true }, // Este ya estaba, pero lo confirmamos
  { label: '(-) Saldo a Favor de Meses Anteriores', key: 'saldo_favor_iva_anterior' },
  { label: '(=) Impuesto a Cargo (o Saldo a Favor)', key: 'iva_a_pagar', isSum: true },
];

function CalculoAnualIVA({ activeClient, filterYear }) {
  const [historial, setHistorial] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHistorial = async () => {
      if (!activeClient || !filterYear) return;
      setLoading(true);
      try {
        const response = await axios.get(`${API_URL}/calculos/anual?clienteId=${activeClient.id}&ano=${filterYear}`);
        setHistorial(response.data.data);
      } catch (error) {
        console.error("Error al cargar historial anual para IVA", error);
      } finally {
        setLoading(false);
      }
    };
    fetchHistorial();
  }, [activeClient, filterYear]);

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value || 0);
  };

  if (loading) {
    return <div>Cargando historial anual de IVA...</div>;
  }

  return (
    <div className="calculo-anual-container">
      <h2>Cálculo Anual de IVA - {filterYear}</h2>
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Concepto</th>
              {MESES.map(mes => <th key={mes}>{mes}</th>)}
              <th>Total Anual</th>
            </tr>
          </thead>
          <tbody>
            {CONCEPTOS_IVA.map(concepto => (
              <tr key={concepto.key}>
                <td>{concepto.label}</td>
                {MESES.map(mes => {
                  const registroMes = historial.find(h => h.mes === mes);
                  const valor = registroMes ? parseFloat(registroMes[concepto.key] || 0) : 0;
                  return <td key={mes}>{formatCurrency(valor)}</td>;
                })}
                <td>
                  {formatCurrency(
                    historial.reduce((sum, h) => sum + parseFloat(h[concepto.key] || 0), 0)
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default CalculoAnualIVA;