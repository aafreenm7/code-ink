const API = 'https://api.github.com';
const LANG = {
  js: 'JavaScript', jsx: 'JavaScript', ts: 'TypeScript', tsx: 'TypeScript', py: 'Python',
  cpp: 'C++', c: 'C', h: 'C', java: 'Java', html: 'HTML', css: 'CSS', r: 'R', go: 'Go',
  rs: 'Rust', cs: 'C#', php: 'PHP', rb: 'Ruby', swift: 'Swift', kt: 'Kotlin', dart: 'Dart',
  sh: 'Shell', bash: 'Shell', sql: 'SQL',
};

export function normalizeUsername(value) {
  const input = value.trim().replace(/\/+$/, '');
  const match = input.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#]+)(?:[/?#].*)?$/i);
  const username = (match ? match[1] : input).replace(/^@/, '');
  if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(username)) {
    throw new Error('Enter a GitHub username or profile URL, such as octocat or github.com/octocat.');
  }
  return username;
}

async function get(url, json = true) {
  const response = await fetch(url);
  if (response.status === 403 || response.status === 429) {
    const reset = response.headers.get('x-ratelimit-reset');
    throw new Error(`GitHub rate limit reached.${reset ? ` Try again after ${new Date(Number(reset) * 1000).toLocaleTimeString()}.` : ' Try again later.'}`);
  }
  if (response.status === 404) throw new Error('GitHub user or public repository not found. Check the username and repository visibility.');
  if (!response.ok) throw new Error(`GitHub request failed (${response.status}). Please try again.`);
  return json ? response.json() : response.text();
}

export async function listRepos(value) {
  const username = normalizeUsername(value);
  const repos = [];
  let url = `${API}/users/${encodeURIComponent(username)}/repos?per_page=100&sort=pushed`;
  while (url) {
    const response = await fetch(url);
    if (response.status === 403 || response.status === 429) {
      const reset = response.headers.get('x-ratelimit-reset');
      throw new Error(`GitHub rate limit reached.${reset ? ` Try again after ${new Date(Number(reset) * 1000).toLocaleTimeString()}.` : ' Try again later.'}`);
    }
    if (response.status === 404) throw new Error(`GitHub user "${username}" was not found.`);
    if (!response.ok) throw new Error(`Could not load repositories (GitHub ${response.status}). Please try again.`);
    repos.push(...await response.json());
    const next = response.headers.get('link')?.match(/<([^>]+)>;\s*rel="next"/);
    url = next ? next[1] : '';
  }
  return repos;
}

// Bound source loading so large repositories stay responsive and memory use stays predictable.
export async function fetchCode(repo, maxFiles = 4, maxLines = 2500) {
  if (!repo.default_branch) return [];
  const tree = await get(`${API}/repos/${repo.full_name}/git/trees/${encodeURIComponent(repo.default_branch)}?recursive=1`);
  const files = tree.tree.filter(file => file.type === 'blob' && file.size > 20 && file.size < 60000 &&
    LANG[file.path.split('.').pop().toLowerCase()] && !/node_modules|\.min\.|vendor|dist\//.test(file.path))
    .sort((a, b) => b.size - a.size).slice(0, maxFiles);
  const fileLines = await Promise.all(files.map(async file => {
    const path = file.path.split('/').map(encodeURIComponent).join('/');
    const branch = repo.default_branch.split('/').map(encodeURIComponent).join('/');
    const text = await get(`https://raw.githubusercontent.com/${repo.full_name}/${branch}/${path}`, false);
    const lang = LANG[file.path.split('.').pop().toLowerCase()];
    return text.split('\n').flatMap((raw, index) => {
      const line = raw.trim();
      return line.length > 6 ? [{
        text: line.slice(0, 240), repo: repo.name, full: repo.full_name,
        branch: repo.default_branch, path: file.path, lang, line: index + 1,
      }] : [];
    });
  }));
  return fileLines.flat().slice(0, maxLines);
}

export const lineUrl = source => source.full
  ? `https://github.com/${source.full}/blob/${source.branch.split('/').map(encodeURIComponent).join('/')}/${source.path.split('/').map(encodeURIComponent).join('/')}#L${source.line}`
  : null;
