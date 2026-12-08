import { useDeferredValue, useMemo } from 'react';
import {
  type ConversionResult,
  type ConvertOptions,
  type Direction,
  type WaDoc,
  mdToWa,
  parseWa,
  waToMd,
} from '../core';

export interface ConversionInputState {
  input: string;
  direction: Direction;
  options: ConvertOptions;
}

export interface UseConversionOutput {
  result: ConversionResult;
  previewDoc: WaDoc;
}

/**
 * Memoised conversion hook with deferred input so very large pastes
 * keep typing responsive (REQ-5.1, REQ-12.2).
 */
export function useConversion(state: ConversionInputState): UseConversionOutput {
  const deferredInput = useDeferredValue(state.input);
  const { direction, options } = state;

  return useMemo(() => {
    if (deferredInput === '') {
      return {
        result: { output: '', warnings: [] },
        previewDoc: { blocks: [] },
      };
    }

    if (direction === 'md-to-wa') {
      const result = mdToWa(deferredInput, options);
      const previewDoc = parseWa(result.output);
      return { result, previewDoc };
    }

    const result = waToMd(deferredInput, options);
    const previewDoc = parseWa(deferredInput);
    return { result, previewDoc };
  }, [deferredInput, direction, options]);
}
