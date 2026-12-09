import assert from 'node:assert/strict';
import test from 'node:test';
import { loginSchema, normalizeEmail } from './auth.js';

test('normalizeEmail trims and lowercases email consistently', () => {
  assert.equal(
    normalizeEmail('  Hana.Sender@Demo.ReferralBridge.Local  '),
    'hana.sender@demo.referralbridge.local',
  );
});

test('loginSchema validates and normalizes valid credentials', () => {
  const result = loginSchema.safeParse({
    email: '  Hana.Sender@demo.referralbridge.local  ',
    password: 'StrongDemoPassword123',
  });

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.email, 'hana.sender@demo.referralbridge.local');
    assert.equal(result.data.password, 'StrongDemoPassword123');
  }
});

test('loginSchema rejects missing credentials and malformed email', () => {
  const missing = loginSchema.safeParse({});
  assert.equal(missing.success, false);

  const malformed = loginSchema.safeParse({
    email: 'not-an-email',
    password: 'secret',
  });
  assert.equal(malformed.success, false);
  if (!malformed.success) {
    assert.equal(malformed.error.issues[0]?.path[0], 'email');
  }

  const emptyPassword = loginSchema.safeParse({
    email: 'hana.sender@demo.referralbridge.local',
    password: '',
  });
  assert.equal(emptyPassword.success, false);
  if (!emptyPassword.success) {
    assert.equal(emptyPassword.error.issues[0]?.path[0], 'password');
  }
});
