import papers from '../data/papers.json';

type Paper = (typeof papers)[number];

export function bibtex(p: Paper) {
  const type = p.type === 'journal' ? 'article' : p.type === 'conference' ? 'inproceedings' : 'misc';
  const key = p.authors[0].split(' ').at(-1)!.toLowerCase() + p.year + p.id.replaceAll('-', '');
  const fields: Record<string, string | undefined> = {
    title: `{${p.title.replace('U³', 'U$^3$').replaceAll('&','\\&')}}`,
    author: p.authors.join(' and '),
    year: String(p.year),
    journal: p.type === 'journal' ? p.book : undefined,
    booktitle: p.type === 'conference' ? p.book : undefined,
    volume: p.volume,
    number: 'issue' in p ? p.issue : undefined,
    pages: p.pages?.replace('–', '--'),
    doi: p.url.startsWith('https://doi.org/') ? p.url.slice(16) : undefined,
    eprint: p.arxiv,
    archivePrefix: p.arxiv ? 'arXiv' : undefined,
    url: p.url,
  };
  const content = Object.entries(fields).filter(([,v]) => v).map(([k,v]) => `  ${k} = {${v}}`).join(',\n');
  return `@${type}{${key},\n${content}\n}`;
}
export function authorLine(p: Paper) {
  return p.authors.flatMap((name,i) => {
    if (p.authors.length <= 9 || i < 4 || name === 'Junjie Li' || i === p.authors.length - 1) return [name];
    return i === 4 || p.authors[i - 1] === 'Junjie Li' ? ['…'] : [];
  });
}
