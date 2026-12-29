-- Upload bodies are ephemeral. Only the presence of the input is recorded alongside the existing fingerprint.
ALTER TABLE ai_extraction_jobs ADD COLUMN image_input BOOLEAN NOT NULL DEFAULT false;

CREATE FUNCTION revoke_menu_image_reference() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.document#>>'{rights,reference}' IS DISTINCT FROM 'allowed' THEN
    UPDATE place_submissions SET payload='{"type":"ai_extraction","sourceUnavailable":true}'::jsonb,
      status=CASE WHEN status='PENDING' THEN 'HIDDEN'::content_status ELSE status END
    WHERE id IN (SELECT c.submission_id FROM ai_extraction_candidates c JOIN ai_extraction_jobs j ON j.id=c.job_id
      WHERE j.source_id=NEW.id AND j.image_input AND c.submission_id IS NOT NULL);
    DELETE FROM ai_extraction_candidates c USING ai_extraction_jobs j WHERE c.job_id=j.id AND j.source_id=NEW.id AND j.image_input;
    UPDATE ai_extraction_jobs SET status='permission_required',candidate_count=0,error_code='AI_IMAGE_PERMISSION_REQUIRED',
      retryable=false,completed_at=now() WHERE source_id=NEW.id AND image_input AND status<>'permission_required';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER collector_menu_image_reference AFTER UPDATE OF document ON collector_sources
 FOR EACH ROW EXECUTE FUNCTION revoke_menu_image_reference();
