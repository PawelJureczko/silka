import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fetchAdminAccess } from '../../app/services/admin-access.ts'

function clientFor(result, userId, signal) {
  return {
    from(table) {
      assert.equal(table, 'profiles')
      return {
        select(columns) {
          assert.equal(columns, 'user_id,is_admin')
          return {
            eq(column, value) {
              assert.equal(column, 'user_id')
              assert.equal(value, userId)
              return {
                abortSignal(value) {
                  assert.equal(value, signal)
                  return { maybeSingle: async () => result }
                },
              }
            },
          }
        },
      }
    },
  }
}

test('admin access requires a boolean true for the current identity', async () => {
  const id = 'profile-a'
  const { signal } = new AbortController()
  for (const [data, expected] of [
    [{ user_id: id, is_admin: true }, 'allowed'],
    [{ user_id: id, is_admin: false }, 'denied'],
    [{ user_id: id, is_admin: 'true' }, 'denied'],
    [{ user_id: 'profile-b', is_admin: true }, 'denied'],
    [null, 'denied'],
  ]) {
    assert.equal(await fetchAdminAccess(clientFor({ data, status: 200 }, id, signal), id, signal), expected)
  }
})

test('admin access fails closed on authorization and network errors', async () => {
  const id = 'profile-a'
  const { signal } = new AbortController()
  for (const [status, expected] of [[401, 'denied'], [403, 'denied'], [503, 'unavailable'], [0, 'unavailable']]) {
    const client = clientFor({ status, error: { message: 'not available' } }, id, signal)
    assert.equal(await fetchAdminAccess(client, id, signal), expected)
  }
})
