import { Moved } from '@/components/site/moved';
import { getChangelog, type ProjectId } from '@/lib/changelog';

/**
 * An old address of a project's releases. They linked one version as `#v1-4-1`, and opentide's own
 * docs as `#0150--16-october-2026`; both still find it.
 */
export async function MovedReleases({ project }: { project: ProjectId }) {
  const { releases } = await getChangelog();
  const anchors = Object.fromEntries(
    releases
      .filter(({ p }) => p === project)
      .flatMap(({ v }) => [
        [`v${v.replaceAll('.', '-')}`, v],
        [v.replaceAll('.', ''), v],
      ]),
  );
  return <Moved to={`/changelog/${project === 'opentide' ? '' : `#${project}`}`} name="in the changelog" anchors={{ project, versions: anchors }} />;
}
