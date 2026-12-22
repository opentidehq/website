/** Where the two released builds of opentide this post runs are served (scripts/fetch-blog-builds.mjs). */
export const buildUrl = (version: string) => new URL(`/blog-builds/opentide-${version}/`, window.location.origin).href;

export const spawnLane = () => new Worker(new URL('./fuzz.worker.ts', import.meta.url), { type: 'module' });
