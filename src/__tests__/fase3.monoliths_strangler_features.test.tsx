import { createRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockUseConversacionPorVoz = vi.fn();
const mockUseConversacionLive = vi.fn();
const mockSiguienteTrozo = vi.fn((_texto?: string, _esPrimero?: boolean) => 12);
const mockAddNotification = vi.fn();
const mockGetNotifications = vi.fn();
const mockSetNotificationData = vi.fn();
const mockUseAssessment = vi.fn();

vi.mock('../hooks/useConversacionPorVoz', () => ({
    useConversacionPorVoz: (...args: unknown[]) => mockUseConversacionPorVoz(...args),
}));

vi.mock('../hooks/useConversacionLive', () => ({
    useConversacionLive: (...args: unknown[]) => mockUseConversacionLive(...args),
}));

vi.mock('../utils/vozDelCoach', () => ({
    siguienteTrozoParaVoz: (texto: string, esPrimero?: boolean) => mockSiguienteTrozo(texto, esPrimero),
}));

vi.mock('../components/agent/ModoVoz', () => ({
    default: ({ estado, pistaBurbuja }: { estado?: string; pistaBurbuja?: string }) => (
        <div data-testid="modo-voz-stub" data-estado={estado}>
            {pistaBurbuja}
        </div>
    ),
}));

vi.mock('../utils/notifications', () => ({
    addNotification: (...args: unknown[]) => mockAddNotification(...args),
    getNotifications: (...args: unknown[]) => mockGetNotifications(...args),
    setNotificationData: (...args: unknown[]) => mockSetNotificationData(...args),
}));

vi.mock('../context/AssessmentContext', () => ({
    useAssessment: () => mockUseAssessment(),
}));

import {
    isLocalVoiceCapable,
    parseCoachSseBuffer,
    buildPendingPhotoBubble,
    buildDurableRetryAttachments,
    type CoachAttachmentInput,
} from '../features/coach';
import VoiceCoachBridge, { type VoiceCoachHandle } from '../features/coach/VoiceCoachBridge';
import {
    normalizeBrandText,
    brandKeyMatches,
    scaleItemRefCost,
} from '../features/dashboard/shoppingDeltaConstants';
import {
    formatShortDayIso,
    isSupplementEntry,
    reconcileBackfill,
} from '../features/dashboard/dashboardHelpers';
import RotatingGreeting from '../features/dashboard/RotatingGreeting';
import {
    resolveMealCategory,
    resolveDietFilter,
    selectAlternativeMeal,
    type FallbackMealTemplate,
    type MealCategory,
} from '../features/plan/fallbackMeals';
import {
    PAYMENT_VERIFY_MESSAGES,
    resolvePlanId,
    planHasDays,
    buildRestorePlanBody,
} from '../features/plan/planStateHelpers';
import {
    resolveActiveUserId,
    isAuthenticatedUser,
    useSessionSnapshot,
} from '../features/session/useSessionSnapshot';

function SessionSnapshotProbe() {
    const snap = useSessionSnapshot();
    return (
        <div
            data-testid="session-snapshot-probe"
            data-uid={snap.userId ?? ''}
            data-auth={String(snap.isAuthenticated)}
        />
    );
}

describe('Fase 3 — Strangler feature modules (Coach, Dashboard, Plan, Session)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        mockGetNotifications.mockReturnValue([]);
        mockAddNotification.mockReturnValue(true);
        mockSetNotificationData.mockReturnValue(true);
        mockUseConversacionPorVoz.mockReturnValue({
            abierto: false,
            disponible: true,
            estado: 'reposo',
            oido: '',
            dicho: '',
            error: '',
            pulso: 0,
            abrir: vi.fn(),
            cerrar: vi.fn(),
            hablar: vi.fn(),
            notificarBorrado: vi.fn(),
            tocar: vi.fn(),
        });
        mockUseConversacionLive.mockReturnValue({
            abierto: false,
            disponible: false,
            estado: 'reposo',
            oido: '',
            dicho: '',
            error: '',
            pulso: 0,
            abrir: vi.fn(),
            cerrar: vi.fn(),
            hablar: vi.fn(),
            notificarBorrado: vi.fn(),
            tocar: vi.fn(),
        });
        mockUseAssessment.mockReturnValue({
            userProfile: { id: 'user-123', full_name: 'Angelo' },
            session: { user: { id: 'user-123' } },
            formData: { country: 'DO' },
            planData: { id: 'plan-1', days: [{ day: 1 }] },
        });
    });

    it('features/coach: parseCoachSseBuffer parses SSE JSON chunks and keeps trailing remainder', () => {
        const chunk = [
            'data: {"type":"progress","phase":"analyzing"}',
            'data: {"type":"chunk","text":"Hola"}',
            'data: {corrupt-json}',
            'data: [DONE]',
            'data: {"type":"done","response":"Hol',
        ].join('\n');

        const { events, remainder } = parseCoachSseBuffer(chunk);
        expect(events).toEqual([
            { type: 'progress', phase: 'analyzing' },
            { type: 'chunk', text: 'Hola' },
        ]);
        expect(remainder).toBe('data: {"type":"done","response":"Hol');
    });

    it('features/coach: buildPendingPhotoBubble and buildDurableRetryAttachments drop ephemeral blobs', () => {
        const inputs: CoachAttachmentInput[] = [
            { id: 'local-1', url: 'blob:http://localhost/123', name: 'temp.jpg' },
            {
                id: 'c-2',
                attachment_id: 'att-99',
                image_url: 'https://cdn.bioboros.com/img/99.jpg',
                thumbUrl: 'https://cdn.bioboros.com/img/99_t.jpg',
                description: 'Plato casero',
                kind: 'meal',
            },
        ];

        const bubble = buildPendingPhotoBubble('Analiza esto', inputs);
        expect(bubble.role).toBe('user');
        expect(bubble.isImage).toBe(true);
        expect(bubble.imageUrl).toBe('https://cdn.bioboros.com/img/99.jpg');
        expect(bubble.attachments).toHaveLength(1);
        expect(bubble.attachments[0]?.id).toBe('att-99');

        const durable = buildDurableRetryAttachments([
            { id: 'empty-only' },
            inputs[1]!,
        ]);
        expect(durable).toHaveLength(1);
        expect(durable[0]?.status).toBe('ready');
        expect(durable[0]?.attachment_id).toBe('att-99');
    });

    it('features/coach: isLocalVoiceCapable inspects web APIs without side-effect imports', () => {
        const win = window as unknown as Record<string, unknown>;
        const prevRec = win.webkitSpeechRecognition;
        const prevSynth = win.speechSynthesis;
        const prevUtt = win.SpeechSynthesisUtterance;

        win.webkitSpeechRecognition = function MockRecognition() {};
        win.speechSynthesis = {};
        win.SpeechSynthesisUtterance = function MockUtterance() {};

        expect(isLocalVoiceCapable(false)).toBe(true);

        delete win.webkitSpeechRecognition;
        expect(isLocalVoiceCapable(false)).toBe(false);

        win.webkitSpeechRecognition = prevRec;
        win.speechSynthesis = prevSynth;
        win.SpeechSynthesisUtterance = prevUtt;
    });

    it('features/coach: VoiceCoachBridge exposes imperative ref API and prefers Live when available', async () => {
        const phoneOpen = vi.fn();
        const liveOpen = vi.fn();
        mockUseConversacionPorVoz.mockReturnValue({
            abierto: false,
            disponible: true,
            estado: 'reposo',
            oido: '',
            dicho: '',
            error: '',
            pulso: 0,
            abrir: phoneOpen,
            cerrar: vi.fn(),
            hablar: vi.fn(),
            notificarBorrado: vi.fn(),
            tocar: vi.fn(),
        });
        mockUseConversacionLive.mockReturnValue({
            abierto: true,
            disponible: true,
            estado: 'escuchando',
            oido: '',
            dicho: '',
            error: '',
            pulso: 0.4,
            abrir: liveOpen,
            cerrar: vi.fn(),
            hablar: vi.fn(),
            notificarBorrado: vi.fn(),
            tocar: vi.fn(),
        });

        const ref = createRef<VoiceCoachHandle>();
        const onStateChange = vi.fn();
        const onPendingOpenConsumed = vi.fn();

        render(
            <VoiceCoachBridge
                ref={ref}
                sessionId="sess-1"
                locale="es"
                esNativa={false}
                saludo="Hola"
                enviar={vi.fn()}
                onAlNovedadVoz={vi.fn()}
                onErrorToast={vi.fn()}
                streamingStatus=""
                vozMinimizada={false}
                onMinimizar={vi.fn()}
                onExpandir={vi.fn()}
                isAgentRouteActive={true}
                pistaBurbuja="Toca para hablar"
                onCerrarVoz={vi.fn()}
                onStateChange={onStateChange}
                pendingOpen={true}
                onPendingOpenConsumed={onPendingOpenConsumed}
            />,
        );

        await waitFor(() => {
            expect(liveOpen).toHaveBeenCalledTimes(1);
            expect(onPendingOpenConsumed).toHaveBeenCalledTimes(1);
        });
        expect(phoneOpen).not.toHaveBeenCalled();
        expect(onStateChange).toHaveBeenCalledWith({ abierto: true, disponible: true });
        expect(screen.getByTestId('modo-voz-stub')).toHaveAttribute('data-estado', 'escuchando');
        expect(ref.current?.siguienteTrozoParaVoz('Hola mundo.', true)).toBe(12);
    });

    it('features/dashboard: matching, package cost scaling, day formatting, and backfill guard', () => {
        expect(normalizeBrandText('  Aceite   de OLIVA Extra ')).toBe('aceite de oliva extra');
        expect(brandKeyMatches('aceite de oliva extra virgen', 'aceite de oliva')).toBe(true);
        expect(brandKeyMatches('limones', 'limon')).toBe(true);
        expect(brandKeyMatches('pollo', 'res')).toBe(false);

        const item = { item_ref: { name: 'Aceite', estimated_cost_rd: 400 } };
        expect(scaleItemRefCost(item, 0.5, 1, 'botella').item_ref?.estimated_cost_rd).toBe(400);
        expect(scaleItemRefCost(item, 1.2, 1, 'botella').item_ref?.estimated_cost_rd).toBe(800);
        expect(scaleItemRefCost(item, 0.5, 1, 'lb').item_ref?.estimated_cost_rd).toBe(200);

        expect(formatShortDayIso('')).toBe('');
        expect(isSupplementEntry({ meal: 'Suplemento de Magnesio' })).toBe(true);
        expect(isSupplementEntry({ meal: 'Almuerzo' })).toBe(false);

        reconcileBackfill({ id: 'notif-1', title: 'Aviso', data: { kind: 'info' } }, 'bf_test_key');
        expect(mockAddNotification).toHaveBeenCalledTimes(1);
        expect(localStorage.getItem('bf_test_key')).toBe('1');
    });

    it('features/dashboard: RotatingGreeting renders salutation and firstName', () => {
        const queryClient = new QueryClient();
        render(
            <QueryClientProvider client={queryClient}>
                <RotatingGreeting firstName="Angelo" />
            </QueryClientProvider>,
        );
        expect(screen.getByText(/Angelo/)).toBeInTheDocument();
    });

    it('features/plan: selectAlternativeMeal, resolvePlanId, planHasDays, and buildRestorePlanBody', () => {
        const sampleCatalog: Record<MealCategory, readonly FallbackMealTemplate[]> = {
            breakfast: [
                { name: 'Dish A', tags: ['balanced'], desc: 'A', recipe: ['Step A'], cals: 300 },
                { name: 'Dish Keto', tags: ['keto', 'low_carb'], desc: 'K', recipe: ['Step K'], cals: 350 },
            ],
            lunch: [{ name: 'Lunch B', tags: ['balanced'], desc: 'B', recipe: ['Step B'], cals: 500 }],
            dinner: [{ name: 'Dinner C', tags: ['balanced'], desc: 'C', recipe: ['Step C'], cals: 400 }],
            merienda: [{ name: 'Snack D', tags: ['balanced'], desc: 'D', recipe: ['Step D'], cals: 150 }],
        };
        expect(resolveMealCategory('Desayuno')).toBe('breakfast');
        expect(resolveDietFilter('Keto')).toBe('keto');
        const swapped = selectAlternativeMeal(sampleCatalog, 'Desayuno', 'Dish A', 420, 'Keto');
        expect(swapped.isSwapped).toBe(true);
        expect(swapped.name).toBe('Dish Keto');
        expect(swapped.cals).toBe(420);

        expect(PAYMENT_VERIFY_MESSAGES).toHaveLength(3);
        expect(resolvePlanId({ plan_id: 'plan-abc', id: 'legacy-1' })).toBe('plan-abc');
        expect(resolvePlanId({ id: 99 })).toBe('99');
        expect(resolvePlanId({})).toBeNull();
        expect(planHasDays({ days: [{ day: 1 }] })).toBe(true);
        expect(planHasDays({ days: [] })).toBe(false);

        const body = buildRestorePlanBody({
            name: 'Plan Verano',
            totalCalories: 2150,
            macros: { protein: 160 },
            days: [],
        });
        expect(body.name).toBe('Plan Verano');
        expect(body.calories).toBe(2150);
        expect(body.macros).toEqual({ protein: 160 });
    });

    it('features/session: resolveActiveUserId, isAuthenticatedUser, and useSessionSnapshot', () => {
        expect(resolveActiveUserId({ id: 'u1' }, { user: { id: 'u2' } })).toBe('u1');
        expect(resolveActiveUserId(null, { user: { id: 'u2' } })).toBe('u2');
        expect(isAuthenticatedUser(null, null)).toBe(false);
        expect(isAuthenticatedUser({ id: 'u1' }, null)).toBe(true);

        render(<SessionSnapshotProbe />);
        const probe = screen.getByTestId('session-snapshot-probe');
        expect(probe).toHaveAttribute('data-uid', 'user-123');
        expect(probe).toHaveAttribute('data-auth', 'true');
    });
});
