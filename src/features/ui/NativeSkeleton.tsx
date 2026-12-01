/**
 * [Fase 4] Pantalla de carga oficial de Bioboros para rutas autenticadas (`lazy()`).
 */
import type { CSSProperties } from 'react';
import { WORDMARK_LETTER_SPACING, WORDMARK_TEXT } from '../../config/brand';
import styles from './NativeSkeleton.module.css';

export interface SkeletonLineProps {
    readonly width?: string;
    readonly height?: string;
    readonly radius?: string;
    readonly className?: string;
}

export function SkeletonLine({
    width = '100%',
    height = '12px',
    radius = '999px',
    className = '',
}: SkeletonLineProps) {
    const inlineStyle: CSSProperties = { width, height, borderRadius: radius };
    const cls = className ? `${styles.shimmer} ${className}` : styles.shimmer;
    return <span className={cls} style={inlineStyle} aria-hidden="true" />;
}

export interface BioborosLoadingScreenProps {
    readonly label: string;
    readonly compact?: boolean;
}

export function BioborosLoadingScreen({ label, compact = false }: BioborosLoadingScreenProps) {
    const cls = compact ? `${styles.brandScreen} ${styles.brandScreenCompact}` : styles.brandScreen;
    return (
        <div className={cls} role="status" aria-busy="true" aria-label={label}>
            <div
                className={styles.brandWordmark}
                style={{ letterSpacing: WORDMARK_LETTER_SPACING }}
                aria-hidden="true"
            >
                {WORDMARK_TEXT}
            </div>
            <div className={styles.brandDots} aria-hidden="true">
                <span />
                <span />
                <span />
            </div>
            <p className={styles.brandCaption}>{label}</p>
        </div>
    );
}

export interface TrackingGoalsSkeletonProps {
    readonly label: string;
}

export function TrackingGoalsSkeleton({ label }: TrackingGoalsSkeletonProps) {
    return <BioborosLoadingScreen label={label} />;
}

export interface ChatMessagesSkeletonProps {
    readonly label: string;
}

export function ChatMessagesSkeleton({ label }: ChatMessagesSkeletonProps) {
    return <BioborosLoadingScreen label={label} compact />;
}
