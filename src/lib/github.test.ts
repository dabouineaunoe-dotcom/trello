import { describe, expect, it } from 'vitest';
import { githubLinkLabel, parseGithubRepo, parseGithubUrl } from './github';

describe('URL GitHub', () => {
  it('reconnaît PR, issue, branche, commit', () => {
    expect(parseGithubUrl('https://github.com/acme/app/pull/12/files?x=1#y')).toEqual({
      kind: 'pr',
      repo: 'acme/app',
      number: 12,
      url: 'https://github.com/acme/app/pull/12',
    });
    expect(parseGithubUrl('https://github.com/acme/app/issues/3')?.kind).toBe('issue');
    expect(parseGithubUrl('https://github.com/acme/app/tree/feat/K4L-12-x')).toMatchObject({ kind: 'branch', ref: 'feat/K4L-12-x' });
    expect(parseGithubUrl('https://github.com/acme/app/commit/ABCDEF1234')).toMatchObject({ kind: 'commit', ref: 'abcdef1234' });
  });

  it('refuse tout le reste', () => {
    expect(parseGithubUrl('http://github.com/acme/app/pull/1')).toBeNull();
    expect(parseGithubUrl('https://gitlab.com/acme/app/pull/1')).toBeNull();
    expect(parseGithubUrl('https://github.com.evil.io/acme/app/pull/1')).toBeNull();
    expect(parseGithubUrl('https://user:pw@github.com/acme/app/pull/1')).toBeNull();
    expect(parseGithubUrl('https://github.com/acme/app')).toBeNull();
    expect(parseGithubUrl('https://github.com/acme/app/pull/abc')).toBeNull();
    expect(parseGithubUrl('javascript:alert(1)')).toBeNull();
  });

  it('dépôts et libellés', () => {
    expect(parseGithubRepo(' acme/app ')).toBe('acme/app');
    expect(parseGithubRepo('https://github.com/acme/app.git')).toBe('acme/app');
    expect(parseGithubRepo('acme')).toBeNull();
    expect(parseGithubRepo('acme/app/x')).toBeNull();
    expect(githubLinkLabel({ kind: 'pr', repo: 'a/b', number: 4 })).toBe('a/b#4');
    expect(githubLinkLabel({ kind: 'commit', repo: 'a/b', ref: 'abcdef123456' })).toBe('a/b@abcdef1');
  });
});
