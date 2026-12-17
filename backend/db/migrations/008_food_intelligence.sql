CREATE VIEW studio_food_public_evidence AS
  SELECT p.id AS place_id, pub.case_id,
    coalesce(array_agg(f.field ORDER BY f.field) FILTER(WHERE f.field IN
      ('regionalCuisine','localOwnership','communityRelevance','foodTradition','affordability','longstanding')),ARRAY[]::text[]) AS characteristics,
    count(f.field)::int AS evidence_fields,
    count(DISTINCT f.source_id)::int AS evidence_sources,
    max(f.value #>> '{}') FILTER (WHERE f.field='businessStatus') AS business_status
  FROM studio_public_food_places p LEFT JOIN studio_food_publications pub ON pub.place_id=p.id
  LEFT JOIN studio_active_food_facts f ON f.case_id=pub.case_id AND f.field=ANY(pub.fields) AND f.publishable
  GROUP BY p.id,pub.case_id;

-- Configured weights total 100, as in the Collector. Price and age alone never establish local relevance.
CREATE FUNCTION studio_local_score(characteristics TEXT[], weights JSONB) RETURNS INT
LANGUAGE SQL IMMUTABLE AS $$
  SELECT CASE WHEN count(*) FILTER(WHERE weight>0)>=2 AND bool_or(weight>0 AND key IN
    ('regionalCuisine','localOwnership','communityRelevance','foodTradition')) THEN sum(weight)::int END
  FROM (SELECT key,coalesce((weights->>key)::int,0) AS weight FROM unnest(characteristics) d(key)) scores
$$;
