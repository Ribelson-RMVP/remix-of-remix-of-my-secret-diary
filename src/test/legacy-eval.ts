import vm from "node:vm";

export type LegacyFn = (...args: unknown[]) => unknown;

function callable(value: unknown, what: string): LegacyFn {
  if (typeof value !== "function") throw new Error(`Legacy code did not yield a function: ${what}`);
  return (...args) => Reflect.apply(value, undefined, args);
}

/**
 * Builds a function from code shipped in the legacy app, the way a browser would run it:
 * in the global scope, with the named dependencies passed in as parameters.
 */
export function legacyFn(params: string[], body: string, args: unknown[] = []): LegacyFn {
  const factory: unknown = vm.runInThisContext(`(function(${params.join(",")}){${body}\n})`);
  return callable(callable(factory, "factory")(...args), body.slice(-40));
}

export function text(value: unknown): string {
  if (typeof value !== "string") throw new Error("Expected text from the legacy function");
  return value;
}
