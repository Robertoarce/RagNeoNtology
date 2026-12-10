import type { ClassGroup } from './api';

/** Visual identity per ontology group. The graph and the UI legend share it. */
export const GROUP_COLORS: Record<ClassGroup, string> = {
  party: '#69c8ff',
  item: '#7de2a8',
  facility: '#45e0c8',
  procurement: '#ffc94d',
  production: '#ff9a5c',
  logistics: '#b69cff',
  knowledge: '#93a0b4',
  risk: '#ff7d8a',
  recipe: '#ffb86b',
  technique: '#69c8ff',
  equipment: '#b69cff',
  allergen: '#ff6b6b',
  occasion: '#f9a8d4',
  person: '#fcd34d',
  celestial: '#6fa8ff',
  mission: '#ff9f45',
  agency: '#4dd6c1',
  discovery: '#c084fc',
};

export const GROUP_LABELS: Record<ClassGroup, string> = {
  party: 'Parties',
  item: 'Items',
  facility: 'Facilities',
  procurement: 'Procurement',
  production: 'Production',
  logistics: 'Logistics',
  knowledge: 'Knowledge',
  risk: 'Risk',
  recipe: 'Recipes',
  technique: 'Techniques',
  equipment: 'Equipment',
  allergen: 'Allergens',
  occasion: 'Occasions',
  person: 'People',
  celestial: 'Bodies',
  mission: 'Missions',
  agency: 'Agencies',
  discovery: 'Discoveries',
};

export function formatMoney(value: number, currency = 'EUR'): string {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) >= 1_000_000) return `${currency === 'EUR' ? '€' : ''}${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${currency === 'EUR' ? '€' : ''}${(value / 1_000).toFixed(0)}k`;
  return `${currency === 'EUR' ? '€' : ''}${value.toFixed(0)}`;
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-GB').format(value);
}

export function formatDate(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

export function titleCase(value: string): string {
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export const DOC_TYPE_LABELS: Record<string, string> = {
  contract: 'Contract',
  'risk-bulletin': 'Risk bulletin',
  'quality-alert': 'Quality alert',
  'deviation-report': 'Deviation report',
  sop: 'SOP',
  'engineering-change': 'Engineering change',
  minutes: 'Minutes',
  audit: 'Audit',
  'logistics-notice': 'Logistics notice',
  rfq: 'RFQ',
  qbr: 'QBR',
  compliance: 'Compliance',
  'spend-analysis': 'Spend analysis',
};

export function docTypeLabel(type: string): string {
  return DOC_TYPE_LABELS[type] ?? titleCase(type);
}
