// packages/zod/tests/zod4.spec.ts
//
// Tests the adapter against a real zod 4, installed as a dev dependency alias:
//   pnpm add -D "zod4@npm:zod@^4" --filter @vee-validate/zod
//
// The adapter imports from `zod` (zod 3 in this repo). Schemas built with zod 4 would not match its
// `instanceof ZodObject` / `instanceof ZodDefault` checks, so `zod` is pointed at zod 4 for this file only.
import { useForm, useField } from '@/vee-validate';
import { toTypedSchema } from '@/zod';
import { mountWithHoc, flushPromises } from '../../vee-validate/tests/helpers';
import { z } from 'zod4';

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
test('reports required state on fields on zod 4', async () => {
  const metaSpy = vi.fn();
  mountWithHoc({
    setup() {
      const schema = typed(
        z.object({
          'not.nested.req': z.string(),
          name: z.string().optional(),
          email: z.string(),
          nested: z.object({
            arr: z.array(z.object({ req: z.string(), nreq: z.string().optional() })),
            obj: z.object({
              req: z.string(),
              nreq: z.string().optional(),
            }),
          }),
        }),
      );

      useForm({
        validationSchema: schema,
      });

      const { meta: name } = useField('name');
      const { meta: email } = useField('email');
      const { meta: req } = useField('nested.obj.req');
      const { meta: nreq } = useField('nested.obj.nreq');
      const { meta: arrReq } = useField('nested.arr.0.req');
      const { meta: arrNreq } = useField('nested.arr.1.nreq');
      const { meta: nonNested } = useField('[not.nested.req]');

      metaSpy({
        name: name.required,
        email: email.required,
        objReq: req.required,
        objNreq: nreq.required,
        arrReq: arrReq.required,
        arrNreq: arrNreq.required,
        nonNested: nonNested.required,
      });

      return {
        schema,
      };
    },
    template: `<div></div>`,
  });

  await flushPromises();
  await expect(metaSpy).toHaveBeenLastCalledWith(
    expect.objectContaining({
      name: false,
      email: true,
      objReq: true,
      objNreq: false,
      arrReq: true,
      arrNreq: false,
      nonNested: true,
    }),
  );
});

test('reports required false for non-existent fields on zod 4', async () => {
  const metaSpy = vi.fn();
  mountWithHoc({
    setup() {
      const schema = typed(
        z.object({
          name: z.string(),
          nested: z.object({
            arr: z.array(z.object({ prop: z.string() })),
            obj: z.object({}),
          }),
        }),
      );

      useForm({
        validationSchema: schema,
      });

      const { meta: email } = useField('email');
      const { meta: req } = useField('nested.obj.req');
      const { meta: arrReq } = useField('nested.arr.0.req');

      metaSpy({
        email: email.required,
        objReq: req.required,
        arrReq: arrReq.required,
      });

      return {
        schema,
      };
    },
    template: `<div></div>`,
  });

  await flushPromises();
  await expect(metaSpy).toHaveBeenLastCalledWith(
    expect.objectContaining({
      email: false,
      objReq: false,
      arrReq: false,
    }),
  );
});
