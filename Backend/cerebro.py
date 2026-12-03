from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="Presupuesto - Motor Experto")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==============================================================================
# 1. BASE DE CONOCIMIENTO: HECHOS DEL EXPERTO
# ==============================================================================
hechos = {
    "Limite_Gasto_Operativo": 0.80,
    "Limite_Deuda_Riesgo": 0.40,
    "Meses_Fondo_Emergencia": (3, 4),
    "Gasto_Riesgo_Bajo": 0.50,
    "Deuda_Riesgo_Bajo": 0.30,
    "Corte_Variable_Mensual": 0.10,
    "Distribucion_Estandar": {
        "necesidades": 0.50,
        "variables": 0.30,
        "ahorro_deuda": 0.20
    },
    "Prioridad1_Superavit": "Deuda",
    "Prioridad2_Superavit": "Inversion",
    "Estrategia_Reestructuracion": "Tasa_Baja"
}

PERSONAL = "Personal"
FAMILIAR = "Familiar"

def t(mt, personal, familiar):
    return personal if mt.get("Perfil", PERSONAL) == PERSONAL else familiar

# ==============================================================================
# 2. BASE DE CONOCIMIENTO: REGLAS DE PRODUCCIÓN (R1 - R9)
# ==============================================================================
def regla_1(mt):
    if mt["GastoTotal"] > mt["IngresoTotal"]:
        pct = mt["Pct_Gasto_Total"]
        return {
            "id": "R1",
            "riesgo": "Alto",
            "alerta": t(
                mt,
                f"ALERTA ROJA (Insolvencia): Tus gastos totales ({pct:.1f}%) superan el 100% de tus ingresos.",
                f"ALERTA ROJA (Insolvencia): Los gastos totales del hogar ({pct:.1f}%) superan el 100% del ingreso del hogar."
            )
        }
    return None

def regla_2(mt):
    if mt["Adquiere_Deuda"] and mt["Destino_Gasto_Corriente"] and not mt["Es_Inversion"]:
        return {
            "id": "R2",
            "riesgo": "Alto",
            "alerta": t(
                mt,
                "ALERTA ROJA (Endeudamiento tóxico): Estás usando deuda no productiva para cubrir gastos diarios.",
                "ALERTA ROJA (Endeudamiento tóxico): El hogar está usando deuda no productiva para cubrir gastos diarios."
            )
        }
    return None

def regla_3(mt):
    limite_pct = hechos["Limite_Deuda_Riesgo"] * 100
    if mt["Pago_Deudas"] > (mt["IngresoTotal"] * hechos["Limite_Deuda_Riesgo"]):
        pct = mt["Pct_Deuda"]
        return {
            "id": "R3",
            "riesgo": "Alto",
            "alerta": t(
                mt,
                f"ALERTA DE DEUDA: El pago de deudas absorbe el {pct:.1f}% de tu ingreso (límite máximo: {limite_pct:.0f}%).",
                f"ALERTA DE DEUDA: El pago de deudas absorbe el {pct:.1f}% del ingreso del hogar (límite máximo: {limite_pct:.0f}%)."
            ),
            "recomendacion": f"Reestructurar deuda mediante consolidación a {hechos['Estrategia_Reestructuracion']}."
        }
    return None

def regla_4(mt):
    if (mt["GastoTotal"] <= mt["IngresoTotal"] * hechos["Gasto_Riesgo_Bajo"] and
        mt["Pago_Deudas"] <= mt["IngresoTotal"] * hechos["Deuda_Riesgo_Bajo"]):
        fondo_min = mt["GastoFijo"] * hechos["Meses_Fondo_Emergencia"][0]
        fondo_max = mt["GastoFijo"] * hechos["Meses_Fondo_Emergencia"][1]
        return {
            "id": "R4",
            "riesgo": "Bajo",
            "recomendacion": t(
                mt,
                f"Finanzas saludables (Gasto: {mt['Pct_Gasto_Total']:.1f}%, Deuda: {mt['Pct_Deuda']:.1f}%). "
                f"Mantén un fondo de emergencia de ${fondo_min:,.2f} a ${fondo_max:,.2f} (3-4 meses de gastos fijos).",
                f"Finanzas del hogar saludables (Gasto: {mt['Pct_Gasto_Total']:.1f}%, Deuda: {mt['Pct_Deuda']:.1f}%). "
                f"Mantengan un fondo de emergencia de ${fondo_min:,.2f} a ${fondo_max:,.2f} (3-4 meses de gastos fijos)."
            )
        }
    return None

def regla_5(mt):
    if mt.get("Riesgo_Alto") and mt.get("Estado_Deficit"):
        recorte = int(hechos["Corte_Variable_Mensual"] * 100)
        return {
            "id": "R5",
            "recomendacion": (
                f"Plan de choque por déficit (-${abs(mt['BalanceMensual']):,.2f}): "
                f"1) Recortar gastos variables {recorte}%, 2) Optimizar gastos fijos, 3) Reestructurar deuda."
            )
        }
    return None

def regla_6(mt):
    if mt.get("Estado_Superavit") and mt.get("Tiene_Deudas"):
        return {
            "id": "R6",
            "recomendacion": t(
                mt,
                f"Tienes un sobrante de ${mt['BalanceMensual']:,.2f}. Destínalo en este orden: "
                f"1) {hechos['Prioridad1_Superavit']}, 2) {hechos['Prioridad2_Superavit']}, 3) Ahorro.",
                f"El hogar tiene un sobrante de ${mt['BalanceMensual']:,.2f}. Destínenlo en este orden: "
                f"1) {hechos['Prioridad1_Superavit']}, 2) {hechos['Prioridad2_Superavit']}, 3) Ahorro."
            )
        }
    return None

def regla_7(mt):
    tope_var = hechos["Distribucion_Estandar"]["variables"]
    if mt["Gasto_Variable"] > (mt["IngresoTotal"] * tope_var):
        pct = mt["Pct_Variable"]
        recorte = int(hechos["Corte_Variable_Mensual"] * 100)
        ahorro_estimado = mt["Gasto_Variable"] * hechos["Corte_Variable_Mensual"]
        return {
            "id": "R7",
            "riesgo": "Medio",
            "alerta": t(
                mt,
                f"ALERTA DE GASTO VARIABLE: Tus gastos variables representan el {pct:.1f}% de tu ingreso (tope recomendado: {tope_var*100:.0f}%).",
                f"ALERTA DE GASTO VARIABLE: Los gastos variables del hogar representan el {pct:.1f}% del ingreso del hogar (tope recomendado: {tope_var*100:.0f}%)."
            ),
            "recomendacion": t(
                mt,
                f"Aplicar recorte gradual del {recorte}% mensual a gastos variables (ahorrarías ${ahorro_estimado:,.2f}/mes).",
                f"Aplicar recorte gradual del {recorte}% mensual a gastos variables (ahorrarían ${ahorro_estimado:,.2f}/mes)."
            )
        }
    return None

def regla_8(mt):
    gasto_operativo = mt["GastoFijo"] + mt["Gasto_Variable"]
    limite_op = hechos["Limite_Gasto_Operativo"]
    if mt["IngresoTotal"] > 0 and gasto_operativo > (mt["IngresoTotal"] * limite_op):
        pct = mt["Pct_Operativo"]
        return {
            "id": "R8",
            "riesgo": "Medio",
            "alerta": t(
                mt,
                f"ALERTA OPERATIVA: Tus gastos fijos + variables suman el {pct:.1f}% de tu ingreso (límite prudencial: {limite_op*100:.0f}%).",
                f"ALERTA OPERATIVA: Los gastos fijos + variables del hogar suman el {pct:.1f}% del ingreso del hogar (límite prudencial: {limite_op*100:.0f}%)."
            ),
            "recomendacion": t(
                mt,
                "Ajustar gastos fijos o reducir estilo de vida antes de adquirir nuevos compromisos.",
                "Ajustar gastos fijos o reducir el estilo de vida del hogar antes de adquirir nuevos compromisos."
            )
        }
    return None

def regla_9(mt):
    meses_min, meses_max = hechos["Meses_Fondo_Emergencia"]
    fondo_min = mt["GastoFijo"] * meses_min
    fondo_max = mt["GastoFijo"] * meses_max
    ahorro = mt["Ahorro_Actual"]
    if ahorro < fondo_min:
        faltante = fondo_min - ahorro
        meses = mt["Meses_Cubiertos"]
        return {
            "id": "R9",
            "riesgo": "Medio",
            "alerta": t(
                mt,
                f"ALERTA PREVENTIVA (Fondo de emergencia): Tu ahorro (${ahorro:,.2f}) cubre {meses:.1f} meses de gastos fijos (mínimo recomendado: {meses_min}).",
                f"ALERTA PREVENTIVA (Fondo de emergencia): El ahorro del hogar (${ahorro:,.2f}) cubre {meses:.1f} meses de gastos fijos (mínimo recomendado: {meses_min})."
            ),
            "recomendacion": t(
                mt,
                f"Construir un fondo de emergencia de {meses_min} a {meses_max} meses de gastos fijos "
                f"(${fondo_min:,.2f} a ${fondo_max:,.2f}); te faltan ${faltante:,.2f} para el mínimo.",
                f"Construir un fondo de emergencia de {meses_min} a {meses_max} meses de gastos fijos "
                f"(${fondo_min:,.2f} a ${fondo_max:,.2f}); al hogar le faltan ${faltante:,.2f} para el mínimo."
            )
        }
    return None

# ==============================================================================
# 3. MOTOR DE INFERENCIA (ESTRICTAMENTE 3 NIVELES: Alto, Medio, Bajo)
# ==============================================================================
class MotorInferencia:
    def __init__(self):
        self.reglas = [regla_1, regla_2, regla_3, regla_4, regla_7, regla_8, regla_9, regla_6, regla_5]
        self.jerarquia_riesgo = {"Sin clasificar": 0, "Bajo": 1, "Medio": 2, "Alto": 3}

    def preparar_memoria_trabajo(self, datos_usuario):
        mt = datos_usuario.copy()
        mt.setdefault("Perfil", PERSONAL)
        mt.setdefault("NumIntegrantes", 1)
        mt.setdefault("NumDependientes", 0)
        mt.setdefault("Ahorro_Actual", 0.0)

        ingreso = mt["IngresoTotal"]
        fijos = mt["GastoFijo"]
        variables = mt["Gasto_Variable"]
        deudas = mt["Pago_Deudas"]

        gasto_total = fijos + variables + deudas
        gasto_operativo = fijos + variables

        mt["GastoTotal"] = gasto_total
        mt["BalanceMensual"] = ingreso - gasto_total
        mt["Estado_Deficit"] = gasto_total > ingreso
        mt["Estado_Superavit"] = ingreso > gasto_total
        mt["Riesgo_Alto"] = False

        mt["Pct_Fijo"] = (fijos / ingreso * 100) if ingreso > 0 else 0
        mt["Pct_Variable"] = (variables / ingreso * 100) if ingreso > 0 else 0
        mt["Pct_Operativo"] = (gasto_operativo / ingreso * 100) if ingreso > 0 else 0
        mt["Pct_Deuda"] = (deudas / ingreso * 100) if ingreso > 0 else 0
        mt["Pct_Gasto_Total"] = (gasto_total / ingreso * 100) if ingreso > 0 else 0
        mt["Meses_Cubiertos"] = (mt["Ahorro_Actual"] / fijos) if fijos > 0 else 0

        return mt

    def inferir(self, datos_usuario):
        mt = self.preparar_memoria_trabajo(datos_usuario)
        reglas_activadas = []
        alertas = []
        recomendaciones = []
        riesgo_final = "Sin clasificar"

        for regla in self.reglas:
            resultado = regla(mt)
            if resultado is not None:
                reglas_activadas.append(resultado["id"])

                if "alerta" in resultado:
                    alertas.append(f"[{resultado['id']}] {resultado['alerta']}")
                if "recomendacion" in resultado:
                    recomendaciones.append(f"[{resultado['id']}] {resultado['recomendacion']}")

                if "riesgo" in resultado:
                    riesgo_detectado = resultado["riesgo"]
                    if self.jerarquia_riesgo[riesgo_detectado] > self.jerarquia_riesgo[riesgo_final]:
                        riesgo_final = riesgo_detectado
                    if riesgo_final == "Alto":
                        mt["Riesgo_Alto"] = True

        if riesgo_final == "Sin clasificar":
            riesgo_final = "Bajo"
            if not [r for r in recomendaciones if not r.startswith("[R9]")]:
                recomendaciones.append(
                    t(
                        mt,
                        "[Sistema] Tus gastos operativos están debajo del 80% y tus deudas debajo del 40%. "
                        "Intenta acercar tu gasto total al 50% para optimizar aún más tu margen de ahorro.",
                        "[Sistema] Los gastos operativos del hogar están debajo del 80% y sus deudas debajo del 40%. "
                        "Intenten acercar el gasto total al 50% para optimizar aún más el margen de ahorro."
                    )
                )

        nivel_visual = riesgo_final.lower()

        return {
            "mt": mt,
            "diagnostico_riesgo": riesgo_final,
            "nivel_visual": nivel_visual,
            "reglas_activadas": reglas_activadas,
            "alertas": alertas,
            "recomendaciones": recomendaciones
        }

# ==============================================================================
# 4. ENDPOINTS API PARA CONECTAR CON REACT
# ==============================================================================
class DatosPresupuesto(BaseModel):
    Perfil: str = PERSONAL
    NumIntegrantes: int = 1
    NumDependientes: int = 0
    IngresoTotal: float
    GastoFijo: float
    Gasto_Variable: float
    Tiene_Deudas: bool
    Pago_Deudas: float = 0.0
    Ahorro_Actual: float = 0.0
    Adquiere_Deuda: bool = False
    Destino_Gasto_Corriente: bool = False
    Es_Inversion: bool = False

motor = MotorInferencia()

@app.post("/api/evaluar-personal")
def evaluar_presupuesto_personal(datos: DatosPresupuesto):
    payload = datos.model_dump()
    payload["Perfil"] = PERSONAL
    return motor.inferir(payload)

@app.post("/api/evaluar-familiar")
def evaluar_presupuesto_familiar(datos: DatosPresupuesto):
    payload = datos.model_dump()
    payload["Perfil"] = FAMILIAR
    return motor.inferir(payload)