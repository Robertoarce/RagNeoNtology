import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { useDomain } from '../lib/domain';
import { formatNumber } from '../lib/format';
import { GraphView } from '../components/GraphView';
import { Chip, ErrorState, Loading, SectionLabel, Stat } from '../components/ui';

export function OrbitInsights() {
  const domain = useDomain();
  const overview = useAsync(() => api.orbitOverview(), []);
  const [bodyId, setBodyId] = useState('');

  const bodies = overview.data?.bodies ?? [];

  // Default to the most-visited body: that is the interesting page.
  useEffect(() => {
    if (bodyId || !bodies.length) return;
    const busiest = [...bodies].sort((a, b) => b.missions - a.missions)[0];
    if (busiest) setBodyId(busiest.body.id);
  }, [bodyId, bodies]);

  const detail = useAsync(
    () => (bodyId ? api.orbitBody(bodyId) : Promise.resolve(null)),
    [bodyId],
  );

  const data = detail.data;
  const pickable = useMemo(
    () => bodies.filter((row) => ['og:Planet', 'og:DwarfPlanet', 'og:Moon', 'og:Star'].includes(row.body.type)),
    [bodies],
  );

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 md:px-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label mb-1">{domain.copy.insightsKicker}</div>
          <h2 className="display text-[22px] text-bone">{domain.copy.insightsTitle}</h2>
          <p className="mt-1 max-w-[62ch] text-[12.5px] leading-relaxed text-mute">
            Pick a body and the graph walks every mission that reached it, what those missions found
            there, and which agency got there first. Nothing is ranked by text similarity — it is all
            traversal.
          </p>
        </div>
        <label className="flex items-center gap-2">
          <span className="label">Body</span>
          <select
            className="field !h-[34px] w-[240px] !text-[12px]"
            value={bodyId}
            onChange={(event) => setBodyId(event.target.value)}
          >
            {pickable.map((row) => (
              <option key={row.body.id} value={row.body.id}>
                {row.body.label} · {row.missions} missions
              </option>
            ))}
          </select>
        </label>
      </div>

      {detail.error ? (
        <div className="mt-4">
          <ErrorState error={detail.error} onRetry={detail.reload} />
        </div>
      ) : !data ? (
        <Loading label="Tracing the orbits" />
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-white/[0.07] bg-white/[0.06] md:grid-cols-5">
            {[
              { label: 'Missions that went', value: formatNumber(data.metrics.missions), hint: `of ${overview.data?.totalMissions ?? 0} in the graph` },
              { label: 'Moons in this graph', value: formatNumber(data.metrics.moons), hint: data.moons.length ? data.moons.map((moon) => moon.label).slice(0, 3).join(', ') : 'none catalogued' },
              { label: 'Discoveries', value: formatNumber(data.metrics.discoveries), hint: data.discoveries[0]?.label ?? 'none attached' },
              {
                label: 'Distance from the Sun',
                value: data.metrics.distanceAu ? `${data.metrics.distanceAu} AU` : '—',
                hint: data.body.type === 'og:Star' ? 'the centre' : 'mean orbital distance',
                accent: true,
              },
              { label: 'Agencies involved', value: formatNumber(data.metrics.agencies), hint: data.agencies.map((agency) => agency.label).join(', ') || '—' },
            ].map((metric) => (
              <div key={metric.label} className="bg-ink-850 px-4 py-3">
                <Stat value={metric.value} label={metric.label} hint={metric.hint} accent={metric.accent} />
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-[1.35fr_1fr]">
            <div className="panel overflow-hidden !p-0">
              <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2.5">
                <div>
                  <span className="label">Neighbourhood</span>
                  <span className="mono ml-2 text-[10px] text-dim">
                    {data.subgraph.nodes.length} nodes · {data.subgraph.edges.length} edges
                  </span>
                </div>
                <Chip tone="acid">{data.body.label}</Chip>
              </div>
              <div className="graph-shell relative h-[380px]">
                <div className="graph-grid" />
                <GraphView
                  nodes={data.subgraph.nodes}
                  edges={data.subgraph.edges}
                  layout="fcose"
                  highlightIds={[data.body.id]}
                  compact
                  fitPadding={26}
                />
              </div>
            </div>

            <div className="panel !p-0 overflow-hidden">
              <div className="border-b border-white/[0.06] px-3.5 py-2.5">
                <span className="label">Missions that reached it</span>
              </div>
              <div className="max-h-[380px] overflow-y-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Mission</th>
                      <th className="text-right">Launched</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.missions.map((mission) => (
                      <tr key={mission.id}>
                        <td>
                          <div className="text-[12px] text-bone-dim">{mission.label}</div>
                          <div className="mono text-[9.5px] text-dim">{mission.classLabel}</div>
                        </td>
                        <td className="text-right num text-[12px]">{String(mission.props.launchYear ?? '—')}</td>
                        <td>
                          <Chip tone={mission.props.status === 'active' ? 'mint' : 'default'}>
                            {String(mission.props.status)}
                          </Chip>
                        </td>
                      </tr>
                    ))}
                    {!data.missions.length ? (
                      <tr>
                        <td colSpan={3} className="px-3 py-6 text-center text-[12px] text-dim">
                          Nothing in this graph has been here.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="panel !p-0 overflow-hidden">
              <div className="border-b border-white/[0.06] px-3.5 py-2.5">
                <span className="label">What was found here</span>
              </div>
              <ul className="divide-y divide-white/[0.04]">
                {data.discoveries.map((discovery) => (
                  <li key={discovery.id} className="px-3.5 py-2.5">
                    <div className="text-[12px] text-bone-dim">{discovery.label}</div>
                    <div className="mono mt-0.5 text-[9.5px] uppercase tracking-[0.06em] text-dim">
                      {String(discovery.props.year)}
                    </div>
                  </li>
                ))}
                {!data.discoveries.length ? (
                  <li className="px-3.5 py-6 text-center text-[12px] text-dim">No discoveries recorded.</li>
                ) : null}
              </ul>
            </div>

            <div className="panel !p-0 overflow-hidden">
              <div className="border-b border-white/[0.06] px-3.5 py-2.5">
                <span className="label">Orbital context</span>
              </div>
              <div className="space-y-2 px-3.5 py-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-[12px] text-mute">Orbits</span>
                  <span className="text-[12px] text-bone-dim">{data.parent?.label ?? 'the Sun'}</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-[12px] text-mute">Radius</span>
                  <span className="num text-[12px] text-bone-dim">
                    {formatNumber(Number(data.body.props.radiusKm ?? 0))} km
                  </span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-[12px] text-mute">Mean temperature</span>
                  <span className="num text-[12px] text-bone-dim">
                    {String(data.body.props.meanTempC ?? '—')} °C
                  </span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-[12px] text-mute">Known moons (total)</span>
                  <span className="num text-[12px] text-bone-dim">{String(data.body.props.moonCount ?? '—')}</span>
                </div>
                {data.moons.length ? (
                  <div className="border-t border-white/[0.05] pt-2">
                    <div className="label !text-[9px] mb-1.5">Moons in this graph</div>
                    <div className="flex flex-wrap gap-1">
                      {data.moons.map((moon) => (
                        <Chip key={moon.id}>{moon.label}</Chip>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── catalogue + agencies ─────────────────────────────────────────── */}
      <div className="mt-8 grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <SectionLabel right={<span className="mono text-[10px] text-dim">ordered by distance</span>}>
            The catalogue
          </SectionLabel>
          <div className="panel !p-0 overflow-hidden">
            <table className="table">
              <thead>
                <tr>
                  <th>Body</th>
                  <th className="text-right">AU</th>
                  <th className="text-right">Moons</th>
                  <th className="text-right">Missions</th>
                  <th className="text-right">Findings</th>
                </tr>
              </thead>
              <tbody>
                {bodies.map((row) => (
                  <tr
                    key={row.body.id}
                    onClick={() => setBodyId(row.body.id)}
                    className="cursor-pointer"
                    style={row.body.id === bodyId ? { background: 'rgba(255,255,255,.05)' } : undefined}
                  >
                    <td>
                      <div className="text-[12px] text-bone-dim">{row.body.label}</div>
                      <div className="mono text-[9px] uppercase tracking-[0.06em] text-dim">
                        {row.body.classLabel}
                      </div>
                    </td>
                    <td className="text-right num text-[11.5px] text-mute">
                      {Number(row.body.props.distanceAu ?? 0) || '—'}
                    </td>
                    <td className="text-right num text-[11.5px]">{row.moons || '—'}</td>
                    <td className="text-right num text-[11.5px]">{row.missions || '—'}</td>
                    <td className="text-right num text-[11.5px]">{row.discoveries || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <SectionLabel right={<span className="mono text-[10px] text-dim">reach by agency</span>}>
            Who got where
          </SectionLabel>
          <div className="space-y-2">
            {(overview.data?.agencies ?? []).map((row) => (
              <div key={row.agency.id} className="panel !p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] text-bone">{row.agency.label}</span>
                  <span className="mono text-[9.5px] uppercase tracking-[0.06em] text-dim">
                    {row.missions} missions
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {row.bodies.map((body) => (
                    <span key={body.id} className="chip !h-[18px] !text-[8.5px]">
                      {body.label}
                    </span>
                  ))}
                </div>
              </div>
            ))}
            {!overview.data?.agencies.length ? (
              <p className="text-[12px] text-dim">No agencies in the graph.</p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
