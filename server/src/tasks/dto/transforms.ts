import { Transform } from 'class-transformer';

/**
 * Query lists arrive as "a,b" or as repeated params (?x=a&x=b).
 * Normalise both into a clean string array.
 */
export const CommaList = () =>
  Transform(({ value }: { value: unknown }) => {
    if (value === undefined || value === null || value === '') return undefined;
    const parts = (Array.isArray(value) ? value : [value]).flatMap((v) =>
      String(v).split(','),
    );
    return parts.map((p) => p.trim()).filter(Boolean);
  });

/** Tags are stored trimmed, lowercase and without duplicates. */
export const NormalizeTags = () =>
  Transform(({ value }: { value: unknown }) =>
    Array.isArray(value)
      ? [
          ...new Set(
            value.map((t) =>
              typeof t === 'string' ? t.trim().toLowerCase() : t,
            ),
          ),
        ]
      : value,
  );

export const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
