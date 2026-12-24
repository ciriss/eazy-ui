/**
 * Zero-dependency deterministic property-based testing engine with shrinking.
 * Every failure prints its seed and automatically shrinks to a minimal counterexample.
 */

export interface Prng {
  next(): number;
}

export function createPrng(seed: number): Prng {
  let state = seed >>> 0;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

export interface Arbitrary<T> {
  sample(rng: Prng): T;
  shrink?(value: T): Iterable<T>;
}

export const arb = {
  boolean(): Arbitrary<boolean> {
    return {
      sample: (rng) => rng.next() < 0.5,
      *shrink(value) {
        if (value) yield false;
      },
    };
  },

  integer(min: number, max: number): Arbitrary<number> {
    const lo = Math.ceil(min);
    const hi = Math.floor(max);
    return {
      sample: (rng) => lo + Math.floor(rng.next() * (hi - lo + 1)),
      *shrink(value) {
        const target = lo <= 0 && hi >= 0 ? 0 : lo;
        if (value === target) return;
        yield target;
        let diff = value - target;
        while (Math.abs(diff) > 1) {
          diff = Math.trunc(diff / 2);
          const candidate = value - diff;
          if (candidate >= lo && candidate <= hi && candidate !== value) yield candidate;
        }
      },
    };
  },

  float(min: number, max: number): Arbitrary<number> {
    return {
      sample: (rng) => min + rng.next() * (max - min),
      *shrink(value) {
        const target = min <= 0 && max >= 0 ? 0 : min;
        if (value === target || !Number.isFinite(value)) return;
        yield target;
        const mid = (value + target) / 2;
        if (mid !== value) yield mid;
        const rounded = Math.round(value);
        if (rounded >= min && rounded <= max && rounded !== value) yield rounded;
      },
    };
  },

  edgeNumber(): Arbitrary<number> {
    const edges = [
      0,
      -0,
      1,
      -1,
      0.1,
      0.5,
      59.95,
      59.96,
      119.6,
      1e-9,
      1e-7,
      1e6,
      -1e6,
      Number.MIN_VALUE,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ];
    return {
      sample(rng) {
        if (rng.next() < 0.35) return edges[Math.floor(rng.next() * edges.length)];
        return (rng.next() * 2 - 1) * 10 ** (rng.next() * 8 - 2);
      },
      *shrink(value) {
        if (value !== 0 && !Number.isNaN(value)) yield 0;
      },
    };
  },

  constantFrom<T>(...values: readonly T[]): Arbitrary<T> {
    return {
      sample: (rng) => values[Math.floor(rng.next() * values.length)],
      *shrink(value) {
        if (value !== values[0]) yield values[0];
      },
    };
  },

  string(opts: { minLength?: number; maxLength?: number; alphabet?: string } = {}): Arbitrary<string> {
    const minLength = opts.minLength ?? 0;
    const maxLength = opts.maxLength ?? 16;
    const alphabet =
      opts.alphabet ?? 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 -_';
    return {
      sample(rng) {
        const len = minLength + Math.floor(rng.next() * (maxLength - minLength + 1));
        let out = '';
        for (let i = 0; i < len; i++) {
          out += alphabet[Math.floor(rng.next() * alphabet.length)];
        }
        return out;
      },
      *shrink(value) {
        if (value.length <= minLength) return;
        if (minLength === 0) yield '';
        const half = Math.max(minLength, Math.floor(value.length / 2));
        if (half < value.length) yield value.slice(0, half);
        yield value.slice(0, value.length - 1);
      },
    };
  },

  array<T>(item: Arbitrary<T>, opts: { minLength?: number; maxLength?: number } = {}): Arbitrary<T[]> {
    const minLength = opts.minLength ?? 0;
    const maxLength = opts.maxLength ?? 12;
    return {
      sample(rng) {
        const len = minLength + Math.floor(rng.next() * (maxLength - minLength + 1));
        const out: T[] = [];
        for (let i = 0; i < len; i++) out.push(item.sample(rng));
        return out;
      },
      *shrink(value) {
        if (value.length > minLength) {
          if (minLength === 0) yield [];
          const half = Math.max(minLength, Math.floor(value.length / 2));
          if (half < value.length) yield value.slice(0, half);
          for (let i = 0; i < value.length; i++) {
            const next = [...value.slice(0, i), ...value.slice(i + 1)];
            if (next.length >= minLength) yield next;
          }
        }
        if (item.shrink) {
          for (let i = 0; i < value.length; i++) {
            for (const smaller of item.shrink(value[i])) {
              yield [...value.slice(0, i), smaller, ...value.slice(i + 1)];
            }
          }
        }
      },
    };
  },

  tuple<T extends readonly unknown[]>(...items: { [K in keyof T]: Arbitrary<T[K]> }): Arbitrary<T> {
    return {
      sample: (rng) => items.map((item) => item.sample(rng)) as unknown as T,
      *shrink(value) {
        for (let i = 0; i < items.length; i++) {
          const shrinker = items[i].shrink;
          if (!shrinker) continue;
          for (const smaller of shrinker(value[i])) {
            const copy = [...value];
            copy[i] = smaller;
            yield copy as unknown as T;
          }
        }
      },
    };
  },

  record<T extends Record<string, unknown>>(shape: { [K in keyof T]: Arbitrary<T[K]> }): Arbitrary<T> {
    const keys = Object.keys(shape) as Array<keyof T>;
    return {
      sample(rng) {
        const out = {} as T;
        for (const key of keys) out[key] = shape[key].sample(rng);
        return out;
      },
      *shrink(value) {
        for (const key of keys) {
          const shrinker = shape[key].shrink;
          if (!shrinker) continue;
          for (const smaller of shrinker(value[key])) {
            yield { ...value, [key]: smaller };
          }
        }
      },
    };
  },
};

function formatValue(value: unknown): string {
  try {
    return JSON.stringify(value, (_k, v) =>
      typeof v === 'number' && !Number.isFinite(v) ? String(v) : v,
    );
  } catch {
    return String(value);
  }
}

export function forAll<T>(
  arbitrary: Arbitrary<T>,
  predicate: (value: T) => void | boolean,
  opts: { runs?: number; seed?: number; maxShrinks?: number } = {},
): void {
  const runs = opts.runs ?? 120;
  const seed = opts.seed ?? 0x5f3759df;
  const maxShrinks = opts.maxShrinks ?? 80;
  const rng = createPrng(seed);

  const check = (value: T): Error | null => {
    try {
      const result = predicate(value);
      if (result === false) return new Error('Property returned false');
      return null;
    } catch (error) {
      return error instanceof Error ? error : new Error(String(error));
    }
  };

  for (let i = 0; i < runs; i++) {
    const sample = arbitrary.sample(rng);
    let failure = check(sample);
    if (!failure) continue;

    let best = sample;
    let shrinks = 0;
    while (arbitrary.shrink && shrinks < maxShrinks) {
      let improved = false;
      for (const candidate of arbitrary.shrink(best)) {
        shrinks++;
        const nextFailure = check(candidate);
        if (nextFailure) {
          best = candidate;
          failure = nextFailure;
          improved = true;
          break;
        }
        if (shrinks >= maxShrinks) break;
      }
      if (!improved) break;
    }

    throw new Error(
      `Property failed after ${i + 1} run(s) [seed=${seed}, shrinks=${shrinks}]\n` +
        `Counterexample: ${formatValue(best)}\n` +
        `Reason: ${failure.message}`,
    );
  }
}

export async function forAllAsync<T>(
  arbitrary: Arbitrary<T>,
  predicate: (value: T) => Promise<void | boolean>,
  opts: { runs?: number; seed?: number } = {},
): Promise<void> {
  const runs = opts.runs ?? 30;
  const seed = opts.seed ?? 0x5f3759df;
  const rng = createPrng(seed);

  for (let i = 0; i < runs; i++) {
    const sample = arbitrary.sample(rng);
    try {
      const result = await predicate(sample);
      if (result === false) throw new Error('Property returned false');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Async property failed after ${i + 1} run(s) [seed=${seed}]\n` +
          `Counterexample: ${formatValue(sample)}\n` +
          `Reason: ${message}`,
      );
    }
  }
}
