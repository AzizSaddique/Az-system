import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { githubProjectSyncService } from '../services/githubProjectSyncService.js';
import { projectStore } from '../services/projectStore.js';

async function main() {
  const forceRegenerateAi = process.argv.includes('--force-ai');
  const reposArg = process.argv.find((arg) => arg.startsWith('--repos='));
  const repos = reposArg
    ? reposArg
        .slice('--repos='.length)
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean)
    : undefined;

  console.log('====================================================');
  console.log('🔄 Portfolio GitHub Repository & Thumbnail Sync');
  console.log(`   forceRegenerateAi: ${forceRegenerateAi}`);
  if (repos && repos.length > 0) {
    console.log(`   repos filter:      ${repos.join(', ')}`);
  }
  console.log('====================================================');

  await connectDatabase();
  await projectStore.ensureSeeded();

  const summary = await githubProjectSyncService.syncAllRepositories({
    forceRegenerateAi,
    repos,
  });

  console.log('\n--- Sync Summary ---');
  console.log(`Discovered:     ${summary.totalDiscovered}`);
  console.log(`Processed:      ${summary.processed}`);
  console.log(`Repo Visuals:   ${summary.repoVisuals}`);
  console.log(`AI Generated:   ${summary.aiGenerated}`);
  console.log(`Fallback SVG:   ${summary.fallbackGenerated}`);
  console.log(`Reused:         ${summary.reused}`);
  console.log(`Manual Locked:  ${summary.skippedManual}`);
  console.log(`Errors:         ${summary.errors.length}`);

  if (summary.outcomes.length > 0) {
    console.log('\n--- Project Thumbnails ---');
    for (const item of summary.outcomes) {
      console.log(`  • ${item.slug.padEnd(36)} [${item.source.padEnd(15)}] (${item.action})`);
    }
  }

  if (summary.errors.length > 0) {
    console.error('\n--- Errors ---');
    for (const err of summary.errors) {
      console.error(`  ✗ ${err.repo}: ${err.message}`);
    }
  }

  await disconnectDatabase();
}

main().catch((err) => {
  console.error('Fatal error during project sync:', err);
  process.exit(1);
});
