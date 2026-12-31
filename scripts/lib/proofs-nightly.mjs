/** The newest `verusdoc` that opentide's nightly built from `development` and GitHub still keeps. */
export function newestNightly(artifacts) {
  const [newest] = artifacts
    .filter(({ name, expired, workflow_run: run }) => name === 'verusdoc' && !expired && run.head_branch === 'development')
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  return newest && { artifact: newest.id, sha: newest.workflow_run.head_sha, date: newest.created_at };
}
