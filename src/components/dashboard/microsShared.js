// [P1-PLAN-LOTE-105 · 2026-09-18] Lo que comparten la tarjeta de hoy y el diario de días anteriores sobre los micros,
// fuera de `MicrosList.jsx` porque no son componentes (react-refresh solo recarga en caliente ficheros de componentes).
import { formatNumber, useT, useTn } from '../../i18n';

/** mg/mcg enteros; gramos y valores pequeños con un decimal (la tarjeta, el diario y lo que se comparte). */
export const formatoMicro = (v, unit) => {
    const n = cantidadMicro(v);
    if (n === null) return '—';
    if (n > 0 && n < 1) return formatNumber(Math.round(n * 1000) / 1000);
    if (unit === 'g' || n < 10) return formatNumber(Math.round(n * 10) / 10);
    return formatNumber(Math.round(n));
};

// [P1-PLAN-LOTE-1207 · F3] El panel AMPLIADO (fósforo, cobre, tiamina, grasas…) no es una lista fija: lo decide el
// servidor con el registro `nutrient` y la cobertura del catálogo, y viaja en `micros_coverage.panel` (el resumen del
// día) o en `micronutrient_report.extended.panel` (el plan). Se recuerda aquí el último que llegó: lo usan las filas
// de la tarjeta, el recálculo optimista (`resumirMicros`) y el diario de días anteriores. Vacío = las 17 de siempre.
const GRUPOS_VALIDOS = new Set(['vitaminas', 'minerales', 'grasas', 'aminoacidos', 'otros']);
let panelAmpliado = [];

/** Guarda el panel que mandó el servidor (ignora lo malformado). Devuelve el vigente. */
export const recordarPanel = (panel) => {
    if (Array.isArray(panel) && panel.length) {
        const limpio = panel.filter((p) => p && typeof p.key === 'string' && typeof p.label === 'string' && typeof p.unit === 'string')
            .map((p) => ({ key: p.key, label: p.label, unit: p.unit, group: GRUPOS_VALIDOS.has(p.group) ? p.group : 'otros' }));
        if (limpio.length) panelAmpliado = limpio;
    }
    return panelAmpliado;
};

export const panelVigente = () => panelAmpliado;

/** Grupo de pantalla de las 17 de siempre (las ampliadas traen el suyo del registro). */
const MINERALES_BASE = new Set(['sodium_mg', 'potassium_mg', 'calcium_mg', 'iron_mg', 'magnesium_mg', 'zinc_mg', 'selenium_mcg', 'iodine_mcg']);
export const grupoDeFila = (f) => f.group || (f.key === 'fiber_g' ? 'otros' : MINERALES_BASE.has(f.key) ? 'minerales' : 'vitaminas');

/** The 17 daily indicators in the same order as backend diary_nutrients.NUTRIENTS, + el panel ampliado vigente.
 *  Función, no constante: un t() en ámbito de módulo se congela en español.
 *  `ampliados: false` = solo las 17 (lo que se comparte como texto: 49 renglones serían ruido). */
export const filasMicros = (t, { ampliados = true, soloAmpliados = false } = {}) => {
    const extra = ampliados || soloAmpliados ? panelAmpliado.map((p) => ({ key: p.key, label: t(p.label), unit: p.unit, group: p.group, ampliado: true })) : [];
    const filas = soloAmpliados ? extra : [...filasBase(t), ...extra];
    // [P1-PLAN-LOTE-1209 · F4] Lo que importa para la condición declarada sale primero (en el orden del panel por
    // condición); el resto conserva el suyo. Sin condiciones, el orden de siempre.
    const prioridad = clavesPrioritarias();
    if (!prioridad.length) return filas;
    const pos = (f) => { const i = prioridad.indexOf(f.key); return i === -1 ? prioridad.length : i; };
    return filas.map((f, i) => [f, i]).sort((a, b) => pos(a[0]) - pos(b[0]) || a[1] - b[1]).map(([f]) => f);
};

// [P1-PLAN-LOTE-1209 · F4] El panel POR CONDICIÓN (renal, embarazo o lactancia, bariátrica, anemia, vegana) lo decide el
// servidor con el perfil (`/api/nutrition/targets` → `condition_panel`, o `micronutrient_report.condition_panel` en el
// plan) y se recuerda aquí como el panel ampliado. Ordena; no cambia metas ni es un diagnóstico.
let condiciones = [];
export const recordarCondiciones = (panel) => {
    if (Array.isArray(panel)) {
        condiciones = panel.filter((c) => c && typeof c.id === 'string' && typeof c.label === 'string' && Array.isArray(c.claves))
            .map((c) => ({ id: c.id, label: c.label, claves: c.claves.filter((k) => typeof k === 'string'),
                derivados: Array.isArray(c.derivados) ? c.derivados.filter((k) => typeof k === 'string') : [],
                proteina: c.proteina === true, motivo: typeof c.motivo === 'string' ? c.motivo : '' }));
    }
    return condiciones;
};
export const condicionesVigentes = () => condiciones;
const clavesPrioritarias = () => [...new Set(condiciones.flatMap((c) => c.claves))];

// [P1-PLAN-LOTE-1209 · F4] Espejo de `nutrient_derivatives` (backend, SSOT de las fórmulas): la suma de los insumos de
// cada comida y los derivados del día. Los números de referencia los vigila un test contra el backend.
/** FAO/OMS/UNU 2007 (WHO TRS 935, tabla 23), adulto, mg de aminoácido por g de proteína. */
export const PATRON_AA_MG_POR_G = { histidina: 15, isoleucina: 30, leucina: 59, lisina: 45, azufrados: 22, aromaticos: 38, treonina: 23, triptofano: 6, valina: 39 };
const DERIVADOS_VERSION = 'f4-2026-11-28';
const estadoDe = (known, total) => (!known ? 'none' : known >= total ? 'complete' : 'partial');
const r = (x, d) => Math.round(x * 10 ** d) / 10 ** d;

/** Derivados de un conjunto de comidas (hierro hemo/no hemo, PRAL, calidad de la proteína, omega-6:omega-3, colina).
 *  `null` si ninguna trae insumos (fotos, comidas calculadas antes del lote 1209). `dias` > 1 = media diaria. */
export const resumirDerivados = (meals, dias = 1) => {
    const accs = (Array.isArray(meals) ? meals : []).map((m) => m?.micros?.derivados).filter((a) => a && typeof a === 'object');
    if (!accs.length) return null;
    const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
    const a = { total: 0, hierro: { hemo: 0, no_hemo: 0, known: 0 }, pral: { meq: 0, known: 0 }, omega: { n6: 0, n3: 0, known: 0 }, colina: { mg: 0, known: 0 },
        proteina: { total_g: 0, con_aa_g: 0, known: 0, aa: Object.fromEntries(Object.keys(PATRON_AA_MG_POR_G).map((g) => [g, 0])) } };
    accs.forEach((x) => {
        a.total += n(x.total);
        ['hierro', 'pral', 'omega', 'colina'].forEach((k) => Object.keys(a[k]).forEach((kk) => { a[k][kk] += n(x[k]?.[kk]); }));
        ['total_g', 'con_aa_g', 'known'].forEach((kk) => { a.proteina[kk] += n(x.proteina?.[kk]); });
        Object.keys(a.proteina.aa).forEach((g) => { a.proteina.aa[g] += n(x.proteina?.aa?.[g]); });
    });
    if (!a.total) return null;
    const d = Math.max(1, Math.trunc(dias) || 1);
    const tot = a.total;
    const { hierro: h, pral: pr, omega: om, colina: co, proteina: p } = a;
    const hierroTotal = h.hemo + h.no_hemo;
    const out = { version: DERIVADOS_VERSION, estimado: true,
        hierro: h.known ? { hemo_mg: r(h.hemo / d, 2), no_hemo_mg: r(h.no_hemo / d, 2), hemo_pct: hierroTotal > 0 ? r((100 * h.hemo) / hierroTotal, 1) : null, known: h.known, total: tot, status: estadoDe(h.known, tot) } : null,
        pral: pr.known ? { meq: r(pr.meq / d, 1), known: pr.known, total: tot, status: estadoDe(pr.known, tot) } : null,
        omega: om.known ? { n6_g: r(om.n6 / d, 2), n3_g: r(om.n3 / d, 3), ratio: om.n3 > 0 ? r(om.n6 / om.n3, 1) : null, known: om.known, total: tot, status: estadoDe(om.known, tot) } : null,
        proteina: null,
        colina: co.known ? { mg: r(co.mg / d, 1), known: co.known, total: tot, status: estadoDe(co.known, tot) } : null,
        comidas: { con_datos: accs.length, total: (Array.isArray(meals) ? meals : []).length } };
    if (p.known && p.con_aa_g > 0) {
        const porAa = Object.fromEntries(Object.entries(PATRON_AA_MG_POR_G).map(([g, ref]) => [g, r((1000 * p.aa[g]) / p.con_aa_g / ref, 2)]));
        const limitante = Object.keys(porAa).reduce((m, g) => (porAa[g] < porAa[m] ? g : m));
        out.proteina = { puntuacion: porAa[limitante], limitante: porAa[limitante] < 1 ? limitante : null, por_aa: porAa,
            proteina_con_datos_pct: p.total_g > 0 ? r((100 * p.con_aa_g) / p.total_g, 1) : null, known: p.known, total: tot, status: estadoDe(p.known, tot) };
    }
    return out;
};

const filasBase = (t) => [
    { key: 'fiber_g', label: t('Fibra'), unit: 'g' },
    { key: 'sodium_mg', label: t('Sodio'), unit: 'mg' },
    { key: 'potassium_mg', label: t('Potasio'), unit: 'mg' },
    { key: 'calcium_mg', label: t('Calcio'), unit: 'mg' },
    { key: 'iron_mg', label: t('Hierro'), unit: 'mg' },
    { key: 'vit_c_mg', label: t('Vitamina C'), unit: 'mg' },
    { key: 'vit_a_mcg', label: t('Vitamina A'), unit: 'mcg' },
    { key: 'vit_d_mcg', label: t('Vitamina D'), unit: 'mcg' },
    { key: 'magnesium_mg', label: t('Magnesio'), unit: 'mg' },
    { key: 'zinc_mg', label: t('Zinc'), unit: 'mg' },
    { key: 'b12_mcg', label: t('Vitamina B12'), unit: 'mcg' },
    { key: 'folate_mcg', label: t('Folato (B9)'), unit: 'mcg DFE' },
    { key: 'vit_e_mg', label: t('Vitamina E'), unit: 'mg' },
    { key: 'vit_k_mcg', label: t('Vitamina K'), unit: 'mcg' },
    { key: 'selenium_mcg', label: t('Selenio'), unit: 'mcg' },
    { key: 'vit_b6_mg', label: t('Vitamina B6'), unit: 'mg' },
    { key: 'iodine_mcg', label: t('Yodo'), unit: 'mcg' },
];

export const cantidadMicro = (value) => {
    if (!['number', 'string'].includes(typeof value) || (typeof value === 'string' && !value.trim())) return null;
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? n : null;
};

export const coberturaMicro = (key, value, coverage) => {
    const c = coverage?.by_nutrient?.[key] || coverage?.[key];
    if (cantidadMicro(value) === null) return { ...(c || {}), known: 0, total: coverage?.total || 0, status: 'none' };
    return c || { known: coverage?.con_datos || 0, total: coverage?.total || 0, status: 'partial' };
};

/** Los totales de micros de un conjunto de comidas, con la misma aritmética que `diary_micros.resumen_micros`:
 *  el cliente la necesita para recalcular sin esperar al servidor cuando borra una comida (mismo criterio que
 *  las macros en `TrackingProgress`). Ausencia por nutriente = null, cero documentado = 0. */
export const resumirMicros = (meals) => {
    const lista = Array.isArray(meals) ? meals : [];
    const keys = filasMicros((s) => s).map((f) => f.key);
    const panel = panelVigente();
    const tot = Object.fromEntries(keys.map((k) => [k, null]));
    const evidence = Object.fromEntries(keys.map((k) => [k, { known: 0, total: lista.length, complete: 0, sources: [] }]));
    let conDatos = 0;
    lista.forEach((m) => {
        const vals = m?.micros?.values;
        if (!vals || typeof vals !== 'object') return;
        if (Object.values(vals).some((v) => cantidadMicro(v) !== null)) conDatos += 1;
        keys.forEach((k) => {
            const v = cantidadMicro(vals[k]);
            if (v === null) return;
            tot[k] = (tot[k] || 0) + v;
            evidence[k].known += 1;
            (m.micros.provenance?.[k] || []).forEach((source) => {
                if (!evidence[k].sources.some((s) => JSON.stringify(s) === JSON.stringify(source))) evidence[k].sources.push(source);
            });
            if (m.micros.coverage?.[k]?.status === 'complete') evidence[k].complete += 1;
        });
    });
    const origen = origenPorNutriente(lista);
    const derivados = resumirDerivados(lista);
    return {
        micros: Object.fromEntries(keys.map((k) => [k, tot[k] === null ? null : Math.round(tot[k] * 1000) / 1000])),
        coverage: { con_datos: conDatos, total: lista.length, by_nutrient: Object.fromEntries(keys.map((k) => {
            const c = evidence[k];
            return [k, { known: c.known, total: c.total, status: !c.known ? 'none' : c.complete === c.total ? 'complete' : 'partial', sources: c.sources, ...origen[k] }];
        })), catalog_version: 'diary-micros-2026-10-10-v1', ...(panel.length ? { panel } : {}), ...(derivados ? { derivados } : {}) },
    };
};

const TOP_FUENTES = 5;
const MAX_FALTANTES = 6;

/** [MICROS-ORIGEN · 2026-11-11] Espejo de `diary_micros.origen_por_nutriente`: por nutriente, qué alimentos
 *  aportaron más (`top`), el resto agrupado (`others`) y qué comidas/alimentos no tienen dato (`missing`). */
export const origenPorNutriente = (meals) => {
    const lista = Array.isArray(meals) ? meals : [];
    const keys = filasMicros((s) => s).map((f) => f.key);
    return Object.fromEntries(keys.map((k) => {
        const aportes = [];
        const faltan = [];
        lista.forEach((m, i) => {
            const comida = String(m?.meal_name || m?.meal_type || '').trim().slice(0, 80);
            const mi = m?.micros;
            const valorComida = mi ? cantidadMicro(mi?.values?.[k]) : null;
            if (valorComida === null) { faltan.push({ meal: comida, meal_type: m?.meal_type ?? null, foods: [], whole_meal: true }); return; }
            const items = Array.isArray(mi.items) ? mi.items : [];
            if (!items.length) { aportes.push({ food: comida, meal: comida, meal_type: m?.meal_type ?? null, value: valorComida, _i: i }); return; }
            const sinDato = [];
            items.forEach((it) => {
                if (!it || typeof it !== 'object') return;
                const v = cantidadMicro(it.values?.[k]);
                if (v === null) { if (it.label) sinDato.push(String(it.label)); } else if (v > 0) aportes.push({ food: String(it.label || comida), meal: comida, meal_type: m?.meal_type ?? null, value: v, _i: i });
            });
            if (sinDato.length) faltan.push({ meal: comida, meal_type: m?.meal_type ?? null, foods: sinDato.slice(0, MAX_FALTANTES), whole_meal: false });
        });
        aportes.sort((a, b) => b.value - a.value || a._i - b._i);
        const limpio = aportes.map(({ _i, ...a }) => a);
        const resto = limpio.slice(TOP_FUENTES);
        return [k, { top: limpio.slice(0, TOP_FUENTES), others: { count: resto.length, value: Math.round(resto.reduce((s, a) => s + a.value, 0) * 1000) / 1000 }, missing: faltan.slice(0, MAX_FALTANTES) }];
    }));
};

/** Nombre legible de la fuente de composición (el catálogo guarda códigos como «usda» o «manual»). */
export const nombreFuente = (source, t) => {
    const s = String(source?.source || '').toLowerCase();
    // [P1-PLAN-LOTE-1207 · F5] el panel de un alimento PARECIDO de USDA, no del propio: se dice (BD-3)
    if (s === 'bioboros_proxy') return t('Equivalente de USDA (aproximado)');
    if (s === 'usda' || s.startsWith('usda')) return 'USDA FoodData Central';
    // [P1-PLAN-LOTE-1208] nombres propios de las fuentes que sustituyeron a LATINFOODS: no se traducen
    if (s === 'taco' || s.startsWith('taco ')) return 'TACO (NEPA/UNICAMP)';
    // [P1-PLAN-LOTE-1210] la tabla francesa que sustituyó a BEDCA en los embutidos españoles
    if (s === 'ciqual' || s.startsWith('ciqual ')) return 'Ciqual (ANSES)';
    // [P1-PLAN-LOTE-1244 · F14b] CC BY 4.0 exige nombrar al autor: Instituto Finlandés de Salud y Bienestar (THL), Fineli
    if (s === 'fineli' || s.startsWith('fineli ')) return 'Fineli (THL)';
    if (s === 'off' || s === 'open_food_facts' || s.startsWith('open food facts')) return 'Open Food Facts';
    if (s === 'manual') return t('Catálogo revisado a mano');
    if (s === 'legacy' || !s) return t('Catálogo anterior');
    if (s === 'etiqueta del producto' || s === 'food_label') return t('Etiqueta del producto');
    return String(source.source);
};

/** Fuentes agrupadas por nombre con su cantidad: «USDA FoodData Central (6) · Etiqueta del producto (1)». */
export const fuentesAgrupadas = (sources, t) => {
    const grupos = new Map();
    (Array.isArray(sources) ? sources : []).forEach((src) => {
        const nombre = nombreFuente(src, t);
        const g = grupos.get(nombre) || { nombre, n: 0, url: null };
        g.n += 1;
        if (!g.url && src?.url) g.url = src.url;
        grupos.set(nombre, g);
    });
    return [...grupos.values()].sort((a, b) => b.n - a.n);
};

/** El subtítulo honesto de la cobertura. `null` = todavía cargando. */
export const useMicrosSubtitulo = () => {
    const t = useT();
    const tn = useTn();
    return (coverage) => {
        if (!coverage) return t('Cargando registros...');
        if (coverage.total === 0) return t('Registra una comida y aquí verás sus micros.');
        if (coverage.con_datos === 0) return t('Faltan datos de micronutrientes. Añade la etiqueta del alimento en el chat.');
        return tn(coverage.con_datos, 'Con datos de {n} de {total} comidas', 'Con datos de {n} de {total} comidas', { n: coverage.con_datos, total: coverage.total });
    };
};

/** [SODIO-OCULTO · 2026-11-11] Lo que más sodio suele esconder en una receta casera —sal, cubitos de caldo, salsa
 *  de soya— no trae cantidad («Sal al gusto») o no está en el catálogo, así que queda «sin datos». No se inventa una
 *  cantidad ni se suma al total: se muestra una REFERENCIA junto al renglón para que se vea que ahí puede estar el
 *  sodio que falta. Valores: sal de mesa ≈ 2,300 mg por cucharadita (AHA / UF-IFAS); cubito de caldo ≈ 700–1,200 mg
 *  según la marca (USDA: caldo de pollo en cubos, seco, 24,000 mg/100 g; etiquetas de 3.5–4 g con 900–1,100 mg);
 *  salsa de soya ≈ 900 mg por cucharada (USDA 879 mg). Devuelve `null` si el renglón no es de esos. */
export const pistaSodio = (label, t) => {
    const s = String(label || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (/hielo/.test(s)) return null;
    if (/\b(cubito|cubo|pastilla)s?\b/.test(s) && /(caldo|consome|bouillon|knorr|maggi|sabor|sazon)/.test(s)) return t('1 cubito de caldo ≈ 700–1,200 mg de sodio (según la marca)');
    if (/salsa\s+(de\s+)?(soya|soja)|shoyu/.test(s)) return t('1 cucharada de salsa de soya ≈ 900 mg de sodio');
    if (/(^|[^a-z])sal([^a-z]|$)/.test(s) && !/\bsin sal\b|bajo en sal/.test(s)) return t('1 cucharadita de sal ≈ 2,300 mg de sodio (¼ ≈ 575 mg)');
    return null;
};
