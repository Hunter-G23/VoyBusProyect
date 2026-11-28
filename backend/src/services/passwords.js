const { randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");
const { Worker } = require("node:worker_threads");
const path = require("node:path");

const derive = promisify(scrypt);
const params = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 ** 2 };
const prefix = `scrypt$${params.N}$${params.r}$${params.p}$`;
const scryptFormat = /^scrypt\$32768\$8\$1\$([a-f0-9]{32})\$([a-f0-9]{64})$/;
const isLegacy = (hash) => /^\$2[aby]\$\d\d\$[./A-Za-z0-9]{53}$/.test(hash);
const dummyHash = prefix + "00".repeat(16) + "$" + "00".repeat(32);

let worker;
let nextId = 0;
const pending = new Map();
function legacyMatches(password, hash) {
  if (!worker) {
    const instance = new Worker(path.join(__dirname, "password-bcrypt-worker.js"));
    worker = instance;
    instance.on("message", ([id, matches]) => {
      const job = pending.get(id);
      pending.delete(id);
      if (!pending.size) instance.unref();
      job.resolve(matches);
    });
    function failPending(error) {
      if (worker !== instance) return;
      worker = undefined;
      for (const { reject } of pending.values()) reject(error);
      pending.clear();
    }
    instance.on("error", failPending);
    instance.on("exit", (code) => failPending(new Error(`bcrypt worker: ${code}`)));
  }
  const id = nextId++;
  worker.ref();
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker.postMessage([id, password, hash]);
  });
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, 32, params);
  return `${prefix}${salt.toString("hex")}$${key.toString("hex")}`;
}

async function verifyPassword(password, hash = dummyHash) {
  if (isLegacy(hash)) return legacyMatches(password, hash);
  const match = scryptFormat.exec(hash);
  const [, salt, key] = match ?? scryptFormat.exec(dummyHash);
  const actual = await derive(password, Buffer.from(salt, "hex"), 32, params);
  const valid = timingSafeEqual(actual, Buffer.from(key, "hex"));
  return valid && !!match && hash !== dummyHash;
}

module.exports = { hashPassword, verifyPassword, isLegacy };
