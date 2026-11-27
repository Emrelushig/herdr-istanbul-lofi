import { appHome, exec, readTextFile, writeTextFile } from "herdr";

const LEASE_MS = 12000;

export class Rain {
  enabled = false;
  failed = false;
  running = false;
  lease = null;
  pending = Promise.resolve();

  toggle(cx) {
    if (this.enabled) {
      this.stop();
      return;
    }
    if (this.running) return;
    this.enabled = true;
    this.failed = false;
    this.running = true;
    cx.spawn(async task => {
      const path = appHome() + "/data/istanbul-lofi/rain.lease";
      const token = Date.now().toString(36) + Math.random().toString(36).slice(2);
      try {
        this.lease = { path, token, value: await readTextFile(path) };
        while (this.enabled) {
          await this.writeLease();
          if (!this.enabled) break;
          const result = await exec("powershell.exe", [
            "-NoLogo", "-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden",
            "-File", "mods/istanbul-lofi/rain.ps1", "-Token", token,
          ], { cwd: appHome(), timeout: 580000 });
          if (result.code !== 0 && this.enabled) {
            throw new Error(result.stderr.trim() || "Rain player exited");
          }
        }
      } catch (error) {
        this.failed = this.enabled;
        if (this.failed) console.warn(String(error));
      } finally {
        await this.stop();
        this.lease = null;
        this.running = false;
        task.notify();
      }
    });
  }

  writeLease() {
    const lease = this.lease;
    if (!lease) return Promise.resolve();
    this.pending = this.pending.catch(() => {}).then(async () => {
      const value = this.enabled ? lease.token + " " + (Date.now() + LEASE_MS) : "";
      if (value === lease.value || (!this.enabled && !lease.value?.startsWith(lease.token + " "))) return;
      await writeTextFile(lease.path, value, lease.value);
      lease.value = value;
    });
    return this.pending;
  }

  renew() {
    this.writeLease().catch(() => { this.stop(); });
  }

  async stop() {
    this.enabled = false;
    // The lease also expires if Herdr shuts down before this write lands.
    await this.writeLease().catch(() => {});
  }
}
