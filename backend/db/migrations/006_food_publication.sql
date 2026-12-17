CREATE TABLE studio_food_publications (
  case_id UUID PRIMARY KEY REFERENCES studio_food_cases(id),
  place_id UUID NOT NULL UNIQUE REFERENCES food_places(id),
  state TEXT NOT NULL CHECK (state IN ('published','withdrawn')),
  fields TEXT[] NOT NULL,
  decided_by UUID NOT NULL REFERENCES users(id),
  decided_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX studio_food_publication_live_idx ON studio_food_publications(case_id) WHERE state='published';
ALTER TABLE menu_items ADD COLUMN studio_case_id UUID REFERENCES studio_food_cases(id);
ALTER TABLE menu_items ADD COLUMN studio_retired_at TIMESTAMPTZ;
CREATE INDEX studio_menu_case_idx ON menu_items(studio_case_id) WHERE studio_case_id IS NOT NULL;

CREATE FUNCTION studio_can_publish_legacy(p food_places) RETURNS BOOLEAN
LANGUAGE SQL STABLE AS $$
  SELECT NOT p.is_demo AND nullif(btrim(p.name),'') IS NOT NULL
    AND nullif(btrim(p.address),'') IS NOT NULL AND p.verified_at <= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
    AND NOT (ST_X(p.location::geometry)=0 AND ST_Y(p.location::geometry)=0)
    AND EXISTS (SELECT 1 FROM unnest(p.verification_sources) url WHERE url ~ '^https?://[^[:space:]/]+')
$$;

CREATE VIEW studio_public_food_places AS
  SELECT p.* FROM food_places p LEFT JOIN studio_food_publications pub ON pub.place_id=p.id
  LEFT JOIN place_submissions review ON review.id=pub.case_id
  WHERE NOT p.is_demo AND p.status='APPROVED' AND
    ((pub.case_id IS NULL AND p.source IS DISTINCT FROM 'data_studio' AND studio_can_publish_legacy(p)) OR
     (pub.state='published' AND review.status='APPROVED'
      AND ARRAY['name','address','coordinates'] <@ pub.fields
      AND NOT EXISTS (
        SELECT 1 FROM unnest(pub.fields) k(field)
        WHERE NOT EXISTS (SELECT 1 FROM studio_active_food_facts f WHERE f.case_id=pub.case_id AND f.field=k.field AND f.publishable)
      )));

-- Withdrawing rights also revokes an affected publication. A restored permission requires a new human decision.
CREATE FUNCTION studio_revoke_publications() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NOT studio_source_usable(NEW.document,true) OR NOT studio_source_usable(OLD.document,true) THEN
    WITH withdrawn AS (
      UPDATE studio_food_publications p SET state='withdrawn',decided_at=now()
      WHERE p.state='published' AND EXISTS (
        SELECT 1 FROM studio_food_facts f WHERE f.case_id=p.case_id AND f.source_id=NEW.id AND f.field=ANY(p.fields)
      ) RETURNING p.place_id
    )
    UPDATE food_places SET status='HIDDEN',updated_at=now() WHERE id IN (SELECT place_id FROM withdrawn);
  END IF;
  RETURN NEW;
END;
$$;
-- This precedes studio_food_fact_rights so publication withdrawal can still see the prior source references.
CREATE TRIGGER studio_a_revoke_publication AFTER UPDATE OF document ON collector_sources
  FOR EACH ROW EXECUTE FUNCTION studio_revoke_publications();
