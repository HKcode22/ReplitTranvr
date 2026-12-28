// Turns a refused rules-check request into field-level hints the advisor can act on.
// Only the engine's own templated messages about known fields pass through. A
// message that names an extra key the advisor typed (which could itself be a
// name or a record locator) is replaced, so no typed value is echoed back.
const FIELD = /^(?:request|ticket|disruption|options\[\d{1,2}\](?:\.segments\[\d\])?)(?:\.[A-Za-z]{1,40})? (?:must|is not a)\b[^<>]{0,120}$/;
const GENERIC_EXTRA = 'A field that is not on the form was refused. Remove names, record locators, ticket numbers and any other extra fields.';
export function advisorCheckHints(errors) {
  if (!Array.isArray(errors)) return [];
  const out = new Set();
  for (const e of errors.slice(0, 40)) {
    if (typeof e !== 'string') continue;
    if (/ is not accepted\b/.test(e)) out.add(GENERIC_EXTRA);
    else if (FIELD.test(e)) out.add(e);
  }
  return [...out].slice(0, 12);
}
