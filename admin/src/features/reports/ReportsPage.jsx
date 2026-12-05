import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { DownloadSimple, Printer, Info } from '@phosphor-icons/react';
import { api, request } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { useFormat, todayTashkent } from '../../lib/format';
import { Button, Card, Select, Skeleton, Alert, useToast } from '../../ui';
import { PageHeader } from '../../components/Shell';

const COLS = ['uniqueCheckInUsers', 'visits', 'completedQuests', 'natureViews'];
const K_MIN = 10; // fallback; the server sends kAnonymity and masks small counts itself

/** Last 12 calendar months, newest first: { value: 'YYYY-MM', from, to }. */
function months() {
  const [y, m] = todayTashkent().split('-').map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    const yy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const last = new Date(Date.UTC(yy, d.getUTCMonth() + 1, 0)).getUTCDate();
    return { value: `${yy}-${mm}`, from: `${yy}-${mm}-01`, to: `${yy}-${mm}-${String(last).padStart(2, '0')}` };
  });
}

/** C-03 · Hisobotlar — GET /admin/analytics/by-region (server-side k-anonymity) + audited POST /admin/reports/export. */
export default function ReportsPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const toast = useToast();
  const list = useMemo(months, []);
  const [month, setMonth] = useState(list[0].value);
  const [exporting, setExporting] = useState(false);
  const range = list.find((x) => x.value === month);
  const q = useQuery({
    queryKey: ['analytics', 'by-region', range.from, range.to],
    queryFn: () => api.get('/admin/analytics/by-region', { from: range.from, to: range.to }),
  });
  const data = q.data;
  const k = typeof data?.kAnonymity === 'number' ? data.kAnonymity : K_MIN;
  const noData = data && !data.coverage?.hasData;
  // no events at all -> "—" (not "<10"); masked -> "<k"; real value -> number
  const show = (cell) => (noData || !cell ? '—' : cell.masked ? `<${k}` : cell.value == null ? '—' : f.number(cell.value));
  const monthLabel = f.monthKey;

  const exportCsv = async () => {
    setExporting(true);
    try {
      const blob = await request('POST', '/admin/reports/export', { body: { type: 'by-region', format: 'csv', from: range.from, to: range.to }, blob: true });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hisobot-${month}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      toast.show({ type: 'error', text: errorText(e, t) });
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <PageHeader title={t('reports.title')} subtitle={t('reports.subtitle')} />
      <div className="grid gap-5 xl:grid-cols-[340px_1fr]">
        <Card title={t('reports.params')} className="self-start print:hidden">
          <div className="flex flex-col gap-4">
            <Select label={t('reports.period')} value={month} onChange={(e) => setMonth(e.target.value)} options={list.map((x) => ({ value: x.value, label: monthLabel(x.value) }))} />
            <div>
              <p className="field-label">{t('reports.scope')}</p>
              <p className="text-subhead">{data?.parent?.name || '—'} · {t('reports.byDistrict')}</p>
            </div>
            <p className="text-footnote text-label-secondary">{noData ? t('reports.noData') : t('reports.note')}</p>
          </div>
        </Card>
        <Card
          title={`${t('reports.preview')} · ${monthLabel(month)}`}
          actions={<div className="flex gap-2 print:hidden"><Button variant="gray" icon={DownloadSimple} loading={exporting} disabled={!data} onClick={exportCsv}>CSV</Button><Button icon={Printer} disabled={!data} onClick={() => window.print()}>PDF</Button></div>}
        >
          {q.error ? <Alert tone="danger">{errorText(q.error, t)}</Alert> : (
            <div className="overflow-hidden rounded-md border border-stroke">
              <table className="w-full text-subhead">
                <thead className="bg-table-head text-footnote text-label-secondary">
                  <tr><th scope="col" className="h-10 px-3 text-left font-normal">{t('reports.district')}</th>{COLS.map((c) => <th key={c} scope="col" className="h-10 px-3 text-right font-normal">{t(`reports.col.${c}`)}</th>)}</tr>
                </thead>
                <tbody>
                  {q.isLoading ? Array.from({ length: 5 }, (_, i) => <tr key={i} className="border-t border-stroke"><td colSpan={5} className="p-3"><Skeleton className="h-5" /></td></tr>) : (data?.items || []).map((r) => (
                    <tr key={r.region.id} className="h-11 border-t border-stroke">
                      <th scope="row" className="px-3 text-left font-semibold">{r.region.name}</th>
                      {COLS.map((c) => <td key={c} className="tnum px-3 text-right">{show(r[c])}</td>)}
                    </tr>
                  ))}
                  {data && (
                    <tr className="h-11 border-t border-stroke bg-table-head font-semibold">
                      <th scope="row" className="px-3 text-left">{t('reports.total')}</th>
                      {COLS.map((c) => <td key={c} className="tnum px-3 text-right">{show(data.total?.[c])}</td>)}
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-4 flex items-start gap-2 rounded-sm bg-status-info-bg px-3 py-2.5 text-footnote text-status-info"><Info size={16} className="mt-0.5 shrink-0" aria-hidden />{t('reports.kNote', { k })}</p>
        </Card>
      </div>
    </>
  );
}
