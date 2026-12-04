import type { Config } from 'tailwindcss'

export default <Partial<Config>>{
  content: [
    './components/**/*.{js,vue,ts}',
    './layouts/**/*.vue',
    './pages/**/*.vue',
    './composables/**/*.{js,ts}',
    './utils/**/*.{js,ts}',
    './app.vue'
  ],
  theme: {
    extend: {
      colors: {
        // Official Smart SIP+ (smartsipplus.org) Brand Palette
        forest: {
          50: '#f3f7f2',
          100: '#e3ede1',
          200: '#c7dcc4',
          300: '#9ec299',
          400: '#72a36b',
          500: '#5b8c51', // Primary sage/leaf green (#5B8C51)
          600: '#497340',
          700: '#31512a', // Primary deep forest green (#31512A)
          800: '#274122',
          900: '#1f341b',
          950: '#122010'
        },
        brand: {
          50: '#f3f7f2',
          100: '#e3ede1',
          200: '#c7dcc4',
          300: '#9ec299',
          400: '#72a36b',
          500: '#5b8c51', // Official sage accent (#5B8C51)
          600: '#31512a', // Official deep forest green (#31512A)
          700: '#274122',
          800: '#1f341b',
          900: '#182915',
          950: '#101c0e'
        },
        solar: {
          50: '#fffdf2',
          100: '#fef8db',
          200: '#feeeb4',
          300: '#fdd062', // Official warm golden yellow (#FDD062)
          400: '#ecb41c', // Official golden ring amber (#ECB41C)
          500: '#d49a10',
          600: '#b37b0c',
          700: '#9d6b34', // Official earthy warm brown (#9D6B34)
          800: '#7d501e',
          900: '#5c3a14'
        },
        stonebg: {
          50: '#f7f7f7',
          100: '#f0efeb', // Official warm stone section bg (#F0EFEB)
          200: '#e2dfd5', // Official hairline warm border (#E2DFD5)
          300: '#d2cec1'
        },
        water: {
          50: '#f0f9fd',
          100: '#ddf1fa',
          200: '#bae3f5',
          400: '#6ec1e4', // Elementor global sky blue (#6EC1E4)
          500: '#2ea8df', // Logo droplet sky blue
          600: '#1d86b8',
          700: '#166a94'
        },
        sage: {
          muted: '#abb7a7' // Official footer link color on #31512A
        }
      },
      fontFamily: {
        serif: ['Prata', 'Georgia', 'Cambria', 'Times New Roman', 'serif'],
        sans: ['Roboto', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif']
      }
    }
  }
}
