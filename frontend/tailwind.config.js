/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'surface': '#0c0d10',
        'surface-container-low': '#15171c',
        'surface-container-high': '#202329',
        'surface-container-highest': '#292c33',
        'surface-bright': '#383c45',
        'surface-lowest': '#08090b',
        'primary': '#ff8558',
        'primary-container': '#ff622b',
        'secondary': '#c6c6c6',
        'outline-variant': '#434655'
      },
      fontFamily: {
        heading: ['Inter Tight', 'sans-serif'],
        body: ['Inter', 'sans-serif']
      },
      backgroundImage: {
        'primary-gradient': 'linear-gradient(135deg, #ff935d 0%, #ff652e 100%)',
      },
      boxShadow: {
        'glow': '0 12px 40px rgba(222, 225, 247, 0.04)',
      }
    },
  },
  plugins: [],
}
