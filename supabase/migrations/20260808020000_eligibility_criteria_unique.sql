-- Required for seed.sql to use ON CONFLICT and be safely re-runnable in
-- full, instead of needing "run from this marker down" instructions each
-- time new reference data is appended.
alter table public.eligibility_criteria
  add constraint eligibility_criteria_pathway_field_key_key unique (pathway_id, field_key);
