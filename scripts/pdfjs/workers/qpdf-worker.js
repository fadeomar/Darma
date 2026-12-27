// Runs one qpdf command, then the page ends this worker. That also clears the
// password from memory.
const lines = [];
// This build of qpdf writes to the console and ignores other settings. One of its
// answers includes the password, so the console is replaced before qpdf loads.
for (const name of ["log", "info", "warn", "error", "debug"]) self.console[name] = (...parts) => lines.push(parts.join(" "));
importScripts("./qpdf.js");

self.onmessage = async ({ data: { input, args } }) => {
  try {
    const qpdf = await Module({
      locateFile: (name) => new URL(name, self.location.href).toString(),
      noInitialRun: true,
    });
    qpdf.FS.writeFile("/input.pdf", input);
    let code;
    try {
      code = qpdf.callMain(args) ?? 0;
    } catch (error) {
      code = typeof error?.status === "number" ? error.status : 2;
    }
    let output = null;
    try {
      output = qpdf.FS.readFile("/output.pdf");
    } catch {
      // Commands that only answer a question write no file.
    }
    self.postMessage({ code, lines, output }, output ? [output.buffer] : []);
  } catch {
    self.postMessage({ failed: true });
  }
};
