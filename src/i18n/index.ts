import en from './en.json';

/** Keys available in the string table. */
export type StringKey = keyof typeof en;

/** Look up a UI string and fill `{name}` placeholders. Hebrew (RTL) joins in phase 7. */
export function t(key: StringKey, vars?: Readonly<Record<string, string | number>>): string {
  const template: string = en[key];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`));
}
