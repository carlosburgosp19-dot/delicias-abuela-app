/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: '#0B0A09',
        surface: '#151412',
        cream: '#F6F2EA',
        parchment: '#ECE6DA',
        stone: '#B8B0A4',
        amber: '#D89A52',
        amberHover: '#C6863E',
        creamBtn: '#F3ECE0',
        inkText: '#11100E',
        emerald: '#10B981',
      },
      fontFamily: {
        display: ['"Playfair Display"', 'serif'],
        body: ['"Plus Jakarta Sans"', 'sans-serif'],
      },
      borderRadius: {
        lg: '8px',
        xl: '16px',
        '2xl': '20px',
        full: '9999px',
      },
      boxShadow: {
        none: 'none',
      },
    },
  },
  plugins: [],
}
