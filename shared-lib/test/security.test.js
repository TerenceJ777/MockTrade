import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase } from '../database.js';
import { silentLogger } from '../logger.js';

const HOST_ERROR = Object.assign(new Error('getaddrinfo ENOTFOUND db-internal.example'), { code: 'ENOTFOUND' });

const isGeneric = (err) => {
  assert.equal(err.status, 503);
  assert.equal(err.code, 'DATABASE_UNAVAILABLE');
  assert.doesNotMatch(err.message, /db-internal|ENOTFOUND/, 'the database host must not reach the caller');
  return true;
};

class FakePool {
  on() {}
  async query() {
    throw HOST_ERROR;
  }
  async end() {}
}

test('database errors do not reveal the database host, before or after start-up', async () => {
  const starting = createDatabase({ Pool: FakePool, url: 'postgres://u:p@db-internal.example/x', migrate: async () => { throw HOST_ERROR; }, logger: silentLogger, env: {} });
  await assert.rejects(starting.query('SELECT 1'), isGeneric);
  await starting.close();

  const running = createDatabase({ Pool: FakePool, url: 'postgres://u:p@db-internal.example/x', migrate: async () => {}, logger: silentLogger, env: {} });
  await running.ready;
  await assert.rejects(running.query('SELECT 1'), isGeneric);
  await running.close();
});
