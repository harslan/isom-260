// ISOM 260 · Demo Fair. Presenters register a station, visitors vote on their phones, the board shows the top three.
// Students type the day's fair code (on the board). The professor's board uses the admin code. Nothing else is stored:
// first name + last initial only, and a random per-phone voter token.
import postgres from "npm:postgres@3.4.4";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 3 });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json" } });
class Oops extends Error { constructor(msg: string, public status = 400) { super(msg); } }
const clip = (s: unknown, n: number) => String(s ?? "").trim().slice(0, n);
const code = (s: unknown) => clip(s, 12).toUpperCase().replace(/[^A-Z0-9]/g, "");
const score = (v: unknown) => { const n = Math.round(Number(v)); if (!(n >= 1 && n <= 5)) throw new Oops("Every answer is 1 to 5."); return n; };

async function day(c: string) {
  const [d] = await sql`select day, label, code, open from demo_fair.days where code = ${c}`;
  if (!d) throw new Oops("That fair code isn't right. It's on the board.", 401);
  return d;
}
async function adminDay(a: string, dayStr: string) {
  const [d] = await sql`select day, label, code, open from demo_fair.days where admin = ${a} and (${dayStr}::text = '' or day = ${dayStr || null}::date) order by day limit 1`;
  if (!d) throw new Oops("That admin code isn't right.", 401);
  return d;
}
const stationList = (dayVal: string) => sql`
  select s.id, s.wave, s.name, s.sentence, count(v.id)::int as votes
  from demo_fair.stations s left join demo_fair.votes v on v.station_id = s.id
  where s.day = ${dayVal} group by s.id order by s.wave, lower(s.name)`;

async function handle(a: Record<string, any>) {
  switch (a.action) {
    case "join": {
      const d = await day(code(a.code));
      return { day: d.day, label: d.label, open: d.open, stations: await stationList(d.day) };
    }
    case "register": {
      const d = await day(code(a.code));
      if (!d.open) throw new Oops("This fair is closed.");
      const name = clip(a.name, 40), wave = clip(a.wave, 1).toUpperCase(), sentence = clip(a.sentence, 240);
      if (name.length < 2) throw new Oops("Your first name and last initial, like Maya R.");
      if (!["A", "B"].includes(wave)) throw new Oops("Pick your wave: A or B.");
      const token = crypto.randomUUID();
      const [row] = await sql`insert into demo_fair.stations (day, wave, name, sentence, token) values (${d.day}, ${wave}, ${name}, ${sentence}, ${token})
        on conflict (day, name) do update set wave = excluded.wave, sentence = excluded.sentence returning id, token`;
      const [cur] = await sql`select id, token from demo_fair.stations where id = ${row.id}`;
      return { id: cur.id, token: cur.token };
    }
    case "vote": {
      const d = await day(code(a.code));
      if (!d.open) throw new Oops("Voting is closed for this fair.");
      const station_id = Number(a.station_id), voter = clip(a.voter, 60), voter_name = clip(a.voter_name, 40);
      if (!station_id || !voter) throw new Oops("Pick a station first.");
      const [s] = await sql`select id from demo_fair.stations where id = ${station_id} and day = ${d.day}`;
      if (!s) throw new Oops("That station isn't in today's fair.");
      const v = { works: score(a.works), real: score(a.real), trust: score(a.trust), compelling: score(a.compelling), question: clip(a.question, 240), voter_name };
      await sql`insert into demo_fair.votes ${sql({ station_id, voter, ...v })}
        on conflict (station_id, voter) do update set works = excluded.works, real = excluded.real, trust = excluded.trust, compelling = excluded.compelling, question = excluded.question, voter_name = excluded.voter_name`;
      const [{ n }] = await sql`select count(*)::int as n from demo_fair.votes where voter = ${voter} and station_id in (select id from demo_fair.stations where day = ${d.day})`;
      return { ok: true, voted: n };
    }
    case "mine": {
      const d = await day(code(a.code));
      const [s] = await sql`select id, name, wave, sentence from demo_fair.stations where id = ${Number(a.station_id)} and token = ${clip(a.token, 60)} and day = ${d.day}`;
      if (!s) throw new Oops("That station isn't yours.", 401);
      const rows = await sql`select works, real, trust, compelling, question, created_at from demo_fair.votes where station_id = ${s.id} order by created_at`;
      return { station: s, votes: rows };
    }
    case "board": {
      const d = await adminDay(code(a.admin), clip(a.day, 10));
      const stations = await sql`
        select s.id, s.wave, s.name, s.sentence, count(v.id)::int as votes,
          round(avg(v.works)::numeric, 2)::float as works, round(avg(v.real)::numeric, 2)::float as real,
          round(avg(v.trust)::numeric, 2)::float as trust, round(avg(v.compelling)::numeric, 2)::float as compelling,
          round(avg(v.works + v.real + v.trust + v.compelling)::numeric, 2)::float as total
        from demo_fair.stations s left join demo_fair.votes v on v.station_id = s.id
        where s.day = ${d.day} group by s.id order by total desc nulls last, votes desc, lower(s.name)`;
      const voters = await sql`
        select v.voter, max(v.voter_name) as name, count(*)::int as stations, count(*) filter (where v.question <> '')::int as questions
        from demo_fair.votes v join demo_fair.stations s on s.id = v.station_id
        where s.day = ${d.day} group by v.voter order by lower(max(v.voter_name))`;
      const questions = await sql`
        select s.name as station, v.voter_name as asked_by, v.question from demo_fair.votes v join demo_fair.stations s on s.id = v.station_id
        where s.day = ${d.day} and v.question <> '' order by s.name, v.created_at`;
      const days = await sql`select day, label, code, open from demo_fair.days order by day`;
      return { day: d.day, label: d.label, code: d.code, open: d.open, stations, voters, questions, days };
    }
    case "open": {
      const d = await adminDay(code(a.admin), clip(a.day, 10));
      await sql`update demo_fair.days set open = ${!!a.open} where day = ${d.day}`;
      return { ok: true, open: !!a.open };
    }
    default: throw new Oops("Unknown action.");
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    const a = await req.json().catch(() => ({}));
    return json(await handle(a));
  } catch (e) {
    const status = e instanceof Oops ? e.status : 500;
    return json({ error: e instanceof Error ? e.message : String(e) }, status);
  }
});
