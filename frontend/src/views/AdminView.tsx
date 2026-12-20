import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { errorMessage, type Api } from '../api/client';
import { csvToRecords, downloadBlob } from '../lib/csv';

interface AdminViewProps {
  api: Api;
}

interface ModuleStats {
  moduleCode: string;
  moduleName: string;
  sessions: number;
  checkIns: number;
  flagged: number;
  verifiedRate: number;
  avgPerSession: number;
}

type ExportRow = Record<string, string>;

function buildModuleStats(rows: ExportRow[]): ModuleStats[] {
  const byModule = new Map<string, { name: string; sessions: Set<string>; checkIns: number; flagged: number }>();
  for (const row of rows) {
    const code = row.module_code || 'UNKNOWN';
    const entry = byModule.get(code) ?? { name: row.module_name, sessions: new Set<string>(), checkIns: 0, flagged: 0 };
    entry.sessions.add(row.session_id);
    entry.checkIns += 1;
    if (row.flagged_proxy === 'true') entry.flagged += 1;
    byModule.set(code, entry);
  }
  return Array.from(byModule, ([moduleCode, entry]) => ({
    moduleCode,
    moduleName: entry.name,
    sessions: entry.sessions.size,
    checkIns: entry.checkIns,
    flagged: entry.flagged,
    verifiedRate: entry.checkIns === 0 ? 0 : Math.round(((entry.checkIns - entry.flagged) / entry.checkIns) * 1000) / 10,
    avgPerSession: entry.sessions.size === 0 ? 0 : Math.round((entry.checkIns / entry.sessions.size) * 10) / 10,
  })).sort((a, b) => a.moduleCode.localeCompare(b.moduleCode));
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function AdminView({ api }: AdminViewProps) {
  const [rows, setRows] = useState<ExportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(csvToRecords(await api.exportCsvText()));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  const moduleStats = useMemo(() => buildModuleStats(rows), [rows]);
  const flaggedRows = useMemo(() => rows.filter((row) => row.flagged_proxy === 'true'), [rows]);
  const totalSessions = useMemo(() => new Set(rows.map((row) => row.session_id)).size, [rows]);

  async function handleExport() {
    setExporting(true);
    setExportError(null);
    try {
      const blob = await api.exportCsvBlob();
      const stamp = new Date().toISOString().slice(0, 10);
      downloadBlob(blob, `smartattend-powerbi-${stamp}.csv`);
    } catch (err) {
      setExportError(errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="stack">
      <section className="card">
        <div className="row row--between">
          <h2>Attendance analytics</h2>
          <div className="row">
            <button type="button" className="btn btn--ghost" onClick={() => void load()} disabled={loading}>
              {loading ? 'Loading…' : 'Refresh'}
            </button>
            <button type="button" className="btn" onClick={() => void handleExport()} disabled={exporting}>
              {exporting ? 'Exporting…' : 'Export Power BI CSV'}
            </button>
          </div>
        </div>
        {exportError && <p className="alert alert--error">{exportError}</p>}
        {error && <p className="alert alert--error">{error}</p>}

        <div className="stats">
          <div className="stat">
            <span className="stat__value">{rows.length}</span>
            <span className="stat__label">check-ins</span>
          </div>
          <div className="stat">
            <span className="stat__value">{totalSessions}</span>
            <span className="stat__label">sessions</span>
          </div>
          <div className="stat">
            <span className="stat__value">{flaggedRows.length}</span>
            <span className="stat__label">flagged proxy scans</span>
          </div>
        </div>
      </section>

      <section className="card">
        <h2>Verified attendance rate by module</h2>
        <p className="muted small">
          Share of geofence-verified check-ins that were not flagged as proxy scans.
        </p>
        {!loading && moduleStats.length === 0 ? (
          <p className="empty">
            No check-ins yet. Start a session as the Demo Teacher and scan it as the Demo Student.
          </p>
        ) : (
          <>
            <div className="chart">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={moduleStats} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="moduleCode" />
                  <YAxis domain={[0, 100]} unit="%" />
                  <Tooltip />
                  <Bar dataKey="verifiedRate" name="Verified rate" unit="%" fill="#6366f1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Module</th>
                    <th>Sessions</th>
                    <th>Check-ins</th>
                    <th>Avg / session</th>
                    <th>Flagged</th>
                    <th>Verified rate</th>
                  </tr>
                </thead>
                <tbody>
                  {moduleStats.map((stat) => (
                    <tr key={stat.moduleCode}>
                      <td>
                        <strong>{stat.moduleCode}</strong> <span className="muted">{stat.moduleName}</span>
                      </td>
                      <td>{stat.sessions}</td>
                      <td>{stat.checkIns}</td>
                      <td>{stat.avgPerSession}</td>
                      <td>{stat.flagged}</td>
                      <td>{stat.verifiedRate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section className="card">
        <h2>Flagged proxy scans</h2>
        {flaggedRows.length === 0 ? (
          <p className="empty">No suspicious scans detected.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Module</th>
                  <th>Session</th>
                  <th>Scanned at</th>
                  <th>Distance</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {flaggedRows.map((row) => (
                  <tr key={row.record_id}>
                    <td>
                      {row.student_name}
                      <br />
                      <span className="muted small">{row.student_email}</span>
                    </td>
                    <td>{row.module_code}</td>
                    <td>{row.session_title}</td>
                    <td>{formatDate(row.scanned_at)}</td>
                    <td>{row.distance_meters} m</td>
                    <td>
                      <span className="badge badge--warn">{row.flag_reason || 'Flagged'}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
