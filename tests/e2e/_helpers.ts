import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import path from 'node:path';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

export async function launchApp(): Promise<{
  app: ElectronApplication;
  page: Page;
  cleanup: () => void;
}> {
  const userData = mkdtempSync(path.join(tmpdir(), 'pf-e2e-'));
  // Explicitly clear ELECTRON_RENDERER_URL so main loads built renderer via file://
  const env = { ...process.env };
  delete env.ELECTRON_RENDERER_URL;
  const app = await electron.launch({
    args: [path.join(process.cwd(), 'out/main/index.js'), `--user-data-dir=${userData}`],
    env,
  });
  const page = await app.firstWindow();
  await page.waitForLoadState('domcontentloaded');
  return {
    app,
    page,
    cleanup: (): void => {
      try {
        rmSync(userData, { recursive: true, force: true });
      } catch {
        // ignore cleanup errors
      }
    },
  };
}
