import { describe, beforeEach, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    service = new AuthService({} as any);
  });

  it('should be defined', () => {
    assert.ok(service !== undefined && service !== null, 'service should be defined');
  });
});

