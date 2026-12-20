// Reads GitHub data into profile/data/github.json.
// Uses GraphQL when GITHUB_TOKEN is available; falls back to public REST + contributions HTML locally.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const { username } = JSON.parse(await readFile(new URL('./config.json', import.meta.url), 'utf8'));
const token = process.env.GITHUB_TOKEN;

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'user-agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  const body = await res.json();
  if (!res.ok || body.errors) {
    throw new Error(`GitHub GraphQL ${res.status}: ${JSON.stringify(body.errors ?? body.message)}`);
  }
  return body.data;
}

async function fetchViaGraphQL() {
  const { user } = await gql(
    `query($login: String!) {
      user(login: $login) {
        createdAt
        followers { totalCount }
        pullRequests { totalCount }
        issues { totalCount }
        contributionsCollection {
          contributionCalendar {
            totalContributions
            weeks { contributionDays { date contributionCount contributionLevel } }
          }
        }
      }
    }`,
    { login: username },
  );

  let repos = 0;
  let stars = 0;
  const languages = {};
  for (let cursor = null, more = true; more; ) {
    const data = await gql(
      `query($login: String!, $cursor: String) {
        user(login: $login) {
          repositories(first: 100, after: $cursor, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
            totalCount
            pageInfo { hasNextPage endCursor }
            nodes { stargazerCount languages(first: 20) { edges { size node { name } } } }
          }
        }
      }`,
      { login: username, cursor },
    );
    const page = data.user.repositories;
    repos = page.totalCount;
    for (const repo of page.nodes) {
      stars += repo.stargazerCount;
      for (const { size, node } of repo.languages.edges) {
        languages[node.name] = (languages[node.name] ?? 0) + size;
      }
    }
    more = page.pageInfo.hasNextPage;
    cursor = page.pageInfo.endCursor;
  }

  let commits = 0;
  const now = new Date();
  for (let year = new Date(user.createdAt).getUTCFullYear(); year <= now.getUTCFullYear(); year++) {
    const data = await gql(
      `query($login: String!, $from: DateTime!, $to: DateTime!) {
        user(login: $login) { contributionsCollection(from: $from, to: $to) { totalCommitContributions } }
      }`,
      { login: username, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` },
    );
    commits += data.user.contributionsCollection.totalCommitContributions;
  }

  const calendar = user.contributionsCollection.contributionCalendar;
  return {
    stats: {
      commits,
      pullRequests: user.pullRequests.totalCount,
      issues: user.issues.totalCount,
      stars,
      repos,
      followers: user.followers.totalCount,
    },
    languages,
    total: calendar.totalContributions,
    weeks: calendar.weeks.map((w) =>
      w.contributionDays.map((d) => ({
        date: d.date,
        count: d.contributionCount,
        level: ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'].indexOf(d.contributionLevel),
      })),
    ),
  };
}

async function fetchPublicFallback() {
  const headers = { 'user-agent': 'profile-cards' };
  const userRes = await fetch(`https://api.github.com/users/${username}`, { headers });
  if (!userRes.ok) throw new Error(`REST user ${userRes.status}`);
  const user = await userRes.json();

  const reposRes = await fetch(`https://api.github.com/users/${username}/repos?per_page=100&type=owner`, { headers });
  if (!reposRes.ok) throw new Error(`REST repos ${reposRes.status}`);
  const repoList = (await reposRes.json()).filter((r) => !r.fork);

  let stars = 0;
  const languages = {};
  for (const repo of repoList) {
    stars += repo.stargazers_count ?? 0;
    const langRes = await fetch(repo.languages_url, { headers });
    if (langRes.ok) {
      const langMap = await langRes.json();
      for (const [lang, bytes] of Object.entries(langMap)) {
        languages[lang] = (languages[lang] ?? 0) + bytes;
      }
    }
  }

  // Parse public contributions calendar HTML
  const contribRes = await fetch(`https://github.com/users/${username}/contributions`, { headers });
  const html = contribRes.ok ? await contribRes.text() : '';
  const totalMatch = html.match(/([\d,]+)\s+contributions?\s+in the last year/i);
  const total = totalMatch ? Number(totalMatch[1].replace(/,/g, '')) : 0;

  const days = [];
  const cellRe = /data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="(\d)"/g;
  const mapByDate = new Map();
  for (const m of html.matchAll(cellRe)) {
    mapByDate.set(m[1], { date: m[1], level: Number(m[2]) });
  }
  const tipRe = /for="([^"]+)"[^>]*>([^<]+)<\/tool-tip>/g;
  const idDateRe = /id="([^"]+)"[^>]*data-date="(\d{4}-\d{2}-\d{2})"/g;
  const idToDate = new Map();
  for (const m of html.matchAll(idDateRe)) idToDate.set(m[1], m[2]);
  for (const m of html.matchAll(tipRe)) {
    const dt = idToDate.get(m[1]);
    if (!dt || !mapByDate.has(dt)) continue;
    const cnt = m[2].match(/(\d+)\s+contribution/i);
    mapByDate.get(dt).count = cnt ? Number(cnt[1]) : 0;
  }
  for (const entry of [...mapByDate.values()].sort((a, b) => a.date.localeCompare(b.date))) {
    days.push({ date: entry.date, count: entry.count ?? (entry.level > 0 ? entry.level * 2 : 0), level: entry.level });
  }

  const weeks = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  const sumDays = days.reduce((s, d) => s + d.count, 0);

  return {
    stats: {
      commits: total || sumDays,
      pullRequests: 0,
      issues: 0,
      stars,
      repos: repoList.length,
      followers: user.followers ?? 0,
    },
    languages,
    total: total || sumDays,
    weeks,
  };
}

const out = token ? await fetchViaGraphQL() : await fetchPublicFallback();
const dir = new URL('./data/', import.meta.url);
await mkdir(dir, { recursive: true });
await writeFile(new URL('github.json', dir), JSON.stringify(out, null, 2));
console.log(`Saved data (${token ? 'GraphQL' : 'public REST'}): ${out.stats.commits} commits, ${out.stats.repos} repos, ${out.total} contributions.`);
