import { describe, it, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import { MEDIA_REVIEW_MIGRATIONS, MEDIA_CURRENT_MIGRATIONS, MEDIA_EXPIRY_MIGRATION } from '../../scripts/verify-local-media-security.mjs';

const migration = () => readFile('supabase/migrations/' + MEDIA_EXPIRY_MIGRATION, 'utf8');

describe('forward-only media lifetime correction', () => {
  it('appends one correction without replacing the five historical review payloads', () => {
    expect(MEDIA_REVIEW_MIGRATIONS).toHaveLength(5);
    expect(MEDIA_CURRENT_MIGRATIONS).toEqual([...MEDIA_REVIEW_MIGRATIONS, MEDIA_EXPIRY_MIGRATION]);
    expect(MEDIA_CURRENT_MIGRATIONS).toEqual([...MEDIA_CURRENT_MIGRATIONS].sort());
  });

  it('changes only the shared visibility and claim functions while retaining existing ACLs', async () => {
    const sql = await migration();
    expect([...sql.matchAll(/create or replace function ([\w.]+)/gi)].map(match => match[1]))
      .toEqual(['private.media_post_visible', 'public.media_claim_view_once']);
    expect(sql).not.toMatch(/^\s*(grant|revoke|drop|delete|update|alter)\s/im);
    expect(sql).toContain("label='SYNTHETIC_STAGING_ONLY'");
    expect(sql.trim()).toMatch(/commit;$/);
  });

  it('uses the database clock for both recipient modes but preserves the author bypass', async () => {
    const sql = await migration();
    expect(sql).toContain("d.user_id=p_user or d.expiry not in ('24h','once')");
    expect(sql).toContain("d.created_at>clock_timestamp()-interval '24 hours'");
    expect(sql).toContain('not private.media_blocked(p_user,d.user_id)');
    expect(sql).toContain("f.status='accepted'");
  });

  it('rechecks actor and visibility after compatibility writes and before returning a grant', async () => {
    const sql = await migration();
    const check = 'if not private.media_actor_valid(u,s) or not private.media_post_visible(u,d) then';
    expect(sql.split(check)).toHaveLength(3);
    const finalCheck = sql.lastIndexOf(check);
    expect(finalCheck).toBeGreaterThan(sql.indexOf('insert into public.dump_views'));
    expect(finalCheck).toBeGreaterThan(sql.indexOf('into frames from public.dump_items'));
    expect(finalCheck).toBeLessThan(sql.indexOf("return jsonb_build_object('status'"));
  });

  it('runs the real SQL expiry matrix through CI and the npm entrypoint', async () => {
    const pkg = JSON.parse(await readFile('package.json', 'utf8'));
    expect(pkg.scripts['test:security:expiry']).toBe('node scripts/verify-local-media-expiry.mjs');
    const ci = await readFile('.github/workflows/security-integration.yml', 'utf8');
    expect(ci).toContain('run: node scripts/verify-local-media-expiry.mjs');
  });
});
