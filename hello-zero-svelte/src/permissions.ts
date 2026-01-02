import { definePermissions } from '@rocicorp/zero';
import { schema as sourceSchema } from './schema';

export const schema = definePermissions(sourceSchema, () => {
  const allowAll = {
    row: {
      select: [
        (auth, eb) => eb.cmp('id', 'IS NOT', null),
      ],
      insert: [
        (auth, eb) => eb.cmp('id', 'IS NOT', null),
      ],
      update: {
        pre: [
            (auth, eb) => eb.cmp('id', 'IS NOT', null),
        ],
      },
      delete: [
        (auth, eb) => eb.cmp('id', 'IS NOT', null),
      ],
    },
  };
  return {
    user: allowAll,
    message: allowAll,
  };
});

export const permissions = schema;
