import { useState, useEffect } from 'react';
import axios from 'axios';

const API_URL = 'http://localhost:3001/api';

const MESES = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

const CONCEPTOS_AE = [ // Conceptos para Actividad Empresarial
  { label: 'Ingresos del Periodo', key: 'ingresos_periodo', isSum: true },
  { label: 'Ingresos Acumulados', key: 'ingresos_acumulados' },
  { label: 'Deducciones del Periodo', key: 'deducciones_periodo', isSum: true },
  { label: 'Deducciones Acumuladas', key: 'deducciones_acumuladas' },
  { label: 'Base Gravable Acumulada', key: 'base_gravable_acumulada' },
  { label: 'Límite Inferior', key: 'limite_inferior' },
  { label: 'Excedente Límite Inferior', key: 'excedente_limite_inferior' },
  { label: 'Porcentaje Aplicable', key: 'porcentaje_aplicable', isPercent: true },
  { label: 'Impuesto Marginal', key: 'impuesto_marginal' },
  { label: 'Cuota Fija', key: 'cuota_fija' },
  { label: 'Impuesto Causado', key: 'impuesto_causado' },
  { label: 'ISR Retenido del Periodo', key: 'isr_retenido_periodo', isSum: true },
  { label: 'ISR Retenido Acumulado', key: 'isr_retenido_acumulado' },
  { label: 'Pagos Provisionales Efectuados', key: 'pagos_provisionales_efectuados' },
  { label: 'Impuesto a Cargo', key: 'impuesto_a_cargo', isSum: true },
];

const CONCEPTOS_RESICO = [ // Conceptos para RESICO
  { label: 'Ingresos del Periodo', key: 'ingresos_periodo', isSum: true },
  { label: 'Impuesto Causado', key: 'impuesto_causado', isSum: true },
  { label: '(-) ISR Retenido del Periodo', key: 'isr_retenido_periodo', isSum: true },
  { label: '(=) Impuesto a Cargo', key: 'impuesto_a_cargo', isSum: true },
];

const CONCEPTOS_ARRENDAMIENTO = [ // Conceptos para Arrendamiento
  { label: 'Ingresos del Periodo', key: 'ingresos_periodo', isSum: true },
  { label: 'Deducción Ciega (35%)', key: 'deducciones_periodo', isSum: true }, // Reutilizamos la columna
  { label: 'Impuesto Predial Pagado', key: 'impuesto_predial', isSum: true },
  { label: 'Base Gravable', key: 'base_gravable_acumulada', isSum: true }, // Reutilizamos la columna
  { label: 'Impuesto Causado', key: 'impuesto_causado', isSum: true },
  { label: '(-) ISR Retenido del Periodo', key: 'isr_retenido_periodo', isSum: true },
  { label: '(=) Impuesto a Cargo', key: 'impuesto_a_cargo', isSum: true },
];

function CalculoAnualISR({ activeClient, filterYear }) {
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
        console.error("Error al cargar historial anual", error);
      } finally {
        setLoading(false);
      }
    };
    fetchHistorial();
  }, [activeClient, filterYear]);

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value || 0);
  };

  const formatPercent = (value) => {
    return new Intl.NumberFormat('es-MX', { style: 'percent', minimumFractionDigits: 2 }).format(value || 0);
  };

  // Determina qué conceptos mostrar según el régimen del cliente
  let conceptosAMostrar;
  if (activeClient.regimen === 'resico') {
    conceptosAMostrar = CONCEPTOS_RESICO;
  } else if (activeClient.regimen === 'arrendamiento') {
    conceptosAMostrar = CONCEPTOS_ARRENDAMIENTO;
  } else {
    conceptosAMostrar = CONCEPTOS_AE;
  }

  if (loading) {
    return <div>Cargando historial anual...</div>;
  }

  return (
    <div className="calculo-anual-container">
      <h2>Cálculo Anual de ISR - {filterYear}</h2>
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
            {conceptosAMostrar.map(concepto => (
              <tr key={concepto.key}>
                <td>{concepto.label}</td>
                {MESES.map(mes => {
                  const registroMes = historial.find(h => h.mes === mes);
                  const valor = registroMes ? parseFloat(registroMes[concepto.key] || 0) : 0;                  
                  return <td key={mes}>{concepto.isPercent ? formatPercent(valor) : formatCurrency(valor)}</td>;
                })}
                <td>
                  {/* Si es un concepto que se suma, lo sumamos. Si no, mostramos el valor del último mes con datos. */}
                  {concepto.isPercent ? '' : formatCurrency(
                    concepto.isSum
                      ? historial.reduce((sum, h) => sum + parseFloat(h[concepto.key] || 0), 0)
                      : parseFloat(historial.slice().reverse().find(h => h[concepto.key])?.[concepto.key] || 0)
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

export default CalculoAnualISR;