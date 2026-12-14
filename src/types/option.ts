import type { ReactNode } from 'react';

export interface Option<T extends string | number = string> {
  value: T;
  label: string;
  description?: string;
  icon?: ReactNode;
  disabled?: boolean;
}
