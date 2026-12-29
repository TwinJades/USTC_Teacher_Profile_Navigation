import { json, makeSource, page } from '../lib/web.mjs';

const DSLX_ORIGIN = 'https://dslx.ustc.edu.cn';
const XSPT_ORIGIN = 'https://xspt.ustc.edu.cn';

export function expertPaperUrl(id) {
  return `${DSLX_ORIGIN}/?menu=expert_paper&expertid=${encodeURIComponent(id)}`;
}

export function dslxListUrl(year) {
  return `${DSLX_ORIGIN}/?menu=expertlist&year=${year}`;
}

export function xsptIndexUrl(year) {
  return `${XSPT_ORIGIN}/zsml/bszsml/index/${year}`;
}

export function xsptQueryUrl(year) {
  return `${XSPT_ORIGIN}/zsml/bszsml/displayQuery/${year}`;
}

export function normalizeName(value) {
  return String(value ?? '')
    .replace(/[\s\u00a0]+/g, ' ')
    .trim()
    .replace(/(?<=[\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, '');
}

function textOf(value) {
  return String(value ?? '').replace(/[\s\u00a0]+/g, ' ').trim();
}

function unique(values) {
  return [...new Set(values.map(textOf).filter(Boolean))];
}

function compact(object) {
  for (const key of Object.keys(object)) {
    const value = object[key];
    if (Array.isArray(value) ? value.length === 0 : !value) delete object[key];
  }
  return object;
}

// ---------- dslx.ustc.edu.cn 招生导师一览表 ----------

export function parseDslxPeople($) {
  let scope = $('thead tr')
    .filter((i, tr) => $(tr).text().includes('指导教师（校内）'))
    .first()
    .closest('table');
  if (!scope.length) {
    scope = $('table')
      .filter((i, table) => $(table).text().includes('指导教师（校内）'))
      .first();
  }
  if (!scope.length) scope = $.root();

  const tbodyRows = scope.find('tbody tr');
  const trs = (tbodyRows.length ? tbodyRows : scope.find('tr')).toArray();
  const people = new Map();
  let dept = '';
  let first = '';

  const addLinks = (cell, mark, entry) => {
    $(cell)
      .find('a[href*="expertid="]')
      .each((i, link) => {
        const href = $(link).attr('href') || '';
        const match = href.match(/[?&]expertid=(\d+)/);
        if (!match) return;
        const name = normalizeName($(link).text());
        if (!name) return;
        const id = match[1];
        let person = people.get(id);
        if (!person) {
          person = { id, name, entries: [] };
          people.set(id, person);
        }
        person.entries.push({ ...entry, mark });
      });
  };

  for (const tr of trs) {
    const $tr = $(tr);
    if ($tr.find('th').length) continue;
    const cells = $tr.find('td').toArray();
    if (!cells.length) continue;
    if (cells.length === 1) {
      const label = textOf($(cells[0]).text());
      if (label && label !== '指导教师（校内）') dept = label;
      continue;
    }
    let code = '';
    let minor = '';
    let inner = null;
    let outer = null;
    if (cells.length === 5) {
      const head = textOf($(cells[0]).text());
      if (head.includes('一级学科')) continue;
      first = head;
      code = textOf($(cells[1]).text());
      minor = textOf($(cells[2]).text());
      inner = cells[3];
      outer = cells[4];
    } else if (cells.length === 4) {
      code = textOf($(cells[0]).text());
      minor = textOf($(cells[1]).text());
      inner = cells[2];
      outer = cells[3];
    } else {
      continue;
    }
    const entry = { dept, l1: first, code, l2: minor };
    addLinks(inner, '校内', entry);
    addLinks(outer, '校外', entry);
  }

  return [...people.values()].map(person => ({
    ...person,
    entries: dedupeBy(person.entries, e => [e.dept, e.l1, e.code, e.l2, e.mark].join('\u0001')),
  }));
}

function dedupeBy(items, keyOf) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const key = keyOf(item);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function disciplineLabel(entry) {
  return [entry.code, entry.l2].filter(Boolean).join(' ');
}

function dslxEntryLine(entry, year) {
  return [
    `${year}年中国科学技术大学招生导师一览表`,
    `指导教师（${entry.mark}）`,
    entry.dept,
    entry.l1,
    disciplineLabel(entry),
  ]
    .filter(Boolean)
    .join('｜');
}

function dslxPersonText(person, year) {
  return [`${year}年中国科学技术大学招生导师一览表｜${person.name}`, ...person.entries.map(e => dslxEntryLine(e, year))].join('\n');
}

export function dslxRows($, year) {
  const url = dslxListUrl(year);
  const title = `${year}年中国科学技术大学招生导师一览表`;
  return parseDslxPeople($).map(person => {
    const { entries } = person;
    const facts = compact({
      names: [person.name],
      units: unique(entries.map(e => e.dept)),
      disciplines: unique(entries.map(disciplineLabel)),
      roles: unique(entries.map(e => `招生导师（${e.mark}）`)),
      recruitment: unique(entries.map(e => dslxEntryLine(e, year))),
      ids: [`dslx:${person.id}`],
    });
    const source = makeSource(
      {
        url,
        kind: 'admissions',
        title,
        facts,
        links: [
          {
            kind: 'admissions',
            title: `${year}年招生导师一览表（${person.name}）`,
            url: expertPaperUrl(person.id),
          },
        ],
      },
      dslxPersonText(person, year),
      `dslx:${person.id}:expertlist:${year}`,
    );
    return { name: person.name, source, anchors: [`dslx:${person.id}`] };
  });
}

// ---------- xspt.ustc.edu.cn 博士招生导师名单 ----------

export function parseXsptPeople(data) {
  const rows = Array.isArray(data?.rows) ? data.rows : [];
  const people = new Map();
  for (const row of rows) {
    const id = textOf(row?.dsbh);
    const name = normalizeName(row?.dsxm);
    if (!id || !name) continue;
    let person = people.get(id);
    if (!person) {
      person = { id, name, records: [], seen: new Set() };
      people.set(id, person);
    }
    const record = {
      yxsh: textOf(row.yxsh),
      unit: textOf(row.yxmc),
      majorCode: textOf(row.zydm),
      major: textOf(row.zymc),
      modes: textOf(row.ksfsmc),
      direction: String(row.yjfx ?? '')
        .replace(/\r\n?/g, '\n')
        .trim(),
    };
    const key = [record.yxsh, record.unit, record.majorCode, record.major, record.modes, record.direction].join('\u0001');
    if (person.seen.has(key)) continue;
    person.seen.add(key);
    person.records.push(record);
  }
  return [...people.values()].map(({ seen, ...person }) => person);
}

function xsptUnit(record) {
  return [record.yxsh, record.unit].filter(Boolean).join(' ');
}

function xsptDiscipline(record) {
  return [record.majorCode, record.major].filter(Boolean).join(' ');
}

function xsptRecruitment(record, year, title) {
  return [
    `${title}（${year}年度博士招生资格）`,
    xsptUnit(record),
    xsptDiscipline(record),
    record.modes ? `考核方式：${record.modes}` : '',
  ]
    .filter(Boolean)
    .join('｜');
}

function xsptPersonText(person, year, title) {
  const lines = person.records.map(r =>
    [xsptUnit(r), xsptDiscipline(r), r.modes, r.direction.replace(/\n/g, ' / ')].filter(Boolean).join('｜'),
  );
  return [`${year}年博士招生导师名单｜${person.name}｜dslx:${person.id}`, ...lines].join('\n');
}

export function xsptRows(data, year, options = {}) {
  const url = options.url || xsptIndexUrl(year);
  const title = options.title || `${year}年中国科学技术大学招收攻读博士学位研究生导师名单`;
  return parseXsptPeople(data).map(person => {
    const { records } = person;
    const facts = compact({
      names: [person.name],
      units: unique(records.map(r => r.unit || r.yxsh)),
      disciplines: unique(records.map(xsptDiscipline)),
      directions: unique(
        records.flatMap(r =>
          r.direction
            .split('\n')
            .map(line => textOf(line))
            .filter(Boolean),
        ),
      ),
      roles: ['博士招生导师'],
      recruitment: unique(records.map(r => xsptRecruitment(r, year, title))),
      ids: [`dslx:${person.id}`],
    });
    const source = makeSource(
      { url, kind: 'admissions', title, facts },
      xsptPersonText(person, year, title),
      `dslx:${person.id}:xspt:${year}`,
    );
    return { name: person.name, source, anchors: [`dslx:${person.id}`] };
  });
}

// ---------- 年度自动发现与采集 ----------

function candidateYears(now) {
  const current = now.getUTCFullYear();
  return Array.from({ length: 5 }, (_, i) => current + 1 - i);
}

async function findDslx(loadPage, years) {
  for (const year of years) {
    let $;
    try {
      $ = await loadPage(dslxListUrl(year));
    } catch {
      continue;
    }
    const rows = dslxRows($, year);
    if (rows.length) return rows;
  }
  throw new Error('未找到可用的 dslx 招生导师一览表');
}

async function findXspt(loadPage, loadJson, years) {
  for (const year of years) {
    const url = xsptIndexUrl(year);
    let payload = null;
    // The 2.4MB query response is sometimes slow enough to hit the fetch timeout; retry once.
    for (let attempt = 0; attempt < 2 && !payload; attempt++) {
      try {
        const [$ , data] = await Promise.all([loadPage(url), loadJson(xsptQueryUrl(year))]);
        payload = { $, data };
      } catch {
        payload = null;
      }
    }
    if (!payload) continue;
    const title = textOf(payload.$('title').text()) || `${year}年中国科学技术大学招收攻读博士学位研究生导师名单`;
    const rows = xsptRows(payload.data, year, { url, title });
    if (rows.length) return rows;
  }
  return [];
}

export async function collect(options = {}) {
  const loadPage = options.page || page;
  const loadJson = options.json || json;
  const now = options.now ? new Date(options.now) : new Date();
  const years = candidateYears(now);
  const [dslx, xspt] = await Promise.all([
    findDslx(loadPage, years),
    findXspt(loadPage, loadJson, years).catch(() => []),
  ]);
  return [...dslx, ...xspt];
}
