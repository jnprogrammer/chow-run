// Prints the screenshot tour (tour/*.jpg) into the CI log as base64 chunks, so it can be
// reviewed with read-only access to the job log. Format: "TOUR <file> <index> <chunk>".
import { readdir, readFile } from "node:fs/promises";

const files = (await readdir("tour").catch(() => [])).filter((f) => f.endsWith(".jpg")).sort();
for (const f of files) {
  const b64 = (await readFile(`tour/${f}`)).toString("base64");
  for (let i = 0, n = 0; i < b64.length; i += 8000, n++) console.log(`TOUR ${f} ${n} ${b64.slice(i, i + 8000)}`);
}
console.log(`TOUR-DONE ${files.length}`);
