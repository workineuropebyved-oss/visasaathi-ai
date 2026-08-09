-- Reference data. Safe to run this entire file top to bottom at any time,
-- against a fresh database or one that already has some of this data —
-- every insert uses ON CONFLICT DO NOTHING and every update is idempotent
-- by construction. Country/pathway facts (processing times, costs, salary
-- ranges, official URLs) and the eligibility_criteria rows below are
-- illustrative placeholders for building and testing the eligibility
-- engine — verify against official government sources before relying on
-- them for real applicants.

insert into public.countries (name, iso_code, flag_emoji, region, summary) values
  ('Canada', 'CA', '🇨🇦', 'North America', 'Express Entry, study permits, and provincial nomination pathways.'),
  ('United States', 'US', '🇺🇸', 'North America', 'Employer-sponsored work visas and employment-based green cards.'),
  ('United Kingdom', 'GB', '🇬🇧', 'Europe', 'Points-based Skilled Worker and Student visa routes.'),
  ('Australia', 'AU', '🇦🇺', 'Oceania', 'Points-tested skilled migration and student visa pathways.'),
  ('Germany', 'DE', '🇩🇪', 'Europe', 'EU Blue Card and job seeker visa routes for skilled workers.'),
  ('United Arab Emirates', 'AE', '🇦🇪', 'Middle East', 'Golden Visa and employer-sponsored employment visas.'),
  ('New Zealand', 'NZ', '🇳🇿', 'Oceania', 'Skilled Migrant Category and student visa pathways.'),
  ('Ireland', 'IE', '🇮🇪', 'Europe', 'Critical Skills Employment Permit and student visa routes.')
on conflict (iso_code) do nothing;

insert into public.visa_pathways (country_id, name, slug, category, summary, processing_time_min_months, processing_time_max_months, typical_cost_usd)
select id, v.name, v.slug, v.category::visa_category, v.summary, v.min_months, v.max_months, v.cost
from public.countries
cross join lateral (
  values
    ('CA', 'Express Entry', 'express-entry', 'permanent_residency', 'Points-based system for skilled worker permanent residency.', 6, 8, 2300),
    ('CA', 'Study Permit', 'study-permit', 'study', 'Authorization to study at a designated learning institution.', 2, 4, 150),
    ('CA', 'Provincial Nominee Program', 'pnp', 'permanent_residency', 'Province-specific nomination pathway to permanent residency.', 8, 18, 1500),
    ('US', 'H-1B Specialty Occupation', 'h1b', 'work', 'Employer-sponsored visa for specialty occupation roles.', 3, 6, 2500),
    ('US', 'O-1 Extraordinary Ability', 'o1', 'work', 'Visa for individuals with extraordinary ability or achievement.', 2, 4, 4000),
    ('US', 'EB-2 NIW Green Card', 'eb2-niw', 'permanent_residency', 'Employment-based green card with a national interest waiver.', 12, 24, 3000),
    ('GB', 'Skilled Worker Visa', 'skilled-worker', 'work', 'Employer-sponsored visa for eligible occupations.', 2, 3, 2200),
    ('GB', 'Student Visa', 'student-visa', 'study', 'Visa for full-time study at a licensed sponsor institution.', 1, 3, 700),
    ('AU', 'Skilled Independent Visa (subclass 189)', 'skilled-independent-189', 'permanent_residency', 'Points-tested permanent visa with no sponsorship required.', 8, 12, 3000),
    ('AU', 'Student Visa (subclass 500)', 'student-500', 'study', 'Visa for full-time enrolled students.', 1, 2, 500),
    ('DE', 'EU Blue Card', 'eu-blue-card', 'work', 'Residence permit for highly skilled non-EU professionals.', 1, 3, 150),
    ('DE', 'Job Seeker Visa', 'job-seeker', 'work', 'Visa to enter Germany and search for qualified employment.', 1, 2, 100),
    ('AE', 'Golden Visa', 'golden-visa', 'investor', 'Long-term residency for investors, entrepreneurs, and specialists.', 1, 3, 3000),
    ('AE', 'Employment Visa', 'employment-visa', 'work', 'Employer-sponsored residency and work permit.', 1, 2, 1000),
    ('NZ', 'Skilled Migrant Category', 'skilled-migrant', 'permanent_residency', 'Points-based residence pathway for skilled workers.', 6, 11, 2000),
    ('NZ', 'Student Visa', 'nz-student-visa', 'study', 'Visa for full-time study at a New Zealand institution.', 1, 3, 300),
    ('IE', 'Critical Skills Employment Permit', 'critical-skills', 'work', 'Fast-track work permit for in-demand occupations.', 1, 2, 1000),
    ('IE', 'Student Visa', 'ie-student-visa', 'study', 'Visa for full-time study on the Interim List of Eligible Programmes.', 1, 2, 100)
) as v(iso_code, name, slug, category, summary, min_months, max_months, cost)
where countries.iso_code = v.iso_code
on conflict (country_id, slug) do nothing;

-- Eligibility rules for all 18 pathways: hard requirements (is_required =
-- true) and weighted/scored factors (is_required = false).
insert into public.eligibility_criteria (pathway_id, field_key, label, operator, value, is_required, weight)
select id, c.field_key, c.label, c.operator::criterion_operator, c.value::jsonb, c.is_required, c.weight
from public.visa_pathways
cross join lateral (
  values
    ('express-entry', 'age', 'Age between 18 and 45', 'between', '{"min":18,"max":45}', false, 12),
    ('express-entry', 'years_work_experience', 'At least 1 year of skilled work experience', 'gte', '1', true, 15),
    ('express-entry', 'highest_education', 'Bachelor''s degree or higher', 'in', '["bachelors","masters","phd"]', true, 20),
    ('express-entry', 'english_proficiency_score', 'English proficiency score of at least 6', 'gte', '6', false, 20),
    ('express-entry', 'liquid_funds_usd', 'Proof of settlement funds of at least $13,000 USD', 'gte', '13000', true, 10),

    ('h1b', 'highest_education', 'Bachelor''s degree or higher in a specialty field', 'in', '["bachelors","masters","phd"]', true, 25),
    ('h1b', 'years_work_experience', 'At least 3 years of relevant experience', 'gte', '3', false, 15),

    ('study-permit', 'liquid_funds_usd', 'Proof of funds of at least $10,000 USD', 'gte', '10000', true, 25),
    ('study-permit', 'highest_education', 'Completed secondary education or higher', 'in', '["high_school","diploma","bachelors","masters","phd"]', true, 15),
    ('study-permit', 'english_proficiency_score', 'English proficiency score of at least 6', 'gte', '6', false, 20),

    ('pnp', 'years_work_experience', 'At least 1 year of skilled work experience', 'gte', '1', true, 20),
    ('pnp', 'highest_education', 'Post-secondary education', 'in', '["diploma","bachelors","masters","phd"]', true, 20),
    ('pnp', 'age', 'Age between 18 and 50', 'between', '{"min":18,"max":50}', false, 10),
    ('pnp', 'english_proficiency_score', 'English proficiency score of at least 5', 'gte', '5', false, 15),
    ('pnp', 'liquid_funds_usd', 'Settlement funds of at least $10,000 USD', 'gte', '10000', false, 10),

    ('o1', 'years_work_experience', 'At least 5 years demonstrating extraordinary ability', 'gte', '5', true, 25),
    ('o1', 'highest_education', 'Advanced degree (Master''s or PhD)', 'in', '["masters","phd"]', false, 20),
    ('o1', 'annual_income_usd', 'Track record of high-level compensation', 'gte', '100000', false, 15),

    ('eb2-niw', 'highest_education', 'Master''s degree or higher (or bachelor''s plus 5 years progressive experience)', 'in', '["masters","phd"]', true, 25),
    ('eb2-niw', 'years_work_experience', 'At least 3 years of relevant experience', 'gte', '3', true, 20),
    ('eb2-niw', 'annual_income_usd', 'Demonstrated professional-level compensation', 'gte', '60000', false, 10),

    ('skilled-worker', 'highest_education', 'Degree-level qualification (RQF 3+ equivalent)', 'in', '["bachelors","masters","phd"]', true, 20),
    ('skilled-worker', 'annual_income_usd', 'Salary at or above the going rate (around £26,200)', 'gte', '33000', true, 25),
    ('skilled-worker', 'english_proficiency_score', 'English at B1 level or above', 'gte', '4', true, 15),
    ('skilled-worker', 'years_work_experience', 'Relevant work experience', 'gte', '1', false, 10),

    ('student-visa', 'liquid_funds_usd', 'Maintenance funds of at least $12,000 USD', 'gte', '12000', true, 25),
    ('student-visa', 'english_proficiency_score', 'English proficiency score of at least 5.5', 'gte', '5.5', false, 20),

    ('skilled-independent-189', 'age', 'Age between 18 and 45', 'between', '{"min":18,"max":45}', true, 20),
    ('skilled-independent-189', 'highest_education', 'Bachelor''s degree or higher', 'in', '["bachelors","masters","phd"]', true, 20),
    ('skilled-independent-189', 'english_proficiency_score', 'Competent English (IELTS 6+ equivalent)', 'gte', '6', true, 20),
    ('skilled-independent-189', 'years_work_experience', 'At least 3 years of skilled work experience', 'gte', '3', false, 15),

    ('student-500', 'liquid_funds_usd', 'Proof of funds of at least $15,000 USD', 'gte', '15000', true, 25),
    ('student-500', 'english_proficiency_score', 'English proficiency score of at least 5.5', 'gte', '5.5', false, 20),

    ('eu-blue-card', 'highest_education', 'University degree', 'in', '["bachelors","masters","phd"]', true, 25),
    ('eu-blue-card', 'annual_income_usd', 'Salary at or above the Blue Card threshold (around €45,300)', 'gte', '48000', true, 25),
    ('eu-blue-card', 'years_work_experience', 'Relevant professional experience', 'gte', '1', false, 10),

    ('job-seeker', 'highest_education', 'University degree', 'in', '["bachelors","masters","phd"]', true, 25),
    ('job-seeker', 'liquid_funds_usd', 'Proof of funds of at least $5,000 USD', 'gte', '5000', true, 15),
    ('job-seeker', 'years_work_experience', 'At least 2 years of professional experience', 'gte', '2', false, 15),

    ('golden-visa', 'liquid_funds_usd', 'Investment or assets of at least $200,000 USD', 'gte', '200000', true, 35),
    ('golden-visa', 'highest_education', 'University degree (for the specialist talent route)', 'in', '["bachelors","masters","phd"]', false, 10),

    ('employment-visa', 'years_work_experience', 'At least 1 year of relevant work experience', 'gte', '1', true, 20),
    ('employment-visa', 'annual_income_usd', 'Employer-sponsored salary meeting the minimum threshold', 'gte', '20000', false, 15),

    ('skilled-migrant', 'age', 'Age between 18 and 55', 'between', '{"min":18,"max":55}', true, 15),
    ('skilled-migrant', 'highest_education', 'Bachelor''s degree or higher', 'in', '["bachelors","masters","phd"]', true, 20),
    ('skilled-migrant', 'english_proficiency_score', 'English proficiency score of at least 6.5', 'gte', '6.5', true, 20),
    ('skilled-migrant', 'years_work_experience', 'At least 2 years of skilled work experience', 'gte', '2', false, 15),

    ('nz-student-visa', 'liquid_funds_usd', 'Proof of funds of at least $15,000 USD', 'gte', '15000', true, 25),
    ('nz-student-visa', 'english_proficiency_score', 'English proficiency score of at least 5.5', 'gte', '5.5', false, 20),

    ('critical-skills', 'highest_education', 'Relevant degree qualification', 'in', '["bachelors","masters","phd"]', true, 20),
    ('critical-skills', 'annual_income_usd', 'Salary at or above €32,000', 'gte', '34000', true, 25),
    ('critical-skills', 'years_work_experience', 'Relevant work experience', 'gte', '1', false, 10),

    ('ie-student-visa', 'liquid_funds_usd', 'Proof of funds of at least $10,000 USD', 'gte', '10000', true, 25),
    ('ie-student-visa', 'english_proficiency_score', 'English proficiency score of at least 5', 'gte', '5', false, 15)
) as c(slug, field_key, label, operator, value, is_required, weight)
where visa_pathways.slug = c.slug
on conflict (pathway_id, field_key) do nothing;

-- Illustrative salary ranges (USD/year). Study visas and the Golden Visa
-- (investor route) are intentionally left without one: students aren't
-- drawing a salary, and Golden Visa eligibility is asset/investment-based
-- rather than income-based. UPDATE is idempotent by construction.
update public.visa_pathways set salary_min_usd = 40000, salary_max_usd = 75000 where slug = 'express-entry';
update public.visa_pathways set salary_min_usd = 70000, salary_max_usd = 140000 where slug = 'h1b';
update public.visa_pathways set salary_min_usd = 45000, salary_max_usd = 80000 where slug = 'pnp';
update public.visa_pathways set salary_min_usd = 90000, salary_max_usd = 180000 where slug = 'o1';
update public.visa_pathways set salary_min_usd = 80000, salary_max_usd = 150000 where slug = 'eb2-niw';
update public.visa_pathways set salary_min_usd = 35000, salary_max_usd = 70000 where slug = 'skilled-worker';
update public.visa_pathways set salary_min_usd = 55000, salary_max_usd = 95000 where slug = 'skilled-independent-189';
update public.visa_pathways set salary_min_usd = 55000, salary_max_usd = 95000 where slug = 'eu-blue-card';
update public.visa_pathways set salary_min_usd = 45000, salary_max_usd = 80000 where slug = 'job-seeker';
update public.visa_pathways set salary_min_usd = 30000, salary_max_usd = 70000 where slug = 'employment-visa';
update public.visa_pathways set salary_min_usd = 50000, salary_max_usd = 85000 where slug = 'skilled-migrant';
update public.visa_pathways set salary_min_usd = 40000, salary_max_usd = 75000 where slug = 'critical-skills';
