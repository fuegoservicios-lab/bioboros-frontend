/**
 * [Fase 3] Saludo determinístico rotatorio del Dashboard por bloques de 2 horas (TSX estricto).
 *
 * Mantiene intactas las claves i18n de `salutation` y `subtitle` y respeta `prefers-reduced-motion`.
 */
import { type CSSProperties, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { t, useI18n } from '../../i18n';

export const GREETING_BLOCK_MS = 2 * 60 * 60 * 1000;

export const GREETING_NAME_STYLE: CSSProperties = {
    color: 'var(--primary)',
    display: 'inline-block',
    paddingRight: '0.08em',
    paddingBottom: '0.06em',
    lineHeight: 1.2,
    verticalAlign: 'baseline',
};

export function getGreetingSubtitles(): string[] {
    return [
        t('Aquí tienes tu estrategia nutricional.'),
        t('Tu plan, hecho a tu medida.'),
        t('Pequeños pasos, grandes resultados.'),
        t('Comida real, metas reales.'),
        t('Sigue tu plan, sin complicarte.'),
        t('Hoy es un buen día para nutrirte bien.'),
        t('Constancia, no perfección.'),
        t('Tu progreso, un plato a la vez.'),
        t('Lo simple, sostenido, gana.'),
    ];
}

export function getGreetingSalutations(hour: number): string[] {
    if (hour < 4) return [t('Buenas madrugadas'), t('Aún despierto'), t('Trasnochando'), t('Sin sueño'), t('Hola')];
    if (hour < 12) return [t('Buenos días'), t('Buen día'), t('Arriba'), t('A darle'), t('A por el día'), t('Buen comienzo')];
    if (hour < 19) return [t('Buenas tardes'), t('Qué tal'), t('Seguimos'), t('Buena tarde'), t('A media marcha'), t('Hola')];
    return [t('Buenas noches'), t('Buenas'), t('A cerrar el día'), t('Ya de noche'), t('Hola')];
}

export function pickGreeting(nowMs: number = Date.now()): {
    block: number;
    salutation: string;
    subtitle: string;
} {
    const block = Math.floor(nowMs / GREETING_BLOCK_MS);
    const sal = getGreetingSalutations(new Date(nowMs).getHours());
    const subs = getGreetingSubtitles();
    return {
        block,
        salutation: sal[block % sal.length] ?? t('Hola'),
        subtitle: subs[block % subs.length] ?? '',
    };
}

export interface RotatingGreetingProps {
    firstName?: string | null;
}

export function RotatingGreeting({ firstName }: RotatingGreetingProps) {
    const prefersReducedMotion = useReducedMotion();
    const [g, setG] = useState(() => pickGreeting());
    const { locale, catalogVersion } = useI18n();

    useEffect(() => {
        setG(pickGreeting());
    }, [locale, catalogVersion]);

    useEffect(() => {
        const id = setInterval(() => {
            setG((prev) => {
                const next = pickGreeting();
                return next.block !== prev.block ? next : prev;
            });
        }, 60 * 1000);
        return () => clearInterval(id);
    }, []);

    const name = firstName ? <>, <span style={GREETING_NAME_STYLE}>{firstName}</span></> : null;

    if (prefersReducedMotion) {
        return (
            <>
                <h1 className="dashboard-title">{g.salutation}{name}</h1>
                <p className="dashboard-subtitle">{g.subtitle}</p>
            </>
        );
    }

    return (
        <>
            <h1 className="dashboard-title" style={{ minHeight: '1.1em' }}>
                <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                        key={g.salutation}
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -14 }}
                        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                        style={{ display: 'inline-block' }}
                    >
                        {g.salutation}{name}
                    </motion.span>
                </AnimatePresence>
            </h1>
            <p className="dashboard-subtitle" style={{ minHeight: '1.4em' }}>
                <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                        key={g.subtitle}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                        style={{ display: 'inline-block' }}
                    >
                        {g.subtitle}
                    </motion.span>
                </AnimatePresence>
            </p>
        </>
    );
}

export default RotatingGreeting;
