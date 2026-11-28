const { parentPort } = require("node:worker_threads");
const bcrypt = require("bcryptjs");

parentPort.on("message", ([id, password, hash]) => {
  parentPort.postMessage([id, bcrypt.compareSync(password, hash)]);
});
