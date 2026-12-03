import { useState } from "react";
import "./App.css";

const API_BASE = "http://127.0.0.1:8000/api";

const FORMULARIO_VACIO = {
  NumIntegrantes: "",
  NumDependientes: "",
  IngresoTotal: "",
  GastoFijo: "",
  Gasto_Variable: "",
  Tiene_Deudas: null,
  Pago_Deudas: "",
  Adquiere_Deuda: null,
  Destino_Gasto_Corriente: null,
  Es_Inversion: null,
  Ahorro_Actual: ""
};

const formatoMoneda = (valor) =>
  Number(valor).toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

export default function App() {
  const [modalidad, setModalidad] = useState(null);
  const [datosFormulario, setDatosFormulario] = useState(FORMULARIO_VACIO);
  const [diagnostico, setDiagnostico] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [errorServidor, setErrorServidor] = useState(null);

  const seleccionarModalidad = (tipo) => {
    setModalidad(tipo);
    setDatosFormulario(FORMULARIO_VACIO);
    setDiagnostico(null);
    setErrorServidor(null);
  };

  if (!modalidad) {
    return (
      <div className="pantalla-bienvenida">
        <div className="caja-bienvenida">
          <div className="cinta-institucional">SISTEMA EXPERTO DE ANÁLISIS FINANCIERO</div>
          <h1 className="titulo-bienvenida">Presupuesto</h1>
          <p className="descripcion-bienvenida">
            Plataforma de diagnóstico y optimización presupuestaria basada en reglas de inferencia lógica. Seleccione el alcance del análisis para iniciar la evaluación:
          </p>

          <div className="grid-modalidades">
            <button
              type="button"
              className="tarjeta-modalidad"
              onClick={() => seleccionarModalidad("personal")}
            >
              <span className="etiqueta-perfil">MODALIDAD I</span>
              <h2>Presupuesto Personal</h2>
              <p>
                Evaluación de ingresos individuales, estructura de gastos fijos, obligaciones crediticias y fondo de emergencia personal.
              </p>
              <span className="accion-modalidad">Iniciar evaluación personal &rarr;</span>
            </button>

            <button
              type="button"
              className="tarjeta-modalidad"
              onClick={() => seleccionarModalidad("familiar")}
            >
              <span className="etiqueta-perfil">MODALIDAD II</span>
              <h2>Presupuesto Familiar</h2>
              <p>
                Análisis integral de integrantes del hogar, dependientes económicos, ingresos consolidados, pasivos y fondo de reserva común.
              </p>
              <span className="accion-modalidad">Iniciar evaluación familiar &rarr;</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const esFamiliar = modalidad === "familiar";

  // Bloquea teclas no numéricas desde el teclado
  const bloquearNoNumericos = (e, permitirDecimal = true) => {
    const teclasPermitidas = [
      "Backspace", "Delete", "Tab", "Escape", "Enter",
      "ArrowLeft", "ArrowRight", "Home", "End"
    ];
    if (teclasPermitidas.includes(e.key) || e.ctrlKey || e.metaKey) return;
    if (permitirDecimal && e.key === "." && !e.target.value.includes(".")) return;
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  // Permite únicamente dígitos (0-9) y un solo punto decimal (para montos en $)
  const manejarNumero = (e) => {
    const { name, value } = e.target;
    let limpio = value.replace(/[^0-9.]/g, "");
    const partes = limpio.split(".");
    if (partes.length > 2) {
      limpio = `${partes[0]}.${partes.slice(1).join("")}`;
    }

    setDatosFormulario((prev) => ({
      ...prev,
      [name]: limpio
    }));
  };

  // Permite únicamente dígitos enteros (0-9), sin puntos ni letras
  const manejarEntero = (e) => {
    const { name, value } = e.target;
    const limpio = value.replace(/\D/g, "");
    setDatosFormulario((prev) => ({
      ...prev,
      [name]: limpio
    }));
  };

  const manejarBooleano = (campo, valor) => {
    setDatosFormulario((prev) => {
      const actualizado = { ...prev, [campo]: valor };

      if (campo === "Tiene_Deudas" && !valor) {
        actualizado.Pago_Deudas = "";
        actualizado.Adquiere_Deuda = null;
        actualizado.Destino_Gasto_Corriente = null;
        actualizado.Es_Inversion = null;
      }

      if (campo === "Adquiere_Deuda" && !valor) {
        actualizado.Destino_Gasto_Corriente = null;
        actualizado.Es_Inversion = null;
      }

      return actualizado;
    });
  };

  const manejarEnvio = async (e) => {
    e.preventDefault();
    setErrorServidor(null);

    const integrantes = esFamiliar ? (Number(datosFormulario.NumIntegrantes) || 1) : 1;
    const dependientes = esFamiliar ? (Number(datosFormulario.NumDependientes) || 0) : 0;

    if (esFamiliar && integrantes < 1) {
      setErrorServidor("El hogar debe tener al menos 1 integrante.");
      return;
    }

    if (esFamiliar && dependientes > integrantes) {
      setErrorServidor("El número de dependientes económicos no puede ser mayor al total de integrantes del hogar.");
      return;
    }

    setCargando(true);

    const payloadPython = {
      Perfil: esFamiliar ? "Familiar" : "Personal",
      NumIntegrantes: integrantes,
      NumDependientes: dependientes,
      IngresoTotal: Number(datosFormulario.IngresoTotal) || 0,
      GastoFijo: Number(datosFormulario.GastoFijo) || 0,
      Gasto_Variable: Number(datosFormulario.Gasto_Variable) || 0,
      Tiene_Deudas: Boolean(datosFormulario.Tiene_Deudas),
      Pago_Deudas: datosFormulario.Tiene_Deudas ? (Number(datosFormulario.Pago_Deudas) || 0) : 0,
      Ahorro_Actual: Number(datosFormulario.Ahorro_Actual) || 0,
      Adquiere_Deuda: datosFormulario.Tiene_Deudas ? Boolean(datosFormulario.Adquiere_Deuda) : false,
      Destino_Gasto_Corriente: datosFormulario.Adquiere_Deuda ? Boolean(datosFormulario.Destino_Gasto_Corriente) : false,
      Es_Inversion: datosFormulario.Adquiere_Deuda ? Boolean(datosFormulario.Es_Inversion) : false
    };

    const endpoint = esFamiliar
      ? `${API_BASE}/evaluar-familiar`
      : `${API_BASE}/evaluar-personal`;

    try {
      const respuesta = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadPython)
      });

      if (!respuesta.ok) {
        throw new Error(`Error del servidor Python: ${respuesta.status}`);
      }

      const resultadoPython = await respuesta.json();
      setDiagnostico(resultadoPython);
    } catch (err) {
      setErrorServidor(
        "No se pudo conectar con el servidor Python. Asegúrate de ejecutar 'py -m uvicorn cerebro:app --reload' en la carpeta Backend."
      );
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="contenedor-principal">
      <header className="encabezado">
        <div>
          <div className="fila-badges">
            <span className="badge-sistema">
              {esFamiliar ? "MODALIDAD: PRESUPUESTO FAMILIAR" : "MODALIDAD: PRESUPUESTO PERSONAL"}
            </span>
            <button
              type="button"
              className="btn-cambiar-modo"
              onClick={() => setModalidad(null)}
            >
              Cambiar modalidad
            </button>
          </div>
          <h1 className="titulo-app">Presupuesto</h1>
          <p className="subtitulo-app">
            {esFamiliar
              ? "Sistema Experto para la Planificación y Control Financiero del Hogar"
              : "Sistema Experto para la Planificación y Control Financiero Individual"}
          </p>
        </div>
      </header>

      <div className="grid-personal">
        <form className="tarjeta-formulario" onSubmit={manejarEnvio}>
          <h2 className="titulo-seccion">
            {esFamiliar
              ? "Captura de Datos Financieros del Hogar"
              : "Captura de Datos Financieros Personales"}
          </h2>

          {esFamiliar && (
            <>
              <div className="grupo-campo">
                <label htmlFor="NumIntegrantes">
                  1. ¿Cuántas personas integran el hogar?
                </label>
                <input
                  id="NumIntegrantes"
                  type="text"
                  inputMode="numeric"
                  name="NumIntegrantes"
                  value={datosFormulario.NumIntegrantes}
                  onChange={manejarEntero}
                  onKeyDown={(e) => bloquearNoNumericos(e, false)}
                  placeholder="Ej. 4"
                  required
                />
              </div>

              <div className="grupo-campo">
                <label htmlFor="NumDependientes">
                  2. ¿Cuántas dependen económicamente del ingreso del hogar (hijos, adultos mayores, etc.)?
                </label>
                <input
                  id="NumDependientes"
                  type="text"
                  inputMode="numeric"
                  name="NumDependientes"
                  value={datosFormulario.NumDependientes}
                  onChange={manejarEntero}
                  onKeyDown={(e) => bloquearNoNumericos(e, false)}
                  placeholder="Ej. 2"
                  required
                />
              </div>
            </>
          )}

          <div className="grupo-campo">
            <label htmlFor="IngresoTotal">
              {esFamiliar
                ? "3. ¿Cuál es el ingreso neto mensual TOTAL del hogar? ($)"
                : "1. ¿Cuál es tu ingreso neto mensual? ($)"}
            </label>
            <input
              id="IngresoTotal"
              type="text"
              inputMode="decimal"
              name="IngresoTotal"
              value={datosFormulario.IngresoTotal}
              onChange={manejarNumero}
              onKeyDown={(e) => bloquearNoNumericos(e, true)}
              placeholder="0.00"
              required
            />
          </div>

          <div className="grupo-campo">
            <label htmlFor="GastoFijo">
              {esFamiliar
                ? "4. ¿Cuánto gasta el hogar al mes en gastos fijos (renta, servicios, despensa, colegiaturas, transporte)? ($)"
                : "2. ¿Cuánto gastas al mes en gastos fijos (renta, servicios, despensa, transporte)? ($)"}
            </label>
            <input
              id="GastoFijo"
              type="text"
              inputMode="decimal"
              name="GastoFijo"
              value={datosFormulario.GastoFijo}
              onChange={manejarNumero}
              onKeyDown={(e) => bloquearNoNumericos(e, true)}
              placeholder="0.00"
              required
            />
          </div>

          <div className="grupo-campo">
            <label htmlFor="Gasto_Variable">
              {esFamiliar
                ? "5. ¿Cuánto gasta el hogar al mes en gastos variables (salidas, ocio, restaurantes, compras, suscripciones)? ($)"
                : "3. ¿Cuánto gastas al mes en gastos variables (salidas, ocio, compras, suscripciones)? ($)"}
            </label>
            <input
              id="Gasto_Variable"
              type="text"
              inputMode="decimal"
              name="Gasto_Variable"
              value={datosFormulario.Gasto_Variable}
              onChange={manejarNumero}
              onKeyDown={(e) => bloquearNoNumericos(e, true)}
              placeholder="0.00"
              required
            />
          </div>

          <div className="separador-form"></div>

          <div className="grupo-pregunta-booleana">
            <span className="etiqueta-pregunta">
              {esFamiliar
                ? "6. ¿Actualmente el hogar tiene deudas que esté pagando?"
                : "4. ¿Actualmente tienes deudas que estés pagando?"}
            </span>
            <div className="selector-si-no">
              <button
                type="button"
                className={`btn-opcion ${datosFormulario.Tiene_Deudas === true ? "activo" : ""}`}
                onClick={() => manejarBooleano("Tiene_Deudas", true)}
              >
                Sí
              </button>
              <button
                type="button"
                className={`btn-opcion ${datosFormulario.Tiene_Deudas === false ? "activo" : ""}`}
                onClick={() => manejarBooleano("Tiene_Deudas", false)}
              >
                No
              </button>
            </div>
          </div>

          {datosFormulario.Tiene_Deudas === true && (
            <div className="bloque-condicional">
              <div className="grupo-campo">
                <label htmlFor="Pago_Deudas">
                  {esFamiliar
                    ? "¿Cuánto pagan al mes de deudas (tarjetas, préstamos, crédito automotriz o hipotecario)? ($)"
                    : "¿Cuánto pagas al mes de deudas (tarjetas, préstamos, crédito automotriz o hipotecario)? ($)"}
                </label>
                <input
                  id="Pago_Deudas"
                  type="text"
                  inputMode="decimal"
                  name="Pago_Deudas"
                  value={datosFormulario.Pago_Deudas}
                  onChange={manejarNumero}
                  onKeyDown={(e) => bloquearNoNumericos(e, true)}
                  placeholder="0.00"
                  required
                />
              </div>

              <div className="grupo-pregunta-booleana">
                <span className="etiqueta-pregunta">
                  {esFamiliar
                    ? "¿Adquirieron deuda nueva este mes?"
                    : "¿Adquiriste deuda nueva este mes?"}
                </span>
                <div className="selector-si-no">
                  <button
                    type="button"
                    className={`btn-opcion ${datosFormulario.Adquiere_Deuda === true ? "activo" : ""}`}
                    onClick={() => manejarBooleano("Adquiere_Deuda", true)}
                  >
                    Sí
                  </button>
                  <button
                    type="button"
                    className={`btn-opcion ${datosFormulario.Adquiere_Deuda === false ? "activo" : ""}`}
                    onClick={() => manejarBooleano("Adquiere_Deuda", false)}
                  >
                    No
                  </button>
                </div>
              </div>

              {datosFormulario.Adquiere_Deuda === true && (
                <div className="subbloque-condicional">
                  <div className="grupo-pregunta-booleana">
                    <span className="etiqueta-pregunta">
                      {esFamiliar
                        ? "¿Usaron esa deuda para pagar gastos corrientes/diarios?"
                        : "¿Usaste esa deuda para pagar gastos corrientes/diarios?"}
                    </span>
                    <div className="selector-si-no">
                      <button
                        type="button"
                        className={`btn-opcion ${datosFormulario.Destino_Gasto_Corriente === true ? "activo" : ""}`}
                        onClick={() => manejarBooleano("Destino_Gasto_Corriente", true)}
                      >
                        Sí
                      </button>
                      <button
                        type="button"
                        className={`btn-opcion ${datosFormulario.Destino_Gasto_Corriente === false ? "activo" : ""}`}
                        onClick={() => manejarBooleano("Destino_Gasto_Corriente", false)}
                      >
                        No
                      </button>
                    </div>
                  </div>

                  <div className="grupo-pregunta-booleana sin-margen-inferior">
                    <span className="etiqueta-pregunta">
                      ¿Esa deuda fue para una inversión productiva?
                    </span>
                    <div className="selector-si-no">
                      <button
                        type="button"
                        className={`btn-opcion ${datosFormulario.Es_Inversion === true ? "activo" : ""}`}
                        onClick={() => manejarBooleano("Es_Inversion", true)}
                      >
                        Sí
                      </button>
                      <button
                        type="button"
                        className={`btn-opcion ${datosFormulario.Es_Inversion === false ? "activo" : ""}`}
                        onClick={() => manejarBooleano("Es_Inversion", false)}
                      >
                        No
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="separador-form"></div>

          <div className="grupo-campo">
            <label htmlFor="Ahorro_Actual">
              {esFamiliar
                ? "7. ¿Cuánto tiene ahorrado el hogar actualmente para emergencias (cuenta de ahorro, efectivo disponible)? ($)"
                : "5. ¿Cuánto tienes ahorrado actualmente para emergencias (cuenta de ahorro, efectivo disponible)? ($)"}
            </label>
            <input
              id="Ahorro_Actual"
              type="text"
              inputMode="decimal"
              name="Ahorro_Actual"
              value={datosFormulario.Ahorro_Actual}
              onChange={manejarNumero}
              onKeyDown={(e) => bloquearNoNumericos(e, true)}
              placeholder="0.00"
              required
            />
          </div>

          <button type="submit" className="btn-evaluar margen-superior-btn" disabled={cargando}>
            {cargando
              ? "Evaluando en Python..."
              : esFamiliar
                ? "Evaluar Presupuesto Familiar"
                : "Evaluar Presupuesto Personal"}
          </button>

          {errorServidor && (
            <p className="mensaje-error-conexion">{errorServidor}</p>
          )}
        </form>

        <section className="panel-diagnostico">
          {!diagnostico ? (
            <div className="tarjeta-cristal estado-espera">
              <span className="etiqueta-estado-espera">MOTOR DE INFERENCIA PYTHON</span>
              <h3>{esFamiliar ? "Diagnóstico Financiero del Hogar" : "Diagnóstico Financiero"}</h3>
              <p>
                Complete el cuestionario financiero de la izquierda y presione{" "}
                <strong>{esFamiliar ? "Evaluar Presupuesto Familiar" : "Evaluar Presupuesto Personal"}</strong>{" "}
                para enviar los datos al motor de Python y recibir el dictamen.
              </p>
            </div>
          ) : (
            <div className="contenedor-diagnostico">
              <div className={`tarjeta-cristal tarjeta-riesgo-${diagnostico.nivel_visual}`}>
                <div className="cabecera-riesgo">
                  <span className="subtitulo-riesgo">
                    {diagnostico.mt.Perfil === "Familiar"
                      ? `HOGAR (${diagnostico.mt.NumIntegrantes} INTEGRANTES · ${diagnostico.mt.NumDependientes} DEPENDIENTES)`
                      : "DIAGNÓSTICO DE RIESGO"}
                  </span>
                  <span className="badge-reglas">
                    {diagnostico.reglas_activadas.length > 0
                      ? `Reglas: ${diagnostico.reglas_activadas.join(", ")}`
                      : "Flujo normal"}
                  </span>
                </div>
                <h2 className="titulo-riesgo">Riesgo {diagnostico.diagnostico_riesgo}</h2>

                <div className="fila-balance">
                  <span>Balance Mensual:</span>
                  <strong className={diagnostico.mt.Estado_Deficit ? "valor-negativo" : "valor-positivo"}>
                    {diagnostico.mt.Estado_Deficit
                      ? `-$${formatoMoneda(Math.abs(diagnostico.mt.BalanceMensual))} (DÉFICIT)`
                      : `+$${formatoMoneda(diagnostico.mt.BalanceMensual)} (SUPERÁVIT)`}
                  </strong>
                </div>
              </div>

              <div className="tarjeta-cristal">
                <h3 className="titulo-bloque-diag">
                  {diagnostico.mt.Perfil === "Familiar"
                    ? "Distribución del Ingreso del Hogar"
                    : "Distribución del Ingreso"}
                </h3>
                <div className="grid-porcentajes">
                  <div className="item-porcentaje">
                    <span>Gastos Fijos</span>
                    <strong>${formatoMoneda(diagnostico.mt.GastoFijo)}</strong>
                    <small>{diagnostico.mt.Pct_Fijo.toFixed(1)}% del ingreso</small>
                  </div>
                  <div className="item-porcentaje">
                    <span>Gastos Variables</span>
                    <strong>${formatoMoneda(diagnostico.mt.Gasto_Variable)}</strong>
                    <small>{diagnostico.mt.Pct_Variable.toFixed(1)}% (tope 30%)</small>
                  </div>
                  <div className="item-porcentaje">
                    <span>Pago de Deudas</span>
                    <strong>${formatoMoneda(diagnostico.mt.Pago_Deudas)}</strong>
                    <small>{diagnostico.mt.Pct_Deuda.toFixed(1)}% (tope 40%)</small>
                  </div>
                  <div className="item-porcentaje">
                    <span>Gasto Operativo / Total</span>
                    <strong>{diagnostico.mt.Pct_Operativo.toFixed(1)}% / {diagnostico.mt.Pct_Gasto_Total.toFixed(1)}%</strong>
                    <small>Límite op. 80%</small>
                  </div>
                  <div className="item-porcentaje" style={{ gridColumn: "1 / -1" }}>
                    <span>Fondo de Emergencia Actual</span>
                    <strong>${formatoMoneda(diagnostico.mt.Ahorro_Actual)}</strong>
                    <small>
                      Cubre {diagnostico.mt.Meses_Cubiertos.toFixed(1)} meses de gastos fijos (mínimo 3 meses)
                    </small>
                  </div>
                </div>
              </div>

              <div className="tarjeta-cristal">
                <h3 className="titulo-bloque-diag">Alertas Disparadas por Umbral</h3>
                {diagnostico.alertas.length === 0 ? (
                  <p className="mensaje-ok">
                    Sin alertas de porcentaje excedido. Todos los indicadores se encuentran dentro de los límites establecidos.
                  </p>
                ) : (
                  <ul className="lista-alertas">
                    {diagnostico.alertas.map((alerta, idx) => (
                      <li key={idx}>{alerta}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="tarjeta-cristal">
                <h3 className="titulo-bloque-diag">Acciones y Recomendaciones</h3>
                <ul className="lista-recomendaciones-diag">
                  {diagnostico.recomendaciones.map((rec, idx) => (
                    <li key={idx}>{rec}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}