-- v1.1: több vizsgatípus egy adatbázisban (szakasz / raj)
alter table public.egyf_questions add column if not exists exam text not null default 'szakasz';
alter table public.egyf_questions add column if not exists chapter text;
alter table public.egyf_attempts add column if not exists exam text not null default 'szakasz';
create index if not exists egyf_attempts_exam_idx on public.egyf_attempts(exam);

-- Kísérlet indítása adott vizsgatípushoz: 40 kérdés, fejezetenként arányosan (legnagyobb maradék módszer), összekeverve.
create or replace function public.egyf_start_exam(p_name text, p_exam text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare nm text:=btrim(regexp_replace(coalesce(p_name,''),'\s+',' ','g')); lay jsonb; aid uuid;
begin
  if char_length(nm)<2 or char_length(nm)>120 then raise exception 'A név 2–120 karakter legyen'; end if;
  if not exists (select 1 from egyf_questions where exam=p_exam) then raise exception 'ismeretlen vizsgatípus'; end if;
  with pool as (select id,type,items,options,coalesce(chapter,'') ch from egyf_questions where exam=p_exam),
  cnt as (select ch,count(*) n from pool group by ch),
  tot as (select count(*) t from pool),
  alloc as (select c.ch,c.n,floor(40.0*c.n/t.t)::int base,(40.0*c.n/t.t-floor(40.0*c.n/t.t)) frac from cnt c,tot t),
  rem as (select greatest(0,least(40,(select t from tot))-sum(base)) r from alloc),
  ranked as (select ch,n,least(n,base+case when row_number() over(order by frac desc,random())<=(select r from rem) then 1 else 0 end) k from alloc),
  picked as (select p.*,row_number() over(partition by p.ch order by random()) rn from pool p),
  chosen as (select p.id,p.type,p.items,p.options,random() rnd from picked p join ranked r on r.ch=p.ch where p.rn<=r.k)
  select jsonb_agg(jsonb_build_object('qid',s.id,'order',
      (select jsonb_agg(g.k order by random()) from generate_series(0,
         case when s.type='order' then jsonb_array_length(s.items)-1 else jsonb_array_length(s.options)-1 end) g(k))) order by s.rnd)
  into lay from chosen s;
  insert into egyf_attempts(name,layout,exam) values(nm,lay,p_exam) returning id into aid;
  return egyf_payload(aid);
end $$;

-- a régi belépési pont változatlan szignatúrával a "szakasz" vizsgát indítja
create or replace function public.egyf_start(p_name text) returns jsonb
language plpgsql security definer set search_path=public as $$
begin return egyf_start_exam(p_name,'szakasz'); end $$;

revoke all on function public.egyf_start_exam(text,text) from public;
grant execute on function public.egyf_start_exam(text,text) to anon, authenticated;

-- Master: vizsgatípus az eredménylistában és a kérdésstatisztikában
create or replace function public.egyf_master(p_pin text) returns jsonb
language plpgsql security definer set search_path to 'public','extensions' as $$
declare st text:=egyf_pin_state(p_pin); atts jsonb; qs jsonb; summ jsonb;
begin
  if st<>'ok' then return jsonb_build_object('ok',false,'error',st); end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id',id,'name',name,'exam',exam,'status',status,'started_at',started_at,'finished_at',finished_at,
      'duration_s', case when finished_at is not null then round(extract(epoch from finished_at-started_at)) end,
      'score',score,'max_score',max_score,'percent',percent,
      'passed', case when percent is null then null else percent>=61 end,
      'answered', (select count(*) from jsonb_each(answers) e where jsonb_typeof(e.value)='array' and jsonb_array_length(e.value)>0)
    ) order by started_at desc),'[]'::jsonb) into atts from egyf_attempts;
  select jsonb_build_object(
      'total',count(*),'finished',count(*) filter (where status='finished'),
      'in_progress',count(*) filter (where status='in_progress'),
      'passed',count(*) filter (where percent>=61),'failed',count(*) filter (where percent<61),
      'avg_percent',round(avg(percent),1),'best_percent',max(percent),'worst_percent',min(percent),
      'avg_duration_s',round(avg(extract(epoch from finished_at-started_at)))
    ) into summ from egyf_attempts;
  select coalesce(jsonb_agg(x order by (x->>'pct')::numeric asc, (x->>'id')::int),'[]'::jsonb) into qs from (
    select jsonb_build_object('id',(r->>'id')::int,'text',min(r->>'text'),'type',min(r->>'type'),
       'exam',min(qq.exam),'chapter',min(qq.chapter),'asked',count(*),
       'pct',round(100*avg((r->>'points')::numeric/nullif((r->>'max')::numeric,0)),1)) x
    from egyf_attempts a cross join lateral jsonb_array_elements(a.result->'review') r
    left join egyf_questions qq on qq.id=(r->>'id')::int
    where a.status='finished' group by (r->>'id')::int) s;
  return jsonb_build_object('ok',true,'attempts',atts,'summary',summ,'qstats',qs);
end $$;
