import { useUiStore } from '../store/useUiStore';
import type { Lang } from '../store/urlState';
import { copy as en } from './en';
import { pt } from './pt';

/** The English copy with its literal strings widened, so every language fills the same shape. */
type Widen<T> = T extends string
  ? string
  : T extends (...args: infer A) => infer R
    ? (...args: A) => Widen<R>
    : T extends object
      ? { readonly [K in keyof T]: Widen<T[K]> }
      : T;

export type Copy = Widen<typeof en>;

export const copies: Record<Lang, Copy> = { en, pt };

/** The interface copy in the current language; components re-render when it changes. */
export function useCopy(): Copy {
  return copies[useUiStore((s) => s.lang)];
}

/** The same, outside React (e.g. in event handlers). */
export const currentCopy = (): Copy => copies[useUiStore.getState().lang];
