// [P1-PLAN-LOTE-1193 · 2026-11-28] En PC el historial del coach gira y ocupa el hueco de la barra lateral (y la barra
// gira y se esconde); al cerrarlo, al revés. Nunca se queda abierto más de 10 s sin usarlo.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef, useState } from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CIERRE_HISTORIAL_MS, useCierreSolo } from '../hooks/useCierreSolo';
import { SidebarRecientes } from '../components/agent/SidebarRecientes';

const leer = (rel) => readFileSync(resolve(process.cwd(), rel), 'utf8');

function Panel({ pausa = false }) {
    const [abierto, setAbierto] = useState(true);
    const ref = useRef(null);
    useCierreSolo({ abierto, ref, cerrar: () => setAbierto(false), pausa, conEscape: true });
    return abierto ? <div ref={ref} data-testid="panel">historial<span data-testid="barra" data-barra-cierre="" /></div> : null;
}

const props = (extra = {}) => ({
    showSidebar: true, setShowSidebar: vi.fn(), handleNewChat: vi.fn(), isLoadingSessions: false, chatSessions: [],
    groupedSessions: [], currentSessionId: null, setCurrentSessionId: vi.fn(), handleDeleteChat: vi.fn(),
    isLoading: false, isMobile: false, sidebarRef: { current: null }, ...extra,
});

describe('lote 1193 · el historial en el hueco de la barra', () => {
    afterEach(() => { cleanup(); vi.useRealTimers(); });

    it('se cierra solo a los 6 s sin usarlo [1196]', () => {
        vi.useFakeTimers();
        render(<Panel />);
        expect(CIERRE_HISTORIAL_MS).toBe(6000);
        act(() => { vi.advanceTimersByTime(5999); });
        expect(screen.queryByTestId('panel')).toBeTruthy();
        act(() => { vi.advanceTimersByTime(1); });
        expect(screen.queryByTestId('panel')).toBeNull();
    });

    it('[1196] la barra del tiempo que queda arranca con el panel, se reinicia con el uso y para con la pausa', () => {
        vi.useFakeTimers();
        render(<Panel />);
        const barra = screen.getByTestId('barra');
        expect(barra.dataset.corriendo).toBe('true');
        expect(barra.style.animationDuration).toBe('6000ms');
        barra.style.animationDuration = '';
        fireEvent.pointerMove(screen.getByTestId('panel'));
        expect(barra.style.animationDuration).toBe('6000ms');      // reiniciada
        cleanup();
        render(<Panel pausa />);
        expect(screen.getByTestId('barra').dataset.corriendo).toBeUndefined();
    });

    it('usarlo vuelve a contar desde cero; con pausa no se cierra; Escape lo cierra', () => {
        vi.useFakeTimers();
        render(<Panel />);
        act(() => { vi.advanceTimersByTime(4000); });
        fireEvent.pointerMove(screen.getByTestId('panel'));
        act(() => { vi.advanceTimersByTime(4000); });
        expect(screen.queryByTestId('panel')).toBeTruthy();
        act(() => { vi.advanceTimersByTime(2000); });
        expect(screen.queryByTestId('panel')).toBeNull();
        cleanup();
        render(<Panel pausa />);
        act(() => { vi.advanceTimersByTime(60000); });
        expect(screen.queryByTestId('panel')).toBeTruthy();
        cleanup();
        render(<Panel />);
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.queryByTestId('panel')).toBeNull();
    });

    it('en PC vive en <body>, sin empujar el chat, con su cabecera y SIN una X aparte (el reloj abre y cierra)', () => {
        const p = props();
        const { container } = render(<div id="chat"><SidebarRecientes {...p} /></div>);
        const panel = document.getElementById('agent-history-drawer');
        expect(container.contains(panel)).toBe(false);
        expect(panel.parentElement).toBe(document.body);
        expect(panel.getAttribute('data-abierto')).toBe('true');
        expect(panel.style.width).toBe('');                       // ya no es la columna de 320 px
        expect(screen.getByText('Historial de chats')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Cerrar historial de chats' })).toBeNull();   // [1196]
        const agente = leer('src/pages/AgentPage.jsx');
        expect(agente).toContain("aria-label={showSidebar ? t('Cerrar historial de chats') : t('Ver historial de chats')}");
    });

    it('en el teléfono sigue siendo el cajón de siempre', () => {
        const { container } = render(<SidebarRecientes {...props({ isMobile: true })} />);
        const panel = container.querySelector('#agent-history-drawer');
        expect(panel).toBeTruthy();
        expect(panel.style.width).toBe('320px');
        expect(screen.queryByRole('button', { name: 'Cerrar historial de chats' })).toBeNull();
    });

    it('la barra gira y se esconde mientras el historial está abierto', () => {
        const css = leer('src/components/dashboard/DashboardLayout.module.css');
        expect(css).toContain(':global(html[data-historial-coach="abierto"]) .sidebar {');
        expect(css).toContain('transform: perspective(1400px) rotateY(90deg);');
        const agente = leer('src/pages/AgentPage.jsx');
        expect(agente).toContain("if (!isMobile && showSidebar) raiz.dataset.historialCoach = 'abierto';");
        expect(agente).toContain('useCierreSolo({ abierto: showSidebar, ref: sidebarRef, cerrar: () => setShowSidebar(false), pausa: Boolean(chatToDelete), conEscape: !isMobile });');
    });
});
