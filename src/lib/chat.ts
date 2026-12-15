import "server-only";
import { read, sqlClient, tx, newId, now, type ChatMessage } from "./db";

type Row = { id: string | number; room: string; by_id: string; by_name: string; by_role: string; body: string; at: Date | string };
const fromRow = (r: Row): ChatMessage => ({ id: String(r.id), room: r.room, by: r.by_id, byName: r.by_name, byRole: r.by_role, body: r.body, at: new Date(r.at).toISOString() });

/** Last 80 messages, or only messages newer than `after` (an id from a previous call). */
export async function listMessages(room: string, after?: string): Promise<ChatMessage[]> {
  const sql = sqlClient();
  if (sql) {
    const s = await sql;
    const rows = after && /^\d+$/.test(after)
      ? await s<Row[]>`select * from pvp.chat where room = ${room} and id > ${after} order by id asc limit 200`
      : await s<Row[]>`select * from (select * from pvp.chat where room = ${room} order by id desc limit 80) t order by id asc`;
    return rows.map(fromRow);
  }
  return read((db) => {
    const all = db.chat.filter((m) => m.room === room);
    if (after) {
      const i = all.findIndex((m) => m.id === after);
      return i >= 0 ? all.slice(i + 1) : all.slice(-80);
    }
    return all.slice(-80);
  });
}

export async function addMessage(m: Omit<ChatMessage, "id" | "at">): Promise<ChatMessage> {
  const sql = sqlClient();
  if (sql) {
    const s = await sql;
    const [row] = await s<Row[]>`insert into pvp.chat (room, by_id, by_name, by_role, body) values (${m.room}, ${m.by}, ${m.byName}, ${m.byRole}, ${m.body}) returning *`;
    return fromRow(row);
  }
  return tx((db) => {
    const msg: ChatMessage = { ...m, id: newId(), at: now() };
    db.chat.push(msg);
    if (db.chat.length > 5000) db.chat.splice(0, db.chat.length - 5000);
    return msg;
  });
}
