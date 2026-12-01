// [P1-PLAN-LOTE-1175 · 2026-11-27] La columna de chats del coach en PC: grupos por fecha y filas de una línea.
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SidebarRecientes } from '../components/agent/SidebarRecientes';

const grupos = [
    { id: 'hoy', label: 'Hoy', items: [{ id: 'a', title_key: 'coach', last_activity: new Date().toISOString() }] },
    { id: 'ayer', label: 'Ayer', items: [{ id: 'b', title: 'Almuerzo de chuleta con arroz', last_activity: new Date(Date.now() - 864e5).toISOString() }] },
    { id: '30dias', label: 'Últimos 30 días', items: [{ id: 'c', title: 'Galleta de koko', last_activity: '2026-11-12T15:00:00Z' }] },
];

const pintar = (isMobile) => render(
    <SidebarRecientes showSidebar setShowSidebar={vi.fn()} handleNewChat={vi.fn()} isLoadingSessions={false}
        chatSessions={grupos.flatMap((g) => g.items)} groupedSessions={grupos} currentSessionId="a"
        setCurrentSessionId={vi.fn()} handleDeleteChat={vi.fn()} isLoading={false} isMobile={isMobile} />,
);

describe('lote 1175 · recientes en PC', () => {
    // [P1-PLAN-LOTE-1194 · 2026-11-28] SUPERSEDED por decisión del dueño: sin rótulos de grupo; cada fila dice cuándo
    // fue, con hora («lo más útil para mí es la fecha del chat»). En PC la lista vive en <body> (lote 1193).
    it('PC: sin rótulos de grupo; cada fila con su fecha y hora', () => {
        pintar(false);
        expect(screen.queryByText('Últimos 30 días')).toBeNull();
        // [1196] la fila ES la fecha; el tema, de tooltip
        expect(screen.getByText('Hoy')).toBeTruthy();
        expect(screen.getByText('Ayer')).toBeTruthy();
        expect(screen.getByTitle('Aviso del coach')).toBeTruthy();
    });

    it('móvil: también la fecha con hora en la segunda línea de cada fila', () => {
        const { container } = pintar(true);
        expect(container.querySelectorAll('.chat-session-btn').length).toBe(3);
        expect(screen.getByText('Hoy')).toBeTruthy();
    });
});
