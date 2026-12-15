import { test as setup } from "@playwright/test";

import { ADMIN_STATE, adminCredentials, login } from "./support/fixtures";




/** One login for the whole run: the login form is rate-limited, like every public form. */
setup("log in as the platform admin", async ({ page }) => {
  const { email, password } = adminCredentials();
  await login(page, email, password);
  await page.context().storageState({ path: ADMIN_STATE });
});
