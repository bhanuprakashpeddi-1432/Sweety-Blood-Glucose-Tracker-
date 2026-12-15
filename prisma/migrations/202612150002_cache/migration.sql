ALTER TABLE users ADD COLUMN report_version uuid NOT NULL DEFAULT gen_random_uuid();

-- Rotate the key in the same transaction as the reading, even during Redis downtime.
CREATE FUNCTION rotate_report_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE users SET report_version = gen_random_uuid() WHERE id = OLD.user_id;
  ELSE
    UPDATE users SET report_version = gen_random_uuid() WHERE id = NEW.user_id;
    IF TG_OP = 'UPDATE' AND OLD.user_id <> NEW.user_id THEN
      UPDATE users SET report_version = gen_random_uuid() WHERE id = OLD.user_id;
    END IF;
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER readings_changed AFTER INSERT OR UPDATE OR DELETE ON readings
FOR EACH ROW EXECUTE FUNCTION rotate_report_version();
