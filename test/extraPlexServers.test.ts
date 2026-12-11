import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

/*
 * Watch-only extra Plex servers: watched for streams and health, never used
 * for sign-in, stats or search, and not reported as ignored leftovers.
 */

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'sf-extra-plex-'));

test('watch-only Plex servers are watched but not main', async () => {
  const s = await import('../server/services/mediaServers.js');
  const main = s.addServer({ type: 'plex', name: 'Home', url: 'http://10.0.0.1:32400', apiKey: 'a' });
  s.setActiveServer(main.id);
  const extra = s.addServer({ type: 'plex', name: 'Cabin', url: 'http://10.0.0.2:32400', apiKey: 'b', watchOnly: true });
  const old = s.addServer({ type: 'emby', name: 'Old', url: 'http://10.0.0.3:8096', apiKey: 'c' });

  assert.deepEqual(s.mediaServers().map((x) => x.id), [main.id]);
  assert.deepEqual(s.watchedServers().map((x) => x.id), [main.id, extra.id]);
  assert.equal(s.watchedServer(extra.id)?.name, 'Cabin');
  assert.equal(s.mediaServer(extra.id), undefined);
  assert.deepEqual(s.ignoredServers().map((x) => x.id), [old.id]);
  assert.equal(s.describeServers().find((x) => x.id === extra.id)?.watchOnly, true);

  s.updateServer(extra.id, { enabled: false });
  assert.deepEqual(s.watchedServers().map((x) => x.id), [main.id]);
  assert.equal(s.extraServers().length, 1);

  s.removeServer(extra.id);
  assert.equal(s.extraServers().length, 0);
});
