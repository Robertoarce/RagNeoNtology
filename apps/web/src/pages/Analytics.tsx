import { useDomain } from '../lib/domain';
import { KitchenInsights } from './InsightsKitchen';
import { OrbitInsights } from './InsightsOrbit';
import { SupplyInsights } from './InsightsSupply';

/**
 * The Insights page is the one surface that is genuinely domain-shaped: a supply
 * chain asks "which customers and revenue", a kitchen asks "which recipes and
 * which guests". Everything else in the app is domain-neutral.
 */
export function Analytics() {
  const domain = useDomain();
  if (domain.insightsKind === 'baking') return <KitchenInsights />;
  if (domain.insightsKind === 'orbit') return <OrbitInsights />;
  return <SupplyInsights />;
}
