ALTER TABLE gradstudio.bookings
  ADD COLUMN final_archive_key text,
  ADD COLUMN final_archive_name text,
  ADD COLUMN final_archive_size bigint,
  ADD COLUMN final_archive_sha256 text,
  ADD CONSTRAINT final_archive_metadata CHECK (
    (final_archive_key IS NULL AND final_archive_name IS NULL AND final_archive_size IS NULL AND final_archive_sha256 IS NULL)
    OR
    (final_archive_key IS NOT NULL AND final_archive_name IS NOT NULL AND final_archive_size IS NOT NULL
      AND final_archive_size BETWEEN 1 AND 104857600 AND final_archive_sha256 IS NOT NULL
      AND final_archive_sha256 ~ '^[0-9a-f]{64}$')
  );
