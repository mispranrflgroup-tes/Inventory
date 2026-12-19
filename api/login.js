
const crypto = require("crypto");
const admin = require("firebase-admin");

function getAdminApp() {
  if (admin.apps.length) return admin.app();

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT is missing");

  let serviceAccount;
  try {
    serviceAccount = JSON.parse(raw);
  } catch (_) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT must contain valid JSON");
  }

  if (serviceAccount.private_key) {
    serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
  }

  const projectId = process.env.FIREBASE_PROJECT_ID || serviceAccount.project_id;
  const databaseURL = process.env.FIREBASE_DATABASE_URL;
  if (!projectId || !databaseURL) {
    throw new Error("Firebase configuration is missing");
  }

  return admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL
  });
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function verifyPassword(record, password) {
  const pw = String(password).trim();

  if (record.passwordHash && record.passwordSalt) {
    const hash = crypto.createHash("sha256")
      .update(String(record.passwordSalt) + ":" + pw, "utf8")
      .digest("hex");
    return safeEqual(hash, record.passwordHash);
  }

  if (record.password !== undefined && record.password !== null) {
    return safeEqual(String(record.password).trim(), pw);
  }

  return false;
}

function makePublicUser(record, username) {
  const user = {
    ...record,
    username: String(record.username || username).trim()
  };
  delete user.password;
  delete user.passwordHash;
  delete user.passwordSalt;
  return user;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const body = typeof req.body === "string"
      ? JSON.parse(req.body)
      : (req.body || {});

    const username = String(body.username || "").trim();
    const password = String(body.password || "").trim();

    if (!username || !password || username.length > 100 || password.length > 200) {
      return res.status(400).json({ error: "Username এবং Password দিন!" });
    }

    const app = getAdminApp();
    const db = admin.database(app);
    const snapshot = await db.ref("users").once("value");
    const users = snapshot.val() || {};

    const keys = Object.keys(users);
    const key = keys.find(k =>
      k.toLowerCase() === username.toLowerCase()
    ) || keys.find(k =>
      String((users[k] || {}).username || "").toLowerCase() === username.toLowerCase()
    );

    if (!key || !users[key] || !verifyPassword(users[key], password)) {
      return res.status(401).json({ error: "ভুল Username অথবা Password!" });
    }

    const record = users[key];
    const canonicalUsername = String(record.username || key).trim();
    const role = String(record.role || "staff").trim();

    if ((!record.passwordHash || !record.passwordSalt) && record.password != null) {
      const salt = crypto.randomBytes(16).toString("hex");
      const hash = crypto.createHash("sha256")
        .update(salt + ":" + password, "utf8")
        .digest("hex");

      await db.ref("users/" + key).update({
        passwordHash: hash,
        passwordSalt: salt,
        password: null
      });
    }

    const uid = "inventory_" + crypto.createHash("sha256")
      .update(canonicalUsername.toLowerCase())
      .digest("hex").slice(0, 32);

    const customToken = await admin.auth(app).createCustomToken(uid, {
      username: canonicalUsername,
      role
    });

    return res.status(200).json({
      customToken,
      user: makePublicUser(record, canonicalUsername)
    });

  } catch (error) {
    console.error("Inventory login API error:", error && error.message);
    return res.status(500).json({
      error: "Server configuration error. Vercel Environment Variables যাচাই করুন।"
    });
  }
};
