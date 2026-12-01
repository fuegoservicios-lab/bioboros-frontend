# Guía de estilo de Bioboros

[P1-PLAN-LOTE-1204 · 2026-11-28] Cómo se maqueta en Bioboros. Esta guía **describe lo que el código y los tests ya
imponen**; no inventa reglas. Si una regla de aquí y un test discrepan, manda el test y se corrige la guía.
El test [`lote1204.guia_de_estilo.test.js`](../../src/__tests__/lote1204.guia_de_estilo.test.js) comprueba que todo
token citado aquí existe y que la escala de letra coincide con la del trinquete.

Antes de maquetar una pantalla, lee las secciones 1, 4, 5 y 9.

## 1. Principios

1. **Solo tokens.** Colores, radios, sombras, capas y letra salen de variables CSS de `src/index.css`. Un valor
   suelto (`#4F46E5`, `border-radius: 14px`, `z-index: 9999`) es deuda medida que no puede crecer (§9).
2. **Un tema se cambia redefiniendo tokens, nunca componentes.** Si un componente necesita saber en qué tema está,
   falta un token.
3. **Un botón, una forma de hacer las cosas.** Las acciones usan `components/ui/Button` (§5).
4. **Sobrio.** Índigo sólido como única marca de acción; sin degradados propios, sin emojis como iconos.
5. **Accesible por defecto:** objetivos táctiles de 44 px, anillo de foco visible, contraste medido, movimiento
   reducido si el sistema lo pide.

## 2. Temas

| Tema | Dónde se define | Dónde se usa |
|---|---|---|
| Claro | `:root` | por defecto en la app |
| Oscuro | `html[data-theme="dark"]` | la app, según Configuración → Apariencia |
| Papel | `html[data-theme="paper"]` | SOLO las rutas de marketing (landing): blanco y negro estricto |

En **oscuro**, `--primary` se aclara a propósito para servir de **tinta** (texto, iconos) y deja de servir como
fondo con texto blanco. Por eso existe `--primary-fill`: **para pintar una superficie con texto blanco encima usa
`--primary-fill`, nunca `--primary`.** Lo mismo con el rojo: `--danger` es tinta y `--danger-fill` es relleno.

En **papel**, la única tinta de color es `--pa-accent`, y solo marca la cifra de un dato público (P1-HERO-DEDUP-ACCENT,
CLAUDE.md); nunca un control ni el CTA.

## 3. Color

| Para | Tokens |
|---|---|
| Marca y acción | `--primary`, `--primary-fill`, `--primary-dark` (hover), `--primary-light` |
| Fondos de página y tarjeta | `--bg-page`, `--bg-card`, `--bg-muted`, `--surface-card`, `--surface-sunken` |
| Texto | `--text-main`, `--text-muted`, `--text-light` |
| Bordes | `--border`, `--border-light` |
| Estados (tinta / fondo / texto / borde) | `--success`, `--warning`, `--danger`, `--info`, cada uno con `-bg`, `-text` y `-border` |
| Rellenos sólidos de estado | `--danger-fill` |
| Categorías de la Nevera | `--ink-dairy`, `--ink-proteins`, `--ink-veggies`, `--ink-fruits`, `--ink-pantry`, `--ink-ready`, `--ink-door` |
| Semáforo de valoración | `--ink-good`, `--ink-ok`, `--ink-warn` |
| Reparto de macros (P / C / G) | `--macro-tono-p`, `--macro-tono-c`, `--macro-tono-g`: tres tonos de la tinta del tema, no tres colores |
| Suplementos | `--supplement-accent`, `--supplement-tint` |

Para tintes intermedios usa `color-mix(in srgb, var(--token) N%, transparent)` en vez de inventar un `rgba` nuevo.
El único blanco literal admitido es el texto sobre `--primary-fill` o `--danger-fill` (lo hace el botón común).

## 4. Tipografía

- **Familias:** `--font-heading` (Outfit) para títulos y cifras grandes; `--font-body` (Plus Jakarta Sans) para todo
  lo demás; `--font-mono` (la del sistema, cero fuentes descargadas) para datos tabulares. Las fuentes van alojadas
  en el propio dominio (nada de `fonts.gstatic.com`).
- **Escala de tamaños (px):** 12 · 13 · 14 · 15 · 16 · 18 · 20 · 24 · 30 · 36 · 48. En `rem`, dividir entre 16
  (p. ej. 0.9375rem = 15 px). Un tamaño fuera de la escala cuenta como deuda (§9).
- **Nada por debajo de 12 px**, tampoco en el PDF ni en el login (lo vigila `lote1065`).
- El usuario agranda la letra desde el sistema operativo (`text-size-adjust: 100%`): el pinch-zoom está bloqueado
  a propósito (P1-VIEWPORT-ZOOM-LOCK, CLAUDE.md). Las maquetas deben aguantar el 200 % de letra.

## 5. Botones

Usa siempre [`components/ui/Button`](../../src/components/ui/Button.jsx):

```jsx
import Button from '../components/ui/Button';

<Button onClick={guardar}>Guardar</Button>                       // principal: índigo sólido
<Button variant="secondary">Cambiar plato</Button>              // neutro, borde
<Button variant="text" block>Ahora no</Button>                  // solo texto
<Button variant="danger" onClick={borrar}>Borrar</Button>       // destructivo
<Button size="sm" iconOnly aria-label={t('Cerrar')}><X /></Button>
```

| Prop | Valores | Notas |
|---|---|---|
| `variant` | `primary` (defecto), `secondary`, `text`, `danger` | Una variante desconocida cae a `primary` |
| `size` | `md` (44 px de alto, defecto), `sm` (38 px) | |
| `iconOnly` | `true` | Cuadrado; obligatorio `aria-label` |
| `block` | `true` | Ancho completo |
| `type` | `button` por defecto | Pon `submit` a mano en formularios |

Reglas que vigilan los tests (`lote1064`, `lote1066`, `lote1067`):

- **Principal = índigo sólido.** Sin `linear-gradient` en ningún botón de acción, ni colores de estado (verde,
  ámbar, rojo) como relleno salvo la variante `danger`.
- **Al pasar el ratón cambia el color, nunca se mueve.** Al pulsar, **todo control encoge a 0,97**, ni más ni menos.
- **Un solo botón principal por pantalla o diálogo.** Lo demás, `secondary` o `text`.
- **Sin estilos en línea en un `<button>` de acción.** Excepciones legítimas: interruptores (`role="switch"`), chips
  de selección (`aria-pressed`), pestañas (`role="tab"`) y el color CALCULADO de una zona (`'--cat'`).
- Se quedan con estilo propio a sabiendas: el obturador de la cámara, el CTA del estado vacío (`.mf-empty-cta`) y el
  cupón del modal de pago.

## 6. Forma, profundidad y capas

- **Radios:** `--radius-sm` (8 px), `--radius-md` (12), `--radius-lg` (16, el del botón), `--radius-xl` (24),
  `--radius-full` (píldoras). También valen `0` y `50%` (círculos).
- **Sombras:** `--shadow-sm`, `--shadow-md`, `--shadow-lg`, `--shadow-xl`. Cada tema las redefine.
- **Capas (`z-index`):** nunca números a mano por encima de 3.
  - Locales, dentro de una tarjeta: `--z-under`, `--z-content`, `--z-raised`, `--z-raised-2`.
  - Globales, para lo que se lleva a `<body>`: `--z-widget` < `--z-appbar` < `--z-cover` < `--z-drawer` <
    `--z-dialog` < `--z-voz` < `--z-sysbanner` < `--z-modal` < `--z-modal-over` < `--z-modal-top` < `--z-skip`.
- **Zonas seguras del móvil:** `--safe-area-top`, `--safe-area-bottom` (notch e indicador de inicio).

## 7. Iconos

- **`lucide-react`**, nunca emojis como icono (`lote1064`). El «✓» tipográfico del presupuesto no es un emoji.
- Un icono que va solo dentro de un botón lleva `aria-label` en el botón; uno decorativo junto a un texto, nada.
- Importa cada icono por nombre: la dieta de `lucide` en el bundle es una regla del landing
  (`backend/docs/landing_apex_antipatterns.md`).

## 8. Diálogos, confirmaciones y movimiento

- **Nunca `window.confirm`** (rompe el tema oscuro y en iOS sale el diálogo del sistema): usa `confirmToast`
  (`src/utils/confirmToast.js`) o `ConfirmDialog`, que elige `danger` cuando la acción destruye algo.
- **Movimiento reducido:** `index.css` anula animaciones y transiciones si el sistema pide `prefers-reduced-motion`.
  No lo esquives con animaciones en JavaScript sin comprobar esa preferencia.
- **Foco:** `--focus-ring` en `:focus-visible`. No quites el `outline` sin poner el anillo.

## 9. El trinquete: la deuda solo baja

`src/__tests__/lote1063.sistema_de_diseno.test.js` hace dos cosas:

1. **Estricto:** toda `var(--x)` sin respaldo debe apuntar a un token definido. Un token mal escrito no da error en
   el navegador; aquí sí.
2. **Trinquete:** cuenta los valores sueltos de `src/` (colores hex, tamaños de letra fuera de la escala, radios
   literales, `z-index` literales, `style={{…}}` en JSX y emojis-icono) y los compara con el objeto `TECHO`.
   - Si tu cambio **sube** una cifra: usa el token o la escala.
   - Si la **baja**: actualiza `TECHO` con el número nuevo y una línea de comentario que diga qué lote lo bajó.

## 10. Lista para una pantalla nueva

- [ ] Colores, radios, sombras y capas con tokens; letra en la escala; nada por debajo de 12 px.
- [ ] Acciones con `Button`; un solo principal.
- [ ] Iconos de `lucide-react`; `aria-label` en los botones de solo icono.
- [ ] Se ve bien en claro y en oscuro, a 320 px de ancho y con la letra del sistema al 200 %.
- [ ] Textos con `t('…')`, traducidos a los 5 idiomas y `npm run i18n:check` en verde (la tipografía del
      francés, en `AGENTS.md`).
- [ ] Sin `window.confirm`; confirmaciones destructivas con la variante `danger`.
- [ ] `npx vitest run src/__tests__/lote1063.sistema_de_diseno.test.js` en verde.

## Pendiente

La auditoría de diseño del 17-nov que citan `lote1064` y `lote1065` (`docs/diseno/auditoria_2026-11-17.md`) no está
en ningún repo: sus decisiones viven en esos dos tests. Si se recupera, va junto a esta guía.
