export type TranslateParams = Record<string, string | number>;

// {name} のようなプレースホルダーを置き換える。
// キーが無ければ、キー名をそのまま返す(画面が壊れないように)
export function translateWith(
  messages: Record<string, string>,
  key: string,
  params?: TranslateParams,
): string {
  let text = messages[key] ?? key;

  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }

  return text;
}