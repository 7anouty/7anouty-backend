import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  it('should be defined', () => {
    const guard = new JwtAuthGuard();
    assert.ok(guard);
  });
});
