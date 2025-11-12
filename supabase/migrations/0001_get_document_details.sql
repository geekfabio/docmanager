
CREATE OR REPLACE FUNCTION public.get_document_details(doc_id uuid)
RETURNS json
LANGUAGE sql
AS $$
  SELECT
    json_build_object(
      'document', (
        SELECT
          d.*,
          ra.name as "responsibleAreaName"
        FROM
          public.documents d
        LEFT JOIN
          public.responsible_areas ra ON d."responsibleAreaId" = ra.id
        WHERE
          d.id = doc_id
        LIMIT 1
      ),
      'history', (
        SELECT
          json_agg(
            json_build_object(
              'id', h.id,
              'actionType', h."actionType",
              'timestamp', h.timestamp,
              'comment', h.comment,
              'userName', u.name
            ) ORDER BY h.timestamp DESC
          )
        FROM
          public.action_history h
        LEFT JOIN
          public.users u ON h."userId" = u.id
        WHERE
          h."documentId" = doc_id
      )
    );
$$;
