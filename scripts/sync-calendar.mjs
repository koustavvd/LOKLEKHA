import { getDb } from '../server/db.mjs';
import { syncSessionCalendar } from '../server/calendarSync.mjs';

const db = getDb();
const res = await syncSessionCalendar(db);
console.log(JSON.stringify(res, null, 2));
