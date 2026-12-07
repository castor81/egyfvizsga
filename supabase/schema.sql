-- EGYF vizsga: kérdésbank + kísérletek. Minden hozzáférés RPC-ken át (SECURITY DEFINER); a táblák zártak.
create table if not exists public.egyf_questions(
  id int primary key,
  text text not null,
  type text not null check (type in ('single','multi','order')),
  image text,
  items jsonb,            -- 'order' típusnál a helyes sorrend
  options jsonb not null default '[]'::jsonb  -- [{"t":"..","c":true|false}]
);
create table if not exists public.egyf_attempts(
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'in_progress' check (status in ('in_progress','finished')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  layout jsonb not null,
  answers jsonb not null default '{}'::jsonb,
  postponed jsonb not null default '[]'::jsonb,
  score numeric, max_score numeric, percent numeric,
  result jsonb
);
create index if not exists egyf_attempts_name_idx on public.egyf_attempts(lower(name));
alter table public.egyf_questions enable row level security;
alter table public.egyf_attempts enable row level security;
revoke all on public.egyf_questions, public.egyf_attempts from anon, authenticated;

create or replace function public.egyf_payload(p_id uuid) returns jsonb
language plpgsql security definer set search_path=public as $$
declare a egyf_attempts; qs jsonb;
begin
  select * into a from egyf_attempts where id=p_id;
  if not found then raise exception 'ismeretlen kísérlet'; end if;
  select coalesce(jsonb_agg(
    jsonb_build_object('id',q.id,'text',q.text,'type',q.type,'image',q.image,
      'options', case when q.type='order'
        then (select jsonb_agg(jsonb_build_object('i',(x.v)::int,'t',q.items->>((x.v)::int))) from jsonb_array_elements_text(l.e->'order') with ordinality x(v,o))
        else (select jsonb_agg(jsonb_build_object('i',(x.v)::int,'t',q.options->((x.v)::int)->>'t')) from jsonb_array_elements_text(l.e->'order') with ordinality x(v,o)) end)
    order by l.n), '[]'::jsonb)
  into qs
  from jsonb_array_elements(a.layout) with ordinality l(e,n)
  join egyf_questions q on q.id=(l.e->>'qid')::int;
  return jsonb_build_object('attempt_id',a.id,'name',a.name,'status',a.status,'started_at',a.started_at,
    'answers',a.answers,'postponed',a.postponed,'questions',qs,'result',a.result);
end $$;

create or replace function public.egyf_start(p_name text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare nm text:=btrim(regexp_replace(coalesce(p_name,''),'\s+',' ','g')); lay jsonb; aid uuid;
begin
  if char_length(nm)<2 or char_length(nm)>120 then raise exception 'A név 2–120 karakter legyen'; end if;
  select jsonb_agg(jsonb_build_object('qid',s.id,'order',
      (select jsonb_agg(g.k order by random()) from generate_series(0,
         case when s.type='order' then jsonb_array_length(s.items)-1 else jsonb_array_length(s.options)-1 end) g(k))))
  into lay
  from (select id,type,items,options from egyf_questions order by random() limit 40) s;
  insert into egyf_attempts(name,layout) values(nm,lay) returning id into aid;
  return egyf_payload(aid);
end $$;

create or replace function public.egyf_resume(p_id uuid) returns jsonb
language plpgsql security definer set search_path=public as $$
begin return egyf_payload(p_id); end $$;

create or replace function public.egyf_save(p_id uuid, p_answers jsonb, p_postponed jsonb) returns void
language plpgsql security definer set search_path=public as $$
begin
  if pg_column_size(p_answers)>20000 or pg_column_size(p_postponed)>2000 then raise exception 'túl nagy'; end if;
  update egyf_attempts set answers=coalesce(p_answers,'{}'::jsonb), postponed=coalesce(p_postponed,'[]'::jsonb)
   where id=p_id and status='in_progress';
end $$;

create or replace function public.egyf_finish(p_id uuid, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path=public as $$
declare a egyf_attempts; q egyf_questions; l jsonb; sel jsonb; rev jsonb:='[]'::jsonb;
  tot numeric:=0; mx numeric:=0; pts numeric; qmax numeric; nc int; cs int; ws int; i int; ok boolean;
  opts jsonb; given jsonb;
begin
  select * into a from egyf_attempts where id=p_id for update;
  if not found then raise exception 'ismeretlen kísérlet'; end if;
  if a.status='finished' then return egyf_payload(p_id); end if;
  if pg_column_size(p_answers)>20000 then raise exception 'túl nagy'; end if;
  p_answers:=coalesce(p_answers,'{}'::jsonb);
  for l in select e from jsonb_array_elements(a.layout) e loop
    select * into q from egyf_questions where id=(l->>'qid')::int;
    sel:=coalesce(p_answers->(q.id::text),'[]'::jsonb);
    if jsonb_typeof(sel)<>'array' then sel:='[]'::jsonb; end if;
    pts:=0;
    if q.type='order' then
      qmax:=1; ok:=jsonb_array_length(sel)=jsonb_array_length(q.items);
      if ok then for i in 0..jsonb_array_length(q.items)-1 loop
        if (sel->>i)::int is distinct from i then ok:=false; end if; end loop; end if;
      pts:=case when ok then 1 else 0 end;
      rev:=rev||jsonb_build_object('id',q.id,'text',q.text,'type',q.type,'image',q.image,
        'correct_order',q.items,'given',case when jsonb_array_length(sel)>0 then (select jsonb_agg(q.items->((v)::int)) from jsonb_array_elements_text(sel) v) else '[]'::jsonb end,
        'points',pts,'max',qmax,'answered',jsonb_array_length(sel)>0);
    else
      select count(*) into nc from jsonb_array_elements(q.options) o where (o->>'c')::boolean;
      cs:=0; ws:=0;
      for i in 0..jsonb_array_length(q.options)-1 loop
        if sel @> to_jsonb(i) then
          if (q.options->i->>'c')::boolean then cs:=cs+1; else ws:=ws+1; end if;
        end if;
      end loop;
      if q.type='single' then
        qmax:=1; pts:=case when cs=1 and ws=0 and jsonb_array_length(sel)=1 then 1 else 0 end;
      else
        qmax:=0.5*nc; pts:=greatest(0,0.5*(cs-ws));
      end if;
      select jsonb_agg(jsonb_build_object('i',(x.v)::int,'t',q.options->((x.v)::int)->>'t','c',(q.options->((x.v)::int)->>'c')::boolean,'sel',sel @> to_jsonb((x.v)::int)) order by x.o)
        into opts from jsonb_array_elements_text(l->'order') with ordinality x(v,o);
      rev:=rev||jsonb_build_object('id',q.id,'text',q.text,'type',q.type,'image',q.image,
        'options',opts,'points',pts,'max',qmax,'answered',jsonb_array_length(sel)>0);
    end if;
    tot:=tot+pts; mx:=mx+qmax;
  end loop;
  update egyf_attempts set status='finished',finished_at=now(),answers=p_answers,
     score=tot,max_score=mx,percent=round(100*tot/nullif(mx,0),1),
     result=jsonb_build_object('score',tot,'max',mx,'percent',round(100*tot/nullif(mx,0),1),'review',rev)
   where id=p_id;
  return egyf_payload(p_id);
end $$;

revoke all on function public.egyf_payload(uuid) from public, anon, authenticated;
revoke all on function public.egyf_start(text), public.egyf_resume(uuid), public.egyf_save(uuid,jsonb,jsonb), public.egyf_finish(uuid,jsonb) from public;
grant execute on function public.egyf_start(text), public.egyf_resume(uuid), public.egyf_save(uuid,jsonb,jsonb), public.egyf_finish(uuid,jsonb) to anon, authenticated;

-- ================= Master felület (PIN az adatbázisban, hash-elve) =================
create extension if not exists pgcrypto with schema extensions;
create table if not exists public.egyf_settings(key text primary key, value text not null);
create table if not exists public.egyf_pin_fails(at timestamptz not null default now());
alter table public.egyf_settings enable row level security;
alter table public.egyf_pin_fails enable row level security;
revoke all on public.egyf_settings, public.egyf_pin_fails from anon, authenticated;
-- A PIN-t NE a repóba írd: futtasd egyszer kézzel, a saját PIN-edet behelyettesítve:
--   insert into public.egyf_settings(key,value) values ('master_pin_hash', extensions.crypt('<PIN>', extensions.gen_salt('bf')))
--   on conflict (key) do update set value=excluded.value;
-- (az egyf_pin_state / egyf_master / egyf_master_detail függvények a production adatbázisban léteznek; lásd migrations/ megjegyzés a README-ben)
