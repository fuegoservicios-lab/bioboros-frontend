/**
 * [Fase 3] Puente perezoso del Modo Voz del Coach (`useConversacionPorVoz` + `useConversacionLive` + `ModoVoz`).
 *
 * Extraído de `AgentPage.jsx` mediante `lazy()` para sacar >90 KB de código de síntesis/WebRTC/Live
 * del chunk inicial del chat (`check:bundle-size` <= 80 KB gzip).
 */
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import {
    ModoVoz,
    useConversacionLive,
    useConversacionPorVoz,
    siguienteTrozoParaVoz,
} from './voiceRuntimeBridge';

export interface VoiceBridgeUiState {
    abierto: boolean;
    disponible: boolean;
}

export interface VoiceCoachHandle {
    abrir: () => void;
    cerrar: () => void;
    hablar: (texto: string) => void;
    notificarBorrado: (texto: string) => void;
    siguienteTrozoParaVoz: (texto: string, esPrimero?: boolean) => number;
}

export interface VoiceCoachBridgeProps {
    sessionId: string | null | undefined;
    locale: string;
    esNativa: boolean;
    saludo: string;
    enviar: (texto: string) => unknown;
    onAlNovedadVoz: (novedad: Record<string, unknown>) => void;
    onErrorToast: (mensaje: string) => void;
    streamingStatus: unknown;
    vozMinimizada: boolean;
    onMinimizar: () => void;
    onExpandir: () => void;
    isAgentRouteActive: boolean;
    pistaBurbuja: string;
    onCerrarVoz: () => void;
    onStateChange: (state: VoiceBridgeUiState) => void;
    pendingOpen: boolean;
    onPendingOpenConsumed: () => void;
}

export const VoiceCoachBridge = forwardRef<VoiceCoachHandle, VoiceCoachBridgeProps>(
    function VoiceCoachBridge(
        {
            sessionId,
            locale,
            esNativa,
            saludo,
            enviar,
            onAlNovedadVoz,
            onErrorToast,
            streamingStatus,
            vozMinimizada,
            onMinimizar,
            onExpandir,
            isAgentRouteActive,
            pistaBurbuja,
            onCerrarVoz,
            onStateChange,
            pendingOpen,
            onPendingOpenConsumed,
        },
        ref,
    ) {
        const enviarRef = useRef(enviar);
        enviarRef.current = enviar;
        const onNovedadRef = useRef(onAlNovedadVoz);
        onNovedadRef.current = onAlNovedadVoz;
        const onErrorRef = useRef(onErrorToast);
        onErrorRef.current = onErrorToast;

        const vozDelTelefono = useConversacionPorVoz({
            locale,
            esNativa,
            saludo,
            enviar: (texto: string) => enviarRef.current(texto),
        });

        const vozEnVivo = useConversacionLive({
            sessionId,
            locale,
            alError: ({ mensaje }: { mensaje: string }) => {
                onErrorRef.current(mensaje);
            },
            alNovedad: (n: Record<string, unknown>) => {
                onNovedadRef.current(n);
            },
        });

        // [P1-PLAN-LOTE-905]
        const vozCoach = vozDelTelefono.abierto ? vozDelTelefono : (vozEnVivo.disponible ? vozEnVivo : vozDelTelefono);

        useImperativeHandle(
            ref,
            () => ({
                abrir: () => {
                    vozCoach.abrir();
                },
                cerrar: () => {
                    vozCoach.cerrar();
                },
                hablar: (texto: string) => {
                    vozCoach.hablar(texto);
                },
                notificarBorrado: (texto: string) => {
                    vozCoach.notificarBorrado(texto);
                },
                siguienteTrozoParaVoz: (texto: string, esPrimero?: boolean) =>
                    siguienteTrozoParaVoz(texto, esPrimero),
            }),
            [vozCoach],
        );

        useEffect(() => {
            onStateChange({
                abierto: Boolean(vozCoach.abierto),
                disponible: Boolean(vozCoach.disponible),
            });
        }, [vozCoach.abierto, vozCoach.disponible, onStateChange]);

        const abrirAlMontarRef = useRef(false);
        useEffect(() => {
            if (!pendingOpen || abrirAlMontarRef.current) return;
            abrirAlMontarRef.current = true;
            vozCoach.abrir();
            onPendingOpenConsumed();
        }, [pendingOpen, vozCoach, onPendingOpenConsumed]);

        if (!vozCoach.abierto) return null;

        return (
            <ModoVoz
                estado={vozCoach.estado}
                oido={vozCoach.oido}
                dicho={vozCoach.dicho}
                error={vozCoach.error}
                pulso={vozCoach.pulso}
                estadoDelTurno={typeof streamingStatus === 'string' ? streamingStatus : ''}
                onTocar={vozCoach.tocar}
                onCerrar={onCerrarVoz}
                minimizado={vozMinimizada}
                onMinimizar={onMinimizar}
                onExpandir={onExpandir}
                enChat={isAgentRouteActive}
                pistaBurbuja={pistaBurbuja}
            />
        );
    },
);

export default VoiceCoachBridge;
