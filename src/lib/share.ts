const APP_URL = "https://siddheshbandgar.github.io/society-safari/";

/** Open a share sheet on mobile, or an X (Twitter) compose window on desktop. */
export function share(text: string) {
  if (navigator.share) {
    navigator.share({ text, url: APP_URL }).catch(() => openTweet(text));
  } else {
    openTweet(text);
  }
}

function openTweet(text: string) {
  const intent = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(APP_URL)}`;
  window.open(intent, "_blank", "noopener,width=560,height=640");
}

export function progressShareText(cityName: string, found: number, total: number, rankTitle: string, rankEmoji: string) {
  return `I've discovered ${found}/${total} gated societies in ${cityName} on Society Safari 🧭 Current rank: ${rankTitle} ${rankEmoji} — think you can beat me?`;
}

export function societyShareText(name: string, rarityLabel: string, towers: number, residents: number, kind: string) {
  const unit = kind === "villas" ? "villas" : "towers";
  return `Just discovered ${name} on Society Safari — a ${rarityLabel.toUpperCase()} society with ${towers} ${unit} and ~${new Intl.NumberFormat("en-IN").format(Math.round(residents))} residents 🏙`;
}
