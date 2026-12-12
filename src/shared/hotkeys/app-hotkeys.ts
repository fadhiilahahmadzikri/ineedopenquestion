import { HOTKEYS_CONFIG } from '@/shared/config';
import { defineAppHotkeys, type Hotkey } from './react-hotkeys';

const APP_HOTKEY_DEFINITIONS = {
  'help.shortcuts': {
    hotkey: { default: '?', alternates: ['Shift+[Slash]'] },
    scope: 'global',
    meta: {
      name: 'Daftar Pintasan Keyboard',
      description: 'Buka jendela cheat sheet dan atur ulang pintasan',
      group: 'Bantuan',
    },
  },
  'nav.sidebarToggle': {
    hotkey: 'Mod+B',
    scope: 'global',
    meta: {
      name: 'Buka/Tutup Sidebar',
      description: 'Alihkan visibilitas sidebar navigasi admin',
      group: 'Navigasi',
    },
  },
  'nav.goDashboard': {
    hotkey: ['G', 'D'],
    scope: 'global',
    options: { timeout: HOTKEYS_CONFIG.SEQUENCE_TIMEOUT_MS },
    meta: {
      name: 'Ke Ringkasan Dashboard',
      description: 'Navigasi cepat berurutan G lalu D ke ringkasan admin',
      group: 'Navigasi',
    },
  },
  'nav.goInterviews': {
    hotkey: ['G', 'I'],
    scope: 'global',
    options: { timeout: HOTKEYS_CONFIG.SEQUENCE_TIMEOUT_MS },
    meta: {
      name: 'Ke Daftar Wawancara',
      description: 'Navigasi cepat berurutan G lalu I ke halaman wawancara',
      group: 'Navigasi',
    },
  },
  'nav.goSessions': {
    hotkey: ['G', 'S'],
    scope: 'global',
    options: { timeout: HOTKEYS_CONFIG.SEQUENCE_TIMEOUT_MS },
    meta: {
      name: 'Ke Jawaban Masuk',
      description: 'Navigasi cepat berurutan G lalu S ke daftar jawaban',
      group: 'Navigasi',
    },
  },
  'builder.search': {
    hotkey: 'Mod+K',
    scope: 'builder-workspace',
    meta: {
      name: 'Cari Bagian & Pertanyaan Formulir',
      description: 'Buka panel pencarian terindeks pada editor non-flowchart',
      group: 'Navigasi',
    },
  },
  'flowchart.save': {
    hotkey: 'Mod+S',
    scope: 'flowchart-workspace',
    meta: {
      name: 'Simpan Perubahan Flowchart',
      description: 'Simpan rancangan diagram ke formulir wawancara',
      group: 'Kanvas Flowchart',
    },
  },
  'flowchart.search': {
    hotkey: { default: 'Mod+F', alternates: ['[Slash]'] },
    scope: 'flowchart-workspace',
    meta: {
      name: 'Cari Pertanyaan Diagram',
      description: 'Buka panel pencarian untuk menyorot dan menengahkan node pertanyaan',
      group: 'Kanvas Flowchart',
    },
  },
  'flowchart.undo': {
    hotkey: 'Mod+Z',
    scope: 'flowchart-workspace',
    options: { ignoreInputs: true },
    meta: {
      name: 'Urungkan Aksi (Undo)',
      description: 'Kembalikan perubahan posisi atau node sebelumnya',
      group: 'Seleksi & Edit',
    },
  },
  'flowchart.redo': {
    hotkey: {
      default: 'Control+Y',
      mac: 'Mod+Shift+Z',
      alternates: ['Mod+Shift+Z', { default: 'Mod+R', mac: null }],
    },
    scope: 'flowchart-workspace',
    options: { ignoreInputs: true },
    meta: {
      name: 'Ulangi Aksi (Redo)',
      description: 'Terapkan kembali aksi yang sempat diurungkan',
      group: 'Seleksi & Edit',
    },
  },
  'flowchart.copy': {
    hotkey: 'Mod+C',
    scope: 'flowchart-workspace',
    options: { ignoreInputs: true },
    meta: {
      name: 'Salin Node Terpilih',
      description: 'Salin node pertanyaan terpilih beserta jalur internalnya',
      group: 'Seleksi & Edit',
    },
  },
  'flowchart.cut': {
    hotkey: 'Mod+X',
    scope: 'flowchart-workspace',
    options: { ignoreInputs: true },
    meta: {
      name: 'Potong Node Terpilih',
      description: 'Salin lalu hapus node terpilih dari kanvas',
      group: 'Seleksi & Edit',
    },
  },
  'flowchart.paste': {
    hotkey: 'Mod+V',
    scope: 'flowchart-workspace',
    options: { ignoreInputs: true },
    meta: {
      name: 'Tempel Node',
      description: 'Tempel salinan node di kanvas dengan posisi tergeser rapi',
      group: 'Seleksi & Edit',
    },
  },
  'flowchart.duplicate': {
    hotkey: 'Mod+D',
    scope: 'flowchart-workspace',
    meta: {
      name: 'Duplikasi Node Terpilih',
      description: 'Gandakan node terpilih langsung tanpa mengubah papan klip',
      group: 'Seleksi & Edit',
    },
  },
  'flowchart.delete': {
    hotkey: { default: 'Backspace', alternates: ['Delete'] },
    scope: 'flowchart-workspace',
    meta: {
      name: 'Hapus Node / Jalur Terpilih',
      description: 'Hapus node atau panah yang sedang diseleksi',
      group: 'Seleksi & Edit',
    },
  },
  'flowchart.selectAll': {
    hotkey: 'Mod+A',
    scope: 'flowchart-workspace',
    options: { ignoreInputs: true },
    meta: {
      name: 'Pilih Semua Node & Panah',
      description: 'Seleksi seluruh elemen di kanvas flowchart',
      group: 'Seleksi & Edit',
    },
  },
  'flowchart.clearSelection': {
    hotkey: 'Escape',
    scope: 'flowchart-workspace',
    meta: {
      name: 'Batalkan Seleksi / Keluar Clean Mode',
      description: 'Bersihkan pilihan atau pulihkan tampilan penuh saat mode Clean',
      group: 'Seleksi & Edit',
    },
  },
  'flowchart.zoomIn': {
    hotkey: 'Mod+=',
    scope: 'flowchart-workspace',
    meta: {
      name: 'Perbesar Kanvas (Zoom In)',
      description: 'Perbesar tampilan area diagram',
      group: 'Tampilan Kanvas',
    },
  },
  'flowchart.zoomOut': {
    hotkey: 'Mod+-',
    scope: 'flowchart-workspace',
    meta: {
      name: 'Perkecil Kanvas (Zoom Out)',
      description: 'Perkecil tampilan area diagram',
      group: 'Tampilan Kanvas',
    },
  },
  'flowchart.zoomFit': {
    hotkey: { default: 'Shift+1', alternates: [['G', 'G']] },
    scope: 'flowchart-workspace',
    meta: {
      name: 'Paskan Diagram ke Layar',
      description: 'Tengahkan seluruh diagram (mendukung urutan G lalu G)',
      group: 'Tampilan Kanvas',
    },
  },
  'flowchart.zoomActual': {
    hotkey: 'Shift+0',
    scope: 'flowchart-workspace',
    meta: {
      name: 'Zoom 100%',
      description: 'Kembalikan pembesaran kanvas ke skala 100%',
      group: 'Tampilan Kanvas',
    },
  },
  'flowchart.toolSelect': {
    hotkey: '[KeyV]',
    scope: 'flowchart-workspace',
    meta: {
      name: 'Mode Pilih & Seleksi Blok',
      description: 'Ganti kursor ke mode seleksi ala Figma/Draw.io',
      group: 'Alat Studio',
    },
  },
  'flowchart.toolHand': {
    hotkey: '[KeyH]',
    scope: 'flowchart-workspace',
    meta: {
      name: 'Mode Geser Kanvas (Hand)',
      description: 'Ganti kursor untuk menggeser area kanvas',
      group: 'Alat Studio',
    },
  },
  'flowchart.toggleMinimap': {
    hotkey: '[KeyM]',
    scope: 'flowchart-workspace',
    meta: {
      name: 'Tampilkan/Sembunyikan Peta Kanvas',
      description: 'Alihkan panel peta navigasi kanvas di pojok kiri bawah',
      group: 'Tampilan Kanvas',
    },
  },
  'flowchart.toggleSimpleView': {
    hotkey: ['V', 'S'],
    scope: 'flowchart-workspace',
    options: { timeout: HOTKEYS_CONFIG.SEQUENCE_TIMEOUT_MS },
    meta: {
      name: 'Mode Node Simple (Ilmiah)',
      description: 'Tampilkan teks pertanyaan utuh tanpa nomor, label suara, atau elipsis',
      group: 'Tampilan Kanvas',
    },
  },
  'flowchart.toggleCleanView': {
    hotkey: ['V', 'C'],
    scope: 'flowchart-workspace',
    options: { timeout: HOTKEYS_CONFIG.SEQUENCE_TIMEOUT_MS },
    meta: {
      name: 'Mode Kanvas Clean',
      description: 'Sembunyikan seluruh toolbar dan sisakan kanvas serta diagram',
      group: 'Tampilan Kanvas',
    },
  },
} as const;

export const APP_HOTKEYS =
  defineAppHotkeys<typeof APP_HOTKEY_DEFINITIONS>(APP_HOTKEY_DEFINITIONS);

export type AppHotkeysMap = typeof APP_HOTKEYS;
export type AppHotkeyIdKey = keyof AppHotkeysMap & string;
export type AppCustomHotkeysMap = Partial<Record<AppHotkeyIdKey, Hotkey | null>>;

export const APP_HOTKEY_GROUP_ORDER = [
  'Navigasi',
  'Kanvas Flowchart',
  'Seleksi & Edit',
  'Alat Studio',
  'Tampilan Kanvas',
  'Bantuan',
] as const;

declare module '@tanstack/react-hotkeys' {
  interface Register {
    appHotkeys: AppHotkeysMap;
  }
}
