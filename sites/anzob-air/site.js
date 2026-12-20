const status = document.querySelector("#assistant-status");
const base = new URL("./", import.meta.url).href;
try {
  const { boot } = await import("./runtime/index.js");
  await boot("#agent-app", { originUrl: base, sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", base).href });
  status.textContent = "Add your AI provider key in the model settings to chat here.";
} catch (error) {
  status.textContent = "The assistant could not load. The rules on this page do not need it.";
  console.error("Assistant startup failed", error);
}
