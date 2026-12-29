-- Verification is independent of review and publication.
ALTER TABLE moderation_logs ADD COLUMN details JSONB NOT NULL DEFAULT '{}'::jsonb;
CREATE TABLE studio_food_cases (
  id UUID PRIMARY KEY REFERENCES place_submissions(id),
  place_id UUID REFERENCES food_places(id),
  matched_place_id UUID REFERENCES food_places(id),
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revision INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE studio_food_place_matches (
  case_id UUID NOT NULL REFERENCES studio_food_cases(id),
  place_id UUID NOT NULL REFERENCES food_places(id),
  decision TEXT NOT NULL CHECK (decision IN ('attach','distinct')),
  decided_by UUID NOT NULL REFERENCES users(id),
  decided_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (case_id,place_id)
);

CREATE TABLE studio_food_sources (
  case_id UUID NOT NULL REFERENCES studio_food_cases(id),
  source_id UUID NOT NULL REFERENCES collector_sources(id),
  observed_case_id UUID REFERENCES place_submissions(id),
  relation TEXT NOT NULL CHECK (relation IN ('same_place', 'different_branch', 'unrelated')),
  decided_by UUID NOT NULL REFERENCES users(id),
  decided_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (case_id, source_id)
);
CREATE INDEX studio_food_sources_source_idx ON studio_food_sources(source_id);

CREATE TABLE studio_food_facts (
  case_id UUID NOT NULL REFERENCES studio_food_cases(id),
  field TEXT NOT NULL CHECK (field IN ('name','address','coordinates','district','category','price','hours','menu','businessStatus',
    'regionalCuisine','localOwnership','communityRelevance','foodTradition','affordability','longstanding')),
  decision TEXT NOT NULL CHECK (decision IN ('verified','disputed','unknown')),
  value JSONB,
  source_id UUID,
  note TEXT NOT NULL,
  verified_by UUID NOT NULL REFERENCES users(id),
  verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  invalidated_at TIMESTAMPTZ,
  PRIMARY KEY (case_id, field),
  FOREIGN KEY (case_id, source_id) REFERENCES studio_food_sources(case_id, source_id),
  CHECK ((decision = 'verified') = (value IS NOT NULL AND source_id IS NOT NULL)),
  CHECK (value IS NULL OR value <> 'null'::jsonb)
);
CREATE INDEX studio_food_facts_source_idx ON studio_food_facts(source_id);

CREATE FUNCTION studio_source_usable(document JSONB, require_publication BOOLEAN) RETURNS BOOLEAN
LANGUAGE SQL STABLE AS $$
  SELECT coalesce(
    document #>> '{rights,storage}' = 'allowed' AND document #>> '{rights,reference}' = 'allowed'
    AND (NOT require_publication OR document #>> '{rights,publication}' = 'allowed')
    AND coalesce((document #>> '{rights,retentionUntil}')::timestamptz > now(), true), false)
$$;

-- A revoked source never restores the validity of a previous field decision.
CREATE FUNCTION studio_revoke_food_facts() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NOT studio_source_usable(NEW.document, false) THEN
    UPDATE studio_food_facts SET decision='unknown', value=NULL, source_id=NULL, note=''
    WHERE source_id=NEW.id;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER studio_food_fact_rights AFTER UPDATE OF document ON collector_sources
  FOR EACH ROW EXECUTE FUNCTION studio_revoke_food_facts();

CREATE VIEW studio_active_food_facts AS
  SELECT f.*, s.platform, s.canonical_url, studio_source_usable(s.document,true) AS publishable
  FROM studio_food_facts f JOIN studio_food_sources l USING (case_id, source_id)
  JOIN collector_sources s ON s.id=f.source_id
  WHERE f.decision='verified' AND f.invalidated_at IS NULL AND l.relation='same_place' AND studio_source_usable(s.document,false);
