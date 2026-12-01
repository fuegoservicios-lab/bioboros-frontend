/**
 * [Fase 4] Skeletons con acabado nativo para pantallas autenticadas (`lazy()`).
 */
import type { CSSProperties } from 'react';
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

export interface TrackingGoalsSkeletonProps {
    readonly label: string;
}

export function TrackingGoalsSkeleton({ label }: TrackingGoalsSkeletonProps) {
    return (
        <div className={styles.goalsWrap} role="status" aria-busy="true" aria-label={label}>
            <div className={styles.ringRow}>
                <div className={`${styles.shimmer} ${styles.ring}`} aria-hidden="true" />
                <div className={styles.barsCol}>
                    <div className={`${styles.shimmer} ${styles.bar}`} style={{ width: '82%' }} aria-hidden="true" />
                    <div className={`${styles.shimmer} ${styles.bar}`} style={{ width: '64%' }} aria-hidden="true" />
                    <div className={`${styles.shimmer} ${styles.bar}`} style={{ width: '74%' }} aria-hidden="true" />
                </div>
            </div>
            <div className={`${styles.shimmer} ${styles.row}`} aria-hidden="true" />
            <div className={`${styles.shimmer} ${styles.row}`} aria-hidden="true" />
            <span className={styles.caption}>{label}</span>
        </div>
    );
}

export interface ChatMessagesSkeletonProps {
    readonly label: string;
}

export function ChatMessagesSkeleton({ label }: ChatMessagesSkeletonProps) {
    return (
        <div className={styles.chatWrap} role="status" aria-busy="true" aria-label={label}>
            <div className={`${styles.shimmer} ${styles.bubbleRight}`} aria-hidden="true" />
            <div className={`${styles.shimmer} ${styles.bubbleLeft}`} aria-hidden="true" />
            <div className={`${styles.shimmer} ${styles.bubbleRight}`} style={{ width: '48%' }} aria-hidden="true" />
            <span className={styles.caption}>{label}</span>
        </div>
    );
}
