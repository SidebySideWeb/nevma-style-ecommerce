import { test, expect } from '@playwright/test';

/**
 * Smoke a11y behaviour against a static fixture page (no Astro server required).
 * Full flow is covered by unit tests + preview manual checks.
 */
test.describe('preorder dialog patterns', () => {
  test('dialog open/close and Esc', async ({ page }) => {
    await page.setContent(`
      <button data-preorder-open>Preorder</button>
      <dialog data-preorder-dialog>
        <div data-preorder-panel>
          <button data-preorder-close>Close</button>
          <form data-preorder-form>
            <button type="button" class="s-chip" data-size="M" data-variant="v1">M</button>
            <input data-preorder-size name="size" />
            <button type="submit">Preorder</button>
          </form>
        </div>
      </dialog>
      <script type="module">
        const dialog = document.querySelector('[data-preorder-dialog]');
        const openBtn = document.querySelector('[data-preorder-open]');
        openBtn.addEventListener('click', () => dialog.showModal());
        dialog.querySelector('[data-preorder-close]').addEventListener('click', () => dialog.close());
        dialog.addEventListener('cancel', (e) => { e.preventDefault(); dialog.close(); });
      </script>
    `);

    await page.locator('[data-preorder-open]').click();
    await expect(page.locator('[data-preorder-dialog]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-preorder-dialog]')).toBeHidden();
  });

  test('mobile viewport sheet width', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setContent(`
      <style>
        .s-preorder { border:0; padding:0; }
        @media (max-width: 599px) {
          .s-preorder { width: 100%; height: 100%; }
          .s-preorder__panel { width: 100%; height: 100%; border-radius: 0; }
        }
      </style>
      <dialog class="s-preorder" open>
        <div class="s-preorder__panel" style="background:#ece7de">panel</div>
      </dialog>
    `);
    const box = await page.locator('.s-preorder__panel').boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(380);
  });
});
