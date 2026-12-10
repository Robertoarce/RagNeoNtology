import { useEffect, useMemo, useState } from 'react';
import { api, type SubstitutionRow } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { useDomain } from '../lib/domain';
import { formatNumber } from '../lib/format';
import { GraphView } from '../components/GraphView';
import { Chip, ErrorState, Loading, Meter, SectionLabel, Stat } from '../components/ui';

export function KitchenInsights() {
  const domain = useDomain();
  const overview = useAsync(() => api.kitchenOverview(), []);
  const [ingredientId, setIngredientId] = useState('');
  const [occasionId, setOccasionId] = useState('');

  const sources = overview.data?.sources ?? [];
  useEffect(() => {
    if (!ingredientId && sources.length) setIngredientId(sources[0]!.ingredient.id);
  }, [ingredientId, sources]);

  const occasions = overview.data?.occasions ?? [];
  useEffect(() => {
    if (!occasionId && occasions.length) setOccasionId(occasions[0]!.id);
  }, [occasionId, occasions]);

  const impact = useAsync(
    () => (ingredientId ? api.kitchenImpact(ingredientId) : Promise.resolve(null)),
    [ingredientId],
  );
  const shopping = useAsync(
    () => (occasionId ? api.kitchenShopping(occasionId) : Promise.resolve(null)),
    [occasionId],
  );

  const safety = overview.data?.safety ?? [];
  const substitutions = overview.data?.substitutions ?? [];
  const data = impact.data;

  const pantryShare = useMemo(() => {
    if (!sources.length) return 0;
    return (sources.filter((source) => source.inPantry).length / sources.length) * 100;
  }, [sources]);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 md:px-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label mb-1">{domain.copy.insightsKicker}</div>
          <h2 className="display text-[22px] text-bone">{domain.copy.insightsTitle}</h2>
          <p className="mt-1 max-w-[62ch] text-[12.5px] leading-relaxed text-mute">
            Pick an ingredient and the graph walks from it through every recipe that uses it, to the
            occasions those recipes are for and the people at the table — including the ones who
            cannot eat what it contains.
          </p>
        </div>
        <label className="flex items-center gap-2">
          <span className="label">Ingredient</span>
          <select
            className="field !h-[34px] w-[250px] !text-[12px]"
            value={ingredientId}
            onChange={(event) => setIngredientId(event.target.value)}
          >
            {sources.map((source) => (
              <option key={source.ingredient.id} value={source.ingredient.id}>
                {source.ingredient.label} · {source.recipeCount} recipes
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
        <Loading label="Walking the recipe graph" />
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-white/[0.07] bg-white/[0.06] md:grid-cols-5">
            {[
              { label: 'Recipes affected', value: formatNumber(data.metrics.recipesAffected), hint: 'across the kitchen' },
              { label: 'Servings at stake', value: formatNumber(data.metrics.servingsAffected), hint: 'if you bake them all' },
              { label: 'People exposed', value: formatNumber(data.metrics.peopleAffected), hint: 'at those occasions' },
              { label: 'Allergens carried', value: formatNumber(data.metrics.allergensInvolved), hint: data.allergens.map((a) => a.label).join(', ') || 'none' },
              {
                label: 'Swaps available',
                value: formatNumber(data.metrics.substitutesAvailable),
                hint: 'tested swaps',
                accent: data.metrics.substitutesAvailable > 0,
              },
            ].map((metric) => (
              <div key={metric.label} className="bg-ink-850 px-4 py-3">
                <Stat value={metric.value} label={metric.label} hint={metric.hint} accent={metric.accent} />
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
            <div className="panel overflow-hidden !p-0">
              <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2.5">
                <div>
                  <span className="label">What this ingredient reaches</span>
                  <span className="mono ml-2 text-[10px] text-dim">
                    {data.subgraph.nodes.length} nodes · {data.subgraph.edges.length} edges
                  </span>
                </div>
                <Chip tone="acid">{data.seed.label}</Chip>
              </div>
              <div className="graph-shell relative h-[360px]">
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

            <div className="panel overflow-hidden !p-0">
              <div className="border-b border-white/[0.06] px-3.5 py-2.5">
                <span className="label">Who is affected</span>
              </div>
              <div className="divide-y divide-white/[0.04]">
                <div className="px-3.5 py-2.5">
                  <div className="label !text-[9px] mb-1.5">Occasions</div>
                  <div className="flex flex-wrap gap-1">
                    {data.occasions.length ? (
                      data.occasions.map((occasion) => (
                        <Chip key={occasion.id} tone="mint">
                          {occasion.label}
                        </Chip>
                      ))
                    ) : (
                      <span className="text-[11.5px] text-dim">Not tied to an occasion yet.</span>
                    )}
                  </div>
                </div>
                <div className="px-3.5 py-2.5">
                  <div className="label !text-[9px] mb-1.5">People at those occasions</div>
                  <ul className="space-y-1.5">
                    {data.people.length ? (
                      data.people.map((person) => {
                        const row = safety.find((entry) => entry.person.id === person.id);
                        const avoids = row?.avoids ?? [];
                        const clash = avoids.some((allergen) => data.allergens.some((carried) => carried.id === allergen.id));
                        return (
                          <li key={person.id} className="flex items-center gap-2">
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{ background: clash ? '#ff6b6b' : '#45e0c8' }}
                            />
                            <span className="text-[12px] text-bone-dim">{person.label}</span>
                            <span className="mono ml-auto text-[9.5px] text-dim">
                              {avoids.length ? `avoids ${avoids.map((a) => a.label.toLowerCase()).join(', ')}` : 'no restrictions'}
                            </span>
                          </li>
                        );
                      })
                    ) : (
                      <li className="text-[11.5px] text-dim">No one is attached to these occasions.</li>
                    )}
                  </ul>
                </div>
                <div className="px-3.5 py-2.5">
                  <div className="label !text-[9px] mb-1.5">Allergens in the path</div>
                  <div className="flex flex-wrap gap-1">
                    {data.allergens.length ? (
                      data.allergens.map((allergen) => (
                        <Chip key={allergen.id} tone="rose">
                          {allergen.label}
                        </Chip>
                      ))
                    ) : (
                      <span className="text-[11.5px] text-dim">None.</span>
                    )}
                  </div>
                </div>
                <div className="px-3.5 py-2.5">
                  <div className="label !text-[9px] mb-1.5">Pantry coverage</div>
                  <Meter value={pantryShare} max={100} color="#7de2a8" />
                  <div className="mt-1 text-[10.5px] text-dim">
                    {sources.filter((source) => source.inPantry).length} of {sources.length} ingredients
                    are already in the cupboard
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 panel !p-0 overflow-hidden">
            <div className="border-b border-white/[0.06] px-3.5 py-2.5">
              <span className="label">Recipes that go without</span>
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>Recipe</th>
                  <th className="text-right">Servings</th>
                  <th className="text-right">Total time</th>
                  <th>Difficulty</th>
                  <th className="text-right">Hops from the ingredient</th>
                </tr>
              </thead>
              <tbody>
                {data.recipes.map(({ recipe, path }) => (
                  <tr key={recipe.id}>
                    <td>
                      <div className="text-[12px] text-bone-dim">{recipe.label}</div>
                      <div className="mono text-[9.5px] text-dim">{recipe.classLabel}</div>
                    </td>
                    <td className="text-right num text-[12px]">{String(recipe.props.servings ?? '—')}</td>
                    <td className="text-right num text-[12px]">
                      {Math.round(Number(recipe.props.totalMinutes ?? 0) / 60)} h
                    </td>
                    <td>
                      <Chip>{String(recipe.props.difficulty ?? '—')}</Chip>
                    </td>
                    <td className="text-right num text-[11px] text-dim">{path.length ? path.length - 1 : '—'}</td>
                  </tr>
                ))}
                {!data.recipes.length ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-[12px] text-dim">
                      No recipe uses this ingredient.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ── substitutions and safety ─────────────────────────────────────── */}
      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <div className="panel !p-0 overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2.5">
            <span className="label">Substitutions</span>
            <span className="mono text-[10px] text-dim">X can replace Y</span>
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Instead of</th>
                  <th>Use</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {substitutions
                  .filter((row) => row.substitutes.length > 0)
                  .map((row) => (
                    <tr key={row.ingredient.id}>
                      <td>
                        <div className="text-[12px] text-bone-dim">{row.ingredient.label}</div>
                        <div className="mono text-[9.5px] text-dim">used in {row.usedIn} recipes</div>
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          {row.substitutes.map((substitute) => (
                            <Chip key={substitute.id}>{substitute.label}</Chip>
                          ))}
                        </div>
                      </td>
                      <td>
                        {row.addsAllergens.length ? (
                          <span className="mono text-[9.5px]" style={{ color: '#ffb3ba' }}>
                            adds {row.addsAllergens.join(', ').toLowerCase()}
                          </span>
                        ) : (
                          <span className="mono text-[9.5px] text-dim">no new allergens</span>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel !p-0 overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2.5">
            <span className="label">Who can eat what</span>
            <span className="mono text-[10px] text-dim">allergen propagation</span>
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Safe</th>
                  <th>Avoid</th>
                </tr>
              </thead>
              <tbody>
                {safety.map((row) => (
                  <tr key={row.person.id}>
                    <td>
                      <div className="text-[12px] text-bone-dim">{row.person.label}</div>
                      <div className="mono text-[9.5px] text-dim">
                        {row.avoids.length ? `avoids ${row.avoids.map((a) => a.label.toLowerCase()).join(', ')}` : 'no restrictions'}
                      </div>
                    </td>
                    <td className="num text-[12px]" style={{ color: '#a5ffe9' }}>
                      {row.safe.length}
                    </td>
                    <td>
                      {row.unsafe.length ? (
                        <div className="flex flex-wrap gap-1">
                          {row.unsafe.map((recipe) => (
                            <span key={recipe.id} className="chip !h-[18px] !text-[8.5px]" style={{ color: '#ffb3ba', borderColor: 'rgba(255,107,107,.3)' }}>
                              {recipe.label}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="mono text-[9.5px] text-dim">everything is safe</span>
                      )}
                    </td>
                  </tr>
                ))}
                {!safety.length ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-6 text-center text-[12px] text-dim">
                      No people in the graph.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── shopping list ────────────────────────────────────────────────── */}
      <div className="mt-8">
        <SectionLabel
          right={
            <select
              className="field !h-[28px] !w-[190px] !text-[11px]"
              value={occasionId}
              onChange={(event) => setOccasionId(event.target.value)}
            >
              {occasions.map((occasion) => (
                <option key={occasion.id} value={occasion.id}>
                  {occasion.label}
                </option>
              ))}
            </select>
          }
        >
          Shopping list
        </SectionLabel>
        <div className="panel !p-0 overflow-hidden">
          {shopping.loading ? (
            <Loading label="Collecting ingredients" />
          ) : shopping.error ? (
            <ErrorState error={shopping.error} />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Ingredient</th>
                  <th className="text-right">Total needed</th>
                  <th>Where</th>
                </tr>
              </thead>
              <tbody>
                {(shopping.data?.lines ?? []).map((line) => (
                  <tr key={line.ingredient.id}>
                    <td className="text-[12px] text-bone-dim">{line.ingredient.label}</td>
                    <td className="text-right num text-[12px]">
                      {line.quantity} {line.unit}
                    </td>
                    <td className="mono text-[10px] uppercase tracking-[0.06em] text-dim">{line.shop}</td>
                  </tr>
                ))}
                {!shopping.data?.lines.length ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-6 text-center text-[12px] text-dim">
                      Everything for this occasion is already in the pantry.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

export type { SubstitutionRow };
