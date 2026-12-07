/**
 * Small helpers for checking what people type. Shared by every block.
 * Pure: no database or network.
 */

/** A problem with what someone typed. The message is safe to show them. */
export class InputError extends Error {
  field: string;
  constructor(field: string, message: string) {
    super(message);
    this.name = "InputError";
    this.field = field;
  }
}

export interface TextRule {
  label: string;
  max: number;
  required?: boolean;
}

/**
 * Trim, collapse runs of whitespace and strip control characters.
 * Returns null for an empty optional field; throws InputError when a rule is broken.
 */
export function cleanText(field: string, value: unknown, rule: TextRule): string | null {
  const raw = typeof value === "string" ? value : "";
  // eslint-disable-next-line no-control-regex
  const text = raw.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (!text) {
    if (rule.required) throw new InputError(field, `${rule.label} is required.`);
    return null;
  }
  if ([...text].length > rule.max) {
    throw new InputError(field, `${rule.label} must be ${rule.max} characters or fewer.`);
  }
  return text;
}

/** Like cleanText, for fields that must have a value. */
export function requireText(field: string, value: unknown, rule: Omit<TextRule, "required">): string {
  return cleanText(field, value, { ...rule, required: true }) as string;
}
