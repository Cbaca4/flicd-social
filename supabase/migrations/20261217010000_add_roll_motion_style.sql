-- Additive presentation metadata only. Review and test in local/staging first.
alter table public.dumps
  add column if not exists roll_style text;

alter table public.dumps
  add constraint dumps_roll_style_check
  check (
    roll_style is null
    or (type is not null and type = 'roll' and roll_style in ('classic', 'echo', 'cinema'))
  );
