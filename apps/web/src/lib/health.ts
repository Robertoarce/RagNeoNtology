import { createContext, useContext } from 'react';
import type { Health } from './api';
import type { AsyncState } from './hooks';

export const HealthContext = createContext<AsyncState<Health> | null>(null);

export function useHealth(): AsyncState<Health> {
  const value = useContext(HealthContext);
  if (!value) throw new Error('useHealth must be used inside the health provider');
  return value;
}
