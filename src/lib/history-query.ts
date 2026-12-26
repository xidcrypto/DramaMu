/** One most-recently-watched episode per title, with deterministic tie breaking. */
export const LATEST_HISTORY_SQL = `
  WITH ranked AS (
    SELECT h.*, ROW_NUMBER() OVER (
      PARTITION BY h.media_key ORDER BY h.updated_at DESC, h.id DESC
    ) AS position
    FROM watch_history h WHERE h.visitor_id=?
  )
  SELECT h.*, m.title, m.cover, m.slug, m.provider
  FROM ranked h JOIN media m ON m.key=h.media_key
  WHERE h.position=1 AND m.hidden=0
  ORDER BY h.updated_at DESC, h.id DESC LIMIT ?
`;
