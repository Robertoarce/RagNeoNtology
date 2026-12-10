import { createContext, useContext } from 'react';

export interface DomainLayer {
  id: string;
  label: string;
  description: string;
}

export interface DomainConfig {
  id: 'supply' | 'baking' | 'orbit';
  brand: { name: string; tagline: string; subtitle: string };
  copy: {
    heroTitle: string;
    heroBody: string;
    sampleQuestion: string;
    searchPlaceholder: string;
    graphTitle: string;
    insightsTitle: string;
    insightsKicker: string;
    badge: string;
    askPlaceholder: string;
    aliasExample: string;
  };
  suggestions: string[];
  layers: DomainLayer[];
  insightsKind: 'supply' | 'baking' | 'orbit';
}

export const DomainContext = createContext<DomainConfig | null>(null);

const FALLBACK: DomainConfig = {
  id: 'baking',
  brand: { name: 'BakeGraph', tagline: 'Recipe · ontology', subtitle: 'Recipes, ingredients and the science of baking' },
  copy: {
    heroTitle: 'Why did the cake sink? The graph knows.',
    heroBody:
      'BakeGraph answers everyday kitchen questions by combining a recipe ontology, a knowledge graph of ingredients, techniques and people, and the baker’s own notes.',
    sampleQuestion: 'Which bakes are safe for Nina, who cannot have nuts?',
    searchPlaceholder: 'Recipe, ingredient, technique…',
    graphTitle: 'The kitchen',
    insightsTitle: 'What happens if you run out',
    insightsKicker: 'Kitchen impact',
    badge: 'GraphRAG · home baking',
    askPlaceholder: 'Ask about a recipe, an ingredient, a swap, an allergy…',
    aliasExample: '“buttermilk” becomes ing-buttermilk',
  },
  suggestions: [],
  layers: [],
  insightsKind: 'baking',
};

/** Domain copy, with a usable fallback for the first paint. */
export function useDomain(): DomainConfig {
  return useContext(DomainContext) ?? FALLBACK;
}
