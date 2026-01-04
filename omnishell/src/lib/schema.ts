// Mock schema for TanStack DB collection
export interface Todo {
  id: string;
  text: string;
  completed: boolean;
}

export const todoSchema = {
    // Schema definition would go here depending on the library's requirement
    // For TanStack DB, we might define keys, validation, etc.
    primaryKey: 'id',
};
