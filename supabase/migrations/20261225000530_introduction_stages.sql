-- =============================================================================
-- Introductions as a working relationship: questions before accepting, stages,
-- read marks, meetings and viewings, blocking, a fuller document room, and the
-- operator's own list of the investors they are dealing with.
--
--   * Everything here still sits behind the 'introductions' switch and approval.
--   * Before anybody accepts, the side that was asked can ask up to three
--     questions. The investor's name stays hidden while they do.
--   * An investor picks what an operator sees with a request. It is copied at
--     that moment, never includes an amount, and is hidden again if the
--     request goes nowhere.
--   * "Agreed outside Cosignal" needs both sides to say so. We never see the
--     agreement and nothing is signed or paid here.
--   * Opening a paper is never the same as reviewing it. What an investor
--     marks as reviewed is private to them.
--   * An operator's list holds only people they already have an introduction or
--     a loan with. It is not a way to search investors.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Introductions: what was shared, where it has got to, and who is who
-- -----------------------------------------------------------------------------
alter table public.introductions
  add column shared jsonb,
  add column stage text not null default 'new' check (stage in ('new', 'discussion', 'diligence', 'paused')),
  add column investor_agreed_at timestamptz,
  add column operator_agreed_at timestamptz,
  add column files_told_at timestamptz;

comment on column public.introductions.shared is 'What the investor chose to show with their request, copied at that moment. Never an amount.';
comment on column public.introductions.investor_agreed_at is 'This side says terms were agreed outside Cosignal. It counts only when both sides say so.';

-- The development and the two people never change, so a conversation can never
-- turn into one about something else. Closing an account blanks a person.
create or replace function public.keep_introduction_people()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.listing_id is distinct from old.listing_id or new.investor_ref is distinct from old.investor_ref or new.started_by is distinct from old.started_by
     or (new.investor_id is distinct from old.investor_id and new.investor_id is not null)
     or (new.operator_id is distinct from old.operator_id and new.operator_id is not null) then
    raise exception 'an introduction always stays about the same development and people' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger introductions_keep_people before update on public.introductions for each row execute function public.keep_introduction_people();

create table public.introduction_events (
  id              bigint generated always as identity primary key,
  introduction_id uuid not null references public.introductions (id) on delete cascade,
  side            text not null check (side in ('investor', 'operator', 'staff')),
  kind            text not null check (kind in ('requested', 'accepted', 'declined', 'withdrawn', 'ended', 'new', 'discussion', 'diligence', 'paused', 'agreed', 'not_agreed')),
  created_at      timestamptz not null default now()
);
create index introduction_events_intro_idx on public.introduction_events (introduction_id, id);
comment on table public.introduction_events is 'What happened to an introduction and when. Written by a trigger, read by the two sides.';
create trigger introduction_events_no_update before update on public.introduction_events for each row execute function public.append_only_block_changes();

create table public.introduction_meetings (
  id              uuid primary key default gen_random_uuid(),
  introduction_id uuid not null references public.introductions (id) on delete cascade,
  proposed_by     text not null check (proposed_by in ('investor', 'operator')),
  kind            text not null check (kind in ('call', 'video', 'meeting', 'viewing')),
  starts_at       timestamptz not null,
  minutes         integer not null check (minutes between 10 and 480),
  place           text not null default '' check (char_length(place) <= 200),
  note            text not null default '' check (char_length(note) <= 500),
  status          text not null default 'proposed' check (status in ('proposed', 'accepted', 'declined', 'cancelled')),
  created_at      timestamptz not null default now(),
  answered_at     timestamptz
);
create index introduction_meetings_intro_idx on public.introduction_meetings (introduction_id, starts_at);
comment on table public.introduction_meetings is 'Calls, meetings and viewings the two sides arrange. We only write them down: nobody is sent a calendar invitation.';

create or replace function public.log_introduction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.introductions%rowtype;
  who text;
  what text[] := '{}';
  k text;
begin
  if tg_op = 'INSERT' then
    insert into public.introduction_events (introduction_id, side, kind) values (new.id, new.started_by, 'requested');
    return null;
  end if;
  o := old;
  who := case auth.uid() when o.investor_id then 'investor' when o.operator_id then 'operator' else 'staff' end;
  if new.status is distinct from o.status then what := what || new.status; end if;
  if new.stage is distinct from o.stage then what := what || new.stage; end if;
  if (new.investor_agreed_at is null) <> (o.investor_agreed_at is null) then what := what || case when new.investor_agreed_at is null then 'not_agreed' else 'agreed' end; end if;
  if (new.operator_agreed_at is null) <> (o.operator_agreed_at is null) then what := what || case when new.operator_agreed_at is null then 'not_agreed' else 'agreed' end; end if;
  foreach k in array what loop
    insert into public.introduction_events (introduction_id, side, kind) values (new.id, who, k);
  end loop;
  -- Nothing is left in anybody's diary once it is over.
  if new.status in ('declined', 'withdrawn', 'ended') and o.status in ('requested', 'accepted') then
    update public.introduction_meetings set status = 'cancelled', answered_at = now()
     where introduction_id = new.id and status in ('proposed', 'accepted') and starts_at > now();
  end if;
  return null;
end;
$$;
create trigger introductions_log after insert or update on public.introductions for each row execute function public.log_introduction();
insert into public.introduction_events (introduction_id, side, kind, created_at)
select i.id, i.started_by, 'requested', i.created_at from public.introductions i;
insert into public.introduction_events (introduction_id, side, kind, created_at)
select i.id, case i.started_by when 'investor' then 'operator' else 'investor' end, 'accepted', i.accepted_at from public.introductions i where i.accepted_at is not null;

-- -----------------------------------------------------------------------------
-- Each side's own marks: read, pinned, put away, muted
-- -----------------------------------------------------------------------------
create table public.introduction_marks (
  introduction_id uuid not null references public.introductions (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  read_up_to      bigint not null default 0,
  pinned          boolean not null default false,
  archived        boolean not null default false,
  muted           boolean not null default false,
  primary key (introduction_id, user_id)
);
comment on table public.introduction_marks is 'Private to each side, except that the other side can see how far you have read.';

-- -----------------------------------------------------------------------------
-- Messages: questions, answers, requests for papers, and replies
-- -----------------------------------------------------------------------------
alter table public.introduction_messages
  add column kind text not null default 'message' check (kind in ('message', 'question', 'answer', 'file_question', 'file_request')),
  add column reply_to bigint references public.introduction_messages (id) on delete set null,
  add column file_id uuid references public.listing_files (id) on delete set null,
  add column wanted text,
  add column settled_as text check (settled_as in ('answered', 'closed', 'supplied', 'not_available')),
  add column settled_at timestamptz;

-- -----------------------------------------------------------------------------
-- Blocking
-- -----------------------------------------------------------------------------
create table public.member_blocks (
  id         uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  -- What the blocker knew them as, so that a hidden name stays hidden.
  label      text not null,
  created_at timestamptz not null default now(),
  unique (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
comment on table public.member_blocks is 'Neither side can find or ask the other. The blocked person is not told.';

create or replace function public.is_blocked(p_one uuid, p_other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.member_blocks b where (b.blocker_id, b.blocked_id) in ((p_one, p_other), (p_other, p_one)));
$$;

-- One at a time for each two people, so a request cannot slip in beside a block.
create or replace function public.lock_pair(p_one uuid, p_other uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended('pair:' || least(p_one, p_other)::text || greatest(p_one, p_other)::text, 0));
$$;

-- -----------------------------------------------------------------------------
-- Document room: more kinds, where a paper came from, versions and access
-- -----------------------------------------------------------------------------
create or replace function public.file_kinds()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['Company information', 'Valuation', 'Title', 'Planning', 'Building regulations', 'Development appraisal', 'Costs', 'Schedule of works', 'Contractor quotes', 'Construction contract',
               'Insurance', 'Licences', 'Rental evidence', 'Comparable sales', 'Exit evidence', 'Proposed security', 'Past project evidence', 'Other'];
$$;
alter table public.listing_files drop constraint listing_files_kind_check;
alter table public.listing_files
  add constraint listing_files_kind_check check (kind = any (public.file_kinds())),
  add column made_by text not null default '' check (char_length(made_by) <= 80),
  add column dated_on date,
  add column expires_on date,
  add column replaces uuid references public.listing_files (id) on delete set null,
  add column on_request boolean not null default false;
comment on column public.listing_files.made_by is 'Who the operator says produced it. Nobody has checked.';
comment on column public.listing_files.on_request is 'Listed for everyone accepted, opened only by those the operator lets in.';

create table public.introduction_file_access (
  introduction_id uuid not null references public.introductions (id) on delete cascade,
  file_id         uuid not null references public.listing_files (id) on delete cascade,
  allowed         boolean not null,
  changed_at      timestamptz not null default now(),
  primary key (introduction_id, file_id)
);
comment on table public.introduction_file_access is 'The operator opened or closed one paper for one investor. Without a row, on_request decides.';

create table public.introduction_file_reviews (
  introduction_id uuid not null references public.introductions (id) on delete cascade,
  file_id         uuid not null references public.listing_files (id) on delete cascade,
  state           text not null check (state in ('reviewed', 'source_matched', 'contents_reviewed')),
  note            text not null default '' check (char_length(note) <= 1000),
  marked_at       timestamptz not null default now(),
  primary key (introduction_id, file_id)
);
comment on table public.introduction_file_reviews is 'The investor''s own note of what they have been through. Never shown to the operator or staff.';

create or replace function public.file_open_to(p_introduction_id uuid, p_file public.listing_files)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select a.allowed from public.introduction_file_access a where a.introduction_id = p_introduction_id and a.file_id = p_file.id), not p_file.on_request);
$$;

alter table public.introduction_checklist
  add column answer text not null default 'done' check (answer in ('done', 'skipped', 'more_wanted'));

-- -----------------------------------------------------------------------------
-- The operator's own list of the investors they are dealing with
-- -----------------------------------------------------------------------------
create table public.operator_contacts (
  id           uuid primary key default gen_random_uuid(),
  operator_id  uuid not null references public.profiles (id) on delete cascade,
  investor_id  uuid not null references public.profiles (id) on delete cascade,
  -- False while they are only a reference to this operator.
  named        boolean not null,
  stage        text not null default 'new' check (stage in ('new', 'contacted', 'meeting', 'diligence', 'discussion', 'existing', 'previous', 'later', 'closed')),
  follow_up_on date,
  tags         text[] not null default '{}' check (cardinality(tags) <= 8),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (operator_id, investor_id, named)
);
create trigger operator_contacts_set_updated_at before update on public.operator_contacts for each row execute function public.set_updated_at();
comment on table public.operator_contacts is 'Private to the operator. Not readable directly, because it knows who an investor is before the operator may.';

create table public.operator_contact_notes (
  id         uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.operator_contacts (id) on delete cascade,
  kind       text not null check (kind in ('note', 'task', 'meeting')),
  body       text not null check (char_length(body) between 1 and 2000),
  due_on     date,
  done_at    timestamptz,
  created_at timestamptz not null default now()
);
create index operator_contact_notes_contact_idx on public.operator_contact_notes (contact_id, created_at);

-- Have these two ever both accepted an introduction? Only then does the
-- operator know that the person behind the reference is this member.
create or replace function public.pair_introduced(p_operator uuid, p_investor uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.introductions i where i.operator_id = p_operator and i.investor_id = p_investor and i.accepted_at is not null);
$$;

-- Somebody who shares a loan may also ask, or be asked, by reference. Until
-- that is accepted the two stay separate entries, so neither gives the other away.
create or replace function public.keep_contact()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  from_id uuid;
  to_id uuid;
begin
  if new.operator_id is null or new.investor_id is null then return null; end if;
  if tg_table_name = 'deals' then
    if new.status = 'active' then
      insert into public.operator_contacts as c (operator_id, investor_id, named, stage) values (new.operator_id, new.investor_id, true, 'existing')
      on conflict (operator_id, investor_id, named) do update set stage = 'existing' where c.stage = 'new';
    end if;
    return null;
  end if;
  if tg_op = 'INSERT' and not public.pair_introduced(new.operator_id, new.investor_id) then
    insert into public.operator_contacts (operator_id, investor_id, named) values (new.operator_id, new.investor_id, false) on conflict do nothing;
  elsif new.accepted_at is not null then
    -- Accepted: one entry, with the notes from both.
    select c.id into from_id from public.operator_contacts c where c.operator_id = new.operator_id and c.investor_id = new.investor_id and not c.named;
    select c.id into to_id from public.operator_contacts c where c.operator_id = new.operator_id and c.investor_id = new.investor_id and c.named;
    if to_id is null and from_id is not null then update public.operator_contacts set named = true where id = from_id;
    elsif to_id is null then insert into public.operator_contacts (operator_id, investor_id, named) values (new.operator_id, new.investor_id, true);
    elsif from_id is not null then
      update public.operator_contact_notes set contact_id = to_id where contact_id = from_id;
      update public.operator_contacts k set follow_up_on = least(k.follow_up_on, o.follow_up_on), tags = (select coalesce(array_agg(x), '{}') from (select distinct x from unnest(k.tags || o.tags) x order by x limit 8) t)
        from public.operator_contacts o where k.id = to_id and o.id = from_id;
      delete from public.operator_contacts where id = from_id;
    end if;
  end if;
  return null;
end;
$$;
create trigger introductions_keep_contact after insert or update of accepted_at on public.introductions for each row execute function public.keep_contact();
create trigger deals_keep_contact after insert or update of status on public.deals for each row execute function public.keep_contact();
insert into public.operator_contacts (operator_id, investor_id, named, stage)
select distinct d.operator_id, d.investor_id, true, 'existing' from public.deals d where d.status = 'active' and d.operator_id is not null and d.investor_id is not null on conflict do nothing;
insert into public.operator_contacts (operator_id, investor_id, named)
select distinct i.operator_id, i.investor_id, public.pair_introduced(i.operator_id, i.investor_id) from public.introductions i where i.operator_id is not null and i.investor_id is not null on conflict do nothing;

create or replace function public.my_contacts()
returns table (id uuid, label text, named boolean, stage text, follow_up_on date, tags text[], introductions integer, open_introductions integer, loan_ids uuid[],
               developments text[], open_tasks integer, next_task_on date, last_contact_at timestamptz, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id,
         case when c.named then coalesce(p.full_name, 'Former member') else 'Investor ' || coalesce((select x.investor_ref from public.introductions x where x.operator_id = c.operator_id and x.investor_id = c.investor_id limit 1), 'not named') end,
         c.named, c.stage, c.follow_up_on, c.tags, n.introductions, n.open, coalesce(d.ids, '{}'), coalesce(n.titles, '{}'), t.open, t.next_on,
         greatest(n.last_at, d.last_at), c.created_at
  from public.operator_contacts c
  join public.profiles p on p.id = c.investor_id
  cross join lateral (
    select count(*)::integer as introductions, (count(*) filter (where i.status in ('requested', 'accepted')))::integer as open, array_agg(distinct l.title order by l.title) as titles,
           greatest(max(i.created_at), max((select max(m.created_at) from public.introduction_messages m where m.introduction_id = i.id))) as last_at
    from public.introductions i join public.listings l on l.id = i.listing_id
    where i.operator_id = c.operator_id and i.investor_id = c.investor_id
      -- Known only through a loan: an unanswered introduction must not show here.
      and c.named = public.pair_introduced(c.operator_id, c.investor_id)) n
  cross join lateral (
    select array_agg(x.id order by x.created_at) as ids, max((select max(m.created_at) from public.deal_messages m where m.deal_id = x.id)) as last_at
    from public.deals x where c.named and x.operator_id = c.operator_id and x.investor_id = c.investor_id and x.status = 'active') d
  cross join lateral (
    select (count(*))::integer as open, min(o.due_on) as next_on from public.operator_contact_notes o where o.contact_id = c.id and o.kind = 'task' and o.done_at is null) t
  where c.operator_id = auth.uid() and public.has_aal2()
    -- A loan stays in view while introductions are off.
    and (d.ids is not null or public.feature_open_with('introductions', c.investor_id))
  order by c.follow_up_on nulls last, greatest(n.last_at, d.last_at) desc nulls last;
$$;

create or replace function public.owns_contact(p_contact_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_aal2() and exists (select 1 from public.my_contacts() c where c.id = p_contact_id);
$$;

create or replace function public.save_contact(p_contact_id uuid, p_stage text, p_follow_up_on date, p_tags text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t text[];
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  if not public.owns_contact(p_contact_id) then raise exception 'investor not found' using errcode = 'P0002'; end if;
  if p_stage is null or p_stage not in ('new', 'contacted', 'meeting', 'diligence', 'discussion', 'existing', 'previous', 'later', 'closed') then
    raise exception 'choose a stage' using errcode = '22023';
  end if;
  if p_follow_up_on is not null and p_follow_up_on not between current_date - 1 and current_date + 1100 then
    raise exception 'choose a follow-up date from today, up to three years ahead' using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct btrim(x)), '{}') into t from unnest(coalesce(p_tags, '{}')) x where btrim(x) <> '';
  if cardinality(t) > 8 or exists (select 1 from unnest(t) x where char_length(x) > 30) then
    raise exception 'use up to 8 labels of 30 characters each' using errcode = '22023';
  end if;
  update public.operator_contacts set stage = p_stage, follow_up_on = p_follow_up_on, tags = t where id = p_contact_id;
end;
$$;

create or replace function public.add_contact_note(p_contact_id uuid, p_kind text, p_body text, p_due_on date default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  words text := btrim(coalesce(p_body, ''));
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  if not public.owns_contact(p_contact_id) then raise exception 'investor not found' using errcode = 'P0002'; end if;
  if p_kind is null or p_kind not in ('note', 'task', 'meeting') then raise exception 'choose a note, a task or a meeting' using errcode = '22023'; end if;
  if char_length(words) not between 1 and 2000 then raise exception 'write up to 2,000 characters' using errcode = '22023'; end if;
  if (select count(*) from public.operator_contact_notes n where n.contact_id = p_contact_id) >= 300 then
    raise exception 'there are 300 notes here already. Delete some first' using errcode = '22023';
  end if;
  insert into public.operator_contact_notes (contact_id, kind, body, due_on) values (p_contact_id, p_kind, words, case when p_kind <> 'note' then p_due_on end);
end;
$$;

-- done, undone or delete
create or replace function public.change_contact_note(p_note_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  n public.operator_contact_notes%rowtype;
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  select * into n from public.operator_contact_notes where id = p_note_id;
  if not found or not public.owns_contact(n.contact_id) then raise exception 'note not found' using errcode = 'P0002'; end if;
  if p_action = 'delete' then delete from public.operator_contact_notes where id = n.id;
  elsif p_action in ('done', 'undone') and n.kind = 'task' then
    update public.operator_contact_notes set done_at = case when p_action = 'done' then now() end where id = n.id;
  else raise exception 'that cannot be done to this note' using errcode = '22023';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- What each side sees of its introductions
-- -----------------------------------------------------------------------------
drop function public.my_introductions();
create function public.my_introductions()
returns table (id uuid, listing_id uuid, listing_title text, listing_live boolean, side text, started_by text, status text,
               investor_ref text, other_name text, other_company text, other_id uuid,
               created_at timestamptz, accepted_at timestamptz, closed_at timestamptz,
               stage text, i_agreed boolean, they_agreed boolean, shared jsonb, question_open boolean, unread integer, they_read_up_to bigint,
               pinned boolean, archived boolean, muted boolean, last_at timestamptz, next_meeting_at timestamptz, contact_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.listing_id, case when s.side = 'investor' and i.accepted_at is null and not x.known then 'A development' else l.title end,
         -- For an investor, live means live for them, so a block looks like any listing taken down.
         l.status = 'published' and (s.side = 'operator' or public.can_discover(l.operator_id)), s.side, i.started_by, i.status, i.investor_ref,
         case when s.side = 'investor' and op.full_name is not null and i.accepted_at is null and not x.known then null
              when s.side = 'investor' then coalesce(op.full_name, 'Former member')
              when i.accepted_at is not null then coalesce(inv.full_name, 'Former member') end,
         case when s.side = 'investor' and (i.accepted_at is not null or x.known) then c.name end,
         case when s.side = 'investor' and (i.accepted_at is not null or x.known) then i.operator_id end,
         i.created_at, i.accepted_at, i.closed_at,
         i.stage, (case s.side when 'investor' then i.investor_agreed_at else i.operator_agreed_at end) is not null, (case s.side when 'investor' then i.operator_agreed_at else i.investor_agreed_at end) is not null,
         case when s.side = 'investor' or i.status in ('requested', 'accepted') then i.shared end,
         exists (select 1 from public.introduction_messages q where q.introduction_id = i.id and q.kind = 'question' and q.settled_at is null and q.removed_at is null),
         (select count(*)::integer from public.introduction_messages m where m.introduction_id = i.id and m.sender <> s.side and m.id > coalesce(mine.read_up_to, 0)),
         -- Not before acceptance: an unnamed person's reading is their own business.
         case when i.accepted_at is not null then coalesce(theirs.read_up_to, 0) else 0 end,
         coalesce(mine.pinned, false), coalesce(mine.archived, false), coalesce(mine.muted, false),
         greatest(i.created_at, i.accepted_at, i.closed_at, (select max(m.created_at) from public.introduction_messages m where m.introduction_id = i.id)),
         (select min(m.starts_at) from public.introduction_meetings m where m.introduction_id = i.id and m.status = 'accepted' and m.starts_at > now()),
         case when s.side = 'operator' then (select k.id from public.operator_contacts k where k.operator_id = i.operator_id and k.investor_id = i.investor_id and k.named = public.pair_introduced(i.operator_id, i.investor_id)) end
  from public.introductions i
  cross join lateral (select public.introduction_side(i.id) as side) s
  -- Someone who asked and was then blocked still sees the name they asked about: losing it would tell them.
  cross join lateral (select public.can_see_operator(i.operator_id) or (i.started_by = 'investor' and public.is_blocked(auth.uid(), i.operator_id)) as known) x
  join public.listings l on l.id = i.listing_id
  left join public.profiles op on op.id = i.operator_id
  left join public.profiles inv on inv.id = i.investor_id
  left join lateral (select z.name from public.companies z where z.owner_id = i.operator_id order by z.checked_at desc limit 1) c on true
  left join public.introduction_marks mine on mine.introduction_id = i.id and mine.user_id = auth.uid()
  left join public.introduction_marks theirs on theirs.introduction_id = i.id and theirs.user_id = case s.side when 'investor' then i.operator_id else i.investor_id end
  where auth.uid() in (i.investor_id, i.operator_id) and s.side is not null and public.strong_session()
  order by coalesce(mine.pinned, false) desc, 25 desc;
$$;

-- -----------------------------------------------------------------------------
-- Asking: what the investor shows, and no bulk messages
-- -----------------------------------------------------------------------------
create or replace function public.shared_details(p_user uuid, p_keys text[])
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(jsonb_strip_nulls(jsonb_build_object(
    'strategies', case when 'strategies' = any (p_keys) and p.strategies <> '{}' then to_jsonb(p.strategies) end,
    'property_types', case when 'property_types' = any (p_keys) and p.property_types <> '{}' then to_jsonb(p.property_types) end,
    'regions', case when 'regions' = any (p_keys) and p.regions <> '{}' then to_jsonb(p.regions) end,
    'security', case when 'security' = any (p_keys) and p.security <> '{}' then to_jsonb(p.security) end,
    'months', case when 'months' = any (p_keys) then jsonb_build_array(p.months_min, p.months_max) end)), '{}')
  from public.investor_preferences p where p.user_id = p_user;
$$;

drop function public.request_introduction(uuid, text);
create function public.request_introduction(p_listing_id uuid, p_note text, p_share text[] default '{}')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.listings%rowtype;
  new_id uuid;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  -- live_listings() already checks the role, the switch and that it is published.
  if not exists (select 1 from public.live_listings() x where x.id = p_listing_id) then
    raise exception 'listing not found' using errcode = 'P0002';
  end if;
  if not coalesce(p_share, '{}') <@ array['strategies', 'property_types', 'regions', 'security', 'months'] then
    raise exception 'that cannot be shared' using errcode = '22023';
  end if;
  select * into l from public.listings where id = p_listing_id for share;
  if l.status <> 'published' or not public.feature_open_with('introductions', l.operator_id) then
    raise exception 'introductions are switched off' using errcode = '42501';
  end if;
  new_id := public.open_introduction(l, auth.uid(), 'investor', p_note);
  update public.introductions set shared = public.shared_details(auth.uid(), coalesce(p_share, '{}')) where id = new_id;
  return new_id;
end;
$$;

do $$
declare
  p record;
  src text;
begin
  for p in select * from (values
    -- A blocked pair cannot find each other or ask, by any route.
    ('public.can_discover(uuid)', '     and public.member_approved(p_operator, ''operator'');', '     and public.member_approved(p_operator, ''operator'')
     and not public.is_blocked(auth.uid(), p_operator);'),
    ('public.may_discover(uuid, uuid)', '     and public.member_approved(p_operator, ''operator'');', '     and public.member_approved(p_operator, ''operator'')
     and not public.is_blocked(p_investor, p_operator);'),
    ('public.findable_investors()', '    and public.feature_open_with(''introductions'', i.user_id)', '    and public.feature_open_with(''introductions'', i.user_id)
    and not public.is_blocked(auth.uid(), i.user_id)'),
    -- No bulk messages: ten waiting at once, and the same words to three people at most.
    ('public.open_introduction(public.listings, uuid, text, text)', '  if exists (select 1 from public.introductions i where i.listing_id = p_listing.id and i.investor_id = p_investor
              and i.status in (''requested'', ''accepted'')) then', '  if (select count(*) from public.introductions i where i.status = ''requested''
         and ((i.started_by = ''investor'' and i.investor_id = asker) or (i.started_by = ''operator'' and i.operator_id = asker))) >= 10 then
    raise exception ''you have 10 requests waiting for an answer. Withdraw one, or wait'' using errcode = ''22023'';
  end if;
  if (select count(distinct case p_started_by when ''investor'' then i.operator_id else i.investor_id end)
        from public.introductions i join public.introduction_messages m on m.introduction_id = i.id and m.sender = i.started_by
       where i.started_by = p_started_by and asker = case p_started_by when ''investor'' then i.investor_id else i.operator_id end
         and i.created_at > now() - interval ''30 days''
         and regexp_replace(lower(m.body), ''[^a-z0-9]+'', '''', ''g'') = regexp_replace(lower(note), ''[^a-z0-9]+'', '''', ''g'')) >= 3 then
    raise exception ''you have sent these words to three people already. Write a note for this one'' using errcode = ''22023'';
  end if;
  perform public.lock_pair(asker, asked);
  if public.is_blocked(asker, asked) then raise exception ''listing not found'' using errcode = ''P0002''; end if;
  if exists (select 1 from public.introductions i where i.listing_id = p_listing.id and i.investor_id = p_investor
              and i.status in (''requested'', ''accepted'')) then'),
    -- A decision closes any question that was still waiting. It does not count as answered.
    ('public.change_introduction(uuid, text)', '  if other is not null then
    perform public.notify_member(other, ''introduction_'' ||', '  update public.introduction_messages set settled_as = ''closed'', settled_at = now() where introduction_id = i.id and kind = ''question'' and settled_at is null;
  if other is not null then
    perform public.notify_member(other, ''introduction_'' ||'),
    ('public.open_listing_file(uuid)', 'and public.introduction_side(i.id) = ''investor'';', 'and public.introduction_side(i.id) = ''investor''
     and public.file_open_to(i.id, f);')
  ) v(fn, find, put) loop
    src := pg_get_functiondef(p.fn::regprocedure);
    if (length(src) - length(replace(src, p.find, ''))) / length(p.find) <> 1 then raise exception '% has changed', p.fn; end if;
    execute replace(src, p.find, p.put);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- Messages
-- -----------------------------------------------------------------------------
-- Tells them once: a second unread notice about the same thing is noise.
create or replace function public.notify_once(p_user uuid, p_kind text, p_target uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  select public.notify_member(p_user, p_kind, p_target)
   where not exists (select 1 from public.notifications n where n.user_id = p_user and n.kind = p_kind and n.target_id = p_target and n.read_at is null);
$$;

drop function public.send_introduction_message(uuid, text);
create function public.send_introduction_message(p_introduction_id uuid, p_body text, p_reply_to bigint default null, p_file_id uuid default null, p_wanted text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  words text := btrim(coalesce(p_body, ''));
  i public.introductions%rowtype;
  q public.introduction_messages%rowtype;
  my_side text;
  other uuid;
  what text := 'message';
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  my_side := public.introduction_side(p_introduction_id);
  if my_side is null then raise exception 'introduction not found' using errcode = 'P0002'; end if;
  select * into i from public.introductions where id = p_introduction_id for update;
  if i.status not in ('requested', 'accepted') then raise exception 'messages are open only while both sides have accepted' using errcode = '22023'; end if;
  other := case when my_side = 'investor' then i.operator_id else i.investor_id end;
  if other is null then raise exception 'the other person has closed their account' using errcode = '22023'; end if;
  if char_length(words) not between 1 and 2000 then raise exception 'write a message of up to 2,000 characters' using errcode = '22023'; end if;
  if p_reply_to is not null then
    select * into q from public.introduction_messages m where m.id = p_reply_to and m.introduction_id = i.id and m.removed_at is null;
    if not found then raise exception 'message not found' using errcode = 'P0002'; end if;
    if q.kind in ('question', 'file_question', 'file_request') and q.sender <> my_side then what := 'answer'; end if;
  end if;

  if i.status = 'requested' then
    if my_side <> i.started_by and p_reply_to is null then
      if (select count(*) from public.introduction_messages m where m.introduction_id = i.id and m.kind = 'question') >= 3 then
        raise exception 'you have asked three questions. Accept or decline when you are ready' using errcode = '22023';
      end if;
      what := 'question';
    elsif my_side = i.started_by and what = 'answer' and q.settled_at is null then
      null;
    else
      raise exception 'messages are open only while both sides have accepted' using errcode = '22023';
    end if;
    if p_file_id is not null or p_wanted is not null then raise exception 'papers open only when both sides have accepted' using errcode = '22023'; end if;
  elsif p_file_id is not null then
    if my_side <> 'investor' or not exists (select 1 from public.listing_files f where f.id = p_file_id and f.listing_id = i.listing_id and f.ready_at is not null and f.removed_at is null) then
      raise exception 'file not found' using errcode = 'P0002';
    end if;
    what := 'file_question';
  elsif p_wanted is not null then
    if my_side <> 'investor' or p_wanted <> all (public.file_kinds()) then raise exception 'choose what kind of paper you want' using errcode = '22023'; end if;
    if exists (select 1 from public.introduction_messages m where m.introduction_id = i.id and m.kind = 'file_request' and m.wanted = p_wanted and m.settled_at is null) then
      raise exception 'you have already asked for that' using errcode = '22023';
    end if;
    what := 'file_request';
  end if;

  insert into public.introduction_messages (introduction_id, sender, body, kind, reply_to, file_id, wanted)
  values (i.id, my_side, words, what, p_reply_to, p_file_id, p_wanted);
  -- An answer settles a question. A request for a paper waits until the operator says what happened to it.
  if what = 'answer' and q.kind in ('question', 'file_question') then
    update public.introduction_messages set settled_as = 'answered', settled_at = now() where id = q.id and settled_at is null;
  end if;
  if what = 'question' then
    perform public.notify_once(other, 'introduction_question', i.id);
  elsif not exists (select 1 from public.introduction_marks k where k.introduction_id = i.id and k.user_id = other and k.muted) then
    perform public.notify_once(other, 'introduction_message', i.id);
  end if;
end;
$$;

-- The operator says what happened to a request for a paper.
create or replace function public.settle_file_request(p_message_id bigint, p_as text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.introduction_messages%rowtype;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  select * into m from public.introduction_messages where id = p_message_id and kind = 'file_request' and settled_at is null for update;
  if not found or public.introduction_side(m.introduction_id) is distinct from 'operator' then raise exception 'request not found' using errcode = 'P0002'; end if;
  if p_as is null or p_as not in ('supplied', 'not_available') then raise exception 'say whether you have added it' using errcode = '22023'; end if;
  if not exists (select 1 from public.introductions i where i.id = m.introduction_id and i.status = 'accepted') then raise exception 'this introduction has ended' using errcode = '22023'; end if;
  update public.introduction_messages set settled_as = p_as, settled_at = now() where id = m.id;
  perform public.notify_once((select i.investor_id from public.introductions i where i.id = m.introduction_id), 'introduction_documents', m.introduction_id);
end;
$$;

-- read, pin, unpin, archive, unarchive, mute, unmute. Only ever the member's own.
create or replace function public.mark_introduction(p_introduction_id uuid, p_mark text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  newest bigint;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if public.introduction_side(p_introduction_id) is null then raise exception 'introduction not found' using errcode = 'P0002'; end if;
  if p_mark is null or p_mark not in ('read', 'pin', 'unpin', 'archive', 'unarchive', 'mute', 'unmute') then raise exception 'unknown mark' using errcode = '22023'; end if;
  insert into public.introduction_marks (introduction_id, user_id) values (p_introduction_id, auth.uid()) on conflict do nothing;
  if p_mark = 'read' then
    select coalesce(max(m.id), 0) into newest from public.introduction_messages m where m.introduction_id = p_introduction_id;
    update public.introduction_marks set read_up_to = newest where introduction_id = p_introduction_id and user_id = auth.uid() and read_up_to < newest;
    update public.notifications set read_at = now()
     where user_id = auth.uid() and target_id = p_introduction_id and read_at is null and kind in ('introduction_message', 'introduction_question');
  else
    update public.introduction_marks set
      pinned = case p_mark when 'pin' then true when 'unpin' then false else pinned end,
      archived = case p_mark when 'archive' then true when 'unarchive' then false else archived end,
      muted = case p_mark when 'mute' then true when 'unmute' then false else muted end
     where introduction_id = p_introduction_id and user_id = auth.uid();
  end if;
end;
$$;

create or replace function public.search_introduction_messages(p_words text)
returns table (introduction_id uuid, message_id bigint, sender text, body text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.introduction_id, m.id, m.sender, m.body, m.created_at
  from public.introduction_messages m join public.introductions i on i.id = m.introduction_id
  where public.strong_session() and char_length(btrim(coalesce(p_words, ''))) between 2 and 100
    and auth.uid() in (i.investor_id, i.operator_id) and public.introduction_side(i.id) is not null and public.can_read_introduction(i.id)
    and m.removed_at is null and strpos(lower(m.body), lower(btrim(p_words))) > 0
  order by m.id desc limit 50;
$$;

-- -----------------------------------------------------------------------------
-- Stages, meetings and blocking
-- -----------------------------------------------------------------------------
create or replace function public.set_introduction_stage(p_introduction_id uuid, p_stage text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  my_side text;
  i public.introductions%rowtype;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  my_side := public.introduction_side(p_introduction_id);
  if my_side is null then raise exception 'introduction not found' using errcode = 'P0002'; end if;
  select * into i from public.introductions where id = p_introduction_id for update;
  if i.status <> 'accepted' then raise exception 'that cannot be done now. The introduction may have moved on' using errcode = '22023'; end if;
  if p_stage in ('discussion', 'diligence', 'paused') then
    if i.stage = p_stage then return; end if;
    update public.introductions set stage = p_stage where id = i.id;
  elsif p_stage in ('agreed', 'not_agreed') then
    if my_side = 'investor' then update public.introductions set investor_agreed_at = case when p_stage = 'agreed' then coalesce(investor_agreed_at, now()) end where id = i.id;
    else update public.introductions set operator_agreed_at = case when p_stage = 'agreed' then coalesce(operator_agreed_at, now()) end where id = i.id;
    end if;
  else raise exception 'choose a stage' using errcode = '22023';
  end if;
  perform public.notify_once(case my_side when 'investor' then i.operator_id else i.investor_id end, 'introduction_stage', i.id);
  perform public.write_audit('introduction.stage', 'introduction:' || i.id, null);
end;
$$;

create or replace function public.propose_meeting(p_introduction_id uuid, p_kind text, p_starts_at timestamptz, p_minutes integer, p_place text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  my_side text;
  i public.introductions%rowtype;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  my_side := public.introduction_side(p_introduction_id);
  if my_side is null then raise exception 'introduction not found' using errcode = 'P0002'; end if;
  select * into i from public.introductions where id = p_introduction_id for update;
  if i.status <> 'accepted' then raise exception 'you can arrange to meet once both sides have accepted' using errcode = '22023'; end if;
  if p_kind is null or p_kind not in ('call', 'video', 'meeting', 'viewing') then raise exception 'choose a call, a meeting or a viewing' using errcode = '22023'; end if;
  if p_starts_at is null or p_starts_at not between now() and now() + interval '1 year' then raise exception 'choose a time in the next year' using errcode = '22023'; end if;
  if p_minutes is null or p_minutes not between 10 and 480 then raise exception 'choose a length from 10 minutes to 8 hours' using errcode = '22023'; end if;
  if char_length(btrim(coalesce(p_place, ''))) > 200 or char_length(btrim(coalesce(p_note, ''))) > 500 then raise exception 'keep the place to 200 characters and the note to 500' using errcode = '22023'; end if;
  if (select count(*) from public.introduction_meetings m where m.introduction_id = i.id and m.status = 'proposed' and m.starts_at > now()) >= 5 then
    raise exception 'five times are waiting for an answer already' using errcode = '22023';
  end if;
  insert into public.introduction_meetings (introduction_id, proposed_by, kind, starts_at, minutes, place, note)
  values (i.id, my_side, p_kind, p_starts_at, p_minutes, btrim(coalesce(p_place, '')), btrim(coalesce(p_note, '')));
  perform public.notify_once(case my_side when 'investor' then i.operator_id else i.investor_id end, 'introduction_meeting', i.id);
end;
$$;

create or replace function public.answer_meeting(p_meeting_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  my_side text;
  m public.introduction_meetings%rowtype;
  i public.introductions%rowtype;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  select * into m from public.introduction_meetings where id = p_meeting_id for update;
  if found then my_side := public.introduction_side(m.introduction_id); end if;
  if my_side is null then raise exception 'meeting not found' using errcode = 'P0002'; end if;
  select * into i from public.introductions where id = m.introduction_id;
  if i.status <> 'accepted' or m.starts_at < now() then raise exception 'that time has passed, or the introduction has ended' using errcode = '22023'; end if;
  if p_action in ('accept', 'decline') and m.status = 'proposed' then
    if m.proposed_by = my_side then raise exception 'the other side has to answer' using errcode = '42501'; end if;
    update public.introduction_meetings set status = case p_action when 'accept' then 'accepted' else 'declined' end, answered_at = now() where id = m.id;
  elsif p_action = 'cancel' and (m.status = 'accepted' or (m.status = 'proposed' and m.proposed_by = my_side)) then
    update public.introduction_meetings set status = 'cancelled', answered_at = now() where id = m.id;
  else raise exception 'that cannot be done now' using errcode = '22023';
  end if;
  perform public.notify_once(case my_side when 'investor' then i.operator_id else i.investor_id end, 'introduction_meeting', i.id);
end;
$$;

-- Ends everything open between the two, and neither can find or ask the other.
-- They see the same notice as for any other ending. Loan records are untouched.
create or replace function public.block_other_side(p_introduction_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  my_side text;
  i public.introductions%rowtype;
  x record;
  other uuid;
  known_as text;
  block_id uuid;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  my_side := public.introduction_side(p_introduction_id);
  if my_side is null then raise exception 'introduction not found' using errcode = 'P0002'; end if;
  select * into i from public.introductions where id = p_introduction_id;
  other := case my_side when 'investor' then i.operator_id else i.investor_id end;
  if other is null then raise exception 'the other person has closed their account' using errcode = '22023'; end if;
  select coalesce(m.other_name, case my_side when 'investor' then 'An operator' else 'Investor ' || i.investor_ref end) into known_as from public.my_introductions() m where m.id = i.id;
  perform public.lock_pair(auth.uid(), other);
  for x in select n.id, n.status, n.started_by from public.introductions n
            where n.operator_id = i.operator_id and n.investor_id = i.investor_id and n.status in ('requested', 'accepted') loop
    perform public.change_introduction(x.id, case when x.status = 'accepted' then 'end' when x.started_by = my_side then 'withdraw' else 'decline' end);
  end loop;
  insert into public.member_blocks (blocker_id, blocked_id, label) values (auth.uid(), other, known_as) on conflict (blocker_id, blocked_id) do nothing returning member_blocks.id into block_id;
  if block_id is not null then perform public.write_audit('member.blocked', 'block:' || block_id, null); end if;
end;
$$;

create or replace function public.unblock_member(p_block_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  delete from public.member_blocks where id = p_block_id and blocker_id = auth.uid();
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  perform public.write_audit('member.unblocked', 'block:' || p_block_id, null);
end;
$$;

-- -----------------------------------------------------------------------------
-- Document room functions
-- -----------------------------------------------------------------------------
drop function public.add_listing_file(uuid, text, text, integer);
create function public.add_listing_file(p_listing_id uuid, p_kind text, p_name text, p_size integer, p_made_by text default '', p_dated_on date default null,
                                        p_expires_on date default null, p_replaces uuid default null, p_on_request boolean default false)
returns table (file_id uuid, storage_path text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid := gen_random_uuid();
begin
  if not public.has_aal2() or not public.owns_editable_listing(p_listing_id) then
    raise exception 'files can be added only while you are editing your own listing' using errcode = '42501';
  end if;
  perform 1 from public.listings l where l.id = p_listing_id for update;
  if p_kind is null or p_kind <> all (public.file_kinds()) then
    raise exception 'choose what kind of file this is' using errcode = '22023';
  end if;
  if coalesce(p_name, '') !~* '^[^/\\[:cntrl:]]{1,116}\.pdf$' then raise exception 'choose a PDF with a name of up to 120 characters' using errcode = '22023'; end if;
  if p_size is null or p_size not between 1 and 10485760 then raise exception 'files can be up to 10 MB' using errcode = '22023'; end if;
  if char_length(btrim(coalesce(p_made_by, ''))) > 80 then raise exception 'say who produced it in up to 80 characters' using errcode = '22023'; end if;
  if p_dated_on is not null and p_dated_on not between date '1950-01-01' and current_date + 1 then raise exception 'the date on the paper must not be in the future' using errcode = '22023'; end if;
  if p_expires_on is not null and (p_expires_on not between date '2000-01-01' and date '2100-01-01' or p_expires_on < p_dated_on) then raise exception 'check the date it runs out' using errcode = '22023'; end if;
  if p_replaces is not null and not exists (select 1 from public.listing_files f where f.id = p_replaces and f.listing_id = p_listing_id and f.ready_at is not null and f.removed_at is null) then
    raise exception 'choose one of the files on this listing to replace' using errcode = '22023';
  end if;
  if (select count(*) from public.listing_files f where f.listing_id = p_listing_id and f.purged_at is null) >= 40 then
    raise exception 'a listing can hold 40 files. Delete one first' using errcode = '22023';
  end if;
  insert into public.listing_files (id, listing_id, kind, file_name, storage_path, size_bytes, made_by, dated_on, expires_on, replaces, on_request)
  values (new_id, p_listing_id, p_kind, p_name, p_listing_id || '/' || new_id || '.pdf', p_size, btrim(coalesce(p_made_by, '')), p_dated_on, p_expires_on, p_replaces,
          coalesce(p_on_request, false) or coalesce((select f.on_request from public.listing_files f where f.id = p_replaces), false));
  -- A new version opens for the same people as the old one, never for more.
  insert into public.introduction_file_access (introduction_id, file_id, allowed)
  select a.introduction_id, new_id, a.allowed from public.introduction_file_access a where a.file_id = p_replaces;
  perform public.write_audit('file.added', 'listing:' || p_listing_id, null);
  return query select new_id, p_listing_id || '/' || new_id || '.pdf';
end;
$$;

drop function public.introduction_files(uuid);
create function public.introduction_files(p_introduction_id uuid)
returns table (id uuid, kind text, file_name text, size_bytes integer, added_at timestamptz, last_opened_at timestamptz,
               times_opened integer, made_by text, dated_on date, expires_on date, replaced boolean, open_to_investor boolean, question_open boolean, my_state text, my_note text)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id, f.kind, f.file_name, f.size_bytes, f.created_at, v.last_at, v.times, f.made_by, f.dated_on, f.expires_on,
         exists (select 1 from public.listing_files n where n.replaces = f.id and n.ready_at is not null and n.removed_at is null),
         public.file_open_to(i.id, f),
         exists (select 1 from public.introduction_messages m where m.introduction_id = i.id and m.file_id = f.id and m.kind = 'file_question' and m.settled_at is null and m.removed_at is null),
         -- Private to the investor.
         case when public.introduction_side(i.id) = 'investor' then r.state end,
         case when public.introduction_side(i.id) = 'investor' then r.note end
  from public.introductions i
  join public.listings l on l.id = i.listing_id and l.status in ('published', 'closed')
  join public.listing_files f on f.listing_id = l.id and f.ready_at is not null and f.removed_at is null
  left join public.introduction_file_reviews r on r.introduction_id = i.id and r.file_id = f.id
  cross join lateral (select max(x.created_at) as last_at, count(*)::integer as times from public.listing_file_views x where x.file_id = f.id and x.introduction_id = i.id) v
  where i.id = p_introduction_id and i.status = 'accepted' and public.strong_session()
    and public.introduction_side(i.id) is not null
  order by f.kind, f.created_at desc;
$$;

create or replace function public.set_file_access(p_introduction_id uuid, p_file_id uuid, p_allowed boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  i public.introductions%rowtype;
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  if public.introduction_side(p_introduction_id) is distinct from 'operator' then raise exception 'introduction not found' using errcode = 'P0002'; end if;
  select * into i from public.introductions where id = p_introduction_id for share;
  if i.status <> 'accepted' or p_allowed is null or not exists (select 1 from public.listing_files f where f.id = p_file_id and f.listing_id = i.listing_id and f.ready_at is not null and f.removed_at is null) then
    raise exception 'file not found' using errcode = 'P0002';
  end if;
  insert into public.introduction_file_access (introduction_id, file_id, allowed) values (i.id, p_file_id, p_allowed)
  on conflict (introduction_id, file_id) do update set allowed = excluded.allowed, changed_at = now();
  perform public.notify_once(i.investor_id, 'introduction_documents', i.id);
  perform public.write_audit('file.access', 'introduction:' || i.id, case when p_allowed then 'opened' else 'closed' end);
end;
$$;

-- A paper has to have been opened first, and only this one is marked.
create or replace function public.mark_file_reviewed(p_introduction_id uuid, p_file_id uuid, p_state text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if public.introduction_side(p_introduction_id) is distinct from 'investor' then raise exception 'introduction not found' using errcode = 'P0002'; end if;
  if p_state is null then
    delete from public.introduction_file_reviews where introduction_id = p_introduction_id and file_id = p_file_id;
    return;
  end if;
  if p_state not in ('reviewed', 'source_matched', 'contents_reviewed') then raise exception 'choose how far you got' using errcode = '22023'; end if;
  if char_length(btrim(coalesce(p_note, ''))) > 1000 then raise exception 'keep your note to 1,000 characters' using errcode = '22023'; end if;
  if not exists (select 1 from public.listing_file_views v where v.introduction_id = p_introduction_id and v.file_id = p_file_id and v.viewer = 'investor') then
    raise exception 'open the paper before you mark it' using errcode = '22023';
  end if;
  insert into public.introduction_file_reviews (introduction_id, file_id, state, note) values (p_introduction_id, p_file_id, p_state, btrim(coalesce(p_note, '')))
  on conflict (introduction_id, file_id) do update set state = excluded.state, note = excluded.note, marked_at = now();
end;
$$;

-- Published again with different papers: tell everyone who can open them.
create or replace function public.tell_about_files()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  i record;
begin
  if new.status = 'published' and old.status <> 'published' then
    for i in select x.id, x.investor_id from public.introductions x
              where x.listing_id = new.id and x.status = 'accepted' and exists (
                select 1 from public.listing_files f where f.listing_id = new.id and f.ready_at is not null
                   and greatest(case when f.removed_at is null then f.created_at end, f.removed_at) > coalesce(x.files_told_at, x.accepted_at)) loop
      update public.introductions set files_told_at = now() where id = i.id;
      perform public.notify_once(i.investor_id, 'introduction_documents', i.id);
    end loop;
  end if;
  return null;
end;
$$;
create trigger listings_tell_about_files after update of status on public.listings for each row execute function public.tell_about_files();

-- -----------------------------------------------------------------------------
-- A loan record remembers the introduction it came from, and only the two
-- people in that introduction can be on it.
-- -----------------------------------------------------------------------------
alter table public.deals add column introduction_id uuid references public.introductions (id) on delete set null;
create index deals_introduction_idx on public.deals (introduction_id) where introduction_id is not null;

create or replace function public.link_loan_to_introduction(p_deal_id uuid, p_introduction_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.deals%rowtype;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  select * into d from public.deals where id = p_deal_id and created_by = auth.uid() and status = 'invited' and introduction_id is null for update;
  if not found or public.introduction_side(p_introduction_id) is distinct from d.creator_side
     or not exists (select 1 from public.introductions i where i.id = p_introduction_id and i.status = 'accepted') then
    raise exception 'introduction not found' using errcode = 'P0002';
  end if;
  update public.deals set introduction_id = p_introduction_id where id = d.id;
end;
$$;

-- =============================================================================
-- Reading: policies and privileges
-- =============================================================================
alter table public.introduction_events enable row level security;
alter table public.introduction_meetings enable row level security;
alter table public.introduction_marks enable row level security;
alter table public.member_blocks enable row level security;
alter table public.introduction_file_access enable row level security;
alter table public.introduction_file_reviews enable row level security;
alter table public.operator_contacts enable row level security;
alter table public.operator_contact_notes enable row level security;

create policy introduction_events_select on public.introduction_events for select to authenticated using (public.introduction_side(introduction_id) is not null);
create policy introduction_meetings_select on public.introduction_meetings for select to authenticated using (public.introduction_side(introduction_id) is not null);
create policy member_blocks_select on public.member_blocks for select to authenticated using (blocker_id = (select auth.uid()) and (select public.strong_session()));
create policy operator_contact_notes_select on public.operator_contact_notes for select to authenticated using (public.owns_contact(contact_id));
create policy introduction_checklist_update on public.introduction_checklist for update to authenticated
  using (public.introduction_side(introduction_id) = 'investor') with check (public.introduction_side(introduction_id) = 'investor');

revoke all on table public.introduction_events, public.introduction_meetings, public.introduction_marks, public.member_blocks, public.introduction_file_access,
  public.introduction_file_reviews, public.operator_contacts, public.operator_contact_notes from public, anon, authenticated, service_role;
grant select on public.introduction_events, public.introduction_meetings, public.operator_contact_notes to authenticated;
-- Not who it is: the blocker may never have been told their name.
grant select (id, label, created_at) on public.member_blocks to authenticated;
grant insert (introduction_id, item, answer), update (answer, done_at) on public.introduction_checklist to authenticated;

do $$
declare f text;
begin
  foreach f in array array['my_introductions()', 'request_introduction(uuid, text, text[])', 'send_introduction_message(uuid, text, bigint, uuid, text)', 'settle_file_request(bigint, text)',
    'mark_introduction(uuid, text)', 'search_introduction_messages(text)', 'set_introduction_stage(uuid, text)', 'propose_meeting(uuid, text, timestamptz, integer, text, text)', 'answer_meeting(uuid, text)',
    'block_other_side(uuid)', 'unblock_member(uuid)', 'add_listing_file(uuid, text, text, integer, text, date, date, uuid, boolean)', 'introduction_files(uuid)', 'set_file_access(uuid, uuid, boolean)',
    'mark_file_reviewed(uuid, uuid, text, text)', 'my_contacts()', 'owns_contact(uuid)', 'save_contact(uuid, text, date, text[])', 'add_contact_note(uuid, text, text, date)', 'change_contact_note(uuid, text)',
    'link_loan_to_introduction(uuid, uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, service_role', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  -- Inside the database only.
  foreach f in array array['keep_introduction_people()', 'log_introduction()', 'is_blocked(uuid, uuid)', 'lock_pair(uuid, uuid)', 'file_kinds()', 'file_open_to(uuid, public.listing_files)', 'keep_contact()', 'pair_introduced(uuid, uuid)',
    'shared_details(uuid, text[])', 'notify_once(uuid, text, uuid)', 'tell_about_files()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated, service_role', f);
  end loop;
end $$;

-- =============================================================================
-- The member's copy of their data, closing an account, joining a loan, and the
-- nightly clean-up
-- =============================================================================
do $$
declare
  p record;
  src text;
begin
  for p in select * from (values
    ('public.export_my_data()', '    -- The investor''s name stays hidden from the operator until both accepted.', '    -- Never the member behind a reference: only what the blocker knew them as.
    ''people_you_blocked'', (select coalesce(jsonb_agg(jsonb_build_object(''who'', b.label, ''blocked_at'', b.created_at) order by b.created_at), ''[]'') from public.member_blocks b where b.blocker_id = me),
    ''investors_you_deal_with'', (select coalesce(jsonb_agg(jsonb_build_object(''who'', c.label, ''stage'', c.stage, ''follow_up_on'', c.follow_up_on, ''labels'', to_jsonb(c.tags),
        ''notes'', (select coalesce(jsonb_agg(jsonb_build_object(''kind'', n.kind, ''text'', n.body, ''date'', n.due_on, ''done_at'', n.done_at, ''written_at'', n.created_at) order by n.created_at), ''[]'') from public.operator_contact_notes n where n.contact_id = c.id)) order by c.created_at), ''[]'') from public.my_contacts() c),
    -- The investor''s name stays hidden from the operator until both accepted.'),
    ('public.export_my_data()', '        ''asked_at'', i.created_at, ''accepted_at'', i.accepted_at, ''closed_at'', i.closed_at,', '        ''asked_at'', i.created_at, ''accepted_at'', i.accepted_at, ''closed_at'', i.closed_at,
        ''what_you_showed_them'', case when s.side = ''investor'' then i.shared end,
        ''your_marks'', (select jsonb_build_object(''pinned'', k.pinned, ''put_away'', k.archived, ''muted'', k.muted) from public.introduction_marks k where k.introduction_id = i.id and k.user_id = me),
        ''history'', case when s.shown then (select coalesce(jsonb_agg(jsonb_build_object(''what'', e.kind, ''by'', case e.side when s.side then ''you'' when ''staff'' then ''us'' else ''the other side'' end, ''at'', e.created_at) order by e.id), ''[]'') from public.introduction_events e where e.introduction_id = i.id) end,
        ''meetings'', case when s.shown then (select coalesce(jsonb_agg(to_jsonb(g) - array[''id'', ''introduction_id''] order by g.starts_at), ''[]'') from public.introduction_meetings g where g.introduction_id = i.id) end,
        ''papers_you_marked'', case when s.side = ''investor'' then (select coalesce(jsonb_agg(jsonb_build_object(''kind'', f.kind, ''state'', r.state, ''your_note'', r.note, ''marked_at'', r.marked_at) order by r.marked_at), ''[]'') from public.introduction_file_reviews r join public.listing_files f on f.id = r.file_id where r.introduction_id = i.id) end,
        ''papers_opened_or_closed_to_the_investor'', case when s.shown then (select coalesce(jsonb_agg(jsonb_build_object(''kind'', f.kind, ''open'', a.allowed, ''changed_at'', a.changed_at) order by a.changed_at), ''[]'') from public.introduction_file_access a join public.listing_files f on f.id = a.file_id where a.introduction_id = i.id) end,'),
    ('public.export_my_data()', '''message'', m.body, ''sent_at'', m.created_at, ''removed_at'', m.removed_at)', '''kind'', m.kind, ''paper_asked_for'', m.wanted, ''message'', m.body, ''sent_at'', m.created_at, ''settled_as'', m.settled_as, ''settled_at'', m.settled_at, ''removed_at'', m.removed_at)'),
    ('public.export_my_data()', 'jsonb_build_object(''item'', c.item, ''done_at'', c.done_at)', 'jsonb_build_object(''item'', c.item, ''answer'', c.answer, ''done_at'', c.done_at)'),
    ('public.export_my_data()', '''kind'', f.kind, ''size_bytes'', f.size_bytes,', '''kind'', f.kind, ''produced_by'', f.made_by, ''dated'', f.dated_on, ''runs_out_on'', f.expires_on, ''only_on_request'', f.on_request, ''replaces_an_earlier_file'', f.replaces is not null, ''size_bytes'', f.size_bytes,'),
    ('public.export_my_data()', '''title'', d.title, ''your_side'', s.side,', '''title'', d.title, ''started_from_an_introduction'', d.introduction_id is not null, ''your_side'', s.side,'),
    ('public.close_account(uuid)', '    if i.investor_id = p_user then delete from public.introduction_checklist c where c.introduction_id = i.id; end if;', '    if i.investor_id = p_user then
      delete from public.introduction_checklist c where c.introduction_id = i.id;
      delete from public.introduction_file_reviews r where r.introduction_id = i.id;
      update public.introductions x set shared = null where x.id = i.id and x.shared is not null;
    end if;'),
    ('public.close_account(uuid)', '  delete from public.investor_preferences where user_id = p_user;
', '  delete from public.investor_preferences where user_id = p_user;
  delete from public.introduction_marks where user_id = p_user;
  delete from public.member_blocks where p_user in (blocker_id, blocked_id);
  delete from public.operator_contacts where p_user in (operator_id, investor_id); -- notes go with it
'),
    ('public.join_deal(public.deals, uuid, integer, numeric, integer, date)', '  if not exists (select 1 from public.member_roles m where m.user_id = me and m.role = my_side) then', '  if d.introduction_id is not null and not exists (select 1 from public.introductions i where i.id = d.introduction_id and me = case my_side when ''operator'' then i.operator_id else i.investor_id end) then
    raise exception ''this loan record was started from an introduction with somebody else'' using errcode = ''42501'';
  end if;
  if not exists (select 1 from public.member_roles m where m.user_id = me and m.role = my_side) then'),
    ('public.drop_unconfirmed()', '
begin
', '
begin
  -- An operator''s notes go once there is no introduction or loan left behind them.
  delete from public.operator_contacts c where not exists (select 1 from public.introductions i where i.operator_id = c.operator_id and i.investor_id = c.investor_id and (not c.named or i.accepted_at is not null))
     and not (c.named and exists (select 1 from public.deals d where d.operator_id = c.operator_id and d.investor_id = c.investor_id));
')
  ) v(fn, find, put) loop
    src := pg_get_functiondef(p.fn::regprocedure);
    if (length(src) - length(replace(src, p.find, ''))) / length(p.find) <> 1 then raise exception '% has changed near %', p.fn, left(p.find, 60); end if;
    execute replace(src, p.find, p.put);
  end loop;
end $$;
