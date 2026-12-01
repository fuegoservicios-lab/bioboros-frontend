// [P1-PLAN-LOTE-1207 · 2026-11-28] Base de alimentos, F3: los nombres del panel ampliado.
//
// Las filas del panel ampliado las manda el servidor (`micros_coverage.panel`) con el nombre en español del registro
// `nutrient` (`name_es`), y la app lo traduce con `t(p.label)` (microsShared.filasMicros). Como la clave no es un
// literal en ese `t()`, cada nombre posible se DECLARA aquí con `i18nKey`: sin esto el validador de catálogos daría
// por huérfanas sus traducciones. Están TODOS los candidatos del registro, no solo los que hoy superan el umbral de
// cobertura: si el umbral baja, el nombre nuevo ya llega traducido.
//
// Lo vigila backend/tests/test_p1_plan_lote_1207_base_alimentos_f3_f5.py: todo `name_es` candidato de las migraciones
// del registro está en esta lista. Si añades un nutriente al registro, añade aquí su nombre y sus 4 traducciones.
import { i18nKey } from '../../i18n';

export const NOMBRES_DEL_REGISTRO = [
    i18nKey('Azúcares totales'), i18nKey('Agua'), i18nKey('Alcohol'), i18nKey('Cafeína'), i18nKey('Teobromina'),
    i18nKey('Fósforo'), i18nKey('Cobre'), i18nKey('Manganeso'),
    i18nKey('Tiamina (B1)'), i18nKey('Riboflavina (B2)'), i18nKey('Niacina (B3)'), i18nKey('Ácido pantoténico (B5)'),
    i18nKey('Colina'),
    i18nKey('Betacaroteno'), i18nKey('Alfacaroteno'), i18nKey('Betacriptoxantina'), i18nKey('Licopeno'),
    i18nKey('Luteína + zeaxantina'),
    i18nKey('Colesterol'), i18nKey('Grasa saturada'), i18nKey('Grasa monoinsaturada'), i18nKey('Grasa poliinsaturada'),
    i18nKey('Grasas trans'),
    i18nKey('Omega-6 linoleico (18:2 n-6)'), i18nKey('Omega-3 EPA (20:5 n-3)'), i18nKey('Omega-3 DPA (22:5 n-3)'),
    i18nKey('Omega-3 DHA (22:6 n-3)'),
    i18nKey('AG saturado 4:0'), i18nKey('AG saturado 6:0'), i18nKey('AG saturado 8:0'), i18nKey('AG saturado 10:0'),
    i18nKey('AG saturado 12:0 (láurico)'), i18nKey('AG saturado 14:0 (mirístico)'), i18nKey('AG saturado 16:0 (palmítico)'),
    i18nKey('AG saturado 18:0 (esteárico)'), i18nKey('AG saturado 15:0'), i18nKey('AG saturado 17:0'),
    i18nKey('AG saturado 20:0'),
    i18nKey('AG monoinsaturado 16:1'), i18nKey('AG monoinsaturado 18:1 (oleico)'), i18nKey('AG monoinsaturado 20:1'),
    i18nKey('AG monoinsaturado 22:1'), i18nKey('AG monoinsaturado 14:1'), i18nKey('AG monoinsaturado 17:1'),
    i18nKey('AG poliinsaturado 18:2'), i18nKey('AG poliinsaturado 18:3'), i18nKey('AG poliinsaturado 18:4'),
    i18nKey('AG poliinsaturado 20:4'), i18nKey('AG poliinsaturado 20:2 n-6'),
    i18nKey('Triptófano'), i18nKey('Treonina'), i18nKey('Isoleucina'), i18nKey('Leucina'), i18nKey('Lisina'),
    i18nKey('Metionina'), i18nKey('Cistina'), i18nKey('Fenilalanina'), i18nKey('Tirosina'), i18nKey('Valina'),
    i18nKey('Arginina'), i18nKey('Histidina'), i18nKey('Alanina'), i18nKey('Ácido aspártico'), i18nKey('Ácido glutámico'),
    i18nKey('Glicina'), i18nKey('Prolina'), i18nKey('Serina'),
    i18nKey('Almidón'), i18nKey('Sacarosa'), i18nKey('Glucosa'), i18nKey('Fructosa'), i18nKey('Lactosa'), i18nKey('Maltosa'),
];

// [P1-PLAN-LOTE-1209 · F4] El panel por condición llega del servidor en español (`nutrient_derivatives.PANELES`): el nombre
// de cada condición y el motivo. Se traducen con `t(c.label)` y `t(c.motivo, …)` en DerivadosNutricion.ParaTi.
export const TEXTOS_PANEL_POR_CONDICION = [
    i18nKey('Enfermedad renal'), i18nKey('Embarazo o lactancia'), i18nKey('Cirugía bariátrica'), i18nKey('Anemia'),
    i18nKey('Alimentación vegana'),
    i18nKey('Lo ves primero porque en tu perfil indicaste: {condicion}. Es una guía, no un diagnóstico: tus metas las define tu profesional de salud.'),
];
