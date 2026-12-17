// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { installWindowFileDrops } from "../../src/renderer/window-file-drops";

function pasteInto(
  target: HTMLElement,
  data: { readonly files: File[]; readonly text: string },
) {
  const event = new Event("paste", {
    bubbles: true,
    cancelable: true,
  }) as ClipboardEvent;
  Object.defineProperty(event, "clipboardData", {
    value: {
      files: data.files,
      getData: (type: string) => (type === "text/plain" ? data.text : ""),
    },
  });
  target.dispatchEvent(event);
  return event;
}

function harness(blocked = false) {
  document.body.innerHTML = "";
  const terminalInput = document.createElement("textarea");
  terminalInput.className = "pane-ime-input";
  const otherField = document.createElement("textarea");
  document.body.append(terminalInput, otherField);
  const inject = vi.fn();
  const surfacePaste = vi.fn();
  terminalInput.addEventListener("paste", surfacePaste);
  const remove = installWindowFileDrops(
    document,
    () => blocked,
    inject,
    (files) => files.map((file) => `'${file.name}'`).join(" "),
    {
      over: vi.fn(),
      clear: vi.fn(),
      drop: vi.fn(),
      dispose: vi.fn(),
    } as unknown as Parameters<typeof installWindowFileDrops>[4],
  );
  return { terminalInput, otherField, inject, surfacePaste, remove };
}

const screenshot = new File(["png"], "screenshot.png", { type: "image/png" });

it("pastes copied files into a terminal as their paths, as a drop does", () => {
  const { terminalInput, inject, surfacePaste, remove } = harness();
  const event = pasteInto(terminalInput, { files: [screenshot], text: "" });
  expect(inject).toHaveBeenCalledExactlyOnceWith("'screenshot.png'");
  expect(event.defaultPrevented).toBe(true);
  expect(surfacePaste).not.toHaveBeenCalled();
  remove();
});

it("leaves text pastes and other fields to their own handlers", () => {
  const { terminalInput, otherField, inject, surfacePaste, remove } = harness();
  pasteInto(terminalInput, { files: [screenshot], text: "notes" });
  expect(surfacePaste).toHaveBeenCalledOnce();
  pasteInto(otherField, { files: [screenshot], text: "" });
  expect(inject).not.toHaveBeenCalled();
  remove();
});

it("inserts nothing while the window is blocked", () => {
  const { terminalInput, inject, surfacePaste, remove } = harness(true);
  const event = pasteInto(terminalInput, { files: [screenshot], text: "" });
  expect(inject).not.toHaveBeenCalled();
  expect(event.defaultPrevented).toBe(true);
  expect(surfacePaste).not.toHaveBeenCalled();
  remove();
});
