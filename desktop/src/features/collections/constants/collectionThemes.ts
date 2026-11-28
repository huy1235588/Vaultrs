import type { CardAspectPreset } from "../types";

export interface CollectionGradientPreset {
    id: string;
    label: string;
    css: string;
    swatchCss: string;
}

/** 8 curated minimalist dark-mode gradient backdrops. */
export const COLLECTION_GRADIENTS: CollectionGradientPreset[] = [
    {
        id: "ember",
        label: "Warm Ember",
        css: "linear-gradient(135deg, oklch(0.32 0.11 38) 0%, oklch(0.20 0.05 26) 55%, oklch(0.14 0.02 20) 100%)",
        swatchCss: "linear-gradient(135deg, oklch(0.55 0.16 38), oklch(0.26 0.07 24))",
    },
    {
        id: "crimson",
        label: "Cinema Crimson",
        css: "linear-gradient(135deg, oklch(0.31 0.12 16) 0%, oklch(0.19 0.06 355) 55%, oklch(0.13 0.02 340) 100%)",
        swatchCss: "linear-gradient(135deg, oklch(0.52 0.17 16), oklch(0.25 0.08 350))",
    },
    {
        id: "midnight",
        label: "Midnight Indigo",
        css: "linear-gradient(135deg, oklch(0.30 0.10 264) 0%, oklch(0.20 0.06 248) 55%, oklch(0.14 0.02 240) 100%)",
        swatchCss: "linear-gradient(135deg, oklch(0.52 0.16 264), oklch(0.24 0.08 245))",
    },
    {
        id: "ocean",
        label: "Deep Ocean",
        css: "linear-gradient(135deg, oklch(0.31 0.09 212) 0%, oklch(0.20 0.05 224) 55%, oklch(0.14 0.02 232) 100%)",
        swatchCss: "linear-gradient(135deg, oklch(0.54 0.14 212), oklch(0.24 0.06 226))",
    },
    {
        id: "emerald",
        label: "Forest Slate",
        css: "linear-gradient(135deg, oklch(0.30 0.09 162) 0%, oklch(0.20 0.05 172) 55%, oklch(0.14 0.02 180) 100%)",
        swatchCss: "linear-gradient(135deg, oklch(0.52 0.14 162), oklch(0.24 0.06 175))",
    },
    {
        id: "amethyst",
        label: "Velvet Plum",
        css: "linear-gradient(135deg, oklch(0.30 0.11 304) 0%, oklch(0.20 0.06 290) 55%, oklch(0.14 0.02 280) 100%)",
        swatchCss: "linear-gradient(135deg, oklch(0.53 0.16 304), oklch(0.24 0.08 286))",
    },
    {
        id: "gold",
        label: "Warm Bronze",
        css: "linear-gradient(135deg, oklch(0.33 0.09 76) 0%, oklch(0.22 0.05 62) 55%, oklch(0.15 0.02 48) 100%)",
        swatchCss: "linear-gradient(135deg, oklch(0.58 0.14 76), oklch(0.26 0.06 58))",
    },
    {
        id: "obsidian",
        label: "Carbon Graphite",
        css: "linear-gradient(135deg, oklch(0.29 0.015 260) 0%, oklch(0.21 0.01 255) 55%, oklch(0.14 0.005 250) 100%)",
        swatchCss: "linear-gradient(135deg, oklch(0.46 0.02 260), oklch(0.22 0.01 250))",
    },
];

export function getGradientById(
    id: string | null | undefined,
): CollectionGradientPreset | undefined {
    if (!id) return undefined;
    return COLLECTION_GRADIENTS.find((g) => g.id === id);
}

/**
 * Resolve a collection's gradient CSS by preset ID, or deterministically
 * map a seed string (collection name) onto one of the 8 minimalist dark gradients.
 */
export function resolveCollectionGradient(
    gradientId: string | null | undefined,
    fallbackSeed: string,
): string {
    const matched = getGradientById(gradientId);
    if (matched) return matched.css;

    let hash = 0;
    const seed = fallbackSeed || "Untitled";
    for (let i = 0; i < seed.length; i++) {
        hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
    }
    const index = Math.abs(hash) % COLLECTION_GRADIENTS.length;
    return COLLECTION_GRADIENTS[index].css;
}

export interface CollectionQuickPreset {
    label: string;
    icon: string;
    gradientId: string;
    viewMode: "GRID" | "TABLE";
    aspectPreset: CardAspectPreset;
}

export const COLLECTION_QUICK_PRESETS: CollectionQuickPreset[] = [
    {
        label: "Films",
        icon: "🎬",
        gradientId: "crimson",
        viewMode: "GRID",
        aspectPreset: "poster",
    },
    {
        label: "Reading List",
        icon: "📚",
        gradientId: "gold",
        viewMode: "GRID",
        aspectPreset: "poster",
    },
    {
        label: "Game Library",
        icon: "🎮",
        gradientId: "amethyst",
        viewMode: "GRID",
        aspectPreset: "video",
    },
    {
        label: "Notes",
        icon: "📝",
        gradientId: "ocean",
        viewMode: "TABLE",
        aspectPreset: "poster",
    },
];

export type EmojiCategoryId =
    | "popular"
    | "media"
    | "knowledge"
    | "work"
    | "lifestyle";

export interface EmojiEntry {
    emoji: string;
    name: string;
    keywords: string[];
    category: EmojiCategoryId;
}

export const EMOJI_CATEGORIES: { id: EmojiCategoryId; label: string }[] = [
    { id: "popular", label: "Popular" },
    { id: "media", label: "Media" },
    { id: "knowledge", label: "Docs" },
    { id: "work", label: "Work" },
    { id: "lifestyle", label: "Life" },
];

export const EMOJI_ITEMS: EmojiEntry[] = [
    // Popular
    { emoji: "📁", name: "folder", keywords: ["directory", "collection", "default"], category: "popular" },
    { emoji: "🎬", name: "clapper board", keywords: ["film", "movie", "cinema", "video"], category: "popular" },
    { emoji: "📚", name: "books", keywords: ["reading", "library", "novel", "study"], category: "popular" },
    { emoji: "🎮", name: "video game", keywords: ["game", "controller", "gaming"], category: "popular" },
    { emoji: "🎵", name: "musical note", keywords: ["music", "album", "audio", "song"], category: "popular" },
    { emoji: "📝", name: "memo", keywords: ["notes", "writing", "journal", "text"], category: "popular" },
    { emoji: "🔖", name: "bookmark", keywords: ["links", "saved", "web", "read later"], category: "popular" },
    { emoji: "📷", name: "camera", keywords: ["photo", "photography", "gallery"], category: "popular" },
    { emoji: "💻", name: "laptop", keywords: ["code", "tech", "software", "computer"], category: "popular" },
    { emoji: "⭐", name: "star", keywords: ["favorite", "top", "rating"], category: "popular" },
    { emoji: "🔥", name: "fire", keywords: ["hot", "trending", "wishlist"], category: "popular" },
    { emoji: "💎", name: "gem", keywords: ["rare", "archive", "favorite"], category: "popular" },
    { emoji: "❤️", name: "heart", keywords: ["love", "favorites", "liked"], category: "popular" },
    { emoji: "✨", name: "sparkles", keywords: ["inspiration", "ideas", "magic"], category: "popular" },

    // Media & Art
    { emoji: "🎨", name: "palette", keywords: ["art", "design", "paint", "draw"], category: "media" },
    { emoji: "📺", name: "television", keywords: ["tv", "series", "show", "anime"], category: "media" },
    { emoji: "🎧", name: "headphones", keywords: ["podcast", "audio", "music"], category: "media" },
    { emoji: "🎭", name: "performing arts", keywords: ["drama", "theater", "anime"], category: "media" },
    { emoji: "🖼️", name: "framed picture", keywords: ["wallpaper", "poster", "art"], category: "media" },
    { emoji: "🎞️", name: "film frames", keywords: ["cinema", "reel", "movie"], category: "media" },
    { emoji: "🎤", name: "microphone", keywords: ["voice", "podcast", "karaoke"], category: "media" },
    { emoji: "🎹", name: "musical keyboard", keywords: ["piano", "synth", "soundtrack"], category: "media" },
    { emoji: "📻", name: "radio", keywords: ["broadcast", "music", "retro"], category: "media" },
    { emoji: "🕹️", name: "joystick", keywords: ["arcade", "retro", "game"], category: "media" },
    { emoji: "💿", name: "optical disk", keywords: ["cd", "album", "disc"], category: "media" },
    { emoji: "📽️", name: "film projector", keywords: ["movie", "screening", "cinema"], category: "media" },
    { emoji: "📸", name: "camera flash", keywords: ["snapshot", "photos"], category: "media" },
    { emoji: "🎻", name: "violin", keywords: ["classical", "instrument", "music"], category: "media" },

    // Docs & Study
    { emoji: "🗂️", name: "card index dividers", keywords: ["archive", "index", "files"], category: "knowledge" },
    { emoji: "📖", name: "open book", keywords: ["manga", "comic", "read", "story"], category: "knowledge" },
    { emoji: "🧠", name: "brain", keywords: ["knowledge", "second brain", "ideas"], category: "knowledge" },
    { emoji: "💡", name: "light bulb", keywords: ["idea", "insight", "tip"], category: "knowledge" },
    { emoji: "📰", name: "newspaper", keywords: ["article", "news", "blog"], category: "knowledge" },
    { emoji: "🎓", name: "graduation cap", keywords: ["course", "learning", "study"], category: "knowledge" },
    { emoji: "🔬", name: "microscope", keywords: ["science", "research", "lab"], category: "knowledge" },
    { emoji: "📐", name: "triangular ruler", keywords: ["math", "architecture", "geometry"], category: "knowledge" },
    { emoji: "📓", name: "notebook", keywords: ["diary", "journal", "notes"], category: "knowledge" },
    { emoji: "🏛️", name: "classical building", keywords: ["history", "museum", "philosophy"], category: "knowledge" },
    { emoji: "📜", name: "scroll", keywords: ["lore", "history", "document"], category: "knowledge" },
    { emoji: "🗺️", name: "world map", keywords: ["geography", "atlas", "places"], category: "knowledge" },
    { emoji: "🔭", name: "telescope", keywords: ["space", "astronomy", "scifi"], category: "knowledge" },
    { emoji: "🧬", name: "dna", keywords: ["biology", "science"], category: "knowledge" },

    // Work & Tech
    { emoji: "💼", name: "briefcase", keywords: ["work", "career", "client", "business"], category: "work" },
    { emoji: "📦", name: "package", keywords: ["inventory", "assets", "box"], category: "work" },
    { emoji: "🛠️", name: "hammer and wrench", keywords: ["tools", "utilities", "dev"], category: "work" },
    { emoji: "🚀", name: "rocket", keywords: ["launch", "project", "startup"], category: "work" },
    { emoji: "📊", name: "bar chart", keywords: ["analytics", "data", "finance"], category: "work" },
    { emoji: "🧩", name: "puzzle piece", keywords: ["plugin", "extension", "snippet"], category: "work" },
    { emoji: "🔐", name: "locked with key", keywords: ["security", "vault", "private"], category: "work" },
    { emoji: "🌐", name: "globe", keywords: ["web", "website", "url", "internet"], category: "work" },
    { emoji: "⚙️", name: "gear", keywords: ["config", "system", "engineering"], category: "work" },
    { emoji: "🧪", name: "test tube", keywords: ["experiment", "prototype", "lab"], category: "work" },
    { emoji: "📌", name: "pushpin", keywords: ["pinned", "todo", "reference"], category: "work" },
    { emoji: "🧾", name: "receipt", keywords: ["invoice", "expense", "finance"], category: "work" },
    { emoji: "⌨️", name: "keyboard", keywords: ["hardware", "typing", "setup"], category: "work" },
    { emoji: "🖥️", name: "desktop computer", keywords: ["workstation", "pc", "monitor"], category: "work" },

    // Lifestyle
    { emoji: "🍳", name: "cooking", keywords: ["recipe", "food", "kitchen"], category: "lifestyle" },
    { emoji: "✈️", name: "airplane", keywords: ["travel", "trip", "flight"], category: "lifestyle" },
    { emoji: "☕", name: "coffee", keywords: ["cafe", "drink", "tea"], category: "lifestyle" },
    { emoji: "🏠", name: "house", keywords: ["home", "interior", "decor"], category: "lifestyle" },
    { emoji: "🚗", name: "automobile", keywords: ["car", "vehicle", "garage"], category: "lifestyle" },
    { emoji: "🌱", name: "seedling", keywords: ["plants", "garden", "nature"], category: "lifestyle" },
    { emoji: "🏋️", name: "weight lifter", keywords: ["fitness", "workout", "gym"], category: "lifestyle" },
    { emoji: "🛍️", name: "shopping bags", keywords: ["wishlist", "gear", "buy"], category: "lifestyle" },
    { emoji: "🎁", name: "wrapped gift", keywords: ["gift", "present", "ideas"], category: "lifestyle" },
    { emoji: "🐾", name: "paw prints", keywords: ["pets", "cat", "dog", "animal"], category: "lifestyle" },
    { emoji: "🍷", name: "wine glass", keywords: ["drinks", "restaurant", "dining"], category: "lifestyle" },
    { emoji: "🏕️", name: "camping", keywords: ["outdoors", "hiking", "nature"], category: "lifestyle" },
    { emoji: "⌚", name: "watch", keywords: ["watches", "accessories", "time"], category: "lifestyle" },
    { emoji: "👟", name: "running shoe", keywords: ["sneakers", "fashion", "running"], category: "lifestyle" },
];
