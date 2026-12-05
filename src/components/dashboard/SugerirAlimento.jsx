import { useState } from 'react';
import PropTypes from 'prop-types';
import { useT } from '../../i18n';
import { reportProductSuggestion } from '../../features/barcode/barcodeApi';

/**
 * [P1-PLAN-LOTE-1249 · F18a · BD-6] «Sugerir que lo añadamos» desde el buscador del diario.
 *
 * Aparece en el recuadro «No está en el catálogo»: justo cuando el buscador no conoce el alimento. Manda el nombre a
 * la cola PRIVADA de revisión (`food_user_suggestion`, kind `missing_food`); nada entra en la base pública sin revisión
 * humana (BD-6). Una vez enviada, no se puede reenviar la misma: el botón deja paso al agradecimiento.
 * tooltip-anchor: P1-PLAN-LOTE-1249-SUGERIR-ALIMENTO
 */
const SugerirAlimento = ({ nombre, buttonClassName, noteClassName, errorClassName }) => {
    const t = useT();
    const [estado, setEstado] = useState('idle');
    const limpio = String(nombre || '').trim();
    if (limpio.length < 2) return null;

    if (estado === 'sent') {
        return <span className={noteClassName} role="status">{t('Gracias: lo revisaremos antes de cambiar nada.')}</span>;
    }

    const enviar = async () => {
        setEstado('sending');
        try {
            const ok = await reportProductSuggestion({ kind: 'missing_food', suggested_name: limpio.slice(0, 160) });
            setEstado(ok ? 'sent' : 'error');
        } catch {
            setEstado('error');
        }
    };

    return (
        <>
            <button type="button" className={buttonClassName} onClick={enviar} disabled={estado === 'sending'} aria-busy={estado === 'sending'}>
                {t('Sugerir que lo añadamos')}
            </button>
            {estado === 'error' && (
                <span className={errorClassName || noteClassName} role="alert">{t('No pudimos enviar el aviso. Intenta de nuevo.')}</span>
            )}
        </>
    );
};

SugerirAlimento.propTypes = {
    nombre: PropTypes.string,
    buttonClassName: PropTypes.string,
    noteClassName: PropTypes.string,
    errorClassName: PropTypes.string,
};

export default SugerirAlimento;
