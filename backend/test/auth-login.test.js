const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { once } = require("node:events");
const { test } = require("node:test");
const { app } = require("../server");
const User = require("../models/User");

test("wrong password increments failed attempts and returns 401", async (t) => {
  const originalFindOne = User.findOne;
  const originalFindOneAndUpdate = User.findOneAndUpdate;
  const originalUpdateOne = User.updateOne;
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync("correct-password", salt, 64);
  const userId = { toString: () => "test-user-id" };
  let update;

  User.findOne = () => ({
    select: async () => ({
      _id: userId,
      loginLocked: false,
      passwordSalt: salt.toString("hex"),
      passwordHash: hash.toString("hex"),
    }),
  });
  User.findOneAndUpdate = (filter, updateDocument, options) => {
    update = { filter, updateDocument, options };
    return {
      select: async () => ({ failedLoginAttempts: 1, loginLocked: false }),
    };
  };
  User.updateOne = async () => ({ matchedCount: 1 });

  const server = app.listen(0);
  await once(server, "listening");
  t.after(async () => {
    User.findOne = originalFindOne;
    User.findOneAndUpdate = originalFindOneAndUpdate;
    User.updateOne = originalUpdateOne;
    server.close();
    await once(server, "close");
  });

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "persona@ejemplo.com", password: "wrong-password" }),
  });
  const body = await response.json();

  assert.equal(response.status, 401);
  assert.equal(body.message, "Vuelve a intentarlo. Te quedan 2 intentos.");
  assert.equal(update.updateDocument.$inc.failedLoginAttempts, 1);
  assert.equal(update.options.new, true);
});
