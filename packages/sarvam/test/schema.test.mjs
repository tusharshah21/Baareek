import { readFileSync } from 'node:fs';
import { parseLabel } from 'label-core';
import { expect, it } from 'vitest';
import { INSTRUCTIONS, SCHEMA } from '../src/schema.ts';

const spec = readFileSync(new URL('../../../SPEC.md', import.meta.url), 'utf8');

it('sends exactly the schema and instructions in SPEC section 10.1', () => {
  const section = spec.slice(spec.indexOf('### 10.1'), spec.indexOf('### 10.2'));
  expect(SCHEMA).toEqual(JSON.parse(/```json\r?\n([^]*?)```/.exec(section)[1]));
  expect(section).toContain(`"${INSTRUCTIONS}"`);
});

it('asks only for fields that label-core reads', () => {
  const fill = ({ type, properties, items, enum: options }, name) =>
    type === 'object' ? Object.fromEntries(Object.entries(properties).map(([key, field]) => [key, fill(field, `<${key}>`)])) : type === 'array' ? [fill(items, name)] : (options?.[0] ?? name);
  const names = (field) => Object.entries(field.properties ?? field.items?.properties ?? {}).flatMap(([key, each]) => (each.type === 'string' && !each.enum ? [`<${key}>`] : names(each)));
  const read = JSON.stringify(parseLabel(fill(SCHEMA)));
  // The area above the column is used only for a row that has none of its own.
  expect(names(SCHEMA).filter((name) => !read.includes(name))).toEqual(['<heading_area>']);
});
