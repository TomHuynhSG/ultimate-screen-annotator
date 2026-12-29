// The emoji offered in the screenshot editor. Any other can be typed or pasted there.
export const EMOJI = [
  ['Feedback', '👍 👎 👏 🙌 💪 🙏 👌 ✌️ 🤝 👀 ✅ ❌ ⚠️ ❓ ❗ 💯 ⭐ 🏆 🎯 🎉'],
  ['Pointing', '👆 👇 👈 👉 ☝️ ⬆️ ⬇️ ⬅️ ➡️ 📌 📍 🔍 🚩 🔴 🟢 🟡 🔵 🚫 🛑 ⏸️'],
  ['Faces', '😀 😄 😂 🤣 😊 😍 😎 🤔 😮 😱 😅 😉 😢 😭 😡 😴 🤯 🥳 🤓 🙈'],
  ['Things', '💡 🔥 ❤️ 🚀 📚 📝 ✏️ 💻 🧠 🔒 🔑 🐛 🔧 ⏰ 📅 📈 📉 💬 ☕ 🎓'],
].map(([name, list]) => ({ name, list: list.split(' ') }));

export const DEFAULT_EMOJI = '👍';

const ONE = /\p{Emoji_Presentation}|\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3/u;

/** The last emoji in some text, or null. Several code points can make up one emoji. */
export function emojiIn(text) {
  if (typeof text !== 'string') return null;
  const parts = [...new Intl.Segmenter().segment(text.slice(-200))].map((s) => s.segment);
  return parts.findLast((s) => ONE.test(s) && s.length <= 40) ?? null;
}
