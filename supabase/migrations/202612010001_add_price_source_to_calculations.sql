alter table public.calculations
  add column price_source text not null default 'calculator'
  check (price_source in ('manual', 'calculator'));

-- Older rows can only be identified as manual when the final value differs
-- from the calculator suggestion. Equal values are conservatively treated as
-- calculator-generated because their origin was not stored.
update public.calculations
set price_source = 'manual'
where adjusted_total <> suggested_total;
