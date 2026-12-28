const MAX_LENGTH = 30;
/** The device cuts names to what fits in its list. */
const SCREEN_LENGTH = 19;

/** The device screen only draws plain ASCII, and its parser has no escapes. */
export function toDeviceName(name: string) {
  const plain = name
    .normalize("NFD")
    .replace(/[^\x20-\x7e]|["\\]/g, "")
    .replace(/ +/g, " ")
    .trim()
    .slice(0, MAX_LENGTH)
    .trim();

  return plain || "Projeto";
}

/** Whether the device already shows `name` as `shown`, cut to its screen. */
export function isShownAs(name: string, shown: string) {
  const deviceName = toDeviceName(name);

  return (
    shown === deviceName || shown === deviceName.slice(0, SCREEN_LENGTH).trim()
  );
}
