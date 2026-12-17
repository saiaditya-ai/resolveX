const { createAdminSeed } = require("../services/authService");

describe("Admin bootstrap credentials", () => {
  test("refuses example credentials before connecting to the database", async () => {
    await expect(createAdminSeed({
      ADMIN_NAME: "CHANGE_ME_ADMIN_NAME",
      ADMIN_EMAIL: "CHANGE_ME_UNIQUE_ADMIN_EMAIL",
      ADMIN_PASSWORD: "CHANGE_ME_UNIQUE_ADMIN_PASSWORD_16_TO_72_BYTES",
    })).rejects.toThrow("Set ADMIN_NAME");
  });
});
