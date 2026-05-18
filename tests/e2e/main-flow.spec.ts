import { test, expect } from '@playwright/test';
import { launchApp } from './_helpers';

test('主流程冒烟：新建账户 → 录流水 → 设目标 → Dashboard 状态徽章绿', async () => {
  const { app, page, cleanup } = await launchApp();
  try {
    // 1. Accounts → new account
    await page.locator('.sidebar__link', { hasText: 'Accounts' }).click();
    await page.getByRole('button', { name: '新增账户' }).click();
    await page.getByLabel('账户名称').fill('招商银行卡');
    await page.getByLabel('资产类别').selectOption({ label: '现金 · 资产' });
    await page.getByLabel('初始余额（¥）').fill('500000');
    await page.getByRole('button', { name: '保存' }).click();
    await expect(page.locator('table.table tr', { hasText: '招商银行卡' })).toBeVisible();

    // 2. Transactions → new income
    await page.locator('.sidebar__link', { hasText: 'Transactions' }).click();
    await page.getByRole('button', { name: '新增流水' }).click();
    await page.getByRole('button', { name: '收入' }).click();
    await page.getByLabel('金额（¥）').fill('5000');
    await page.getByLabel('账户').selectOption({ label: /招商银行卡/ });
    await page.getByRole('button', { name: '保存' }).click();
    await expect(page.locator('table.table tr', { hasText: '收入' }).first()).toBeVisible();

    // 3. Goals → new goal
    await page.locator('.sidebar__link', { hasText: 'Goals' }).click();
    await page.getByRole('button', { name: '设置目标' }).click();
    await page.getByLabel('起始净资产（¥）').fill('500000');
    await page.getByLabel('目标净资产（¥）').fill('1000000');
    await page.getByLabel('起始日期').fill('2025-01-01');
    await page.getByLabel('目标日期').fill('2028-12-31');
    await page.getByRole('button', { name: '保存' }).click();
    await expect(page.locator('text=目标净资产').first()).toBeVisible();

    // 4. Dashboard → status banner no longer "尚未设置目标"
    await page.locator('.sidebar__link', { hasText: 'Dashboard' }).click();
    await expect(page.locator('.status-banner')).not.toHaveText(/尚未设置目标/);
  } finally {
    await app.close();
    cleanup();
  }
});

test('CSV 导出入口可见', async () => {
  // CSV export needs OS dir-picker dialog — hard to stub stably in e2e.
  // Integration tests (`tests/integration/repo/csv.test.ts`) cover the real export.
  // Here we only check the entry point is present.
  const { app, page, cleanup } = await launchApp();
  try {
    await page.locator('.sidebar__link', { hasText: 'Settings' }).click();
    await expect(page.getByRole('button', { name: '导出 CSV' })).toBeVisible();
  } finally {
    await app.close();
    cleanup();
  }
});
