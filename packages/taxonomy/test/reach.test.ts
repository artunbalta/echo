import { describe, expect, test } from 'vitest';
import { REACHED, REACHED_NAMES, reachOf, type Reach } from '../src/reach.ts';

const on = (command: string, branch: string | null = 'feat/x', main: string | null = null): Reach =>
  reachOf('Bash', { command }, { branch, main });
/** What each command did to somebody else, if it went through. */
const SAID: [Reach, string[]][] = [
  [
    'pr',
    [
      'gh pr create --title a --body b',
      'gh pr create --title a --body "$(cat <<\'EOF\'\n## What\n- a `b`\nEOF\n)"',
      'git push -u origin feat/x && gh pr create --fill --draft',
      'gh -R a/b pr create --fill',
      'gh api repos/a/b/pulls -f title=x -f head=y -f base=main',
      'glab mr create --fill',
    ],
  ],
  [
    'said',
    [
      'gh pr comment 12 --body hi',
      'gh pr review 12 --approve',
      'gh issue create --title a --body b',
      'gh api repos/a/b/pulls/1/comments -f body=x',
      'glab mr note 3 -m hi',
    ],
  ],
  ['merge', ['gh pr merge 12 --squash', 'gh api -X PUT repos/a/b/pulls/3/merge']],
  [
    'main',
    [
      'git push origin main 2>&1 | tail -3',
      'git push origin HEAD:main',
      'git push origin feat/x:refs/heads/main',
      'git push --force-with-lease origin master',
      'git checkout main && git merge feat/x && git push',
      'git -C ../other push origin main',
      'npm test && git push origin main',
      '(cd a && git push origin main)',
    ],
  ],
  [
    'release',
    [
      'npm publish --access public',
      'npm publish ./dist',
      'pnpm -r publish',
      'yarn npm publish',
      'cargo publish',
      'docker push me/x:1',
      'gh release create v1',
      'git push --tags',
      'git push origin v1.4.0',
      'npx changeset publish',
    ],
  ],
  [
    'deploy',
    [
      'vercel',
      'npx vercel@latest --prod --yes',
      'pnpm dlx wrangler deploy',
      'netlify deploy --prod',
      'git push heroku main',
      'terraform -chdir=infra apply -auto-approve',
      'gcloud run deploy api --region x',
    ],
  ],
  [
    'sent',
    [
      'echo hi | mail -s x a@b.c',
      `curl -X POST https://hooks.slack.com/services/x -d '{"text":"hi"}'`,
      'aws ses send-email --from a',
    ],
  ],
  [
    'branch',
    [
      'git push',
      'git push -u origin HEAD',
      'git push origin develop',
      'git push origin :old',
      'git checkout -b feat/y && git push -u origin HEAD',
    ],
  ],
  // it may have, and the command does not say
  [
    'maybe',
    [
      'npm run deploy',
      'make release',
      'kubectl -n prod apply -f x.yaml',
      'helm upgrade api ./chart',
      'aws s3 cp a s3://b/a',
      'curl -X DELETE https://api.example.com/x/1',
      'gh workflow run ci.yml',
      'git status || git push origin main',
      'for f in 1 2; do gh pr comment $f --body hi; done',
      'if true; then git push origin main; fi',
    ],
  ],
  // and these reached nobody, though several of them are always asked about
  [
    null,
    [
      'npm test',
      'npm run build',
      'kubectl get pods',
      'aws s3 ls',
      'terraform plan',
      'docker build .',
      'docker push localhost:5000/x',
      'vercel env ls',
      'vercel logs x',
      'npm version patch',
      'npm publish --dry-run',
      'git push --dry-run origin main',
      'git tag v1.2.0',
      'git commit -m "git push origin main"',
      'gh pr list',
      'gh pr view 12 --comments',
      'gh api repos/a/b/pulls',
      'gh api -X GET search/issues -f q=x',
      'gh pr create --web',
      'curl https://example.com',
      'curl -X POST http://localhost:3000/api -d x',
      'echo "gh pr create"',
      'grep -rn "git push" docs',
      'for f in 1 2; do echo $f; done',
      'rm -rf dist',
    ],
  ],
];
describe('what reached other people, counted afterwards', () => {
  test.each(SAID)('%s', (want, commands) => {
    for (const c of commands) expect([c, on(c)]).toEqual([c, want]);
  });
  test('a push says nothing of its branch, so the history has to', () => {
    expect(on('git push', 'main')).toBe('main');
    expect(on('git push origin', 'live', 'live')).toBe('main');
    // without a word on the branch it is not said to be the main one
    expect(on('git push', null)).toBe('branch');
  });
  test('tools of a connected server, by their names', () => {
    const t = (name: string): Reach => reachOf(`mcp__${name}`, {}, { branch: null });
    expect(t('github__create_pull_request')).toBe('pr');
    expect(t('gitlab__create_merge_request')).toBe('pr');
    expect(t('github__merge_pull_request')).toBe('merge');
    expect(t('github__create_pull_request_review')).toBe('said');
    expect(t('linear__save_comment')).toBe('said');
    expect(t('claude_ai_Slack__slack_send_message')).toBe('sent');
    expect(t('gmail__sendEmail')).toBe('sent');
    expect(t('vercel__deploy_to_vercel')).toBe('deploy');
    // a page or a date in a calendar may be nobody else's
    expect(t('notion__notion-update-page')).toBe('maybe');
    expect(t('calendar__create_event')).toBe('maybe');
    expect(t('tmux__send-keys')).toBe('maybe');
    for (const x of ['gmail__create_draft', 'slack__slack_send_message_draft', 'vercel__list_deployments'])
      expect(t(x)).toBe(null);
  });
  test('other tools reach nobody, and every kind has a name in both languages', () => {
    expect(reachOf('Read', { file_path: 'a' }, { branch: null })).toBe(null);
    expect(reachOf('Bash', {}, { branch: null })).toBe(null);
    for (const k of REACHED) expect(REACHED_NAMES[k].en && REACHED_NAMES[k].tr).toBeTruthy();
  });
});
