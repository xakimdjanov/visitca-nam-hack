import { useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { entryRoute } from '../../lib/checkin';
import { Spinner } from '../../ui';
import { PageError } from '../../components/layout';

/** /q/:code — entry QR on a festival / place poster: resolve and open the page (G-00, QR-first). */
export default function QrEntryPage() {
  const { code } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const done = useRef(false);
  const { data, error, refetch } = useQuery({ queryKey: ['qr', code], queryFn: () => api.get(`/qr/${encodeURIComponent(code)}/resolve`), retry: false });

  useEffect(() => {
    if (!data || done.current) return;
    done.current = true;
    if (data.kind === 'checkpoint') navigate(`/c/${code}`, { replace: true });
    else navigate(entryRoute(data), { replace: true, state: { fromQr: true } });
  }, [data, code, navigate]);

  if (error) return <PageError error={error} onRetry={refetch} />;
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 text-label-secondary" role="status">
      <Spinner size={32} />
      <span className="text-subhead">{t('qr.opening')}</span>
    </div>
  );
}
