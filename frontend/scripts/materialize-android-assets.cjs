const fs = require("node:fs");
const path = require("node:path");

const assetsRoot = path.resolve(__dirname, "../android/app/src/main/assets/public");

function materialize(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      materialize(filePath);
      continue;
    }

    const contents = fs.readFileSync(filePath);
    const temporaryPath = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(temporaryPath, contents);
    fs.unlinkSync(filePath);
    fs.renameSync(temporaryPath, filePath);
  }
}

if (fs.existsSync(assetsRoot)) materialize(assetsRoot);
