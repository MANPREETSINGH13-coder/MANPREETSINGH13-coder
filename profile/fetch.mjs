import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const config = JSON.parse(await fs.readFile(path.join(here, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('GITHUB_TOKEN is not set; profile cards will use clearly labeled sample values.');
  process.exit(0);
}

const now = new Date();
const from = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
const query = `
  query ProfileData($login: String!, $from: DateTime!, $to: DateTime!, $prs: String!, $issues: String!) {
    user(login: $login) {
      followers { totalCount }
      repositories(ownerAffiliations: OWNER, privacy: PUBLIC, first: 100, orderBy: {field: UPDATED_AT, direction: DESC}) {
        totalCount
        nodes {
          name url description stargazerCount isFork
          primaryLanguage { name }
          languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
            edges { size node { name } }
          }
        }
      }
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount } }
        }
      }
    }
    pullRequests: search(type: ISSUE, first: 1, query: $prs) { issueCount }
    issues: search(type: ISSUE, first: 1, query: $issues) { issueCount }
  }
`;

const response = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'github-profile-cards'
  },
  body: JSON.stringify({
    query,
    variables: {
      login: config.username,
      from: from.toISOString(),
      to: now.toISOString(),
      prs: `author:${config.username} type:pr is:public`,
      issues: `author:${config.username} type:issue is:public -type:pr`
    }
  })
});
if (!response.ok) throw new Error(`GitHub GraphQL returned HTTP ${response.status}: ${await response.text()}`);
const payload = await response.json();
if (payload.errors?.length) throw new Error(payload.errors.map((item) => item.message).join('; '));
const user = payload.data?.user;
if (!user) throw new Error(`GitHub user not found: ${config.username}`);

const repos = user.repositories.nodes ?? [];
const languageBytes = {};
for (const repo of repos) {
  for (const edge of repo.languages.edges ?? []) {
    languageBytes[edge.node.name] = (languageBytes[edge.node.name] ?? 0) + edge.size;
  }
}
const totalLanguageBytes = Object.values(languageBytes).reduce((sum, bytes) => sum + bytes, 0);
const languages = Object.entries(languageBytes)
  .map(([name, bytes]) => ({ name, bytes, percent: totalLanguageBytes ? bytes / totalLanguageBytes * 100 : 0 }))
  .sort((a, b) => b.bytes - a.bytes)
  .slice(0, 8);
const days = user.contributionsCollection.contributionCalendar.weeks.flatMap((week) => week.contributionDays);
let currentStreak = 0;
for (const day of [...days].reverse()) {
  if (day.contributionCount > 0) currentStreak++;
  else if (currentStreak || day.date < now.toISOString().slice(0, 10)) break;
}
let longestStreak = 0;
let runningStreak = 0;
for (const day of days) {
  runningStreak = day.contributionCount > 0 ? runningStreak + 1 : 0;
  longestStreak = Math.max(longestStreak, runningStreak);
}
const result = {
  fetchedAt: now.toISOString(),
  source: 'GitHub GraphQL API',
  sample: false,
  username: config.username,
  commits: user.contributionsCollection.totalCommitContributions,
  pullRequests: payload.data.pullRequests.issueCount,
  issues: payload.data.issues.issueCount,
  stars: repos.reduce((sum, repo) => sum + repo.stargazerCount, 0),
  repositories: user.repositories.totalCount,
  followers: user.followers.totalCount,
  totalContributions: user.contributionsCollection.contributionCalendar.totalContributions,
  currentStreak,
  longestStreak,
  languages,
  calendar: days,
  projects: repos.map(({ name, url, description, primaryLanguage, stargazerCount, isFork }) => ({
    name, url, description, language: primaryLanguage?.name ?? 'Other', stars: stargazerCount, fork: isFork
  }))
};
const output = path.join(here, 'data', 'github.json');
await fs.mkdir(path.dirname(output), { recursive: true });
await fs.writeFile(output, `${JSON.stringify(result, null, 2)}\n`);
console.log(`Saved public GitHub data for ${config.username} to ${path.relative(root, output)}.`);
