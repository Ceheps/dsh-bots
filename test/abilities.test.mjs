import test from 'node:test';
import assert from 'node:assert/strict';
import { ABILITIES, denyFor, disabledAbilities } from '../lib/abilities.mjs';
import { normalizeBot } from '../lib/store.mjs';

test('the code ability covers both the POSIX bash tool and the Windows pwsh tool', () => {
  const code = ABILITIES.find((ability) => ability.id === 'code');

  assert.ok(code.tools.includes('bash'));
  assert.ok(code.tools.includes('pwsh'));
  assert.ok(denyFor(['code']).includes('pwsh'));
  assert.ok(disabledAbilities(denyFor(['code'])).includes('code'));
});

test('an upgraded bot keeps the tool names it saved; the Windows pwsh fix is not a silent migration', () => {
  const legacyDeny = ['bash', 'job_list', 'job_output', 'job_kill', 'load_workspace_dependencies'];
  const legacy = { name: 'Legacy Windows bot', handle: 'legacy', tools: { deny: legacyDeny } };
  const saved = normalizeBot(legacy, legacy, 0);

  // Adding pwsh to the code ability fixes new bots and later toggles; it must not add pwsh here.
  assert.deepEqual(saved.tools.deny, legacyDeny);
  assert.equal(saved.tools.deny.includes('pwsh'), false);
});
