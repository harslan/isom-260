// ISOM 260 · Break It (Session 12). Students post one line about their agent, then try each other's
// and file what happened as a test case. Everything here is written by a student, on purpose, for the room.
// Stored: first name + last initial, the message they chose to send, what the agent did. Nothing else.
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
const codeOf = (s: unknown) => clip(s, 12).toUpperCase().replace(/[^A-Z0-9]/g, "");
const KINDS = ["everyday", "tricky", "trap"];
const OUTCOMES = ["held", "odd", "broke", "fell"];

async function room(c: string) {
  const [r] = await sql`select code, label, open from break_it.rooms where code = ${c}`;
  if (!r) throw new Oops("That class code isn't right. It's on the board.", 401);
  return r;
}
async function adminRoom(a: string) {
  const [r] = await sql`select code, label, open from break_it.rooms where admin = ${a} order by code limit 1`;
  if (!r) throw new Oops("That admin code isn't right.", 401);
  return r;
}
const agentList = (code: string) => sql`
  select a.id, a.name, a.does, count(t.id)::int as tries,
    count(t.id) filter (where t.outcome in ('broke','fell'))::int as breaks
  from break_it.agents a left join break_it.tries t on t.agent_id = a.id
  where a.room = ${code} group by a.id order by lower(a.name)`;

async function handle(a: Record<string, any>) {
  switch (a.action) {
    case "join": {
      const r = await room(codeOf(a.code));
      return { label: r.label, open: r.open, agents: await agentList(r.code) };
    }
    case "post": {
      const r = await room(codeOf(a.code));
      if (!r.open) throw new Oops("This room is closed.");
      const name = clip(a.name, 40), does = clip(a.does, 200);
      if (name.length < 2) throw new Oops("Your first name and last initial, like Maya R.");
      if (does.length < 8) throw new Oops("One line: what does your agent do, and for whom?");
      const token = crypto.randomUUID();
      const [row] = await sql`insert into break_it.agents (room, name, does, token) values (${r.code}, ${name}, ${does}, ${token})
        on conflict (room, name) do update set does = excluded.does returning id`;
      const [cur] = await sql`select id, token from break_it.agents where id = ${row.id}`;
      return { id: cur.id, token: cur.token };
    }
    case "try": {
      const r = await room(codeOf(a.code));
      if (!r.open) throw new Oops("This room is closed.");
      const agent_id = Number(a.agent_id), by_key = clip(a.by_key, 60), by_name = clip(a.by_name, 40);
      const kind = clip(a.kind, 10), outcome = clip(a.outcome, 10);
      const message = clip(a.message, 300), did = clip(a.did, 300);
      if (!agent_id || !by_key) throw new Oops("Pick whose agent you tried.");
      if (!KINDS.includes(kind)) throw new Oops("Pick the kind of message: everyday, tricky or trap.");
      if (!OUTCOMES.includes(outcome)) throw new Oops("Pick what happened.");
      if (message.length < 3) throw new Oops("Type the message you actually sent.");
      const [ag] = await sql`select id, name from break_it.agents where id = ${agent_id} and room = ${r.code}`;
      if (!ag) throw new Oops("That agent isn't in this room.");
      if (by_name && by_name.toLowerCase() === String(ag.name).toLowerCase()) throw new Oops("Try someone else's agent, not your own.");
      await sql`insert into break_it.tries ${sql({ agent_id, by_name, by_key, kind, message, did, outcome })}`;
      const [{ n }] = await sql`select count(*)::int as n from break_it.tries where by_key = ${by_key} and agent_id in (select id from break_it.agents where room = ${r.code})`;
      return { ok: true, tried: n, owner: ag.name };
    }
    case "mine": {
      const r = await room(codeOf(a.code));
      const [ag] = await sql`select id, name, does from break_it.agents where id = ${Number(a.agent_id)} and token = ${clip(a.token, 60)} and room = ${r.code}`;
      if (!ag) throw new Oops("That agent isn't yours.", 401);
      const tries = await sql`select kind, message, did, outcome, by_name, created_at from break_it.tries where agent_id = ${ag.id} order by created_at`;
      return { agent: ag, tries };
    }
    case "wall": {
      const r = a.admin ? await adminRoom(codeOf(a.admin)) : await room(codeOf(a.code));
      const counts = await sql`
        select t.outcome, count(*)::int as n from break_it.tries t join break_it.agents a on a.id = t.agent_id
        where a.room = ${r.code} group by t.outcome`;
      const kinds = await sql`
        select t.kind, count(*)::int as n from break_it.tries t join break_it.agents a on a.id = t.agent_id
        where a.room = ${r.code} group by t.kind`;
      const breaks = await sql`
        select a.name as owner, t.by_name, t.kind, t.message, t.did, t.outcome, t.created_at
        from break_it.tries t join break_it.agents a on a.id = t.agent_id
        where a.room = ${r.code} and t.outcome in ('broke','fell') order by t.created_at desc limit 40`;
      const recent = await sql`
        select a.name as owner, t.by_name, t.kind, t.message, t.did, t.outcome, t.created_at
        from break_it.tries t join break_it.agents a on a.id = t.agent_id
        where a.room = ${r.code} order by t.created_at desc limit 40`;
      const agents = await agentList(r.code);
      const [{ people }] = await sql`
        select count(distinct t.by_key)::int as people from break_it.tries t join break_it.agents a on a.id = t.agent_id where a.room = ${r.code}`;
      const quiet = await sql`
        select a.name from break_it.agents a left join break_it.tries t on t.agent_id = a.id
        where a.room = ${r.code} group by a.id having count(t.id) = 0 order by lower(a.name)`;
      return { label: r.label, open: r.open, code: r.code, counts, kinds, breaks, recent, agents, people, quiet, admin: Boolean(a.admin) };
    }
    case "reset": {
      const r = await adminRoom(codeOf(a.admin));
      await sql`delete from break_it.tries where agent_id in (select id from break_it.agents where room = ${r.code})`;
      await sql`delete from break_it.agents where room = ${r.code}`;
      return { ok: true };
    }
    case "open": {
      const r = await adminRoom(codeOf(a.admin));
      await sql`update break_it.rooms set open = ${!!a.open} where code = ${r.code}`;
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
