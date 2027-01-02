// Saved defaults for POST /studio: { "preset": "maribloom" }. Plain data: a preset may hold any field of the request, and anything
// the request sends replaces it. Add a brand by adding an entry; nothing else in the studio knows about brands.
export const BRAND_PRESETS = {
  none: {},
  paanokung: {
    language: 'fil', voice_id: 'LEW662w1WBkoV4zn5iJJ', characters: ['pako'], music: 'playful', brand: { name: 'Paano Kung?', accent: '#ffdd2e' },
    avoid_questions: true, // show, don't ask: the only question is the ending
    ending: { type: 'question', question: 'IKAW, KAYA MO BA? A o B? 👇', options: ['A) KAYA KO 😎', 'B) HINDI KO KAYA 😭'] },
  },
  maribloom: {
    language: 'en', characters: ['chay'], music: 'upbeat', brand: { name: 'MARIBLOOM', color: '#352349', accent: '#e4b4ff' },
    ending: { type: 'call_to_action', text: 'Explore MARIBLOOM', button: 'workwithmaribloom.com' },
  },
  justchay: {
    language: 'fil', characters: ['chay'], music: 'curious', brand: { name: 'Just Chay', color: '#1f2937', accent: '#7fb0ff' },
    ending: { type: 'call_to_action', text: 'Padayon lang.', button: 'Follow Just Chay' },
  },
};
