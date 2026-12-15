import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("manifest uses MV3 and only the reviewed minimum permissions", async () => {
  const source = await readFile(new URL("../src/manifest.json", import.meta.url), "utf8");
  const manifest = JSON.parse(source.replace("$VERSION", "1.0.0")) as Record<string, unknown>;

  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ["activeTab", "scripting", "storage"]);
  assert.equal("host_permissions" in manifest, false);
  assert.equal("content_scripts" in manifest, false);
  assert.equal("web_accessible_resources" in manifest, false);
  assert.deepEqual(manifest.commands, {
    _execute_action: { suggested_key: { default: "Alt+M" } },
  });
  assert.deepEqual(manifest.options_ui, {
    page: "options.html",
    open_in_tab: true,
  });
});

test("action and extension icons are real PNGs at each declared size", async () => {
  const manifest = JSON.parse(await readFile(new URL("../src/manifest.json", import.meta.url), "utf8"));
  assert.equal("default_popup" in manifest.action, false);
  for (const size of [16, 20, 24, 32, 48]) assert.ok(manifest.action.default_icon[size]);
  for (const size of [16, 32, 48, 128]) assert.ok(manifest.icons[size]);
  for (const icons of [manifest.icons, manifest.action.default_icon]) {
    for (const [size, file] of Object.entries(icons)) {
      const png = await readFile(new URL(`../src/${file}`, import.meta.url));
      assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
      assert.equal(png.readUInt32BE(16), Number(size));
      assert.equal(png.readUInt32BE(20), Number(size));
    }
  }
});

test("both store listings and the options page have complete translations", async () => {
  const html = await readFile(new URL("../src/options/options.html", import.meta.url), "utf8");
  const labels = Array.from(html.matchAll(/data-(?:label|title|text)="(\w+)"/g), (match) => match[1]!);
  const messages = await Promise.all(["en", "zh_CN"].map(async (lang) => {
    const data = JSON.parse(await readFile(new URL(`../src/_locales/${lang}/messages.json`, import.meta.url), "utf8"));
    for (const key of labels) assert.ok(data[key]?.message, key);
    assert.ok(data.extensionDescription.message.length <= 132);
    assert.ok(data.extensionName.message.length <= 75);
    return Object.keys(data).sort();
  }));
  assert.deepEqual(messages[0], messages[1]);
});
