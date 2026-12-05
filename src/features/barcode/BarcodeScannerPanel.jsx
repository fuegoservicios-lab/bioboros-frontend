import { useState, useEffect, useRef, useMemo } from 'react';
import PropTypes from 'prop-types';
import { ScanBarcode, Camera, X, Plus, Loader2, Search, AlertTriangle, Flag } from 'lucide-react';
import { parseBarcodePayload } from './gtinValidator';
import {
    bootstrapNativeBarcodeScanner,
    detectBarcodeCapabilities,
    hasRegisteredBarcodeScannerProvider,
    scanBarcodeNativeOrWeb,
    scanVideoElementOnce,
} from './scannerAdapter';
import { lookupBarcodeProduct, reportProductSuggestion } from './barcodeApi';
import Button from '../../components/ui/Button';
import { useT } from '../../i18n';
import styles from './BarcodeScannerPanel.module.css';

/**
 * [P1-PLAN-LOTE-1229 · F9] Panel de escaneo/búsqueda por código de barras GTIN para el diario.
 * Soporta lectura en vivo vía `BarcodeDetector` + entrada numérica universal con validación GS1.
 */
export function buildEntryFromBrandedProduct(product, translate = (s) => s) {
    const portions = [];
    const srvG = Number(product?.serving_size_g);
    if (Number.isFinite(srvG) && srvG > 0) {
        portions.push({
            unit: 'porcion',
            label: product.serving_label || translate('porción'),
            grams_per_qty: srvG,
            default: true,
        });
    }
    portions.push({
        unit: 'g',
        label: 'g',
        grams_per_qty: 1,
        default: portions.length === 0,
    });

    const title = product?.brand ? `${product.name} (${product.brand})` : String(product?.name || product?.barcode || '');
    return {
        kind: 'food',
        ref: `product:${product.barcode}`,
        label: title,
        sub: product.attribution || '',
        item: {
            id: product.barcode,
            name: product.name,
            portions,
            kcal_per_100g: Number(product?.per_100g?.kcal ?? 0),
            protein_g_per_100g: Number(product?.per_100g?.protein ?? 0),
            carbs_g_per_100g: Number(product?.per_100g?.carbs ?? 0),
            fats_g_per_100g: Number(product?.per_100g?.fats ?? 0),
        },
    };
}

// [P1-PLAN-LOTE-1247 · F17] De dónde sale el dato del genérico (transparencia). Fuera de esta tabla: «catálogo».
const ETIQUETA_FUENTE = {
    ciqual: 'CIQUAL (ANSES)',
    usda_sr_legacy: 'USDA',
    usda_foundation: 'USDA',
    usda_fndds: 'USDA',
    fineli: 'Fineli',
    cnf: 'CNF (Canadá)',
    cofid: 'CoFID (UK)',
    afcd: 'AFCD (Australia)',
    frida: 'Frida (DTU)',
    taco: 'TACO',
};

/**
 * [P1-PLAN-LOTE-1247 · F17] Línea honesta sobre el genérico enlazado. Solo el genérico del CATÁLOGO aporta
 * micronutrientes; el de la base es una equivalencia de macros y no se promete más.
 */
const interpolar = (s, vars = {}) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

export function describeGenericLink(product, t = interpolar) {
    const nombre = product?.generic_food_name;
    if (!nombre) return '';
    if (product.generic_in_catalog) {
        return t('Micronutrientes estimados de «{name}».', { name: nombre });
    }
    const fuente = ETIQUETA_FUENTE[String(product.generic_source_id || '').toLowerCase()] || t('base de alimentos');
    return t('Equivale a «{name}» ({source}). Sin micronutrientes estimados.', { name: nombre, source: fuente });
}

const BarcodeScannerPanel = ({ onAddProduct, onClose }) => {
    const t = useT();
    const [code, setCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [cameraOn, setCameraOn] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [result, setResult] = useState(null);
    const [notFoundCode, setNotFoundCode] = useState('');
    // [P1-PLAN-LOTE-1247 · BD-6] Aviso a la cola de revisión: 'idle' | 'sending' | 'sent' | 'error'.
    const [aviso, setAviso] = useState('idle');
    const [suggestName, setSuggestName] = useState('');
    const videoRef = useRef(null);
    const streamRef = useRef(null);

    const caps = useMemo(() => detectBarcodeCapabilities(), []);
    const canUseNative = Boolean(caps.nativePlugin || hasRegisteredBarcodeScannerProvider());
    const canUseWebCam = Boolean(
        caps.webBarcodeDetector &&
            typeof navigator !== 'undefined' &&
            navigator.mediaDevices?.getUserMedia,
    );
    const canScanWithCamera = canUseNative || canUseWebCam;

    const parsedCode = useMemo(() => parseBarcodePayload(code), [code]);

    const stopCamera = () => {
        if (streamRef.current) {
            try {
                streamRef.current.getTracks().forEach((tr) => tr.stop());
            } catch {
                // ignora error al cerrar pista
            }
            streamRef.current = null;
        }
        setCameraOn(false);
    };

    useEffect(() => () => {
        if (streamRef.current) {
            try {
                streamRef.current.getTracks().forEach((tr) => tr.stop());
            } catch {
                // cleanup
            }
            streamRef.current = null;
        }
    }, []);

    const handleLookup = async (rawToSearch) => {
        const target = String(rawToSearch ?? code).trim();
        const check = parseBarcodePayload(target);
        if (!check.valid || !check.canonicalEan13) {
            setErrorMsg(t('Ingresa un código de barras válido (8, 12, 13 o 14 dígitos).'));
            setResult(null);
            setNotFoundCode('');
            return;
        }

        setLoading(true);
        setErrorMsg('');
        setNotFoundCode('');
        setAviso('idle');
        setSuggestName('');
        try {
            const resp = await lookupBarcodeProduct(check.canonicalEan13);
            if (resp?.found && resp.product) {
                setResult(resp.product);
            } else {
                setResult(null);
                setNotFoundCode(check.canonicalEan13);
            }
        } catch (err) {
            setResult(null);
            setErrorMsg(
                err?.status === 422
                    ? t('Ingresa un código de barras válido (8, 12, 13 o 14 dígitos).')
                    : t('No pudimos consultar ese código ahora. Intenta de nuevo.'),
            );
        } finally {
            setLoading(false);
        }
    };

    const enviarAviso = async (payload) => {
        setAviso('sending');
        try {
            setAviso((await reportProductSuggestion(payload)) ? 'sent' : 'error');
        } catch {
            setAviso('error');
        }
    };

    const avisarDatosMal = () => {
        if (!result) return;
        enviarAviso({
            kind: 'nutrition_correction',
            suggested_name: String(result.name || result.barcode),
            brand: result.brand || null,
            barcode: result.barcode,
            notes: result.label_quality_note || null,
        });
    };

    const sugerirProducto = (e) => {
        e.preventDefault();
        const nombre = suggestName.trim();
        if (nombre.length < 2 || !notFoundCode) return;
        enviarAviso({ kind: 'branded_product', suggested_name: nombre, barcode: notFoundCode });
    };

    const avisoEstado = aviso === 'sent'
        ? <p className={styles.hint} role="status">{t('Gracias: lo revisaremos antes de cambiar nada.')}</p>
        : aviso === 'error'
            ? <p className={styles.error} role="alert">{t('No pudimos enviar el aviso. Intenta de nuevo.')}</p>
            : null;

    const startCamera = async () => {
        if (!canScanWithCamera) return;
        setErrorMsg('');

        if (canUseNative && bootstrapNativeBarcodeScanner()) {
            try {
                const scanRes = await scanBarcodeNativeOrWeb();
                if (scanRes.ok && scanRes.validation?.canonicalEan13) {
                    const detected = scanRes.validation.canonicalEan13;
                    setCode(detected);
                    handleLookup(detected);
                    return;
                }
                if (scanRes.reason === 'cancelled') {
                    return;
                }
                if (scanRes.reason === 'permission_denied') {
                    setErrorMsg(t('No pudimos abrir la cámara; escribe los dígitos del código debajo.'));
                    return;
                }
                if (scanRes.reason === 'invalid_code') {
                    setErrorMsg(t('Ingresa un código de barras válido (8, 12, 13 o 14 dígitos).'));
                    return;
                }
                if (!canUseWebCam) {
                    setErrorMsg(t('No pudimos abrir la cámara; escribe los dígitos del código debajo.'));
                    return;
                }
            } catch {
                if (!canUseWebCam) {
                    setErrorMsg(t('No pudimos abrir la cámara; escribe los dígitos del código debajo.'));
                    return;
                }
            }
        }

        if (!canUseWebCam) return;
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment' },
                audio: false,
            });
            streamRef.current = stream;
            setCameraOn(true);
            requestAnimationFrame(() => {
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    videoRef.current.play?.().catch(() => {});
                }
            });
        } catch {
            stopCamera();
            setErrorMsg(t('No pudimos abrir la cámara; escribe los dígitos del código debajo.'));
        }
    };

    useEffect(() => {
        if (!cameraOn) return undefined;
        let cancelled = false;
        const id = setInterval(async () => {
            if (cancelled || !videoRef.current) return;
            const scanRes = await scanVideoElementOnce(videoRef.current);
            if (!cancelled && scanRes?.ok && scanRes.validation?.canonicalEan13) {
                const detected = scanRes.validation.canonicalEan13;
                stopCamera();
                setCode(detected);
                handleLookup(detected);
            }
        }, 450);
        return () => {
            cancelled = true;
            clearInterval(id);
        };
    });

    const handleAdd = () => {
        if (!result) return;
        onAddProduct(buildEntryFromBrandedProduct(result, t));
    };

    const showPerG = Number(result?.serving_size_g) > 0 ? Number(result.serving_size_g) : 100;
    const factor = showPerG / 100;

    return (
        <div className={styles.panel} role="region" aria-label={t('Escáner de código de barras')}>
            <div className={styles.header}>
                <span className={styles.titleRow}>
                    <ScanBarcode size={18} aria-hidden="true" />
                    <strong>{t('Escanear código de barras')}</strong>
                </span>
                <button
                    type="button"
                    className={styles.closeBtn}
                    onClick={() => {
                        stopCamera();
                        onClose();
                    }}
                    aria-label={t('Cerrar')}
                >
                    <X size={16} aria-hidden="true" />
                </button>
            </div>

            {canScanWithCamera && (
                <div className={styles.cameraRow}>
                    {!cameraOn ? (
                        <button type="button" className={styles.camBtn} onClick={startCamera}>
                            <Camera size={16} aria-hidden="true" />
                            {t('Apuntar con la cámara')}
                        </button>
                    ) : (
                        <div className={styles.videoWrap}>
                            <video ref={videoRef} className={styles.video} playsInline muted />
                            <button type="button" className={styles.stopCamBtn} onClick={stopCamera}>
                                {t('Detener cámara')}
                            </button>
                        </div>
                    )}
                </div>
            )}

            <form
                className={styles.formRow}
                onSubmit={(e) => {
                    e.preventDefault();
                    handleLookup();
                }}
            >
                <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    className={styles.input}
                    value={code}
                    onChange={(e) => {
                        setCode(e.target.value);
                        setErrorMsg('');
                        setNotFoundCode('');
                    }}
                    placeholder={t('Código de barras (EAN / UPC)')}
                    aria-label={t('Código de barras (EAN / UPC)')}
                />
                <button
                    type="submit"
                    className={styles.lookupBtn}
                    disabled={loading || !code.trim()}
                    aria-busy={loading}
                >
                    {loading ? (
                        <Loader2 size={16} className={styles.spin} aria-hidden="true" />
                    ) : (
                        <Search size={16} aria-hidden="true" />
                    )}
                    <span>{loading ? t('Buscando…') : t('Buscar código')}</span>
                </button>
            </form>

            {code.trim().length > 0 && !parsedCode.valid && !errorMsg && (
                <p className={styles.hint}>{t('Debe tener 8, 12, 13 o 14 dígitos GS1 válidos.')}</p>
            )}

            {errorMsg && (
                <p className={styles.error} role="alert">
                    {errorMsg}
                </p>
            )}

            {notFoundCode && (
                <div className={styles.suggestBox}>
                    <p className={styles.hint} role="status">
                        {t('No encontramos el código {code} todavía.', { code: notFoundCode })}
                    </p>
                    {aviso === 'sent' ? avisoEstado : (
                        <form className={styles.formRow} onSubmit={sugerirProducto}>
                            <input
                                className={styles.input}
                                type="text"
                                value={suggestName}
                                maxLength={160}
                                onChange={(e) => setSuggestName(e.target.value)}
                                placeholder={t('Nombre del producto')}
                                aria-label={t('Nombre del producto')}
                            />
                            <Button
                                type="submit"
                                variant="secondary"
                                disabled={suggestName.trim().length < 2 || aviso === 'sending'}
                            >
                                {t('Sugerir')}
                            </Button>
                        </form>
                    )}
                    {aviso === 'error' ? avisoEstado : null}
                </div>
            )}

            {result && (
                <div className={styles.card}>
                    <div className={styles.cardInfo}>
                        <div className={styles.cardTitle}>
                            {result.name}
                            {result.brand ? <span className={styles.brand}> · {result.brand}</span> : null}
                        </div>
                        <div className={styles.cardMacros}>
                            {`${Math.round((result.per_100g?.kcal || 0) * factor)} kcal · ${Math.round((result.per_100g?.protein || 0) * factor)}g P · ${Math.round((result.per_100g?.carbs || 0) * factor)}g C · ${Math.round((result.per_100g?.fats || 0) * factor)}g G (${Math.round(showPerG)} g)`}
                        </div>
                        {result.label_quality === 'incoherente' && (
                            <div className={styles.labelWarn} role="note">
                                <AlertTriangle size={14} aria-hidden="true" />
                                <span>
                                    {t('Datos de la etiqueta dudosos: las cifras no cuadran entre sí.')}
                                    {result.label_quality_note ? ` (${result.label_quality_note})` : ''}
                                </span>
                            </div>
                        )}
                        {describeGenericLink(result, t) && (
                            <div className={styles.attribution}>{describeGenericLink(result, t)}</div>
                        )}
                        {result.attribution && (
                            <div className={styles.attribution}>{result.attribution}</div>
                        )}
                    </div>
                    <button type="button" className={styles.addBtn} onClick={handleAdd}>
                        <Plus size={16} aria-hidden="true" />
                        <span>{t('Añadir al plato')}</span>
                    </button>
                </div>
            )}
            {result && (aviso === 'sent' || aviso === 'error' ? avisoEstado : (
                <Button variant="text" onClick={avisarDatosMal} disabled={aviso === 'sending'}>
                    <Flag size={16} aria-hidden="true" />
                    <span>{t('¿Algo no cuadra? Avisar')}</span>
                </Button>
            ))}
        </div>
    );
};

BarcodeScannerPanel.propTypes = {
    onAddProduct: PropTypes.func.isRequired,
    onClose: PropTypes.func.isRequired,
};

export default BarcodeScannerPanel;
