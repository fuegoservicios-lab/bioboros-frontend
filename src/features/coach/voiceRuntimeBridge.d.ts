import type { ComponentType } from 'react';

export interface VoiceHookController {
    abierto: boolean;
    disponible: boolean;
    estado: string;
    oido: string;
    dicho: string;
    error: string;
    pulso: number;
    abrir: () => void;
    cerrar: () => void;
    hablar: (texto: string) => void;
    notificarBorrado: (texto: string) => void;
    tocar: () => void;
}

export interface ModoVozComponentProps {
    estado: string;
    oido: string;
    dicho: string;
    error: string;
    pulso: number;
    estadoDelTurno: string;
    onTocar: () => void;
    onCerrar: () => void;
    minimizado: boolean;
    onMinimizar: () => void;
    onExpandir: () => void;
    enChat: boolean;
    pistaBurbuja: string;
}

export declare const ModoVoz: ComponentType<ModoVozComponentProps>;

export declare function useConversacionPorVoz(opts: {
    locale: string;
    esNativa: boolean;
    saludo: string;
    enviar: (texto: string) => unknown;
}): VoiceHookController;

export declare function useConversacionLive(opts: {
    sessionId: string | null | undefined;
    locale: string;
    alError: (err: { mensaje: string }) => void;
    alNovedad: (novedad: Record<string, unknown>) => void;
}): VoiceHookController;

export declare function siguienteTrozoParaVoz(texto: string, esPrimero?: boolean): number;
