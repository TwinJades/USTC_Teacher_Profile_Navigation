import { save } from './lib/store.mjs';
export async function stage(name) {
  if (!['faculty','colleges','admissions'].includes(name)) throw Error('无效来源');
  const rows = await (await import(`./collectors/${name}.mjs`)).collect();
  if (!rows.length) throw Error(`${name}: 无记录`);
  await save(`.task-work/input/${name}.json`,rows);
  console.log(`${name}: ${rows.length} 条来源记录`);
  return rows;
}
if(import.meta.main) await Promise.all(process.argv.slice(2).map(stage));
