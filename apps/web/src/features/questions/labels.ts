export function alternativeLetter(index: number) {
  return String.fromCharCode(65 + index)
}

export function topicLabel(topic: { code: string | null; name: string }) {
  const name = topic.code ? `${topic.code} · ${topic.name}` : topic.name
  return name
}
