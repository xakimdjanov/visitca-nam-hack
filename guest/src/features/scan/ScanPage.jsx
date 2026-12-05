import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { X, Lightning, Keyboard, CameraSlash, QrCode } from '@phosphor-icons/react';
import { Button, CodeInput, IconButton, Sheet } from '../../ui';
import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { parseScan, entryRoute } from '../../lib/checkin';
import { permissionState, rememberPermission } from '../../lib/geo';
import { useActiveQuest } from '../../lib/queries';
import { useBack } from '../../components/layout';
import { PermissionPrimer } from '../../components/sheets/PermissionPrimer';

/** Manual code entry (6 chars, no I/L/O) — resolve first: entry QR opens the page, checkpoint checks in. */
function ManualSheet({ open, onClose }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api.get(`/qr/${code}/resolve`);
      if (r.kind === 'entry') navigate(entryRoute(r), { replace: true, state: { fromQr: true } });
      else navigate(`/c/${code}`, { replace: true });
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('scan.enterCode')}
      footer={<Button block size="l" disabled={code.length < 6} loading={busy} onClick={submit}>{t('common.continue')}</Button>}
    >
      <p className="mb-4 text-subhead text-label-secondary">{t('scan.codeHint')}</p>
      <CodeInput value={code} onChange={(v) => { setCode(v); setError(null); }} label={t('scan.enterCode')} error={error} autoFocus />
    </Sheet>
  );
}

/** G-20 · QR skaner — own primer before the camera prompt; manual code always available. */
export default function ScanPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const back = useBack('/');
  const [params] = useSearchParams();
  const active = useActiveQuest();
  const videoRef = useRef(null);
  const scannerRef = useRef(null);
  const handled = useRef(false);
  const [camera, setCamera] = useState(() => (permissionState('camera') === 'granted' ? 'starting' : 'primer'));
  const [manual, setManual] = useState(params.get('manual') === '1');
  const [flash, setFlash] = useState({ available: false, on: false });
  const [notOurs, setNotOurs] = useState(false);

  // Scanner lives while the camera is wanted ('starting' -> 'on'); the starting->on change must NOT tear it down.
  const wantCamera = camera === 'starting' || camera === 'on';
  useEffect(() => {
    if (!wantCamera) return undefined;
    // getUserMedia exists only in a secure context (HTTPS or localhost) — e.g. http://192.168.x.x has no camera.
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setCamera('insecure');
      return undefined;
    }
    let cancelled = false;
    (async () => {
      const { default: QrScanner } = await import('qr-scanner');
      if (cancelled || !videoRef.current) return;
      const scanner = new QrScanner(videoRef.current, (result) => {
        if (handled.current) return;
        const parsed = parseScan(result.data);
        if (!parsed) {
          setNotOurs(true);
          return;
        }
        handled.current = true;
        navigator.vibrate?.(30);
        scanner.stop();
        if (parsed.kind === 'entry') navigate(`/q/${parsed.code}`, { replace: true });
        else navigate(`/c/${encodeURIComponent(parsed.code || parsed.token)}`, { replace: true });
      }, { returnDetailedScanResult: true, preferredCamera: 'environment', highlightScanRegion: false, maxScansPerSecond: 8 });
      scannerRef.current = scanner;
      try {
        await scanner.start();
        if (cancelled) return;
        rememberPermission('camera', 'granted');
        setCamera('on');
        setFlash({ available: await scanner.hasFlash().catch(() => false), on: false });
      } catch {
        if (cancelled) return;
        // qr-scanner reports every failure as "Camera not found." — ask the Permissions API whether it was a refusal.
        const state = await navigator.permissions?.query({ name: 'camera' }).then((r) => r.state).catch(() => null);
        if (state === 'denied') {
          rememberPermission('camera', 'denied');
          setCamera('denied');
        } else {
          setCamera('unavailable');
        }
      }
    })();
    return () => {
      cancelled = true;
      scannerRef.current?.destroy();
      scannerRef.current = null;
    };
  }, [wantCamera, navigate]);

  useEffect(() => {
    if (!notOurs) return undefined;
    const id = setTimeout(() => setNotOurs(false), 2500);
    return () => clearTimeout(id);
  }, [notOurs]);

  const toggleFlash = async () => {
    await scannerRef.current?.toggleFlash();
    setFlash((f) => ({ ...f, on: !f.on }));
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-black text-white">
      <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" muted playsInline aria-hidden />
      <div aria-hidden className="absolute inset-0 bg-black/35" />

      <header className="safe-top relative z-10 flex items-center justify-between px-4 pt-3">
        <IconButton icon={X} label={t('common.close')} onClick={back} variant="clear" />
        {flash.available && <IconButton icon={Lightning} label={t('scan.flash')} onClick={toggleFlash} variant="clear" className={flash.on ? '!bg-white !text-black' : ''} />}
      </header>

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-8 text-center">
        {['denied', 'insecure', 'unavailable'].includes(camera) ? (
          <div className="flex flex-col items-center gap-3">
            <CameraSlash size={56} aria-hidden />
            <h1 className="text-title2">{t(`scan.${camera}Title`)}</h1>
            <p className="text-subhead text-white/80">{t(`scan.${camera}Body`)}</p>
            {camera === 'unavailable' && <Button variant="glass" onClick={() => setCamera('starting')}>{t('common.retry')}</Button>}
            <Button variant="glass" onClick={() => setManual(true)} icon={Keyboard}>{t('scan.enterCode')}</Button>
          </div>
        ) : (
          <>
            <div className="relative aspect-square w-full max-w-[280px] rounded-xl border-2 border-white/80 shadow-[0_0_0_100vmax_rgba(0,0,0,0.25)]">
              {camera !== 'on' && <QrCode size={64} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-50" aria-hidden />}
            </div>
            <p className="mt-6 text-headline" role="status" aria-live="polite">
              {notOurs ? t('scan.notOurs') : t('scan.hint')}
            </p>
            {active && <p className="mt-1 text-subhead text-white/80">{t('scan.activeQuest', { title: active.title })}</p>}
            {camera === 'dismissed' && <Button className="mt-4" variant="glass" onClick={() => setCamera('starting')}>{t('scan.enableCamera')}</Button>}
          </>
        )}
      </div>

      <footer className="relative z-10 flex justify-center px-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}>
        <Button variant="glass" size="l" icon={Keyboard} onClick={() => setManual(true)} className="!text-white">{t('scan.enterCode')}</Button>
      </footer>

      <PermissionPrimer kind="camera" open={camera === 'primer'} onClose={() => setCamera('dismissed')} onAllow={() => setCamera('starting')} />
      <ManualSheet open={manual} onClose={() => setManual(false)} />
    </div>
  );
}
