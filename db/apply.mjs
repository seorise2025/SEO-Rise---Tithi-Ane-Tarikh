import { readFileSync } from 'node:fs';
import pg from 'pg';
if (!process.env.DATABASE_URL) throw Error('Set DATABASE_URL first.');
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
await c.query(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')); await c.end(); console.log('Schema is in place.');
