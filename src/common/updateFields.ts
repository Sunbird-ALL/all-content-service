// Fields of the content schema a client may change through PUT /v1/content/:id.
// System fields (_id, contentId, createdAt, __v) are left out on purpose.
export const CONTENT_UPDATABLE_FIELDS = [
  'collectionId',
  'name',
  'contentType',
  'imagePath',
  'contentSourceData',
  'mechanics_data',
  'multilingual',
  'level_complexity',
  'flaggedBy',
  'lastFlaggedOn',
  'flagReasons',
  'reviewer',
  'reviewStatus',
  'status',
  'publisher',
  'language',
  'contentIndex',
  'tags',
  'updatedAt',
] as const;

/**
 * Copies only the allowed top-level fields from a request body into a new plain object.
 * Anything else is dropped: `$` update operators ($set, $unset, ...), dotted paths
 * ("a.b", "__proto__.x"), prototype keys and unknown or system fields. This keeps
 * attacker-chosen keys out of Mongoose update casting (CVE-2026-73562).
 */
export function pickUpdatableFields(
  body: unknown,
  allowed: readonly string[],
): Record<string, unknown> {
  const update: Record<string, unknown> = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return update;
  }
  // Only the body's own keys are read, and only those on the allowed list are copied
  for (const [key, value] of Object.entries(body)) {
    if (allowed.includes(key)) {
      update[key] = value;
    }
  }
  return update;
}
