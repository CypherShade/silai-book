// The serif of every heading (--font-playfair)

import { Playfair } from 'next/font/google';

export const playfair = Playfair({ subsets: ['latin'], axes: ['opsz', 'wdth'], variable: '--font-playfair', display: 'swap' });
