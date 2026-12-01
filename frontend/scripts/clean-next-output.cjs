const fs = require("node:fs");
const path = require("node:path");

const nextOutput = path.resolve(__dirname, "../.next");

fs.rmSync(nextOutput, { recursive: true, force: true });
