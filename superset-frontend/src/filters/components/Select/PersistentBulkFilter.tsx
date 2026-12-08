import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { SupersetClient } from '@superset-ui/core';
import { parseIds } from './ids';

type Props = {
  formData: { nativeFilterId?: string; groupby?: string[] };
  filterState: { value?: unknown };
  setDataMask: (mask: {
    extraFormData: { filters: { col: string; op: 'IN'; val: string[] }[] };
    filterState: { value: string[]; label: string };
  }) => void;
  clearAllTrigger?: boolean;
  onClearAllComplete?: (id: string) => void;
};
type Root = { dashboardInfo?: { id?: number } };
export default function PersistentBulkFilter(p: Props) {
  const dashboardId = useSelector((s: Root) => s.dashboardInfo?.id);
  const filterId = p.formData.nativeFilterId;
  const col = p.formData.groupby?.[0];
  const endpoint = `/api/v1/topi_bulk_filter/${dashboardId}/${encodeURIComponent(filterId || '')}`;
  const [raw, setRaw] = useState('');
  const [saved, setSaved] = useState<string[]>([]);
  const [busy, setBusy] = useState(true);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState('Loading saved list…');
  const [error, setError] = useState(false);
  const generation = useRef(0);
  const emitRef = useRef(p.setDataMask);
  emitRef.current = p.setDataMask;
  const parsed = parseIds(raw);
  const emit = (ids: string[]) => {
    if (!col) return;
    // 0 is reserved: configure only strictly positive Profile IDs.
    emitRef.current({
      extraFormData: {
        filters: [{ col, op: 'IN', val: ids.length ? ids : ['0'] }],
      },
      filterState: {
        value: ids.length ? ids : ['0'],
        label: `${ids.length} Profiles`,
      },
    });
  };
  useEffect(() => {
    const run = ++generation.current;
    setReady(false);
    setBusy(true);
    setRaw('');
    setSaved([]);
    setError(false);
    if (!dashboardId || !filterId || !col) {
      setMessage('Open the configured dashboard to use this filter.');
      setBusy(false);
      return undefined;
    }
    emit([]);
    SupersetClient.get({ endpoint })
      .then(({ json }) => {
        if (run !== generation.current) return;
        if (
          !Array.isArray(json.ids) ||
          !json.ids.every((v: unknown) => typeof v === 'string')
        )
          throw new Error('Invalid response');
        const checked = parseIds(json.ids.join('\n'));
        if (!checked.ok) throw new Error('Invalid saved IDs');
        setSaved(checked.ids);
        setRaw(checked.ids.join('\n'));
        emit(checked.ids);
        setReady(true);
        setMessage(
          `${checked.ids.length} saved IDs loaded. Click dashboard Apply filters if needed.`,
        );
      })
      .catch(() => {
        if (run === generation.current) {
          setError(true);
          setMessage('Load failed. Reload dashboard to retry.');
        }
      })
      .finally(() => {
        if (run === generation.current) setBusy(false);
      });
    return () => {
      generation.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, col, dashboardId, filterId]);
  useEffect(() => {
    if (p.clearAllTrigger && filterId && !busy) {
      setRaw('');
      emit([]);
      setMessage('Cleared for this session; saved list unchanged.');
      p.onClearAllComplete?.(filterId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.clearAllTrigger, busy, filterId]);
  const save = async () => {
    if (!ready || busy || !parsed.ok) return;
    const ids = parsed.ids;
    const run = generation.current;
    setBusy(true);
    setError(false);
    try {
      await SupersetClient.put({ endpoint, jsonPayload: { ids } });
      if (run !== generation.current) return;
      setSaved(ids);
      setRaw(ids.join('\n'));
      emit(ids);
      setMessage('Saved. Click dashboard Apply filters to refresh charts.');
    } catch {
      if (run === generation.current) {
        setError(true);
        setMessage(
          'Save failed; previous saved list retained (reload to verify).',
        );
      }
    } finally {
      if (run === generation.current) setBusy(false);
    }
  };
  return (
    <div style={{ width: '100%', minWidth: 180 }}>
      <textarea
        aria-label="Profile IDs"
        rows={6}
        style={{ width: '100%', resize: 'vertical' }}
        maxLength={65536}
        disabled={!ready || busy}
        value={raw}
        onChange={e => setRaw(e.target.value)}
        placeholder="Paste Profile IDs from Excel"
      />
      <div>
        {parsed.ids.length} valid · {parsed.duplicates} duplicate ·{' '}
        {parsed.invalid.length} invalid · {saved.length} saved
      </div>
      {!parsed.ok && (
        <div role="alert">Invalid IDs or limit exceeded (1000).</div>
      )}
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        <button
          type="button"
          disabled={!ready || busy || !parsed.ok}
          onClick={() => {
            emit(parsed.ids);
            setMessage('Staged. Click dashboard Apply filters.');
          }}
        >
          Apply
        </button>
        <button
          type="button"
          disabled={!ready || busy || !parsed.ok}
          onClick={save}
        >
          Save &amp; Apply
        </button>
        <button
          type="button"
          disabled={!ready || busy}
          onClick={() => {
            setRaw(saved.join('\n'));
            emit(saved);
            setMessage('Saved list restored.');
          }}
        >
          Restore
        </button>
      </div>
      <div role={error ? 'alert' : 'status'}>{message}</div>
    </div>
  );
}
