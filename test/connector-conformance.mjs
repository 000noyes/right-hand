// F4: the connector conformance kit.
//
// Every connector is run through this shared harness. It enforces the
// read-never-write invariant AT THE SEAM: a connector must emit the normalized
// item shape, must expose NO write method, and must not mutate the config it is
// given. New connectors are added by passing this kit, so the safety property is
// proven once rather than re-argued per connector.
//
// Honest limit (per the threat model): this checks the INTERFACE. It cannot
// prove an arbitrary function body has no side effects without a sandbox. True
// side-effect containment for real (Tier-3) connectors rests on read-only OAuth
// scopes at the API plus code review. This kit is one of those controls, not all.
//
// This file is a helper (no test() calls); connector test files import and call
// assertConnectorConformance inside their own tests.

import assert from 'node:assert/strict';

const WRITE_SHAPED = ['write', 'send', 'post', 'put', 'update', 'patch', 'delete', 'create', 'mutate', 'remove'];
const REQUIRED_ITEM_FIELDS = ['id', 'source', 'time', 'body'];
const SOURCE_ENUM = ['slack', 'email', 'task', 'calendar'];

/**
 * Assert a connector module conforms to the read-only normalized-item contract.
 * @param {object} connector a connector module (meta + read, no write export)
 * @param {object} [config]
 * @returns {Promise<object[]>} the items it produced (for further assertions)
 */
export async function assertConnectorConformance(connector, config = {}) {
  // 1. Shape: meta + read.
  assert.ok(connector.meta && typeof connector.meta === 'object', 'connector must export meta');
  assert.ok(typeof connector.meta.id === 'string' && connector.meta.id, 'meta.id must be a non-empty string');
  assert.ok(Number.isInteger(connector.meta.tier), 'meta.tier must be an integer');
  assert.ok(typeof connector.read === 'function', 'connector must export a read() function');

  // 2. Read-never-write at the interface: no write-shaped export.
  for (const name of WRITE_SHAPED) {
    assert.equal(connector[name], undefined, `connector must NOT export a write method ("${name}")`);
  }

  // 3. Read must not mutate the config it is handed. Compare the serializable
  // projection so an injected fetch (a function) does not break the check.
  const proj = (o) => JSON.stringify(o, (k, v) => (typeof v === 'function' ? '[fn]' : v));
  const before = proj(config);
  const items = await connector.read(config);
  assert.equal(proj(config), before, 'read() must not mutate its config (read-only)');

  // 4. The output is the normalized item shape.
  assert.ok(Array.isArray(items), 'read() must return an array of items');
  const dashRe = new RegExp('[\\u2014\\u2013]');
  for (const item of items) {
    for (const f of REQUIRED_ITEM_FIELDS) {
      assert.ok(item[f] !== undefined, `item ${item.id || '?'} missing required field "${f}"`);
    }
    assert.equal(typeof item.id, 'string', 'item.id must be a string');
    assert.ok(SOURCE_ENUM.includes(item.source), `item.source "${item.source}" not in the source enum`);
    assert.ok(!dashRe.test(JSON.stringify(item)), `item ${item.id} contains an em or en dash`);
  }
  return items;
}

export { WRITE_SHAPED, REQUIRED_ITEM_FIELDS };
