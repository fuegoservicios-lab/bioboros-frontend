import { useId, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { authClient, sendEmailOtp } from '../authClient';
import Wordmark from '../components/common/Wordmark';
import { useAssessment } from '../context/AssessmentContext';
import { verifyEmailOtpFirstParty } from '../utils/firstPartySession';
import { clearOAuthReturnTo, setOAuthReturnTo } from '../utils/oauthReturnTo';
import styles from './VerificadoresPage.module.css';

// [I18N-EXEMPT: acceso interno al panel de administración, solo español]
const TEXTOS = {
    insignia: 'Acceso interno',
    ariaLogin: 'Acceso al panel de administración',
    titulo: 'Panel de administración',
    desc: 'Inicia sesión con tu cuenta de administrador para entrar al panel.',
    google: 'Continuar con Google',
    googleCargando: 'Conectando con Google…',
    separadorO: 'o',
    correo: 'Correo de administrador',
    enviarCodigo: 'Enviar código',
    enviandoCodigo: 'Enviando código…',
    codigo: 'Código de verificación',
    placeholderCodigo: '000000',
    entrarPanel: 'Entrar al panel',
    verificandoCodigo: 'Verificando…',
    otroCorreo: 'Usar otro correo',
    errorCorreoVacio: 'Ingresa tu correo de administrador.',
    errorCodigoCorto: 'Ingresa el código recibido por correo.',
    errorOtp: 'No se pudo enviar o verificar el código.',
    errorGoogle: 'No se pudo iniciar sesión con Google.',
};

function GoogleIcono() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.5c-.2 1.2-.9 2.3-2 3v2.5h3.2c1.9-1.7 3.1-4.3 3.1-7.4z" />
            <path d="M12 22c2.7 0 5-.9 6.7-2.4l-3.2-2.5c-.9.6-2.1 1-3.5 1-2.7 0-4.9-1.8-5.7-4.2H3v2.6C4.7 19.8 8.1 22 12 22z" />
            <path d="M6.3 13.9c-.2-.6-.3-1.2-.3-1.9s.1-1.3.3-1.9V7.5H3C2.4 8.9 2 10.4 2 12s.4 3.1 1 4.5l3.3-2.6z" />
            <path d="M12 5.9c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8.1 2 4.7 4.2 3 7.5l3.3 2.6C7.1 7.7 9.3 5.9 12 5.9z" />
        </svg>
    );
}

export default function AdminLoginPage() {
    const { session, loadingAuth, isGuest } = useAssessment();
    const idCorreo = useId();
    const idCodigo = useId();
    const [correo, setCorreo] = useState('');
    const [paso, setPaso] = useState('email'); // 'email' | 'code'
    const [codigo, setCodigo] = useState('');
    const [enviando, setEnviando] = useState(false);
    const [googleCargando, setGoogleCargando] = useState(false);
    const [error, setError] = useState('');

    if (loadingAuth) return <div className="page-loader" />;
    if (session && !isGuest) {
        clearOAuthReturnTo();
        return <Navigate to="/admin" replace />;
    }

    const entrarGoogle = async () => {
        if (googleCargando) return;
        setGoogleCargando(true);
        setError('');
        try { sessionStorage.setItem('mf_oauth_pending', '1'); } catch { /* noop */ }
        setOAuthReturnTo('/admin');
        try {
            const { error: oauthErr } = await authClient.auth.signInWithOAuth({
                provider: 'google',
                options: { redirectTo: `${window.location.origin}/admin` },
            });
            if (oauthErr) throw oauthErr;
        } catch (err) {
            try { sessionStorage.removeItem('mf_oauth_pending'); } catch { /* noop */ }
            clearOAuthReturnTo();
            setError(err?.message || TEXTOS.errorGoogle);
            setGoogleCargando(false);
        }
    };

    const enviarCodigo = async (e) => {
        e.preventDefault();
        if (enviando) return;
        const limpio = correo.trim();
        if (!limpio) {
            setError(TEXTOS.errorCorreoVacio);
            return;
        }
        setError('');
        setEnviando(true);
        try {
            const { error: sendErr } = await sendEmailOtp(limpio);
            if (sendErr) {
                setError(sendErr.message || TEXTOS.errorOtp);
                return;
            }
            setPaso('code');
        } catch {
            setError(TEXTOS.errorOtp);
        } finally {
            setEnviando(false);
        }
    };

    const verificarCodigo = async (e) => {
        e.preventDefault();
        if (enviando) return;
        const limpio = codigo.trim();
        if (limpio.length < 4) {
            setError(TEXTOS.errorCodigoCorto);
            return;
        }
        setError('');
        setEnviando(true);
        try {
            const { error: otpErr } = await verifyEmailOtpFirstParty(correo.trim(), limpio);
            if (otpErr) {
                setError(otpErr.message || TEXTOS.errorOtp);
                return;
            }
            clearOAuthReturnTo();
            window.location.assign('/admin');
        } catch {
            setError(TEXTOS.errorOtp);
        } finally {
            setEnviando(false);
        }
    };

    return (
        <main className={`${styles.pantalla} ${styles.centro}`}>
            <section className={styles.loginTarjeta} aria-label={TEXTOS.ariaLogin}>
                <div className={styles.marca}>
                    <Wordmark size={26} />
                    <span className={styles.insignia}>
                        <ShieldCheck size={13} strokeWidth={2.2} aria-hidden="true" />
                        {TEXTOS.insignia}
                    </span>
                </div>
                <div>
                    <h1 className={styles.loginTitulo}>{TEXTOS.titulo}</h1>
                    <p className={styles.loginDesc}>{TEXTOS.desc}</p>
                </div>
                <div className={styles.formulario}>
                    <button
                        type="button"
                        className={styles.secundario}
                        onClick={entrarGoogle}
                        disabled={googleCargando || enviando}
                    >
                        <GoogleIcono />
                        {googleCargando ? TEXTOS.googleCargando : TEXTOS.google}
                    </button>
                    <div className={styles.separador}><span>{TEXTOS.separadorO}</span></div>
                    {paso === 'email' ? (
                        <form className={styles.formulario} onSubmit={enviarCodigo}>
                            <div className={styles.campo}>
                                <label htmlFor={idCorreo} className={styles.etiqueta}>{TEXTOS.correo}</label>
                                <input
                                    id={idCorreo}
                                    className={styles.input}
                                    type="email"
                                    autoComplete="email"
                                    required
                                    value={correo}
                                    onChange={(e) => setCorreo(e.target.value)}
                                />
                            </div>
                            {error && <p className={styles.error} role="alert">{error}</p>}
                            <button type="submit" className={styles.primario} disabled={enviando}>
                                {enviando ? TEXTOS.enviandoCodigo : TEXTOS.enviarCodigo}
                            </button>
                        </form>
                    ) : (
                        <form className={styles.formulario} onSubmit={verificarCodigo}>
                            <div className={styles.campo}>
                                <label htmlFor={idCodigo} className={styles.etiqueta}>{TEXTOS.codigo}</label>
                                <input
                                    id={idCodigo}
                                    className={styles.input}
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    placeholder={TEXTOS.placeholderCodigo}
                                    maxLength={6}
                                    required
                                    value={codigo}
                                    onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
                                />
                            </div>
                            {error && <p className={styles.error} role="alert">{error}</p>}
                            <button type="submit" className={styles.primario} disabled={enviando}>
                                {enviando ? TEXTOS.verificandoCodigo : TEXTOS.entrarPanel}
                            </button>
                            <button
                                type="button"
                                className={styles.botonTexto}
                                onClick={() => { setPaso('email'); setCodigo(''); setError(''); }}
                            >
                                {TEXTOS.otroCorreo}
                            </button>
                        </form>
                    )}
                </div>
            </section>
        </main>
    );
}
