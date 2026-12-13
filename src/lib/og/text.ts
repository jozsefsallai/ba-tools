export function boundedText(text: string, length: number) {
  const clean = text.replace(/\s+/g, " ").trim();
  const characters = Array.from(clean);

  if (characters.length <= length) {
    return clean;
  }

  return `${characters.slice(0, length - 1).join("")}…`;
}

export function isJapaneseText(text: string) {
  return /[\u3000-\u9fff\uff00-\uffef]/.test(text);
}
