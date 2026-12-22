/** Tailwind CSS 設定（ビルド：npx tailwindcss@3 -i src/tailwind.css -o assets/css/tailwind.css --minify） */
module.exports = {
  content: ['./index.html', './assets/js/**/*.js'],
  theme: {
    extend: {
      colors: {
        ink: { 900: '#0E0F12', 700: '#23262E' },
        cream: '#F2EDE3',
        paper: '#FAF7F1',
        accent: { DEFAULT: '#FF5A1F', deep: '#E0400A' },
        navy: '#1F2D5C',
        bg: 'var(--bg)',
        fg: 'var(--fg)',
        fgsub: 'var(--fg-sub)',
        line: 'var(--line)',
        acc: 'var(--acc)'
      },
      fontFamily: {
        display: ['Archivo', 'sans-serif'],
        jp: ['"Zen Kaku Gothic New"', 'sans-serif']
      }
    }
  }
};
