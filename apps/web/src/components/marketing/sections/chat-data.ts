export interface MockMessage {
  author: string;
  text: string;
  spam?: boolean;
}

/** Skrip pesan untuk mockup live chat di landing page (campuran chat normal dan spam judol tersamar). */
export const MOCK_MESSAGES: MockMessage[] = [
  { author: "Dimas", text: "halo bang Raka, gas mabar malam ini!" },
  { author: "GACOR_88_OFFICIAL", text: "S L O T gacor hari ini, wd 50jt langsung cair 🔥", spam: true },
  { author: "Nadia", text: "audionya jelas banget kak 👍" },
  { author: "Rajaslot Hoki", text: "daftar di bit . ly/rajaslot88 bonus new member 100%", spam: true },
  { author: "Budi Gamer", text: "slot inventory aku penuh terus wkwk" },
  { author: "Info WD Cepat", text: "m4xw1n tiap hari klik s1tus [dot] com/gacor88", spam: true },
  { author: "Putri", text: "request lagu dong kak" },
  { author: "Naga Emas 303", text: "ɢᴀᴄᴏʀ ʙᴀɴɢᴇᴛ ᴏʟʏᴍᴘᴜs, cek bio!", spam: true },
  { author: "Fajar", text: "ending game ini sedih banget sih" },
];
