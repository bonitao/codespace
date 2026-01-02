import { createSchema, table, string, boolean, number } from '@rocicorp/zero';

const user = table('user')
  .columns({
    id: string(),
    name: string(),
    partner: boolean(),
  })
  .primaryKey('id');

const message = table('message')
  .columns({
    id: string(),
    senderID: string(),
    mediumID: string(),
    body: string(),
    timestamp: number(),
  })
  .primaryKey('id');

export const schema = createSchema({
  tables: [user, message],
  enableLegacyQueries: true,
  enableLegacyMutators: true,
});

export type Schema = typeof schema;
export type User = typeof user;
export type Message = typeof message;
