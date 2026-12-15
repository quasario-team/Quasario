import { test as setup } from "@playwright/test";
import {
  ADMIN_LOGIN,
  ADMIN_PASSWORD,
  DEMO_PASSWORD,
  signIn,
  stateFile,
} from "./helpers";

// Each account signs in once; the tests reuse the saved browser state.
const accounts = [
  ["sara", "demo_sara", DEMO_PASSWORD],
  ["ali", "demo_ali", DEMO_PASSWORD],
  ["admin", ADMIN_LOGIN, ADMIN_PASSWORD],
];

for (const [name, login, password] of accounts) {
  setup(`sign in as ${name}`, async ({ page }) => {
    await signIn(page, login, password);
    await page.context().storageState({ path: stateFile(name) });
  });
}
