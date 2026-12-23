/** Reading a JSON answer out of whatever a model wrote around it, and checking it against the shape asked for. */
export interface Shape {
  type?: 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean' | 'null';
  properties?: Record<string, Shape>;
  required?: string[];
  additionalProperties?: boolean;
  items?: Shape;
  enum?: Array<string | number | boolean | null>;
  anyOf?: Shape[];
  description?: string;
}

/** The first whole JSON object or list in the text. Undefined when there is none. */
export function findJson(text: string): unknown {
  const body = text.trim();
  try {
    return JSON.parse(body);
  } catch {
    // Look inside: a code fence, or words before and after.
  }
  for (let from = body.search(/[{[]/); from >= 0; ) {
    let depth = 0;
    let quoted = false;
    let end = -1;
    for (let i = from; i < body.length; i += 1) {
      const c = body[i];
      if (quoted) {
        if (c === '\\') i += 1;
        else if (c === '"') quoted = false;
      } else if (c === '"') quoted = true;
      else if (c === '{' || c === '[') depth += 1;
      else if ((c === '}' || c === ']') && --depth === 0) {
        end = i;
        break;
      }
    }
    if (end > 0) {
      try {
        return JSON.parse(body.slice(from, end + 1));
      } catch {
        // Not this one.
      }
    }
    const next = body.slice(from + 1).search(/[{[]/);
    from = next < 0 ? -1 : from + 1 + next;
  }
  return undefined;
}

const kindOf = (v: unknown): string => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

/** What is wrong with the value, in words a model can act on. Empty when it fits. */
export function misfits(value: unknown, shape: Shape, at = 'the answer'): string[] {
  if (shape.anyOf) {
    return shape.anyOf.some((s) => misfits(value, s, at).length === 0) ? [] : [`${at} fits none of the allowed shapes`];
  }
  if (shape.enum && !shape.enum.includes(value as never)) return [`${at} must be one of ${JSON.stringify(shape.enum)}`];
  if (shape.type) {
    const kind = kindOf(value);
    const fits = shape.type === 'integer' ? Number.isInteger(value) : shape.type === kind;
    if (!fits) return [`${at} must be ${shape.type}, not ${kind}`];
  }
  const wrong: string[] = [];
  if (kindOf(value) === 'object') {
    const object = value as Record<string, unknown>;
    for (const key of shape.required ?? []) if (!Object.hasOwn(object, key)) wrong.push(`${at} lacks "${key}"`);
    for (const [key, inner] of Object.entries(shape.properties ?? {})) {
      if (Object.hasOwn(object, key)) wrong.push(...misfits(object[key], inner, `${at}.${key}`));
    }
    if (shape.additionalProperties === false) {
      for (const key of Object.keys(object)) if (!Object.hasOwn(shape.properties ?? {}, key)) wrong.push(`${at} must not have "${key}"`);
    }
  }
  if (Array.isArray(value) && shape.items) value.forEach((v, i) => wrong.push(...misfits(v, shape.items!, `${at}[${i}]`)));
  return wrong.slice(0, 12);
}
