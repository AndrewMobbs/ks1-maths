/**
 * The pictures stories are drawn with. Every noun a money question or word problem uses comes
 * from here with its picture, so a story never mentions something that cannot be shown.
 */

/** Things for sale, for "A yo-yo costs 26p". */
export const SHOP: { name: string; icon: string }[] = [
  { name: "a pencil", icon: "✏️" },
  { name: "a ruler", icon: "📏" },
  { name: "an apple", icon: "🍎" },
  { name: "a banana", icon: "🍌" },
  { name: "a book", icon: "📕" },
  { name: "a notebook", icon: "📓" },
  { name: "a toy car", icon: "🚗" },
  { name: "a yo-yo", icon: "🪀" },
  { name: "a lolly", icon: "🍭" },
  { name: "a teddy", icon: "🧸" },
  { name: "a cupcake", icon: "🧁" },
];

/** A child in a story, drawn as a girl or a boy. */
export const CHILD = { she: "👧", he: "👦", any: "🧒" } as const;
