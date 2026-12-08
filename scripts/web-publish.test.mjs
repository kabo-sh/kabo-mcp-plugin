import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { stableJson } from './web-publish/bundle.mjs';
import { MemoryObjectStore } from './web-publish/store.mjs';
import { TARGETS, TEST_ACCOUNTS_OBJECT, VERSIONS_OBJECT, assertWebPublishable, clear, debutVersion, hostPolicyHold, publish, readHostPolicies, restore, testAccounts, versionFor } from './web-publish/plugin-web.mjs';

const COMMIT = 'c'.repeat(40);

function pluginRepo(skills, version = '1.0.70') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-web-'));
  fs.writeFileSync(path.join(root, 'plugin.json'), JSON.stringify({ name: 'kabo', version }));
  for (const [id, body] of Object.entries(skills)) {
    const dir = path.join(root, 'skills', id);
    fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'SKILL.md'), `---\nname: ${id}\ndescription: "A ${id} fixture"\n---\n${body}\n`);
    fs.writeFileSync(path.join(dir, 'scripts', 'static_host.py'), 'print("ok")\n');
  }
  return root;
}

async function liveStore() {
  const store = new MemoryObjectStore();
  const index = (channel, skills) => ({ format_version: 1, channel, updated_at: '2026-11-05T00:00:00.000Z', skills });
  const entry = (id, version) => ({ version, object: `bundles/${id}/${version}/${'a'.repeat(64)}.json`, content_checksum: `sha256:${'a'.repeat(64)}` });
  const production = index('production', { 'alpha-skill': entry('alpha-skill', '1.2.3'), 'beta-skill': entry('beta-skill', '0.4.10') });
  const internal = index('internal', { 'alpha-skill': entry('alpha-skill', '1.2.5') });
  await store.write('channels/production/index.json', Buffer.from(stableJson(production)), 0);
  await store.write('channels/internal/index.json', Buffer.from(stableJson(internal)), 0);
  return { store, production, internal };
}

test('publish: writes only bundles and the Web overlay, leaves the channel index byte-for-byte untouched; versions continue upward from production; skills absent from the channel are not first-published', async () => {
  const { store } = await liveStore();
  const before = (await store.read('channels/production/index.json')).bytes;
  const root = pluginRepo({ 'alpha-skill': '# a1', 'beta-skill': '# b1', 'new-skill': '# n', 'remake-viral-video': '# r' });
  const result = await publish({ store, pluginRoot: root, pluginCommit: COMMIT, now: new Date('2026-11-05T01:00:00Z') });
  assert.deepEqual(Object.fromEntries(Object.entries(result.skills).map(([id, e]) => [id, e.version])), { 'alpha-skill': '1.2.6', 'beta-skill': '0.4.11' });
  assert.deepEqual(result.skipped, [{ id: 'new-skill', reason: 'not live on any channel' }, { id: 'remake-viral-video', reason: 'not live on any channel' }]);
  assert.ok((await store.read('channels/production/index.json')).bytes.equals(before));
  const overlay = JSON.parse((await store.read(TARGETS.index)).bytes);
  for (const entry of Object.values(overlay.skills)) {
    const bundle = JSON.parse((await store.read(entry.object)).bytes);
    assert.equal(bundle.source.repository, 'kabo-sh/kabo-mcp-plugin');
    assert.equal(bundle.manifest, null);
  }
  // Publish again: unchanged skill versions stay put; only changed ones get +1
  fs.writeFileSync(path.join(root, 'skills', 'beta-skill', 'SKILL.md'), '---\nname: beta-skill\ndescription: "A beta-skill fixture"\n---\n# b2\n');
  const second = await publish({ store, pluginRoot: root, pluginCommit: 'd'.repeat(40) });
  assert.equal(second.skills['alpha-skill'].version, '1.2.6');
  assert.equal(second.skills['beta-skill'].version, '0.4.12');
});

test('restore returns to any historical version; clear writes an empty overlay; the test target and the production target do not affect each other', async () => {
  const { store } = await liveStore();
  const root = pluginRepo({ 'alpha-skill': '# a1' });
  const first = await publish({ store, pluginRoot: root, pluginCommit: COMMIT });
  fs.writeFileSync(path.join(root, 'skills', 'alpha-skill', 'SKILL.md'), '---\nname: alpha-skill\ndescription: "x"\n---\n# a2\n');
  await publish({ store, pluginRoot: root, pluginCommit: 'e'.repeat(40) });
  await restore({ store, sha: first.overlay.sha256 });
  const restored = (await store.read(TARGETS.index)).bytes;
  assert.equal(crypto.createHash('sha256').update(restored).digest('hex'), first.overlay.sha256);
  await publish({ store, pluginRoot: root, pluginCommit: 'e'.repeat(40), targetName: 'test' });
  await clear({ store });
  assert.deepEqual(JSON.parse((await store.read(TARGETS.index)).bytes).skills, {});
  assert.equal(Object.keys(JSON.parse((await store.read(TARGETS.test)).bytes).skills).length, 1);
});

test('version numbers are never reused: after clear or hold, the next publish continues above the highest used number; the test target reuses the same number and package when it already has identical content', async () => {
  const { store } = await liveStore();
  const root = pluginRepo({ 'beta-skill': '# b1' });
  const first = await publish({ store, pluginRoot: root, pluginCommit: COMMIT });
  assert.equal(first.skills['beta-skill'].version, '0.4.11');
  await clear({ store });
  fs.writeFileSync(path.join(root, 'skills', 'beta-skill', 'SKILL.md'), '---\nname: beta-skill\ndescription: "x"\n---\n# b2\n');
  const test1 = await publish({ store, pluginRoot: root, pluginCommit: 'd'.repeat(40), targetName: 'test' });
  assert.equal(test1.skills['beta-skill'].version, '0.4.12');
  const prod = await publish({ store, pluginRoot: root, pluginCommit: 'e'.repeat(40) });
  assert.deepEqual(prod.skills['beta-skill'], test1.skills['beta-skill']);
  assert.equal(JSON.parse((await store.read(VERSIONS_OBJECT)).bytes).skills['beta-skill'], '0.4.12');
  // Skills not in the channel are still not published for the first time, even if versions.json has a record
  assert.equal(versionFor('new-skill', 'sha256:z', [], null, null, ['9.9.9']), null);
});

test('test account list: add / remove / list; a duplicate add keeps only one entry', async () => {
  const { store } = await liveStore();
  await testAccounts({ store, action: 'add', userId: 'u1', note: 'rose' });
  await testAccounts({ store, action: 'add', userId: 'u1', note: 'rose' });
  await testAccounts({ store, action: 'add', userId: 'u2' });
  await testAccounts({ store, action: 'remove', userId: 'u2' });
  assert.deepEqual(JSON.parse((await store.read(TEST_ACCOUNTS_OBJECT)).bytes), { format_version: 1, accounts: [{ user_id: 'u1', note: 'rose' }] });
});

test('versionFor: identical content keeps the version; changed content takes the larger of production and overlay, plus 1; null when neither has it', () => {
  const live = [{ skills: { a: { version: '1.0.0' } } }];
  assert.equal(versionFor('a', 'sha256:x', live, { skills: { a: { version: '1.0.4', content_checksum: 'sha256:x' } } }), '1.0.4');
  assert.equal(versionFor('a', 'sha256:y', live, { skills: { a: { version: '1.0.4', content_checksum: 'sha256:x' } } }), '1.0.5');
  assert.equal(versionFor('a', 'sha256:y', live, null), '1.0.1');
  assert.equal(versionFor('b', 'sha256:y', live, null), null);
});

test('publish --hold: a held skill stays out of the overlay (Web uses the original Registry version) and the rest publish as usual', async () => {
  const { store } = await liveStore();
  const root = pluginRepo({ 'alpha-skill': '# a1', 'beta-skill': '# b1' });
  const result = await publish({ store, pluginRoot: root, pluginCommit: COMMIT, hold: ['beta-skill'] });
  assert.deepEqual(Object.keys(result.skills), ['alpha-skill']);
  const overlay = JSON.parse((await store.read(TARGETS.index)).bytes);
  assert.deepEqual(Object.keys(overlay.skills), ['alpha-skill']);
});

test('test target with --skills: every other skill already on test stays as it was (only the named one is republished)', async () => {
  const { store } = await liveStore();
  const root = pluginRepo({ 'alpha-skill': '# a1', 'beta-skill': '# b1' });
  await publish({ store, pluginRoot: root, pluginCommit: COMMIT, targetName: 'test' });
  const before = JSON.parse((await store.read(TARGETS.test)).bytes).skills;
  const root2 = pluginRepo({ 'alpha-skill': '# a2', 'beta-skill': '# b2' });
  const result = await publish({ store, pluginRoot: root2, pluginCommit: 'd'.repeat(40), targetName: 'test', skills: ['alpha-skill'] });
  assert.deepEqual(result.skills['beta-skill'], before['beta-skill']);
  assert.notDeepEqual(result.skills['alpha-skill'], before['alpha-skill']);
});

test('test target: entries this plugin cannot produce (published via an alias) are preserved as-is; the production target does not preserve them', async () => {
  const { store } = await liveStore();
  const foreign = { version: '0.1.52', object: `bundles/creator-remake-web/0.1.52/${'b'.repeat(64)}.json`, content_checksum: `sha256:${'b'.repeat(64)}` };
  const seed = { format_version: 1, channel: 'production', updated_at: '2026-11-05T00:00:00.000Z', skills: { 'creator-remake-web': foreign } };
  await store.write(TARGETS.test, Buffer.from(stableJson(seed)), 0);
  const root = pluginRepo({ 'alpha-skill': '# a1' });
  const result = await publish({ store, pluginRoot: root, pluginCommit: COMMIT, targetName: 'test' });
  assert.deepEqual(result.skills['creator-remake-web'], foreign);
  assert.ok(result.skills['alpha-skill']);
  await store.write(TARGETS.index, Buffer.from(stableJson(seed)), (await store.read(TARGETS.index))?.generation ?? 0);
  const prod = await publish({ store, pluginRoot: root, pluginCommit: 'd'.repeat(40) });
  assert.equal(prod.skills['creator-remake-web'], undefined);
});

test('publish: if someone changed the overlay after it was read, error out and rerun instead of overwriting with stale entries', async () => {
  const { store } = await liveStore();
  const root = pluginRepo({ 'alpha-skill': '# a1' });
  const seed = { format_version: 1, channel: 'production', updated_at: '2026-11-05T00:00:00.000Z', skills: {} };
  await store.write(TARGETS.test, Buffer.from(stableJson(seed)), 0);
  const bundleStore = {
    read: (...a) => store.read(...a),
    write: async (...a) => {
      const now = await store.read(TARGETS.test);
      await store.write(TARGETS.test, Buffer.from(stableJson({ ...seed, updated_at: '2026-11-05T02:00:00.000Z' })), now.generation);
      return store.write(...a);
    },
  };
  await assert.rejects(publish({ store, bundleStore, pluginRoot: root, pluginCommit: COMMIT, targetName: 'test' }), /changed while publishing/);
});

const versioned = (id, version, body) => `---\nname: ${id}\ndescription: "A ${id} fixture"\nmetadata:\n  version: "${version}"\n---\n${body}\n`;
const versionsOf = (skills) => Object.fromEntries(Object.entries(skills).map(([id, entry]) => [id, entry.version]));

test('publish --debut: a listed skill on no channel debuts at its declared metadata.version; unlisted ones are still skipped', async () => {
  const { store } = await liveStore();
  const before = (await store.read('channels/production/index.json')).bytes;
  const root = pluginRepo({ 'alpha-skill': '# a1', 'new-skill': '# n', 'other-new': '# o' });
  fs.writeFileSync(path.join(root, 'skills', 'new-skill', 'SKILL.md'), versioned('new-skill', '0.1.4', '# n'));
  const result = await publish({ store, pluginRoot: root, pluginCommit: COMMIT, debut: ['new-skill'] });
  assert.deepEqual(versionsOf(result.skills), { 'alpha-skill': '1.2.6', 'new-skill': '0.1.4' });
  assert.deepEqual(result.skipped, [{ id: 'other-new', reason: 'not live on any channel' }]);
  assert.deepEqual(result.debuted, ['new-skill']);
  assert.equal(JSON.parse((await store.read(result.skills['new-skill'].object)).bytes).version, '0.1.4');
  assert.ok((await store.read('channels/production/index.json')).bytes.equals(before));
  // Once on the overlay it is no longer new: later changes follow the normal rules with or without the list.
  fs.writeFileSync(path.join(root, 'skills', 'new-skill', 'SKILL.md'), versioned('new-skill', '0.1.5', '# n2'));
  const second = await publish({ store, pluginRoot: root, pluginCommit: 'd'.repeat(40) });
  assert.equal(second.skills['new-skill'].version, '0.1.5');
  assert.deepEqual(second.debuted, []);
});

test('publish: remake-viral-video is no longer excluded; like any new skill it goes to Web only through the debut list', async () => {
  const { store } = await liveStore();
  const root = pluginRepo({ 'alpha-skill': '# a1', 'remake-viral-video': '# r' });
  fs.writeFileSync(path.join(root, 'skills', 'remake-viral-video', 'SKILL.md'), versioned('remake-viral-video', '1.0.2', '# r'));
  const unlisted = await publish({ store, pluginRoot: root, pluginCommit: COMMIT });
  assert.deepEqual(unlisted.skipped, [{ id: 'remake-viral-video', reason: 'not live on any channel' }]);
  const listed = await publish({ store, pluginRoot: root, pluginCommit: COMMIT, debut: ['remake-viral-video'] });
  assert.equal(listed.skills['remake-viral-video'].version, '1.0.2');
  assert.deepEqual(listed.debuted, ['remake-viral-video']);
});

test('publish: a skill that has left the plugin (Plugin V2 removed remake-viral-video) keeps its overlay entry on the production target', async () => {
  const { store } = await liveStore();
  const before = pluginRepo({ 'alpha-skill': '# a1', 'remake-viral-video': '# r' });
  fs.writeFileSync(path.join(before, 'skills', 'remake-viral-video', 'SKILL.md'), versioned('remake-viral-video', '1.0.2', '# r'));
  const live = await publish({ store, pluginRoot: before, pluginCommit: COMMIT, debut: ['remake-viral-video'] });
  const entry = live.skills['remake-viral-video'];
  assert.equal(entry.version, '1.0.2');
  const after = pluginRepo({ 'alpha-skill': '# a2', 'kabo-make-video': '# v' });
  const result = await publish({ store, pluginRoot: after, pluginCommit: 'd'.repeat(40) });
  assert.deepEqual(result.skills['remake-viral-video'], entry);
  assert.deepEqual(result.retained, ['remake-viral-video']);
  assert.deepEqual(result.skipped, [{ id: 'kabo-make-video', reason: 'not live on any channel' }]);
  const overlay = JSON.parse((await store.read(TARGETS.index)).bytes);
  assert.deepEqual(overlay.skills['remake-viral-video'], entry);
});

test('publish: a Plugin V2 (2.x) release is refused before anything is read or written, from the API and the CLI', async () => {
  const { store } = await liveStore();
  const before = new Map([...store.objects ?? []]);
  const reads = [];
  const watched = { read: async (...a) => { reads.push(a[0]); return store.read(...a); }, write: async (...a) => { reads.push(`write ${a[0]}`); return store.write(...a); } };
  for (const version of ['2.0.0-alpha.1', '2.0.0', '3.1.4']) {
    const root = pluginRepo({ 'alpha-skill': '# a1' }, version);
    await assert.rejects(publish({ store: watched, pluginRoot: root, pluginCommit: COMMIT }), /is Plugin V2 \(major 2 or later\)/);
  }
  // A 1.x plugin.json under a v2 tag, or a release without a readable plugin.json, is refused too.
  await assert.rejects(publish({ store: watched, pluginRoot: pluginRepo({ 'alpha-skill': '# a1' }), pluginCommit: COMMIT, pluginTag: 'v2.0.0' }), /Plugin V2/);
  const bare = pluginRepo({ 'alpha-skill': '# a1' });
  fs.rmSync(path.join(bare, 'plugin.json'));
  await assert.rejects(publish({ store: watched, pluginRoot: bare, pluginCommit: COMMIT }), /no readable plugin\.json/);
  assert.deepEqual(reads, []);
  if (store.objects) assert.deepEqual(new Map([...store.objects]), before);
  assert.equal(assertWebPublishable({ pluginRoot: pluginRepo({ 'alpha-skill': '# a1' }), pluginTag: 'v1.0.71' }), '1.0.70');
  // The CLI refuses before it even needs bucket credentials.
  const cli = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'web-publish', 'plugin-web.mjs'), 'publish',
    '--plugin-root', pluginRepo({ 'alpha-skill': '# a1' }, '2.0.0-alpha.1'), '--plugin-commit', COMMIT, '--target', 'index'],
  { encoding: 'utf8', env: { PATH: process.env.PATH } });
  assert.notEqual(cli.status, 0);
  assert.match(cli.stdout + cli.stderr, /is Plugin V2/);
  assert.doesNotMatch(cli.stdout + cli.stderr, /KABO_SKILL_REGISTRY_BUCKET is required/);
});

test('publish --debut: a listed new skill without a valid metadata.version fails the whole publish and writes nothing', async () => {
  const { store } = await liveStore();
  const root = pluginRepo({ 'alpha-skill': '# a1', 'new-skill': '# n' });
  await assert.rejects(publish({ store, pluginRoot: root, pluginCommit: COMMIT, debut: ['new-skill'] }), /new-skill: is in the debut list but SKILL\.md has no metadata\.version/);
  fs.writeFileSync(path.join(root, 'skills', 'new-skill', 'SKILL.md'), versioned('new-skill', 'v1', '# n'));
  await assert.rejects(publish({ store, pluginRoot: root, pluginCommit: COMMIT, debut: ['new-skill'] }), /must be x\.y\.z/);
  assert.equal(await store.read(TARGETS.index), null);
  await assert.rejects(publish({ store, pluginRoot: root, pluginCommit: COMMIT, debut: ['Bad Id'] }), /debut list has invalid skill ids/);
});

test('publish --debut: listing an already-live skill has no effect; hold wins over debut', async () => {
  const { store } = await liveStore();
  const root = pluginRepo({ 'alpha-skill': '# a1', 'beta-skill': '# b1', 'new-skill': '# n' });
  fs.writeFileSync(path.join(root, 'skills', 'new-skill', 'SKILL.md'), versioned('new-skill', '0.1.0', '# n'));
  const result = await publish({ store, pluginRoot: root, pluginCommit: COMMIT, debut: ['alpha-skill', 'beta-skill', 'new-skill'], hold: ['new-skill'] });
  assert.deepEqual(versionsOf(result.skills), { 'alpha-skill': '1.2.6', 'beta-skill': '0.4.11' });
  assert.deepEqual(result.debuted, []);
  assert.deepEqual(result.skipped, []);
});

test('publish --debut: debuted on test first, production reuses the same package only when also listed; a used number is never reissued', async () => {
  const { store } = await liveStore();
  const root = pluginRepo({ 'alpha-skill': '# a1', 'new-skill': '# n' });
  fs.writeFileSync(path.join(root, 'skills', 'new-skill', 'SKILL.md'), versioned('new-skill', '0.1.0', '# n'));
  const onTest = await publish({ store, pluginRoot: root, pluginCommit: COMMIT, targetName: 'test', debut: ['new-skill'] });
  assert.equal(onTest.skills['new-skill'].version, '0.1.0');
  const unlisted = await publish({ store, pluginRoot: root, pluginCommit: COMMIT });
  assert.equal(unlisted.skills['new-skill'], undefined);
  assert.deepEqual(unlisted.skipped, [{ id: 'new-skill', reason: 'not live on any channel' }]);
  const listed = await publish({ store, pluginRoot: root, pluginCommit: COMMIT, debut: ['new-skill'] });
  assert.deepEqual(listed.skills['new-skill'], onTest.skills['new-skill']);
  // Cleared everywhere and changed without a bump: 0.1.0 was already used, so the debut is refused.
  await clear({ store });
  await clear({ store, targetName: 'test' });
  fs.writeFileSync(path.join(root, 'skills', 'new-skill', 'SKILL.md'), versioned('new-skill', '0.1.0', '# n2'));
  await assert.rejects(publish({ store, pluginRoot: root, pluginCommit: COMMIT, debut: ['new-skill'] }), /must be above 0\.1\.0/);
});

test('debutVersion: requires a declared x.y.z above every used version', () => {
  assert.equal(debutVersion('a', '0.2.0'), '0.2.0');
  assert.equal(debutVersion('a', '0.2.0', ['0.1.9']), '0.2.0');
  assert.throws(() => debutVersion('a', null), /no metadata\.version/);
  assert.throws(() => debutVersion('a', '0.2'), /must be x\.y\.z/);
  assert.throws(() => debutVersion('a', '0.2.0', ['0.2.0']), /must be above 0\.2\.0/);
});

test('publish with host policies: a host-gated skill publishes only content the host registered; otherwise it keeps its current entry and is reported', async () => {
  const { store } = await liveStore();
  const root = pluginRepo({ 'alpha-skill': '# a1', 'beta-skill': '# b1' });
  // beta-skill is host-gated and the host has not registered this content: it is held, alpha publishes as usual.
  const held = await publish({ store, pluginRoot: root, pluginCommit: COMMIT, hostPolicies: { 'beta-skill': [{ content_checksum: 'sha256:' + 'f'.repeat(64) }] } });
  assert.deepEqual(Object.keys(held.skills), ['alpha-skill']);
  assert.ok(held.skipped.some((s) => s.id === 'beta-skill' && /host has not registered/.test(s.reason)));
  // Once the host registers that exact content, the same release publishes it.
  const probe = JSON.parse((await store.read(TARGETS.index)).bytes).skills['alpha-skill'];
  assert.ok(probe);
  const betaChecksum = held.skipped.find((s) => s.id === 'beta-skill').reason.match(/sha256:[0-9a-f]{64}/)[0];
  const allowed = await publish({ store, pluginRoot: root, pluginCommit: 'd'.repeat(40), hostPolicies: { 'beta-skill': [{ content_checksum: betaChecksum }] } });
  assert.ok(Object.keys(allowed.skills).includes('beta-skill'));
});

test('hostPolicyHold and readHostPolicies: only the listed skills are gated; a gated skill without reviewed releases is an error', async () => {
  assert.equal(hostPolicyHold('x', 'sha256:a', null), false);
  assert.equal(hostPolicyHold('x', 'sha256:a', { y: [] }), false);
  assert.equal(hostPolicyHold('x', 'sha256:a', { x: [{ content_checksum: 'sha256:a' }] }), false);
  assert.equal(hostPolicyHold('x', 'sha256:b', { x: [{ content_checksum: 'sha256:a' }] }), true);
  const health = (body) => async () => ({ ok: true, status: 200, json: async () => body });
  const merged = await readHostPolicies('https://h/health', ['x'], health({ skill_channels: {
    production: { runtime: { host_policy_releases: { x: [{ content_checksum: 'sha256:a' }] } } },
    internal: { runtime: { host_policy_releases: { x: [{ content_checksum: 'sha256:b' }], other: [{ content_checksum: 'sha256:c' }] } } } } }));
  assert.deepEqual(Object.keys(merged), ['x'], 'only listed skills are gated');
  assert.deepEqual(merged.x.map((r) => r.content_checksum), ['sha256:a', 'sha256:b']);
  await assert.rejects(readHostPolicies('https://h/health', ['x'], health({ skill_channels: {} })), /no reviewed release for gated skill x/);
  await assert.rejects(readHostPolicies('https://h/health', ['x'], async () => ({ ok: false, status: 503 })), /returned 503/);
});
