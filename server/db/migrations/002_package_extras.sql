-- Extras belong to each package and retain their contract display order.
-- The contract makes both extras available for every package. A database default
-- backfills existing packages and also applies to inserts that omit this column.
-- Seed explicitly supplies the fixture value; API code only reads stored values.
ALTER TABLE gradstudio.packages ADD COLUMN available_extras jsonb NOT NULL DEFAULT
  '[{"code":"makeup","label":"Trang điểm chuyên nghiệp","requiresStaffRole":"makeup"},
    {"code":"costume","label":"Thuê lễ phục tốt nghiệp","requiresStaffRole":null}]'::jsonb
  CHECK (jsonb_typeof(available_extras) = 'array');
