import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { formatMoney, formatNumber } from '../lib/format';
import { GraphView } from '../components/GraphView';
import { Chip, EmptyState, ErrorState, Loading, Meter, SectionLabel, Stat } from '../components/ui';

export function SupplyInsights() {
  const concentration = useAsync(() => api.concentration(), []);
  const exposure = useAsync(() => api.exposure(), []);
  const [supplierId, setSupplierId] = useState<string>('');

  const suppliers = concentration.data?.rows ?? [];
  // Default to the riskiest supplier: that is the story the page exists to tell.
  const supplierOptions = useMemo(
    () => [...suppliers].sort((a, b) => b.riskScore - a.riskScore),
    [suppliers],
  );
  useEffect(() => {
    if (!supplierId && supplierOptions.length) setSupplierId(supplierOptions[0]!.supplier.id);
  }, [supplierId, supplierOptions]);

  const impact = useAsync(
    () => (supplierId ? api.impact(supplierId) : Promise.resolve(null)),
    [supplierId],
  );

  const data = impact.data;

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 md:px-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label mb-1">Impact analysis</div>
          <h2 className="display text-[22px] text-bone">Where risk lands</h2>
          <p className="mt-1 max-w-[62ch] text-[12.5px] leading-relaxed text-mute">
            Traverse from a supplier through the bill of materials to the products, customers and
            revenue it carries. One query, four hops, no join fan-out.
          </p>
        </div>
        <label className="flex items-center gap-2">
          <span className="label">Supplier</span>
          <select
            className="field !h-[34px] w-[240px] !text-[12px]"
            value={supplierId}
            onChange={(event) => setSupplierId(event.target.value)}
          >
            {supplierOptions.map((row) => (
              <option key={row.supplier.id} value={row.supplier.id}>
                {row.supplier.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {impact.error ? (
        <div className="mt-4">
          <ErrorState error={impact.error} onRetry={impact.reload} />
        </div>
      ) : !data ? (
        <Loading label="Traversing the graph" />
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-white/[0.07] bg-white/[0.06] md:grid-cols-5">
            {[
              { label: 'Products affected', value: formatNumber(data.metrics.productsAffected), hint: 'finished goods + kits' },
              { label: 'Customers exposed', value: formatNumber(data.metrics.customersExposed), hint: 'reachable accounts' },
              {
                label: 'Revenue at risk',
                value: formatMoney(data.metrics.revenueAtRiskEur),
                hint: 'annual, list price',
                accent: true,
              },
              { label: 'Materials in path', value: formatNumber(data.metrics.materialsAffected), hint: 'items + components' },
              { label: 'Open risks', value: formatNumber(data.metrics.openRisks), hint: 'attached to the path' },
            ].map((metric) => (
              <div key={metric.label} className="bg-ink-850 px-4 py-3">
                <Stat value={metric.value} label={metric.label} hint={metric.hint} accent={metric.accent} />
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-[1.45fr_1fr]">
            <div className="panel overflow-hidden !p-0">
              <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2.5">
                <div>
                  <span className="label">Exposure subgraph</span>
                  <span className="mono ml-2 text-[10px] text-dim">
                    {data.subgraph.nodes.length} nodes · {data.subgraph.edges.length} edges
                  </span>
                </div>
                <Chip>{data.seed.label}</Chip>
              </div>
              <div className="graph-shell relative h-[380px]">
                <div className="graph-grid" />
                <GraphView
                  nodes={data.subgraph.nodes}
                  edges={data.subgraph.edges}
                  layout="fcose"
                  highlightIds={[data.seed.id]}
                  compact
                  fitPadding={26}
                />
              </div>
            </div>

            <div className="panel !p-0 overflow-hidden">
              <div className="border-b border-white/[0.06] px-3.5 py-2.5">
                <span className="label">Products in the path</span>
              </div>
              <div className="max-h-[380px] overflow-y-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th className="text-right">Annual revenue</th>
                      <th className="text-right">Hops</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.products.map((row) => (
                      <tr key={row.product.id}>
                        <td>
                          <div className="text-[12px] text-bone-dim">{row.product.label}</div>
                          <div className="mono text-[9.5px] text-dim">{row.product.props.sku}</div>
                        </td>
                        <td className="text-right num text-[12px] text-bone">
                          {row.revenueAtRiskEur > 0 ? formatMoney(row.revenueAtRiskEur) : '—'}
                        </td>
                        <td className="text-right num text-[11px] text-dim">
                          {row.path.length ? row.path.length - 1 : '—'}
                        </td>
                      </tr>
                    ))}
                    {!data.products.length ? (
                      <tr>
                        <td colSpan={3} className="px-3 py-6 text-center text-[12px] text-dim">
                          No products reachable from this supplier.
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
                <span className="label">Customers exposed</span>
              </div>
              <ul className="divide-y divide-white/[0.04]">
                {data.customers.map((customer) => (
                  <li key={customer.id} className="flex items-center gap-2 px-3.5 py-2.5">
                    <span className="text-[12px] text-bone-dim">{customer.label}</span>
                    <span className="mono ml-auto text-[10px] text-dim">{customer.props.country}</span>
                  </li>
                ))}
                {!data.customers.length ? (
                  <li className="px-3.5 py-6 text-center text-[12px] text-dim">No customer exposure.</li>
                ) : null}
              </ul>
            </div>

            <div className="panel !p-0 overflow-hidden">
              <div className="border-b border-white/[0.06] px-3.5 py-2.5">
                <span className="label">Risks on the path</span>
              </div>
              <ul className="divide-y divide-white/[0.04]">
                {data.risks.map((risk) => (
                  <li key={risk.id} className="flex items-start gap-2 px-3.5 py-2.5">
                    <span
                      className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ background: risk.props.status === 'open' ? '#ff7d8a' : '#5c636d' }}
                    />
                    <div className="min-w-0">
                      <div className="text-[12px] text-bone-dim">{risk.label}</div>
                      <div className="mono text-[9.5px] uppercase tracking-[0.06em] text-dim">
                        {String(risk.props.severity)} · {String(risk.props.status)}
                      </div>
                    </div>
                  </li>
                ))}
                {!data.risks.length ? (
                  <li className="px-3.5 py-6 text-center text-[12px] text-dim">No attached risk events.</li>
                ) : null}
              </ul>
            </div>
          </div>
        </>
      )}

      {/* ── single source ─────────────────────────────────────────────────── */}
      <div className="mt-8">
        <SectionLabel right={<span className="mono text-[10px] text-dim">master-data flag · singleSource</span>}>
          Single-source exposure
        </SectionLabel>
        <div className="panel !p-0 overflow-hidden">
          {exposure.loading ? (
            <Loading label="Computing exposure" />
          ) : exposure.error ? (
            <ErrorState error={exposure.error} />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Criticality</th>
                  <th>Approved source</th>
                  <th className="text-right">Products</th>
                  <th className="text-right">Customers</th>
                  <th className="text-right">Revenue at risk</th>
                </tr>
              </thead>
              <tbody>
                {(exposure.data?.rows ?? []).map((row) => (
                  <tr key={row.item.id}>
                    <td>
                      <div className="text-[12px] text-bone-dim">{row.item.label}</div>
                      <div className="mono text-[9.5px] text-dim">{row.item.props.sku}</div>
                    </td>
                    <td>
                      <Chip tone={row.criticality === 'high' ? 'rose' : 'default'}>{row.criticality}</Chip>
                    </td>
                    <td className="text-[11.5px] text-bone-dim">
                      {row.suppliers.map((supplier) => supplier.label).join(', ') || '—'}
                    </td>
                    <td className="text-right num text-[12px]">{row.products.length}</td>
                    <td className="text-right num text-[12px]">{row.customers.length}</td>
                    <td className="text-right num text-[12px] text-bone">{formatMoney(row.revenueAtRiskEur)}</td>
                  </tr>
                ))}
                {!exposure.data?.rows.length ? (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState title="No single-sourced items" />
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* ── concentration ─────────────────────────────────────────────────── */}
      <div className="mt-8">
        <SectionLabel right={<span className="mono text-[10px] text-dim">annual spend</span>}>
          Supplier concentration
        </SectionLabel>
        <div className="panel !p-0 overflow-hidden">
          {concentration.loading ? (
            <Loading label="Loading spend" />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th className="text-right">Items</th>
                  <th className="text-right">Spend</th>
                  <th className="w-[180px]">Share</th>
                  <th className="text-right">Risk score</th>
                  <th className="text-right">OTIF</th>
                </tr>
              </thead>
              <tbody>
                {(concentration.data?.rows ?? []).map((row) => {
                  const max = Math.max(...(concentration.data?.rows ?? []).map((entry) => entry.annualSpendEur), 1);
                  return (
                    <tr key={row.supplier.id}>
                      <td>
                        <div className="text-[12px] text-bone-dim">{row.supplier.label}</div>
                        <div className="mono text-[9.5px] text-dim">{row.supplier.props.country}</div>
                      </td>
                      <td className="text-right num text-[12px]">{row.itemCount}</td>
                      <td className="text-right num text-[12px] text-bone">{formatMoney(row.annualSpendEur)}</td>
                      <td>
                        <Meter
                          value={row.annualSpendEur}
                          max={max}
                          color={row.riskScore > 55 ? '#ff7d8a' : row.riskScore > 30 ? '#ffc94d' : '#7de2a8'}
                        />
                      </td>
                      <td className="text-right num text-[12px]" style={{ color: row.riskScore > 55 ? '#ffb3ba' : undefined }}>
                        {row.riskScore}
                      </td>
                      <td className="text-right num text-[12px]">{row.onTimeDeliveryPct.toFixed(1)}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
