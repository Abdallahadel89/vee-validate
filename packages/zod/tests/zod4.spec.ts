// packages/zod/tests/zod4.spec.ts
//
// Tests the adapter against a real zod 4, installed as a dev dependency alias:
//   pnpm add -D "zod4@npm:zod@^4" --filter @vee-validate/zod
//
// The adapter imports from `zod` (zod 3 in this repo). Schemas built with zod 4 would not match its
// `instanceof ZodObject` / `instanceof ZodDefault` checks, so `zod` is pointed at zod 4 for this file only.
import { useForm } from '@/vee-validate';
import { toTypedSchema } from '@/zod';
import { mountWithHoc, flushPromises } from '../../vee-validate/tests/helpers';
import { z } from 'zod4';
import type { TypedSchema } from 'vee-validate';

vi.mock('zod', async () => await import('zod4'));

// The adapter's types are written for zod 3, so zod 4 schemas need a cast to be passed in.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const typed = (schema: unknown) => toTypedSchema(schema as any);

// #5091
test('reads default values on zod 4', () => {
  const schema = typed(
    z.object({
      type: z.string().default('foo'),
      alias: z.string(),
    }),
  );

  expect(schema.cast?.({})).toEqual({ type: 'foo', alias: undefined });
});

// #5091
test('starts a form with default values on zod 4', async () => {
  const initialSpy = vi.fn();
  mountWithHoc({
    setup() {
      const schema = typed(
        z.object({
          type: z.string().default('foo'),
          alias: z.string(),
        }),
      );

      const { values } = useForm({
        validationSchema: schema,
      });

      initialSpy(values);

      return {
        schema,
      };
    },
    template: `<div></div>`,
  });

  await flushPromises();
  await expect(initialSpy).toHaveBeenCalledTimes(1);
  await expect(initialSpy).toHaveBeenLastCalledWith(
    expect.objectContaining({
      type: 'foo',
    }),
  );
});

// #5156
test('keeps default values with a refinement on zod 4', () => {
  const schema = typed(
    z
      .object({
        name: z.string().default('test'),
        object: z.object({
          nestedKey: z.string(),
          nestedDefault: z.string().default('nested'),
        }),
      })
      .refine(() => true),
  );

  expect(schema.cast?.({})).toEqual({
    name: 'test',
    object: { nestedDefault: 'nested' },
  });
});
// Type-level equality helper.
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type OutputOf<S> = S extends TypedSchema<any, infer O> ? O : never;
type InputOf<S> = S extends TypedSchema<infer I, any> ? I : never;

test('accepts zod 4 schemas without a cast', () => {
  // No `typed()` helper here on purpose: this is what a zod 4 user writes.
  const schema = toTypedSchema(z.object({ name: z.string(), age: z.number().optional() }));

  const output: Equal<OutputOf<typeof schema>, { name: string; age?: number | undefined }> = true;
  const input: Equal<InputOf<typeof schema>, { name?: string; age?: number | undefined }> = true;
  // @ts-expect-error a plain object is not a schema
  toTypedSchema({});

  // @ts-expect-error a Standard Schema without zod's parse methods is not accepted
  toTypedSchema({ '~standard': { version: 1, vendor: 'x', validate: () => ({ value: 1 }) } });

  expect(output && input).toBe(true);
});
