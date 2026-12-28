const MAX_LENGTH = 30;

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
